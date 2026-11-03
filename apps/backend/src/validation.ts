import type { CreateGameInput, SaveDeckInput } from '@commander-journal/shared'
import { z } from '@hono/zod-openapi'

export const cardSearchSchema = z.object({ q: z.string().trim().min(2).max(100) })

export const createGameSchema = z.object({
    playedAt: z.iso.date(),
    playerCount: z.number().int().min(2).max(8),
    deckId: z.string().min(1),
    result: z.enum(['win', 'loss']),
    wentFirst: z.boolean(),
    commanderCasts: z.number().int().min(0).nullable(),
    notes: z.string().trim().max(2000).nullable(),
}) satisfies z.ZodType<CreateGameInput>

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
    decklistUrl: z.url({ protocol: /^https?$/ }).nullable(),
    notes: z.string().trim().max(2000).nullable(),
}) satisfies z.ZodType<SaveDeckInput>

export const gameFiltersSchema = z.object({
    limit: z.coerce.number().int().min(1).max(1000).default(10),
    offset: z.coerce.number().int().min(0).max(Number.MAX_SAFE_INTEGER).default(0),
    deckId: z.string().min(1).optional(),
    result: z.enum(['win', 'loss']).optional(),
    from: z.iso.date().optional(),
    to: z.iso.date().optional(),
}).refine((filters) => !filters.from || !filters.to || filters.from <= filters.to, {
    message: 'The start date must be on or before the end date.',
    path: ['from'],
})
