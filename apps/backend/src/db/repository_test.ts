import { deepStrictEqual, equal, throws } from 'node:assert/strict'
import { deckInput, gameInput, resetDatabase, sqlite } from '../test_support.ts'

const { createDeck, updateDeck, listDecks, createGame, listGames, getDashboard } = await import(
    './repository.ts'
)
const now = new Date('2026-09-15T12:00:00Z')

Deno.test('decks are sorted, archived, renamed and isolated by owner', () => {
    resetDatabase()
    const first = createDeck('alice', deckInput)
    const archived = createDeck('alice', { ...deckInput, name: 'Archived', active: false })
    createDeck('bob', deckInput)
    deepStrictEqual(listDecks('alice').map((deck) => deck.id), [first.id])
    deepStrictEqual(listDecks('alice', false).map((deck) => deck.id), [first.id, archived.id])
    equal(updateDeck('bob', first.id, { ...deckInput, name: 'Stolen' }), null)
    equal(updateDeck('alice', 'missing', deckInput), null)
    equal(updateDeck('alice', first.id, { ...deckInput, name: 'Renamed' })?.name, 'Renamed')
    equal(listDecks('bob')[0].name, 'Windgrace')
    throws(() => createDeck('bob', deckInput), /already exists/)
    throws(
        () => updateDeck('alice', first.id, { ...deckInput, name: 'Archived' }),
        /already exists/,
    )
    equal(
        updateDeck('alice', archived.id, { ...deckInput, name: 'Archived', active: true })?.active,
        true,
    )
})

Deno.test('games support combined inclusive filters, sorting and limits', () => {
    resetDatabase()
    const first = createDeck('alice', deckInput)
    const second = createDeck('alice', { ...deckInput, name: 'Second' })
    createGame('alice', gameInput(first.id, { playedAt: '2026-07-31' }))
    const win = createGame('alice', gameInput(first.id, { playedAt: '2026-08-01' }))
    const loss = createGame(
        'alice',
        gameInput(second.id, { playedAt: '2026-08-31', result: 'loss' }),
    )
    createGame('alice', gameInput(second.id, { playedAt: '2026-09-01' }))
    deepStrictEqual(
        listGames('alice', { from: '2026-08-01', to: '2026-08-31' }).map((game) => game.id),
        [loss.id, win.id],
    )
    deepStrictEqual(
        listGames('alice', {
            deckId: first.id,
            result: 'win',
            from: '2026-08-01',
            to: '2026-08-31',
        }),
        [win],
    )
    equal(listGames('alice', { limit: 1 }).length, 1)
    equal(listGames('bob').length, 0)
})

Deno.test('creating a backdated game works with more than 100 newer games', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    for (let index = 0; index < 101; index++) createGame('alice', gameInput(deck.id))
    const old = createGame(
        'alice',
        gameInput(deck.id, { playedAt: '2001-01-01', commanderCasts: null }),
    )
    equal(old.playedAt, '2001-01-01')
    equal(old.commanderCasts, null)
    equal(listGames('alice', { limit: 1000 }).length, 102)
})

Deno.test('games require an existing deck owned by the caller', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    throws(() => createGame('bob', gameInput(deck.id)), /choose one of your decks/)
    throws(() => createGame('alice', gameInput('missing')), /choose one of your decks/)
    equal(listGames('alice').length, 0)
    equal(listGames('bob').length, 0)
})

Deno.test("the database rejects games that reference another owner's deck", () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    const insertGame = sqlite.prepare(
        'INSERT INTO games (id, owner_id, played_at, player_count, deck_id, result) VALUES (?, ?, ?, ?, ?, ?)',
    )
    throws(
        () => insertGame.run('cross-owner', 'bob', '2026-08-05', 4, deck.id, 'win'),
        /FOREIGN KEY constraint failed/,
    )
    insertGame.run('same-owner', 'alice', '2026-08-05', 4, deck.id, 'win')
    throws(
        () => sqlite.prepare("UPDATE games SET owner_id = 'bob' WHERE id = 'same-owner'").run(),
        /FOREIGN KEY constraint failed/,
    )
    throws(
        () => sqlite.prepare('DELETE FROM decks WHERE id = ?').run(deck.id),
        /FOREIGN KEY constraint failed/,
    )
    deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
})

