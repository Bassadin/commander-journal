import { deepStrictEqual, equal } from 'node:assert/strict'
import { analyzePods } from './analytics.ts'

Deno.test('pod standardization removes an apparent turn-order advantage caused only by different pod mixes', () => {
    const result = analyzePods([
        { playerCount: 2, wentFirst: 1, games: 900, wins: 450 },
        { playerCount: 4, wentFirst: 1, games: 100, wins: 10 },
        { playerCount: 2, wentFirst: 0, games: 100, wins: 50 },
        { playerCount: 4, wentFirst: 0, games: 900, wins: 90 },
    ])
    equal(result.turnOrder.advantagePoints, 32)
    deepStrictEqual(result.turnOrder.adjusted, {
        wentFirstWinRate: 30,
        didNotGoFirstWinRate: 30,
        advantagePoints: 0,
        wentFirstGames: 1000,
        didNotGoFirstGames: 1000,
        playerCounts: [2, 4],
    })
    equal(result.podSize.overall.baselineWinRate, 37.5)
    equal(result.podSize.overall.performanceRatio, 0.8)
})

Deno.test('adjusted comparisons use pooled weights and unrounded within-pod rates', () => {
    const result = analyzePods([
        { playerCount: 2, wentFirst: 1, games: 9, wins: 9 },
        { playerCount: 4, wentFirst: 1, games: 1, wins: 0 },
        { playerCount: 2, wentFirst: 0, games: 1, wins: 0 },
        { playerCount: 4, wentFirst: 0, games: 1, wins: 1 },
    ])
    equal(result.turnOrder.adjusted.wentFirstWinRate, 83.3)
    equal(result.turnOrder.adjusted.didNotGoFirstWinRate, 16.7)
    equal(result.turnOrder.adjusted.advantagePoints, 66.7)
})

Deno.test('unmatched pod sizes do not fabricate adjusted comparisons or inflate matched sample sizes', () => {
    const result = analyzePods([
        { playerCount: 2, wentFirst: 1, games: 10, wins: 5 },
        { playerCount: 2, wentFirst: 0, games: 20, wins: 10 },
        { playerCount: 8, wentFirst: 1, games: 10, wins: 10 },
        { playerCount: 4, wentFirst: 0, games: 12, wins: 6 },
    ])
    deepStrictEqual(result.turnOrder.adjusted, {
        wentFirstWinRate: 50,
        didNotGoFirstWinRate: 50,
        advantagePoints: 0,
        wentFirstGames: 10,
        didNotGoFirstGames: 20,
        playerCounts: [2],
    })
    equal(result.podSize.overall.games, 52)
    const disjoint = analyzePods([
        { playerCount: 2, wentFirst: 1, games: 10, wins: 5 },
        { playerCount: 4, wentFirst: 0, games: 10, wins: 5 },
    ])
    equal(disjoint.turnOrder.advantagePoints, 0)
    deepStrictEqual(disjoint.turnOrder.adjusted, {
        wentFirstWinRate: null,
        didNotGoFirstWinRate: null,
        advantagePoints: null,
        wentFirstGames: 0,
        didNotGoFirstGames: 0,
        playerCounts: [],
    })
})

Deno.test('equal-chance performance averages per-game chances rather than dividing by average pod size', () => {
    const result = analyzePods([
        { playerCount: 2, wentFirst: 0, games: 1, wins: 0 },
        { playerCount: 4, wentFirst: 1, games: 1, wins: 1 },
    ])
    deepStrictEqual(result.podSize.overall, {
        games: 2,
        wins: 1,
        winRate: 50,
        baselineWinRate: 37.5,
        performanceRatio: 1.33,
    })
    deepStrictEqual(result.podSize.byPlayerCount.map((row) => row.playerCount), [2, 4])
    equal(result.podSize.byPlayerCount[0].performanceRatio, 0)
    const perfect = analyzePods([{ playerCount: 8, wentFirst: 1, games: 10, wins: 10 }])
    equal(perfect.podSize.overall.performanceRatio, 8)
    equal(perfect.podSize.overall.winRate, 100)
    const empty = analyzePods([])
    deepStrictEqual(empty.podSize.overall, {
        games: 0,
        wins: 0,
        winRate: null,
        baselineWinRate: null,
        performanceRatio: null,
    })
    deepStrictEqual(empty.podSize.byPlayerCount, [])
})
