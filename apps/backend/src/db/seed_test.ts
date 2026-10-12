import { deepStrictEqual, equal } from 'node:assert/strict'
import { deckInput, resetDatabase, runMigrations, sqlite } from '../test_support.ts'
import snapshot from '../../seed/google-sheet-snapshot.json' with { type: 'json' }
import currentDecks from '../../seed/current-decks-snapshot.json' with { type: 'json' }

const { seedSheetSnapshot } = await import('./seed.ts')
const { createDeck, createGame, getDashboard, listDecks, listGames } = await import(
    './repository.ts'
)

Deno.test('migrations apply idempotently and restore foreign-key enforcement', () => {
    runMigrations(new URL('../../drizzle', import.meta.url).pathname)
    runMigrations(new URL('../../drizzle', import.meta.url).pathname)
    equal(sqlite.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1)
    deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
})

Deno.test('existing journals are marked initialized so deleted games stay deleted', () => {
    resetDatabase()
    const deck = createDeck('local-user', {
        name: 'My deck',
        commander: null,
        colors: [],
        theme: null,
        commanderBracket: null,
        active: true,
        decklistUrl: null,
        notes: null,
    })
    createGame('local-user', {
        playedAt: '2026-01-01',
        playerCount: 4,
        deckId: deck.id,
        result: 'win',
        wentFirst: false,
        commanderCasts: null,
        notes: null,
    })
    equal(seedSheetSnapshot('local-user'), false)
    sqlite.exec('DELETE FROM games')
    equal(seedSheetSnapshot('local-user'), false)
    equal(getDashboard('local-user').totals.games, 0)
})

Deno.test('sample data is complete, idempotent and uses the configured owner', () => {
    resetDatabase()
    Deno.env.set('LOCAL_USER_ID', 'custom-owner')
    try {
        equal(seedSheetSnapshot(), true)
        equal(seedSheetSnapshot(), false)
        equal(getDashboard('custom-owner').totals.games, snapshot.records.length)
        equal(listDecks('custom-owner').length, currentDecks.decks.length)
        equal(listDecks('local-user', false).length, 0)
        equal(listGames('local-user').length, 0)
        equal(seedSheetSnapshot('local-user'), true)
        equal(getDashboard('local-user').totals.games, snapshot.records.length)
        equal(listDecks('local-user').length, currentDecks.decks.length)
        deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
    } finally {
        Deno.env.delete('LOCAL_USER_ID')
    }
})

Deno.test('seeding reuses existing decks and survives a journal with no games', () => {
    resetDatabase()
    const existing = createDeck('local-user', { ...deckInput, name: currentDecks.decks[0].name })
    equal(seedSheetSnapshot('local-user'), true)
    equal(listDecks('local-user').find((deck) => deck.name === existing.name)?.id, existing.id)
    sqlite.exec('DELETE FROM games')
    equal(seedSheetSnapshot('local-user'), false)
    equal(getDashboard('local-user').totals.games, 0)
    deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
})
