import { createGameSchema, saveDeckSchema } from './validation.ts'

Deno.test('accepts a game matching the spreadsheet fields', () => {
    const result = createGameSchema.safeParse({
        playedAt: '2026-08-05',
        playerCount: 4,
        deckId: 'deck-1',
        result: 'win',
        wentFirst: false,
        commanderCasts: 1,
        notes: null,
    })
    if (!result.success) throw result.error
})

Deno.test('rejects invalid player counts', () => {
    const result = createGameSchema.safeParse({
        playedAt: '2026-08-05',
        playerCount: 1,
        deckId: 'deck-1',
        result: 'loss',
        wentFirst: true,
        commanderCasts: 0,
        notes: null,
    })
    if (result.success) throw new Error('Expected validation to reject a one-player game')
})

Deno.test('accepts analytics-focused deck metadata', () => {
    const result = saveDeckSchema.safeParse({
        name: 'Windgrace',
        commander: 'Lord Windgrace',
        colors: ['B', 'R', 'G'],
        theme: 'Lands matter',
        commanderBracket: 3,
        decklistUrl: 'https://example.com/decks/windgrace',
        notes: null,
        active: true,
    })
    if (!result.success) throw result.error
})

Deno.test('rejects commander brackets outside the official five tiers', () => {
    const result = saveDeckSchema.safeParse({
        name: 'Windgrace',
        commander: 'Lord Windgrace',
        colors: ['B', 'R', 'G'],
        theme: null,
        commanderBracket: 6,
        decklistUrl: null,
        notes: null,
        active: true,
    })
    if (result.success) throw new Error('Expected validation to reject bracket 6')
})
