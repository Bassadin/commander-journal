import type {
    ApiError,
    CreateGameInput,
    Dashboard,
    Deck,
    Game,
    GameFilters,
    GamePage,
    ImportResult,
    DeckPerformance,
    SaveDeckInput,
    Season,
} from '@commander-journal/shared'

export class ApiRequestError extends Error {
    status: number
    issues: Record<string, string>
    constructor(message: string, status: number, issues: Record<string, string> = {}) {
        super(message)
        this.name = 'ApiRequestError'
        this.status = status
        this.issues = issues
    }
}

export function errorMessage(caught: unknown, fallback: string) {
    return caught instanceof Error ? caught.message : fallback
}

export function errorIssues(caught: unknown) {
    return caught instanceof ApiRequestError ? caught.issues : {}
}

function queryString(filters: GameFilters): string {
    const params = new URLSearchParams()
    for (const [key, value] of Object.entries(filters)) {
        if (value !== undefined && value !== '') params.set(key, String(value))
    }
    const query = params.toString()
    return query ? `?${query}` : ''
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
    const response = await fetch(path, {
        ...init,
        headers: {
            'Content-Type': 'application/json',
            ...init?.headers,
        },
    })

    if (!response.ok) {
        const body = (await response
            .json()
            .catch(() => ({ error: response.statusText }))) as ApiError
        throw new ApiRequestError(body.error || response.statusText, response.status, body.issues)
    }

    if (response.status === 204) return undefined as T
    return response.json() as Promise<T>
}

export const api = {
    cardNames: (query: string, signal?: AbortSignal) =>
        request<string[]>(`/api/cards/names?${new URLSearchParams({ q: query })}`, { signal }),
    dashboard: () => request<Dashboard>('/api/dashboard'),
    season: () => request<Season>('/api/season'),
    decks: (includeInactive = false) =>
        request<Deck[]>(`/api/decks${includeInactive ? '?includeInactive=true' : ''}`),
    createDeck: (deck: SaveDeckInput) =>
        request<Deck>('/api/decks', { method: 'POST', body: JSON.stringify(deck) }),
    updateDeck: (id: string, deck: SaveDeckInput) =>
        request<Deck>(`/api/decks/${id}`, { method: 'PATCH', body: JSON.stringify(deck) }),
    games: (filters: GameFilters = {}) => request<Game[]>(`/api/games${queryString(filters)}`),
    createGame: (game: CreateGameInput) =>
        request<Game>('/api/games', { method: 'POST', body: JSON.stringify(game) }),
    gamePage: (filters: GameFilters = {}) =>
        request<GamePage>(`/api/games/page${queryString(filters)}`),
    updateGame: (id: string, game: CreateGameInput) =>
        request<Game>(`/api/games/${encodeURIComponent(id)}`, {
            method: 'PATCH',
            body: JSON.stringify(game),
        }),
    deleteGame: (id: string) =>
        request<void>(`/api/games/${encodeURIComponent(id)}`, { method: 'DELETE' }),
    deckPerformance: () => request<DeckPerformance[]>('/api/decks/performance'),
    importCsv: (resource: 'games' | 'decks', csv: string) =>
        request<ImportResult>(`/api/${resource}/import`, {
            method: 'POST',
            headers: { 'Content-Type': 'text/csv' },
            body: csv,
        }),
}
