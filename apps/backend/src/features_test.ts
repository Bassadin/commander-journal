import { deepStrictEqual, equal, match, throws } from 'node:assert/strict'
import { db, deckInput, gameInput, resetDatabase, sqlite } from './test_support.ts'
import { games } from './db/schema.ts'

const { createApp } = await import('./app.ts')
const { createDeck, createGame, pageGames, updateGame, deleteGame, getDashboard, deckPerformance } =
    await import('./db/repository.ts')
const {
    parseCsv,
    encodeCsv,
    deckColumns,
    gameColumns,
    exportDecks,
    exportGames,
    importDecks,
    importGames,
} = await import('./csv.ts')
const app = createApp('alice')
const csvRequest = (resource: string, csv: string) =>
    app.request(`/api/${resource}/import`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/csv' },
        body: csv,
    })

Deno.test('pagination exposes every game beyond 1000 with stable ordering and owner-scoped totals', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    db.insert(games).values(
        Array.from(
            { length: 1050 },
            (_, index) => ({
                id: `game-${String(index).padStart(4, '0')}`,
                ownerId: 'alice',
                ...gameInput(deck.id),
            }),
        ),
    ).run()
    createGame('bob', gameInput(createDeck('bob', deckInput).id))
    const first = pageGames('alice', { limit: 1000 })
    const second = pageGames('alice', { limit: 1000, offset: 1000 })
    equal(first.total, 1050)
    equal(second.items.length, 50)
    equal(new Set([...first.items, ...second.items].map((game) => game.id)).size, 1050)
    equal(pageGames('alice', { result: 'loss' }).total, 0)
    equal(pageGames('bob').total, 1)
    equal(pageGames('alice', { offset: 2000 }).items.length, 0)
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 1050, best: 1050 })
    equal(getDashboard('alice').turnOrder.didNotGoFirst.games, 1050)
    equal(getDashboard('alice').podSize.overall.games, 1050)
})

Deno.test('editing and deletion enforce owners and update analytics', async () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput), foreign = createDeck('bob', deckInput)
    const game = createGame('alice', gameInput(deck.id))
    equal(updateGame('bob', game.id, gameInput(foreign.id)), null)
    equal(updateGame('alice', 'missing', gameInput(deck.id)), null)
    throws(() => updateGame('alice', game.id, gameInput(foreign.id)))
    equal(deleteGame('bob', game.id), false)
    const update = await app.request(`/api/games/${game.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameInput(deck.id, { result: 'loss', notes: 'Edited' })),
    })
    equal(update.status, 200)
    equal((await update.json()).notes, 'Edited')
    equal(getDashboard('alice').totals.wins, 0)
    const invalid = await app.request(`/api/games/${game.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameInput(deck.id, { playerCount: 1 })),
    })
    equal(invalid.status, 422)
    equal(typeof (await invalid.json()).issues.playerCount, 'string')
    equal((await app.request('/api/games/missing', { method: 'DELETE' })).status, 404)
    equal((await app.request(`/api/games/${game.id}`, { method: 'DELETE' })).status, 204)
    equal(getDashboard('alice').totals.games, 0)
    equal(deleteGame('alice', game.id), false)
    const missing = await app.request('/api/games/missing', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(gameInput(deck.id)),
    })
    equal(missing.status, 404)
    const malformed = await app.request('/api/games/missing', { method: 'PATCH', body: '{' })
    equal(malformed.status, 400)
})

Deno.test('calendar activity fills empty months across year boundaries and annual summaries exclude other years', async () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    createGame('alice', gameInput(deck.id, { playedAt: '2025-09-01' }))
    createGame('alice', gameInput(deck.id, { playedAt: '2026-01-01', result: 'loss' }))
    createGame('alice', gameInput(deck.id, { playedAt: '2026-02-01' }))
    const dashboard = getDashboard('alice', new Date('2026-01-15T12:00:00Z'))
    equal(dashboard.byMonth[0].month, '2025-07')
    equal(dashboard.byMonth[6].month, '2026-01')
    equal(dashboard.byMonth[1].games, 0)
    equal(dashboard.byMonth[2].games, 1)
    deepStrictEqual(dashboard.season, { year: 2026, games: 2, wins: 1, winRate: 50 })
    createDeck('alice', { ...deckInput, name: 'Archived', active: false })
    equal(deckPerformance('alice').length, 2)
    equal(deckPerformance('alice')[1].active, false)
    const response = await app.request('/api/decks/performance')
    equal(response.status, 200)
    equal((await response.json()).length, 2)
    const page = await app.request('/api/games/page?limit=1&offset=1')
    equal((await page.json()).total, 3)
    for (const query of ['offset=-1', 'offset=1.5', 'limit=1001']) {
        const invalid = await app.request(`/api/games/page?${query}`)
        equal(invalid.status, 422)
        await invalid.body?.cancel()
    }
})

