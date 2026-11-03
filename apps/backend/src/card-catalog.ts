import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { HTTPException } from 'hono/http-exception'
import { z } from '@hono/zod-openapi'

const snapshotSchema = z.object({ fetchedAt: z.number(), names: z.array(z.string()) })
const upstreamSchema = z.object({ data: z.array(z.string()) })
type Snapshot = z.infer<typeof snapshotSchema>
const day = 24 * 60 * 60 * 1000

export function createCardCatalog(options: {
    fetcher?: typeof fetch
    now?: () => number
    cachePath?: string | null
} = {}) {
    const fetcher = options.fetcher ?? fetch
    const now = options.now ?? Date.now
    const databasePath = Deno.env.get('DATABASE_URL') ?? './data/commander-journal.sqlite'
    const cachePath = options.cachePath === undefined
        ? databasePath === ':memory:'
            ? null
            : join(dirname(databasePath), 'scryfall-card-names.json')
        : options.cachePath
    let snapshot: Snapshot | null = null
    let loaded = false
    let pending: Promise<Snapshot> | null = null
    let retryAt = 0
    const searchIndex = new WeakMap<Snapshot, { name: string; lower: string }[]>()

    function indexed(current: Snapshot) {
        let entries = searchIndex.get(current)
        if (!entries) {
            entries = current.names.map((name) => ({ name, lower: name.toLocaleLowerCase() }))
            searchIndex.set(current, entries)
        }
        return entries
    }

    async function refresh(): Promise<Snapshot> {
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), 8000)
        try {
            const response = await fetcher('https://api.scryfall.com/catalog/card-names', {
                headers: {
                    Accept: 'application/json',
                    'User-Agent':
                        'CommanderJournal/0.2 (https://github.com/Bassadin/commander-journal)',
                },
                signal: controller.signal,
            })
            if (!response.ok) {
                const retryAfter = response.headers.get('Retry-After')
                const seconds = Number(retryAfter)
                const delay = retryAfter && !Number.isFinite(seconds)
                    ? Date.parse(retryAfter) - now()
                    : seconds * 1000
                retryAt = now() + Math.max(30000, Number.isFinite(delay) ? delay : 0)
                await response.body?.cancel()
                throw new Error('Card catalog unavailable')
            }
            const upstream = upstreamSchema.parse(await response.json())
            snapshot = {
                fetchedAt: now(),
                names: [...new Set(upstream.data.map((name) => name.split(' // ')[0]))],
            }
            retryAt = 0
            if (cachePath) {
                try {
                    await mkdir(dirname(cachePath), { recursive: true })
                    await writeFile(`${cachePath}.tmp`, JSON.stringify(snapshot))
                    await rename(`${cachePath}.tmp`, cachePath)
                } catch {
                    await rm(`${cachePath}.tmp`, { force: true }).catch(() => {})
                    // The in-memory catalog still works if the cache cannot be written.
                }
            }
            return snapshot
        } catch {
            retryAt = Math.max(retryAt, now() + 30000)
            if (snapshot) return snapshot
            throw new HTTPException(503, {
                message:
                    'Card suggestions are temporarily unavailable. You can still type a full card name.',
            })
        } finally {
            clearTimeout(timer)
        }
    }

    function catalog(): Snapshot | Promise<Snapshot> {
        if (!loaded) {
            // Share disk loading and network refresh between concurrent first searches.
            if (!pending) {
                pending = (async () => {
                    if (cachePath) {
                        try {
                            snapshot = snapshotSchema.parse(
                                JSON.parse(await readFile(cachePath, 'utf8')),
                            )
                        } catch { /* Missing or invalid snapshots are refreshed from Scryfall. */ }
                    }
                    loaded = true
                    return snapshot && now() - snapshot.fetchedAt < day ? snapshot : refresh()
                })().finally(() => {
                    pending = null
                })
            }
            return pending
        }
        if (snapshot && (now() - snapshot.fetchedAt < day || now() < retryAt)) return snapshot
        if (pending) return pending
        if (now() < retryAt) {
            throw new HTTPException(503, {
                message:
                    'Card suggestions are temporarily unavailable. You can still type a full card name.',
            })
        }
        pending = refresh().finally(() => {
            pending = null
        })
        return pending
    }

    return async (query: string): Promise<string[]> => {
        const entries = indexed(await catalog())
        const search = query.trim().toLocaleLowerCase()
        return entries.filter(({ lower }) => lower.includes(search))
            .sort((a, b) =>
                Number(b.lower.startsWith(search)) - Number(a.lower.startsWith(search)) ||
                a.name.localeCompare(b.name)
            )
            .slice(0, 20)
            .map(({ name }) => name)
    }
}

export const searchCardNames = createCardCatalog()
