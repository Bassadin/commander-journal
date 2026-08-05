import { z } from 'zod'

export const createGameSchema = z.object({
    playedAt: z.iso.date(),
    playerCount: z.number().int().min(2).max(8),
    deckId: z.string().min(1),
    result: z.enum(['win', 'loss']),
    wentFirst: z.boolean(),
    commanderCasts: z.number().int().min(0).nullable(),
    notes: z.string().trim().max(2000).nullable(),
})

export const saveDeckSchema = z.object({
    name: z.string().trim().min(1).max(120),
    commander: z.string().trim().max(160).nullable(),
    colors: z.array(z.enum(['W', 'U', 'B', 'R', 'G', 'C'])).max(6),
    theme: z.string().trim().max(240).nullable(),
    commanderBracket: z.union([
        z.literal(1),
        z.literal(2),
        z.literal(3),
        z.literal(4),
        z.literal(5),
    ]).nullable(),
    active: z.boolean(),
    decklistUrl: z.url().nullable(),
    notes: z.string().trim().max(2000).nullable(),
})
