export type GameResult = 'win' | 'loss'
export type CommanderBracket = 1 | 2 | 3 | 4 | 5

export interface Deck {
    id: string
    name: string
    commander: string | null
    colors: string[]
    theme: string | null
    commanderBracket: CommanderBracket | null
    active: boolean
    decklistUrl: string | null
    notes: string | null
}

export interface SaveDeckInput {
    name: string
    commander: string | null
    colors: string[]
    theme: string | null
    commanderBracket: CommanderBracket | null
    active: boolean
    decklistUrl: string | null
    notes: string | null
}

export interface Game {
    id: string
    playedAt: string
    playerCount: number
    result: GameResult
    wentFirst: boolean
    commanderCasts: number | null
    notes: string | null
    deck: Pick<Deck, 'id' | 'name' | 'commander' | 'colors'>
}

export interface CreateGameInput {
    playedAt: string
    playerCount: number
    deckId: string
    result: GameResult
    wentFirst: boolean
    commanderCasts: number | null
    notes: string | null
}

export interface GameFilters {
    deckId?: string
    result?: GameResult
    from?: string
    to?: string
    limit?: number
    offset?: number
}

export interface GamePage {
    items: Game[]
    total: number
    limit: number
    offset: number
}

export interface ImportResult {
    created: number
    updated: number
}

export interface Season {
    year: number
    games: number
    wins: number
    winRate: number
}

export interface DeckPerformance {
    id: string
    name: string
    colors: string[]
    games: number
    wins: number
    winRate: number
    active: boolean
}

export interface MonthlyPerformance {
    month: string
    games: number
    wins: number
    winRate: number
}

export interface WinSummary {
    games: number
    wins: number
    winRate: number | null
}

export interface TurnOrderPerformance {
    wentFirst: WinSummary
    didNotGoFirst: WinSummary
    advantagePoints: number | null
    adjusted: {
        wentFirstWinRate: number | null
        didNotGoFirstWinRate: number | null
        advantagePoints: number | null
        wentFirstGames: number
        didNotGoFirstGames: number
        playerCounts: number[]
    }
}

export interface PodPerformance extends WinSummary {
    baselineWinRate: number | null
    performanceRatio: number | null
}

export interface PodSizePerformance {
    overall: PodPerformance
    byPlayerCount: (PodPerformance & { playerCount: number })[]
}

export interface WinStreaks {
    current: number
    best: number
}

export interface Dashboard {
    podSize: PodSizePerformance
    turnOrder: TurnOrderPerformance
    winStreaks: WinStreaks
    season: Season
    totals: {
        games: number
        wins: number
        winRate: number
        averagePlayerCount: number
        favoriteDeck: string | null
        favoriteDeckGames: number
    }
    byDeck: DeckPerformance[]
    byMonth: MonthlyPerformance[]
    recentGames: Game[]
}

export interface ApiError {
    error: string
    issues?: Record<string, string>
}
