import type { ApiError } from '@commander-journal/shared'
import type { Context } from 'hono'
import { Hono } from 'hono'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import {
    createDeck,
    createGame,
    getDashboard,
    listDecks,
    listGames,
    updateDeck,
} from './db/repository.ts'
import { createGameSchema, gameFiltersSchema, saveDeckSchema } from './validation.ts'

async function readJson(context: Context): Promise<unknown> {
    try {
        return await context.req.json()
    } catch {
        throw new HTTPException(400, { message: 'Request body must be valid JSON.' })
    }
}

export function createApp(localOwnerId = Deno.env.get('LOCAL_USER_ID') ?? 'local-user') {
    const app = new Hono()

    app.use('/api/*', cors({ origin: Deno.env.get('CORS_ORIGIN') ?? 'http://localhost:5173' }))

    app.get('/api/health', (context) => context.json({ status: 'ok' }))
    app.get(
        '/api/decks',
        (context) =>
            context.json(listDecks(localOwnerId, context.req.query('includeInactive') !== 'true')),
    )
    app.get('/api/games', (context) => {
        const parsed = gameFiltersSchema.safeParse(context.req.query())
        if (!parsed.success) {
            return context.json<ApiError>({
                error: parsed.error.issues[0]?.message ?? 'Invalid filters',
            }, 422)
        }
        return context.json(listGames(localOwnerId, parsed.data))
    })
    app.get('/api/dashboard', (context) => context.json(getDashboard(localOwnerId)))

    app.post('/api/games', async (context) => {
        const parsed = createGameSchema.safeParse(await readJson(context))
        if (!parsed.success) {
            const issues = Object.fromEntries(
                parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
            )
            return context.json<ApiError>(
                { error: 'Please check the highlighted fields.', issues },
                422,
            )
        }
        return context.json(createGame(localOwnerId, parsed.data), 201)
    })

    app.post('/api/decks', async (context) => {
        const parsed = saveDeckSchema.safeParse(await readJson(context))
        if (!parsed.success) {
            return context.json<ApiError>(
                { error: parsed.error.issues[0]?.message ?? 'Invalid deck' },
                422,
            )
        }
        return context.json(createDeck(localOwnerId, parsed.data), 201)
    })

    app.patch('/api/decks/:id', async (context) => {
        const parsed = saveDeckSchema.safeParse(await readJson(context))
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
        if (error instanceof HTTPException) {
            return context.json<ApiError>({ error: error.message }, error.status)
        }
        console.error(error)
        return context.json<ApiError>({ error: 'Unexpected server error' }, 500)
    })

    return app
}
