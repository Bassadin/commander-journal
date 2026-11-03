import { deepStrictEqual, equal, match } from 'node:assert/strict'
import type { Deck, Game } from '@commander-journal/shared'
import { deckInput, gameInput, resetDatabase, sqlite } from './test_support.ts'

const { createApp } = await import('./app.ts')
const { createDeck, createGame } = await import('./db/repository.ts')
const app = createApp('alice')

function jsonRequest(path: string, method: string, body: unknown) {
    return app.request(path, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
    })
}

Deno.test('health, not-found and CORS responses', async () => {
    const defaultHealth = await createApp().request('/api/health')
    equal(defaultHealth.status, 200)
    await defaultHealth.body?.cancel()
    const health = await app.request('/api/health')
    equal(health.status, 200)
    deepStrictEqual(await health.json(), { status: 'ok' })
    const missing = await app.request('/api/missing')
    equal(missing.status, 404)
    deepStrictEqual(await missing.json(), { error: 'Not found' })
    const cors = await app.request('/api/games', {
        method: 'OPTIONS',
        headers: { Origin: 'http://localhost:5173', 'Access-Control-Request-Method': 'POST' },
    })
    equal(cors.status, 204)
    equal(cors.headers.get('Access-Control-Allow-Origin'), 'http://localhost:5173')
    const foreign = await app.request('/api/health', { headers: { Origin: 'https://example.com' } })
    equal(foreign.headers.get('Access-Control-Allow-Origin'), null)
    await foreign.body?.cancel()
})

Deno.test('deck CRUD returns JSON errors and preserves owner isolation', async () => {
    resetDatabase()
    const created = await jsonRequest('/api/decks', 'POST', deckInput)
    equal(created.status, 201)
    const deck = await created.json() as Deck
    equal(deck.name, deckInput.name)
    const duplicate = await jsonRequest('/api/decks', 'POST', deckInput)
    equal(duplicate.status, 409)
    match((await duplicate.json()).error, /already exists/)
    const archived = await jsonRequest(`/api/decks/${deck.id}`, 'PATCH', {
        ...deckInput,
        active: false,
    })
    equal(archived.status, 200)
    equal((await archived.json()).active, false)
    deepStrictEqual(await (await app.request('/api/decks')).json(), [])
    equal((await (await app.request('/api/decks?includeInactive=true')).json()).length, 1)
    const other = createDeck('bob', deckInput)
    const missing = await jsonRequest(`/api/decks/${other.id}`, 'PATCH', deckInput)
    equal(missing.status, 404)
    deepStrictEqual(await missing.json(), { error: 'Deck not found' })
    for (const method of ['POST', 'PATCH']) {
        const invalid = await jsonRequest(
            method === 'POST' ? '/api/decks' : `/api/decks/${deck.id}`,
            method,
            { ...deckInput, name: ' ' },
        )
        equal(invalid.status, 422)
        equal(typeof (await invalid.json()).error, 'string')
    }
})

Deno.test('game creation and history filtering validate request data', async () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    const response = await jsonRequest('/api/games', 'POST', gameInput(deck.id))
    equal(response.status, 201)
    const game = await response.json() as Game
    equal(game.deck.id, deck.id)
    const history = await app.request(
        `/api/games?deckId=${deck.id}&result=win&from=2026-08-05&to=2026-08-05&limit=1`,
    )
    deepStrictEqual(await history.json(), [game])
    const invalid = await jsonRequest('/api/games', 'POST', gameInput(deck.id, { playerCount: 1 }))
    equal(invalid.status, 422)
    const invalidBody = await invalid.json()
    equal(typeof invalidBody.issues.playerCount, 'string')
    for (const id of ['missing', createDeck('bob', deckInput).id]) {
        const unavailable = await jsonRequest('/api/games', 'POST', gameInput(id))
        equal(unavailable.status, 422)
        match((await unavailable.json()).error, /choose one of your decks/)
    }
    for (
        const query of [
            'limit=1.5',
            'limit=NaN',
            'limit=0',
            'limit=1001',
            'result=draw',
            'from=2026-02-30',
            'from=2026-09-01&to=2026-08-01',
        ]
    ) {
        const invalidFilters = await app.request(`/api/games?${query}`)
        equal(invalidFilters.status, 422, query)
        equal(typeof (await invalidFilters.json()).error, 'string')
    }
})

Deno.test('all write routes reject malformed JSON with HTTP 400', async () => {
    for (
        const [method, path] of [['POST', '/api/games'], ['POST', '/api/decks'], [
            'PATCH',
            '/api/decks/missing',
        ]]
    ) {
        const response = await app.request(path, {
            method,
            body: '{broken',
            headers: { 'Content-Type': 'application/json' },
        })
        equal(response.status, 400)
        deepStrictEqual(await response.json(), { error: 'Request body must be valid JSON.' })
    }
})

Deno.test('season endpoint reports the current UTC year for the configured owner', async () => {
    resetDatabase()
    const today = new Date().toISOString().slice(0, 10)
    const deck = createDeck('alice', deckInput)
    createGame('alice', { ...gameInput(deck.id), playedAt: today })
    createGame('alice', { ...gameInput(deck.id), playedAt: '2000-01-01' })
    createGame('bob', { ...gameInput(createDeck('bob', deckInput).id), playedAt: today })
    const response = await app.request('/api/season')
    equal(response.status, 200)
    const season = await response.json()
    equal(season.year, new Date().getUTCFullYear())
    equal(season.games, 1)
})

Deno.test('dashboard endpoint returns only the configured owner data', async () => {
    resetDatabase()
    createGame('alice', gameInput(createDeck('alice', deckInput).id))
    createGame('bob', gameInput(createDeck('bob', deckInput).id))
    const response = await app.request('/api/dashboard')
    equal(response.status, 200)
    const dashboard = await response.json()
    equal(dashboard.totals.games, 1)
    equal(dashboard.recentGames.length, 1)
    deepStrictEqual(dashboard.winStreaks, { current: 1, best: 1 })
    deepStrictEqual(dashboard.turnOrder.didNotGoFirst, { games: 1, wins: 1, winRate: 100 })
})

Deno.test('unexpected database failures are returned as a generic JSON error', async () => {
    const consoleError = console.error
    console.error = () => {}
    sqlite.exec('ALTER TABLE games RENAME TO unavailable_games')
    try {
        const response = await app.request('/api/dashboard')
        equal(response.status, 500)
        deepStrictEqual(await response.json(), { error: 'Unexpected server error' })
    } finally {
        sqlite.exec('ALTER TABLE unavailable_games RENAME TO games')
        console.error = consoleError
    }
})
