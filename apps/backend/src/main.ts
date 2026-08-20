import type { ApiError, CreateGameInput, GameFilters, GameResult } from '@commander-journal/shared'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import { runMigrations } from './db/client.ts'
import {
    createDeck,
    createGame,
    getDashboard,
    listDecks,
    listGames,
    updateDeck,
} from './db/repository.ts'
import { seedSheetSnapshot } from './db/seed.ts'
import { createGameSchema, saveDeckSchema } from './validation.ts'

const migrationsFolder = new URL('../drizzle', import.meta.url).pathname
runMigrations(migrationsFolder)

if ((Deno.env.get('SEED_SAMPLE_DATA') ?? 'true') === 'true') {
    seedSheetSnapshot()
}

const app = new Hono()
const localOwnerId = Deno.env.get('LOCAL_USER_ID') ?? 'local-user'

app.use('/api/*', cors({ origin: Deno.env.get('CORS_ORIGIN') ?? 'http://localhost:5173' }))

app.get('/api/health', (context) => context.json({ status: 'ok' }))
app.get(
    '/api/decks',
    (context) =>
        context.json(listDecks(localOwnerId, context.req.query('includeInactive') !== 'true')),
)
app.get('/api/games', (context) => {
    const requestedLimit = Number(context.req.query('limit') ?? '10')
    const result = context.req.query('result')
    const filters: GameFilters = {
        limit: Number.isFinite(requestedLimit) ? Math.min(Math.max(requestedLimit, 1), 1000) : 10,
        deckId: context.req.query('deckId') || undefined,
        result: result === 'win' || result === 'loss' ? result as GameResult : undefined,
        from: context.req.query('from') || undefined,
        to: context.req.query('to') || undefined,
    }
    return context.json(listGames(localOwnerId, filters))
})
app.get('/api/dashboard', (context) => context.json(getDashboard(localOwnerId)))

app.post('/api/games', async (context) => {
    const parsed = createGameSchema.safeParse(await context.req.json())
    if (!parsed.success) {
        const issues = Object.fromEntries(
            parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
        )
        return context.json<ApiError>(
            { error: 'Please check the highlighted fields.', issues },
            422,
        )
    }
    return context.json(createGame(localOwnerId, parsed.data as CreateGameInput), 201)
})

app.post('/api/decks', async (context) => {
    const parsed = saveDeckSchema.safeParse(await context.req.json())
    if (!parsed.success) {
        return context.json<ApiError>(
            { error: parsed.error.issues[0]?.message ?? 'Invalid deck' },
            422,
        )
    }
    return context.json(createDeck(localOwnerId, parsed.data), 201)
})

app.patch('/api/decks/:id', async (context) => {
    const parsed = saveDeckSchema.safeParse(await context.req.json())
    if (!parsed.success) {
        return context.json<ApiError>(
            { error: parsed.error.issues[0]?.message ?? 'Invalid deck' },
            422,
        )
    }
    const updated = updateDeck(localOwnerId, context.req.param('id'), parsed.data)
    return updated
        ? context.json(updated)
        : context.json<ApiError>({ error: 'Deck not found' }, 404)
})

app.notFound((context) => context.json<ApiError>({ error: 'Not found' }, 404))
app.onError((error, context) => {
    console.error(error)
    if (error instanceof HTTPException) return error.getResponse()
    return context.json<ApiError>({ error: 'Unexpected server error' }, 500)
})

const port = Number(Deno.env.get('PORT') ?? '8000')
console.log(`Commander Journal API listening on http://localhost:${port}`)
Deno.serve({ port, hostname: '0.0.0.0' }, app.fetch)
