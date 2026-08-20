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
}

export interface DeckPerformance {
    id: string
    name: string
    colors: string[]
    games: number
    wins: number
    winRate: number
}

export interface MonthlyPerformance {
    month: string
    games: number
    wins: number
    winRate: number
}

export interface Dashboard {
    totals: {
        games: number
        wins: number
        winRate: number
        averagePlayerCount: number
        favoriteDeck: string | null
    }
    byDeck: DeckPerformance[]
    byMonth: MonthlyPerformance[]
    recentGames: Game[]
}

export interface ApiError {
    error: string
    issues?: Record<string, string>
}
