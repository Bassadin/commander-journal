import { createGameSchema, saveDeckSchema } from './validation.ts'
import { equal } from 'node:assert/strict'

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

const validGame = {
    playedAt: '2026-08-05',
    playerCount: 4,
    deckId: 'deck-1',
    result: 'win',
    wentFirst: false,
    commanderCasts: null,
    notes: null,
}

for (
    const [field, value] of [
        ['playedAt', '2026-02-30'],
        ['playedAt', '05/08/2026'],
        ['playerCount', 9],
        ['playerCount', 3.5],
        ['playerCount', '4'],
        ['deckId', ''],
        ['result', 'draw'],
        ['wentFirst', 'yes'],
        ['commanderCasts', -1],
        ['commanderCasts', 0.5],
        ['notes', 'x'.repeat(2001)],
    ]
) {
    Deno.test(`game validation rejects ${field} = ${String(value).slice(0, 30)}`, () => {
        equal(createGameSchema.safeParse({ ...validGame, [field as string]: value }).success, false)
    })
}

Deno.test('game validation accepts boundary values and trims notes', () => {
    const parsed = createGameSchema.parse({
        ...validGame,
        playerCount: 8,
        commanderCasts: 0,
        notes: '  hello  ',
    })
    equal(parsed.notes, 'hello')
    equal(createGameSchema.safeParse({ ...validGame, playerCount: 2 }).success, true)
})

Deno.test('deck validation trims names and restricts clickable URLs to HTTP(S)', () => {
    const deck = {
        name: '  Windgrace  ',
        commander: null,
        colors: [],
        theme: null,
        commanderBracket: null,
        decklistUrl: null,
        notes: null,
        active: true,
    }
    equal(saveDeckSchema.parse(deck).name, 'Windgrace')
    for (const decklistUrl of ['https://example.com/deck', 'http://localhost/deck', null]) {
        equal(saveDeckSchema.safeParse({ ...deck, decklistUrl }).success, true)
    }
    for (
        const decklistUrl of [
            'javascript:alert(1)',
            'data:text/html,test',
            'ftp://example.com',
            'invalid',
        ]
    ) {
        equal(saveDeckSchema.safeParse({ ...deck, decklistUrl }).success, false)
    }
    for (
        const invalid of [{ name: ' ' }, { name: 'x'.repeat(121) }, { colors: ['X'] }, {
            commanderBracket: 0,
        }, { commanderBracket: 3.5 }]
    ) {
        equal(saveDeckSchema.safeParse({ ...deck, ...invalid }).success, false)
    }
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
