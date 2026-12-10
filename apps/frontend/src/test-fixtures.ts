import type { Dashboard, Deck, Game } from '@commander-journal/shared'

export const deck: Deck = {
    id: 'deck-1',
    name: 'Windgrace',
    commander: 'Lord Windgrace',
    colors: ['B', 'R', 'G'],
    theme: 'Lands',
    commanderBracket: 3,
    active: true,
    decklistUrl: 'https://example.com/deck',
    notes: null,
}

export const game: Game = {
    id: 'game-1',
    playedAt: '2026-08-05',
    playerCount: 4,
    result: 'win',
    wentFirst: true,
    commanderCasts: 1,
    notes: 'Great game',
    deck: { id: deck.id, name: deck.name, commander: deck.commander, colors: deck.colors },
}

export const dashboard: Dashboard = {
    podSize: {
        overall: { games: 3, wins: 1, winRate: 33.3, baselineWinRate: 25, performanceRatio: 1.33 },
        byPlayerCount: [
            {
                playerCount: 4,
                games: 3,
                wins: 1,
                winRate: 33.3,
                baselineWinRate: 25,
                performanceRatio: 1.33,
            },
        ],
    },
    turnOrder: {
        wentFirst: { games: 1, wins: 1, winRate: 100 },
        didNotGoFirst: { games: 2, wins: 0, winRate: 0 },
        advantagePoints: 100,
        adjusted: {
            wentFirstWinRate: 100,
            didNotGoFirstWinRate: 0,
            advantagePoints: 100,
            wentFirstGames: 1,
            didNotGoFirstGames: 2,
            playerCounts: [4],
        },
    },
    winStreaks: { current: 1, best: 1 },
    season: { year: 2026, games: 3, wins: 1, winRate: 33.3 },
    totals: {
        games: 3,
        wins: 1,
        winRate: 33.3,
        averagePlayerCount: 4,
        favoriteDeck: deck.name,
        favoriteDeckId: deck.id,
        favoriteDeckGames: 3,
    },
    byDeck: [
        {
            id: deck.id,
            name: deck.name,
            colors: deck.colors,
            games: 3,
            wins: 1,
            winRate: 33.3,
            active: true,
        },
    ],
    byMonth: [{ month: '2026-08', games: 3, wins: 1, winRate: 33.3 }],
    recentGames: [game],
}
