import { deepStrictEqual, equal } from 'node:assert/strict'
import { db, deckInput, gameInput, resetDatabase } from '../test_support.ts'
import { games } from './schema.ts'
import type { TurnOrderPerformance } from '@commander-journal/shared'

function rawTurnOrder(value: TurnOrderPerformance) {
    const { wentFirst, didNotGoFirst, advantagePoints } = value
    return { wentFirst, didNotGoFirst, advantagePoints }
}

const { createDeck, createGame, updateGame, deleteGame, getDashboard, listGames } = await import(
    './repository.ts'
)

Deno.test('empty and one-sided turn order samples report unavailable comparisons, not zero rates', () => {
    resetDatabase()
    const empty = getDashboard('alice')
    deepStrictEqual(rawTurnOrder(empty.turnOrder), {
        wentFirst: { games: 0, wins: 0, winRate: null },
        didNotGoFirst: { games: 0, wins: 0, winRate: null },
        advantagePoints: null,
    })
    deepStrictEqual(empty.winStreaks, { current: 0, best: 0 })
    const deck = createDeck('alice', deckInput)
    createGame('alice', gameInput(deck.id, { wentFirst: true, result: 'loss' }))
    const firstOnly = getDashboard('alice')
    deepStrictEqual(firstOnly.turnOrder.wentFirst, { games: 1, wins: 0, winRate: 0 })
    equal(firstOnly.turnOrder.advantagePoints, null)
    deepStrictEqual(firstOnly.winStreaks, { current: 0, best: 0 })
    resetDatabase()
    const other = createDeck('alice', deckInput)
    createGame('alice', gameInput(other.id))
    deepStrictEqual(rawTurnOrder(getDashboard('alice').turnOrder), {
        wentFirst: { games: 0, wins: 0, winRate: null },
        didNotGoFirst: { games: 1, wins: 1, winRate: 100 },
        advantagePoints: null,
    })
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 1, best: 1 })
})

Deno.test('insights include archived lifetime games, use played dates and remain owner scoped after edits and deletes', () => {
    resetDatabase()
    const active = createDeck('alice', deckInput)
    const archived = createDeck('alice', { ...deckInput, name: 'Archived', active: false })
    const bob = createDeck('bob', deckInput)
    const results = ['win', 'win', 'win', 'loss', 'win', 'win', 'loss', 'win', 'win'] as const
    const first = [true, false, true, false, true, false, true, false, false]
    const ids = new Map<number, string>()
    for (const index of [8, 2, 5, 0, 7, 3, 1, 6, 4]) {
        const game = createGame(
            'alice',
            gameInput(index % 2 ? archived.id : active.id, {
                playedAt: `2025-01-${String(index + 1).padStart(2, '0')}`,
                result: results[index],
                wentFirst: first[index],
            }),
        )
        ids.set(index, game.id)
    }
    for (let index = 0; index < 6; index++) {
        createGame('bob', gameInput(bob.id, { wentFirst: true }))
    }
    const dashboard = getDashboard('alice')
    deepStrictEqual(rawTurnOrder(dashboard.turnOrder), {
        wentFirst: { games: 4, wins: 3, winRate: 75 },
        didNotGoFirst: { games: 5, wins: 4, winRate: 80 },
        advantagePoints: -5,
    })
    deepStrictEqual(dashboard.winStreaks, { current: 2, best: 3 })
    equal(dashboard.podSize.overall.games, 9)
    equal(dashboard.podSize.overall.baselineWinRate, 25)
    deepStrictEqual(dashboard.turnOrder.adjusted.playerCounts, [4])
    equal(dashboard.turnOrder.adjusted.wentFirstGames, 4)
    equal(dashboard.turnOrder.adjusted.didNotGoFirstGames, 5)
    equal(getDashboard('bob').podSize.overall.games, 6)
    equal(getDashboard('bob').turnOrder.adjusted.advantagePoints, null)
    deepStrictEqual(getDashboard('bob').winStreaks, { current: 6, best: 6 })
    updateGame(
        'alice',
        ids.get(8)!,
        gameInput(active.id, { playedAt: '2025-01-09', result: 'loss' }),
    )
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 0, best: 3 })
    deleteGame('alice', ids.get(8)!)
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 1, best: 3 })
    updateGame(
        'alice',
        ids.get(6)!,
        gameInput(active.id, { playedAt: '2025-01-07', result: 'win' }),
    )
    const updated = getDashboard('alice')
    deepStrictEqual(updated.winStreaks, { current: 4, best: 4 })
    deepStrictEqual(rawTurnOrder(updated.turnOrder), {
        wentFirst: { games: 3, wins: 3, winRate: 100 },
        didNotGoFirst: { games: 5, wins: 4, winRate: 80 },
        advantagePoints: 20,
    })
})

Deno.test('turn order rounds win rates and percentage point differences', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    for (const wentFirst of [true, false]) {
        for (let index = 0; index < 3; index++) {
            createGame(
                'alice',
                gameInput(deck.id, {
                    wentFirst,
                    result: index < (wentFirst ? 2 : 1) ? 'win' : 'loss',
                }),
            )
        }
    }
    const comparison = getDashboard('alice').turnOrder
    equal(comparison.wentFirst.winRate, 66.7)
    equal(comparison.didNotGoFirst.winRate, 33.3)
    equal(comparison.advantagePoints, 33.3)
})

Deno.test('same-day streaks use the deterministic timestamp and ID order of history', () => {
    resetDatabase()
    const deck = createDeck('alice', deckInput)
    db.insert(games).values([
        { id: 'a', ownerId: 'alice', ...gameInput(deck.id), createdAt: '2026-08-05 10:00:00' },
        {
            id: 'b',
            ownerId: 'alice',
            ...gameInput(deck.id, { result: 'loss' }),
            createdAt: '2026-08-05 11:00:00',
        },
        { id: 'c', ownerId: 'alice', ...gameInput(deck.id), createdAt: '2026-08-05 12:00:00' },
        {
            id: 'd',
            ownerId: 'alice',
            ...gameInput(deck.id, { result: 'loss' }),
            createdAt: '2026-08-05 12:00:00',
        },
    ]).run()
    deepStrictEqual(listGames('alice').map((game) => game.id), ['d', 'c', 'b', 'a'])
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 0, best: 1 })
    deleteGame('alice', 'd')
    deepStrictEqual(getDashboard('alice').winStreaks, { current: 1, best: 1 })
})
