import type {
    PodPerformance,
    PodSizePerformance,
    TurnOrderPerformance,
    WinSummary,
} from '@commander-journal/shared'

export interface PodRow {
    playerCount: number
    wentFirst: number
    games: number
    wins: number
}

const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places

function summary(rows: PodRow[]): WinSummary {
    const games = rows.reduce((sum, row) => sum + row.games, 0)
    const wins = rows.reduce((sum, row) => sum + row.wins, 0)
    return { games, wins, winRate: games ? round(100 * wins / games) : null }
}

function podPerformance(rows: PodRow[]): PodPerformance {
    const totals = summary(rows)
    const expectedWins = rows.reduce((sum, row) => sum + row.games / row.playerCount, 0)
    return {
        ...totals,
        baselineWinRate: totals.games ? round(100 * expectedWins / totals.games) : null,
        performanceRatio: expectedWins ? round(totals.wins / expectedWins, 2) : null,
    }
}

export function analyzePods(
    rows: PodRow[],
): { turnOrder: TurnOrderPerformance; podSize: PodSizePerformance } {
    const playerCounts = [...new Set(rows.map((row) => row.playerCount))].sort((a, b) => a - b)
    const firstRows = rows.filter((row) => row.wentFirst === 1)
    const otherRows = rows.filter((row) => row.wentFirst === 0)
    const wentFirst = summary(firstRows), didNotGoFirst = summary(otherRows)
    // Direct standardization uses pooled game counts as the shared weights.
    // Only include pod sizes with observations in both turn-order groups.
    const common = playerCounts.flatMap((playerCount) => {
        const first = firstRows.find((row) => row.playerCount === playerCount)
        const other = otherRows.find((row) => row.playerCount === playerCount)
        return first && other ? [{ playerCount, first, other }] : []
    })
    const firstGames = common.reduce((sum, row) => sum + row.first.games, 0)
    const otherGames = common.reduce((sum, row) => sum + row.other.games, 0)
    const matchedGames = firstGames + otherGames
    const weightedRate = (group: 'first' | 'other') =>
        matchedGames
            ? common.reduce(
                (sum, row) =>
                    sum +
                    (row.first.games + row.other.games) / matchedGames * row[group].wins /
                        row[group].games,
                0,
            )
            : null
    const firstRate = weightedRate('first'), otherRate = weightedRate('other')
    return {
        turnOrder: {
            wentFirst,
            didNotGoFirst,
            advantagePoints: wentFirst.games && didNotGoFirst.games
                ? round(
                    100 *
                        (wentFirst.wins / wentFirst.games -
                            didNotGoFirst.wins / didNotGoFirst.games),
                )
                : null,
            adjusted: {
                wentFirstWinRate: firstRate === null ? null : round(100 * firstRate),
                didNotGoFirstWinRate: otherRate === null ? null : round(100 * otherRate),
                advantagePoints: firstRate === null || otherRate === null
                    ? null
                    : round(100 * (firstRate - otherRate)),
                wentFirstGames: firstGames,
                didNotGoFirstGames: otherGames,
                playerCounts: common.map((row) => row.playerCount),
            },
        },
        podSize: {
            overall: podPerformance(rows),
            byPlayerCount: playerCounts.map((playerCount) => ({
                playerCount,
                ...podPerformance(rows.filter((row) => row.playerCount === playerCount)),
            })),
        },
    }
}