Deno.test('CSV parses quoting, commas, newlines, BOM, CRLF and empty trailing cells', () => {
    deepStrictEqual(parseCsv('\uFEFFa,b\r\n"a,b","line\n""quoted"""\r\nlast,\r\n\r\n'), [
        ['a', 'b'],
        ['a,b', 'line\n"quoted"'],
        ['last', ''],
    ])
    deepStrictEqual(parseCsv('a,b\r1,2'), [['a', 'b'], ['1', '2']])
    for (const text of ['"unfinished', 'bad"quote', '"a"tail', '"a""']) throws(() => parseCsv(text))
    equal(
        encodeCsv(['name', 'notes'], [{ name: 'A,"B"', notes: null }]),
        'name,notes\r\n"A,""B""",""\r\n',
    )
})

Deno.test('CSV deck and game round trips are complete, idempotent and preserve nullable metadata', async () => {
    resetDatabase()
    const deck = createDeck('alice', {
        ...deckInput,
        name: 'Comma, "Deck"',
        active: false,
        commanderBracket: null,
        notes: 'two\nlines',
    })
    createGame('alice', gameInput(deck.id, { notes: 'two\nlines,"quote"', commanderCasts: null }))
    const decksCsv = exportDecks('alice'), gamesCsv = exportGames('alice')
    deepStrictEqual(importDecks('alice', decksCsv), { created: 0, updated: 1 })
    deepStrictEqual(importGames('alice', gamesCsv), { created: 0, updated: 1 })
    resetDatabase()
    deepStrictEqual(importDecks('alice', decksCsv), { created: 1, updated: 0 })
    deepStrictEqual(importGames('alice', gamesCsv), { created: 1, updated: 0 })
    equal(exportDecks('alice'), decksCsv)
    equal(exportGames('alice'), gamesCsv)
    for (const resource of ['decks', 'games']) {
        const response = await app.request(`/api/${resource}/export`)
        match(response.headers.get('content-type')!, /text\/csv/)
        match(response.headers.get('content-disposition')!, /attachment/)
        const csv = await response.text()
        const imported = await csvRequest(resource, csv)
        equal(imported.status, 200)
        equal((await imported.json()).updated, 1)
    }
    deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
})

