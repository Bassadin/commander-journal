import type {
    ApiError,
    CreateGameInput,
    Dashboard,
    Deck,
    Game,
    GameFilters,
    SaveDeckInput,
} from '@commander-journal/shared'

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
        throw new Error(body.error)
    }

    return response.json() as Promise<T>
}

export const api = {
    dashboard: () => request<Dashboard>('/api/dashboard'),
    decks: (includeInactive = false) =>
        request<Deck[]>(`/api/decks${includeInactive ? '?includeInactive=true' : ''}`),
    createDeck: (deck: SaveDeckInput) =>
        request<Deck>('/api/decks', { method: 'POST', body: JSON.stringify(deck) }),
    updateDeck: (id: string, deck: SaveDeckInput) =>
        request<Deck>(`/api/decks/${id}`, { method: 'PATCH', body: JSON.stringify(deck) }),
    games: (filters: GameFilters = {}) => {
        const params = new URLSearchParams()
        if (filters.deckId) params.set('deckId', filters.deckId)
        if (filters.result) params.set('result', filters.result)
        if (filters.from) params.set('from', filters.from)
        if (filters.to) params.set('to', filters.to)
        if (filters.limit) params.set('limit', String(filters.limit))
        const query = params.toString()
        return request<Game[]>(`/api/games${query ? `?${query}` : ''}`)
    },
    createGame: (game: CreateGameInput) =>
        request<Game>('/api/games', { method: 'POST', body: JSON.stringify(game) }),
}