Deno.test('dashboard computes empty totals and includes unplayed active decks', () => {
    resetDatabase()
    const empty = getDashboard('alice', now)
    deepStrictEqual({ ...empty.totals }, {
        games: 0,
        wins: 0,
        winRate: 0,
        averagePlayerCount: 0,
        favoriteDeck: null,
        favoriteDeckId: null,
        favoriteDeckGames: 0,
    })
    equal(empty.byMonth.length, 7)
    equal(empty.byMonth.every((month) => month.games === 0), true)
    deepStrictEqual(empty.season, { year: 2026, games: 0, wins: 0, winRate: 0 })
    const deck = createDeck('alice', deckInput)
    deepStrictEqual(getDashboard('alice').byDeck, [{
        id: deck.id,
        name: deck.name,
        colors: deck.colors,
        games: 0,
        wins: 0,
        winRate: 0,
        active: true,
    }])
})

Deno.test('dashboard rounds statistics, keeps archived history and isolates owners', () => {
    resetDatabase()
    const active = createDeck('alice', deckInput)
    const archived = createDeck('alice', { ...deckInput, name: 'Archived', active: false })
    const bob = createDeck('bob', deckInput)
    createGame('alice', gameInput(active.id, { playedAt: '2026-07-01', playerCount: 3 }))
    createGame('alice', gameInput(active.id, { playedAt: '2026-08-01', result: 'loss' }))
    createGame(
        'alice',
        gameInput(archived.id, { playedAt: '2026-08-02', playerCount: 5, result: 'loss' }),
    )
    createGame('bob', gameInput(bob.id))
    const dashboard = getDashboard('alice', now)
    deepStrictEqual({ ...dashboard.totals }, {
        games: 3,
        wins: 1,
        winRate: 33.3,
        averagePlayerCount: 4,
        favoriteDeck: 'Windgrace',
        favoriteDeckId: active.id,
        favoriteDeckGames: 2,
    })
    equal(dashboard.byDeck.length, 2)
    deepStrictEqual(dashboard.byDeck[0], {
        id: active.id,
        name: active.name,
        colors: active.colors,
        games: 2,
        wins: 1,
        winRate: 50,
        active: true,
    })
    deepStrictEqual(
        dashboard.byMonth.filter((month) => month.games > 0).map((month) => ({ ...month })),
        [
            { month: '2026-07', games: 1, wins: 1, winRate: 100 },
            { month: '2026-08', games: 2, wins: 0, winRate: 0 },
        ],
    )
    equal(dashboard.recentGames[0].deck.id, archived.id)
    equal(getDashboard('bob').totals.games, 1)
    // Inconsistent owner IDs from legacy or external writes can no longer reach the
    // analytics: the composite games -> decks foreign key rejects them.
    throws(
        () =>
            sqlite.prepare(
                'INSERT INTO games (id, owner_id, played_at, player_count, deck_id, result) VALUES (?, ?, ?, ?, ?, ?)',
            )
                .run('legacy-mismatch', 'bob', '2026-08-03', 4, active.id, 'win'),
        /FOREIGN KEY constraint failed/,
    )
    equal(getDashboard('alice').byDeck[0].games, 2)
    equal(listGames('bob').length, 1)
})

Deno.test('dashboard limits recent games and monthly history', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    for (let month = 1; month <= 9; month++) {
        createGame(
            'alice',
            gameInput(deck.id, { playedAt: `2026-${String(month).padStart(2, '0')}-01` }),
        )
    }
    const dashboard = getDashboard('alice', now)
    equal(dashboard.recentGames.length, 6)
    equal(dashboard.byMonth.length, 7)
    equal(dashboard.byMonth[0].month, '2026-03')
    equal(dashboard.byMonth[6].month, '2026-09')
})

Deno.test('favorite deck name and count stay aligned for ties, archived decks and owners', () => {
    resetDatabase()
    const active = createDeck('alice', deckInput)
    const archived = createDeck('alice', { ...deckInput, name: 'Archived', active: false })
    const otherOwner = createDeck('bob', deckInput)
    createGame('alice', gameInput(active.id))
    createGame('alice', gameInput(archived.id))
    createGame('bob', gameInput(otherOwner.id))
    createGame('bob', gameInput(otherOwner.id))
    const tied = getDashboard('alice', now).totals
    equal(tied.favoriteDeck, 'Archived')
    equal(tied.favoriteDeckId, archived.id)
    equal(tied.favoriteDeckGames, 1)
    createGame('alice', gameInput(archived.id, { playedAt: '2020-01-01' }))
    const lifetime = getDashboard('alice', now).totals
    equal(lifetime.favoriteDeck, 'Archived')
    equal(lifetime.favoriteDeckGames, 2)
    equal(getDashboard('bob', now).totals.favoriteDeckGames, 2)
})