Deno.test('CSV imports reject invalid rows, duplicate IDs and foreign records without partial writes', async () => {
    resetDatabase()
    const owned = createDeck('alice', deckInput),
        foreign = createDeck('bob', { ...deckInput, name: 'Other' })
    const deckRow = { ...deckInput, id: '', colors: 'B|R|G' }
    const gameRow = { ...gameInput(owned.id), id: '', deckName: owned.name }
    for (
        const text of [
            '',
            'name\nNo columns',
            deckColumns.join(','),
            deckColumns.join(',') + '\nwrong,row',
            encodeCsv(deckColumns, [deckRow, { ...deckRow, name: 'Invalid', commanderBracket: 6 }]),
            encodeCsv(deckColumns, [{ ...deckRow, active: 'yes' }]),
            encodeCsv(deckColumns, [{ ...deckRow, id: foreign.id }]),
            encodeCsv(deckColumns, [{ ...deckRow, id: 'x'.repeat(161) }]),
            encodeCsv(deckColumns, [deckRow, deckRow]),
            encodeCsv(deckColumns, Array.from({ length: 10001 }, () => deckRow)),
        ]
    ) throws(() => importDecks('alice', text))
    for (
        const text of [
            encodeCsv(gameColumns, [gameRow, { ...gameRow, playerCount: 1 }]),
            encodeCsv(gameColumns, [{ ...gameRow, deckName: 'Unknown' }]),
            encodeCsv(gameColumns, [{ ...gameRow, playerCount: '' }]),
            encodeCsv(gameColumns, [{ ...gameRow, id: 'duplicate' }, {
                ...gameRow,
                id: 'duplicate',
            }]),
        ]
    ) throws(() => importGames('alice', text))
    const foreignGame = createGame('bob', gameInput(foreign.id))
    throws(() => importGames('alice', encodeCsv(gameColumns, [{ ...gameRow, id: foreignGame.id }])))
    equal(getDashboard('alice').totals.games, 0)
    const invalid = await csvRequest(
        'games',
        encodeCsv(gameColumns, [{ ...gameRow, playerCount: 1 }]),
    )
    equal(invalid.status, 422)
    equal(typeof (await invalid.json()).issues['record1.playerCount'], 'string')
    const wrongType = await app.request('/api/games/import', { method: 'POST', body: '{}' })
    equal(wrongType.status, 400)
    await wrongType.body?.cancel()
    const oversized = await app.request('/api/games/import', {
        method: 'POST',
        headers: { 'Content-Type': 'text/csv' },
        body: 'x'.repeat(10 * 1024 * 1024 + 1),
    })
    equal(oversized.status, 413)
    await oversized.body?.cancel()
})

Deno.test('CSV upserts by deck name, validates conflicts transactionally and allows blank game IDs', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput),
        second = createDeck('alice', { ...deckInput, name: 'Second' })
    const row = { ...deckInput, id: '', colors: 'B|R|G', notes: 'Changed' }
    deepStrictEqual(importDecks('alice', encodeCsv(deckColumns, [row])), { created: 0, updated: 1 })
    throws(() =>
        importDecks('alice', encodeCsv(deckColumns, [{ ...row, id: deck.id, name: second.name }]))
    )
    throws(() =>
        importDecks(
            'alice',
            encodeCsv(deckColumns, [{ ...row, id: 'new', name: 'New' }, {
                ...row,
                id: deck.id,
                name: second.name,
            }]),
        )
    )
    equal(deckPerformance('alice').length, 2)
    deepStrictEqual(
        importGames(
            'alice',
            encodeCsv(gameColumns, [{ ...gameInput(deck.id), id: '', deckName: deck.name }]),
        ),
        { created: 1, updated: 0 },
    )
})

Deno.test('OpenAPI exposes documented routes, schemas, query pagination and interactive docs', async () => {
    const response = await app.request('/api/openapi.json')
    equal(response.status, 200)
    const document = await response.json()
    equal(document.openapi, '3.1.0')
    equal(
        document.components.schemas.Dashboard.properties.turnOrder.properties.wentFirst.$ref,
        '#/components/schemas/WinSummary',
    )
    equal(document.components.schemas.Dashboard.properties.winStreaks.properties.best.minimum, 0)
    equal(
        document.components.schemas.Dashboard.properties.turnOrder.properties.adjusted.properties
            .wentFirstGames.minimum,
        0,
    )
    equal(
        document.components.schemas.Dashboard.properties.podSize.properties.overall.$ref,
        '#/components/schemas/PodPerformance',
    )
    for (
        const path of [
            '/api/health',
            '/api/dashboard',
            '/api/decks',
            '/api/decks/performance',
            '/api/games',
            '/api/games/page',
            '/api/games/{id}',
            '/api/decks/{id}',
            '/api/games/export',
            '/api/games/import',
            '/api/decks/export',
            '/api/decks/import',
        ]
    ) equal(typeof document.paths[path], 'object', path)
    equal(
        document.paths['/api/games/page'].get.parameters.some((parameter: { name: string }) =>
            parameter.name === 'offset'
        ),
        true,
    )
    equal(
        document.components.schemas.Deck.properties.decklistUrl.anyOf?.[0]?.type ??
            document.components.schemas.Deck.properties.decklistUrl.type?.[0],
        'string',
    )
    const docs = await app.request('/api/docs')
    equal(docs.status, 200)
    match(await docs.text(), /SwaggerUIBundle/)
})
