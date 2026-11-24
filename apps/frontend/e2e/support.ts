import type { Deck } from '@commander-journal/shared'
import { randomUUID } from 'node:crypto'
import { expect, type APIRequestContext, type Locator, type Page } from '@playwright/test'

export interface DeckOptions {
    commander?: string | null
    theme?: string | null
    commanderBracket?: 1 | 2 | 3 | 4 | 5 | null
    active?: boolean
    decklistUrl?: string | null
    notes?: string | null
}

export interface CreatedDeck {
    id: string
    name: string
}

/** A short random tag that keeps test data apart in the shared journal. */
export function uniqueTag() {
    return randomUUID().slice(0, 8)
}

export async function createNamedDeck(
    request: APIRequestContext,
    name: string,
    colors: string[] = ['W'],
    options: DeckOptions = {},
): Promise<CreatedDeck> {
    const response = await request.post('/api/decks', {
        data: {
            name,
            commander: null,
            colors,
            theme: null,
            commanderBracket: null,
            active: true,
            decklistUrl: null,
            notes: null,
            ...options,
        },
    })
    expect(response.ok()).toBe(true)
    const deck: Deck = await response.json()
    return deck
}

export function createDeck(request: APIRequestContext, prefix: string, colors = ['W']) {
    return createNamedDeck(request, `${prefix} ${uniqueTag()}`, colors, {
        commander: `${prefix} commander`,
    })
}

export async function createGame(
    request: APIRequestContext,
    deckId: string,
    result: 'win' | 'loss',
    playerCount = 4,
) {
    const response = await request.post('/api/games', {
        data: {
            playedAt: '2026-01-15',
            playerCount,
            deckId,
            result,
            wentFirst: false,
            commanderCasts: 1,
            notes: null,
        },
    })
    expect(response.ok()).toBe(true)
}

export function stubCardNames(page: Page, names: string[]) {
    return page.route('**/api/cards/names*', (route) => {
        const query = new URL(route.request().url()).searchParams.get('q')!.toLowerCase()
        return route.fulfill({
            json: names.filter((name) => name.toLowerCase().includes(query)),
        })
    })
}

export function csvFile(name: string, lines: string[]) {
    return { name, mimeType: 'text/csv', buffer: Buffer.from(`${lines.join('\n')}\n`) }
}

/** Texts of the matching elements that contain `tag`, in document order. */
export async function textsWith(locator: Locator, tag: string) {
    return (await locator.allTextContents())
        .map((text) => text.trim())
        .filter((text) => text.includes(tag))
}
