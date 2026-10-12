import { deepStrictEqual, equal, rejects } from 'node:assert/strict'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { createCardCatalog } from './card-catalog.ts'
import './test_support.ts'
const { createApp } = await import('./app.ts')

Deno.test('card-name searches share one download, cache locally and normalize double-faced names', async () => {
    let calls = 0
    let release!: (response: Response) => void
    const fetcher: typeof fetch = (_url, init) => {
        calls++
        equal((init?.headers as Record<string, string>).Accept, 'application/json')
        return new Promise((resolve) => {
            release = resolve
        })
    }
    const search = createCardCatalog({ fetcher, cachePath: null })
    const first = search('wind'), second = search('esika')
    equal(calls, 1)
    release(
        Response.json({
            data: [
                'Lord Windgrace',
                'Windgrace Acolyte',
                'Lord Windgrace',
                'Esika, God of the Tree // The Prismatic Bridge',
            ],
        }),
    )
    deepStrictEqual(await first, ['Windgrace Acolyte', 'Lord Windgrace'])
    deepStrictEqual(await second, ['Esika, God of the Tree'])
    deepStrictEqual(await search('LORD'), ['Lord Windgrace'])
    equal(calls, 1)
})

Deno.test('catalog snapshots survive restarts, expire daily and fall back to stale data during outages', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'commander-card-catalog-'))
    const cachePath = join(directory, 'catalog.json')
    let time = 100000, calls = 0
    const fetcher: typeof fetch = () => {
        calls++
        return Promise.resolve(Response.json({ data: ['Lord Windgrace'] }))
    }
    try {
        const search = createCardCatalog({ fetcher, now: () => time, cachePath })
        await search('wind')
        equal(JSON.parse(await readFile(cachePath, 'utf8')).names[0], 'Lord Windgrace')
        const restarted = createCardCatalog({ fetcher, now: () => time, cachePath })
        await restarted('wind')
        equal(calls, 1)
        time += 86400001
        const offline = createCardCatalog({
            cachePath,
            now: () => time,
            fetcher: () => {
                calls++
                return Promise.reject(new Error('Offline'))
            },
        })
        deepStrictEqual(await offline('wind'), ['Lord Windgrace'])
        await offline('wind')
        equal(calls, 2)
        time += 30001
        await offline('wind')
        equal(calls, 3)
        await writeFile(cachePath, 'invalid')
        const repaired = createCardCatalog({ cachePath, now: () => time, fetcher })
        await repaired('wind')
        equal(calls, 4)
    } finally {
        await rm(directory, { recursive: true })
        await rm(`${directory}.tmp`, { force: true })
    }
})

Deno.test('rate-limit responses honor numeric/date Retry-After and failures do not hammer upstream', async () => {
    for (const retryAfter of ['60', new Date(120000).toUTCString(), 'invalid']) {
        let time = 60000, calls = 0
        const search = createCardCatalog({
            cachePath: null,
            now: () => time,
            fetcher: () => {
                calls++
                return Promise.resolve(
                    new Response(null, { status: 429, headers: { 'Retry-After': retryAfter } }),
                )
            },
        })
        await rejects(search('wind'), /temporarily unavailable/)
        await rejects(search('wind'), /temporarily unavailable/)
        equal(calls, 1)
        time += 60001
        await rejects(search('wind'), /temporarily unavailable/)
        equal(calls, 2)
    }
    const invalid = createCardCatalog({
        cachePath: null,
        fetcher: () => Promise.resolve(Response.json({ data: [42] })),
    })
    await rejects(invalid('wind'), /temporarily unavailable/)
})

Deno.test('unwritable cache files still allow in-memory searches and search results are capped', async () => {
    const directory = await mkdtemp(join(tmpdir(), 'commander-card-cache-'))
    try {
        const search = createCardCatalog({
            cachePath: join(directory, 'missing', 'catalog.json'),
            fetcher: () =>
                Promise.resolve(Response.json({
                    data: Array.from(
                        { length: 30 },
                        (_, index) => `Card ${String(index).padStart(2, '0')}`,
                    ),
                })),
        })
        equal((await search('card')).length, 20)
        const unwritable = createCardCatalog({
            cachePath: directory,
            fetcher: () => Promise.resolve(Response.json({ data: ['Lord Windgrace'] })),
        })
        deepStrictEqual(await unwritable('wind'), ['Lord Windgrace'])
    } finally {
        await rm(directory, { recursive: true })
    }
})

Deno.test('card-name HTTP endpoint validates queries and documents provider outages', async () => {
    const queries: string[] = []
    const app = createApp('alice', (query) => {
        queries.push(query)
        return Promise.resolve(['Lord Windgrace'])
    })
    for (const query of ['', '?q=x', `?q=${'x'.repeat(101)}`]) {
        const response = await app.request(`/api/cards/names${query}`)
        equal(response.status, 422)
        await response.body?.cancel()
    }
    const response = await app.request('/api/cards/names?q=%20wind%20')
    deepStrictEqual(await response.json(), ['Lord Windgrace'])
    deepStrictEqual(queries, ['wind'])
    const schema = await (await app.request('/api/openapi.json')).json()
    equal(schema.paths['/api/cards/names'].get.responses['503'].description.length > 0, true)
    const offline = createApp(
        'alice',
        createCardCatalog({
            cachePath: null,
            fetcher: () => Promise.reject(new Error('Offline')),
        }),
    )
    const unavailable = await offline.request('/api/cards/names?q=wind')
    equal(unavailable.status, 503)
    equal((await unavailable.json()).error.includes('still type'), true)
})
