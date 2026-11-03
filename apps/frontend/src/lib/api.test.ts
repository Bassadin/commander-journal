import { afterEach, describe, expect, it, vi } from 'vitest'
import { api } from './api'
import { deck, game, dashboard } from '../test-fixtures'

afterEach(() => vi.unstubAllGlobals())

describe('API client', () => {
    it('fetches dashboards, active decks and archived decks', async () => {
        const fetch = vi
            .fn()
            .mockResolvedValueOnce(Response.json(dashboard))
            .mockResolvedValueOnce(Response.json([deck]))
            .mockResolvedValueOnce(Response.json([deck]))
        vi.stubGlobal('fetch', fetch)
        expect(await api.dashboard()).toEqual(dashboard)
        expect(await api.decks()).toEqual([deck])
        expect(await api.decks(true)).toEqual([deck])
        expect(fetch.mock.calls.map(([path]) => path)).toEqual([
            '/api/dashboard',
            '/api/decks',
            '/api/decks?includeInactive=true',
        ])
    })

    it('encodes filters and leaves empty filters out of the URL', async () => {
        const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json([game])))
        vi.stubGlobal('fetch', fetch)
        expect(await api.games()).toEqual([game])
        await api.games({
            deckId: 'deck & 1',
            result: 'win',
            from: '2026-08-01',
            to: '2026-08-31',
            limit: 1000,
        })
        expect(fetch.mock.calls[0]?.[0]).toBe('/api/games')
        expect(fetch.mock.calls[1]?.[0]).toBe(
            '/api/games?deckId=deck+%26+1&result=win&from=2026-08-01&to=2026-08-31&limit=1000',
        )
    })

    it('sends JSON when creating games and creating/updating decks', async () => {
        const fetch = vi.fn().mockImplementation(() => Promise.resolve(Response.json(deck)))
        vi.stubGlobal('fetch', fetch)
        await api.createDeck(deck)
        await api.updateDeck(deck.id, deck)
        const input = {
            playedAt: game.playedAt,
            playerCount: 4,
            deckId: deck.id,
            result: 'win' as const,
            wentFirst: true,
            commanderCasts: 1,
            notes: null,
        }
        await api.createGame(input)
        expect(fetch).toHaveBeenNthCalledWith(1, '/api/decks', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(deck),
        })
        expect(fetch.mock.calls[1]?.[0]).toBe('/api/decks/deck-1')
        expect(fetch.mock.calls[1]?.[1].method).toBe('PATCH')
        expect(fetch.mock.calls[2]?.[1].body).toBe(JSON.stringify(input))
    })

    it('reports API validation errors', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(Response.json({ error: 'Choose a deck' }, { status: 422 })),
        )
        await expect(api.games()).rejects.toThrow('Choose a deck')
    })

    it('handles errors returned as text and connection failures', async () => {
        vi.stubGlobal(
            'fetch',
            vi
                .fn()
                .mockResolvedValue(
                    new Response('bad gateway', { status: 502, statusText: 'Bad Gateway' }),
                ),
        )
        await expect(api.dashboard()).rejects.toThrow('Bad Gateway')
        vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Network failed')))
        await expect(api.dashboard()).rejects.toThrow('Network failed')
    })
})

it('loads only the season summary from its own endpoint', async () => {
    const fetch = vi.fn().mockResolvedValueOnce(Response.json(dashboard.season))
    vi.stubGlobal('fetch', fetch)
    expect(await api.season()).toEqual(dashboard.season)
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/season')
})

it('supports pages, game updates/deletes, full performance and raw CSV imports', async () => {
    const fetch = vi
        .fn()
        .mockResolvedValueOnce(Response.json({ items: [game], total: 30, limit: 25, offset: 25 }))
        .mockResolvedValueOnce(Response.json(game))
        .mockResolvedValueOnce(new Response(null, { status: 204 }))
        .mockResolvedValueOnce(Response.json(dashboard.byDeck))
        .mockResolvedValueOnce(Response.json({ created: 1, updated: 0 }))
    vi.stubGlobal('fetch', fetch)
    expect((await api.gamePage({ limit: 25, offset: 25, deckId: '' })).total).toBe(30)
    expect(fetch.mock.calls[0]?.[0]).toBe('/api/games/page?limit=25&offset=25')
    const input = {
        playedAt: game.playedAt,
        playerCount: 4,
        deckId: deck.id,
        result: 'win' as const,
        wentFirst: true,
        commanderCasts: 1,
        notes: null,
    }
    await api.updateGame('id with spaces', input)
    expect(fetch.mock.calls[1]?.[0]).toBe('/api/games/id%20with%20spaces')
    expect(await api.deleteGame(game.id)).toBeUndefined()
    expect(await api.deckPerformance()).toEqual(dashboard.byDeck)
    await api.importCsv('games', 'id,playedAt')
    expect(fetch.mock.calls[4]?.[1].headers['Content-Type']).toBe('text/csv')
    expect(fetch.mock.calls[4]?.[1].body).toBe('id,playedAt')
})

it('encodes card-name searches and supports cancelling requests', async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json(['Lord Windgrace']))
    vi.stubGlobal('fetch', fetch)
    const controller = new AbortController()
    expect(await api.cardNames('Lord & Windgrace', controller.signal)).toEqual(['Lord Windgrace'])
    expect(fetch).toHaveBeenCalledWith(
        '/api/cards/names?q=Lord+%26+Windgrace',
        expect.objectContaining({ signal: controller.signal }),
    )
})
