import type { ApiError } from '@commander-journal/shared'
import type { Context } from 'hono'
import { OpenAPIHono } from '@hono/zod-openapi'
import { bodyLimit } from 'hono/body-limit'
import { cors } from 'hono/cors'
import { HTTPException } from 'hono/http-exception'
import {
    createDeck,
    createGame,
    deckPerformance,
    deleteGame,
    getDashboard,
    listDecks,
    listGames,
    pageGames,
    updateDeck,
    updateGame,
} from './db/repository.ts'
import {
    cardSearchSchema,
    createGameSchema,
    gameFiltersSchema,
    saveDeckSchema,
} from './validation.ts'
import { searchCardNames } from './card-catalog.ts'
import { exportDecks, exportGames, importDecks, importGames } from './csv.ts'
import { type AppEnv, registerApiDocumentation } from './openapi.ts'

async function readJson(context: Context): Promise<unknown> {
    try {
        return await context.req.json()
    } catch {
        throw new HTTPException(400, { message: 'Request body must be valid JSON.' })
    }
}

export function createApp(
    localOwnerId = Deno.env.get('LOCAL_USER_ID') ?? 'local-user',
    cardSearch = searchCardNames,
) {
    const app = new OpenAPIHono<AppEnv>()
    // Replace this middleware with authenticated per-request identity when login is added.
    app.use('/api/*', async (context, next) => {
        context.set('ownerId', localOwnerId)
        await next()
    })
    app.use(
        '/api/*',
        bodyLimit({
            maxSize: 10 * 1024 * 1024,
            onError: (context) => context.json({ error: 'Request exceeds 10 MiB.' }, 413),
        }),
    )

    app.use('/api/*', cors({ origin: Deno.env.get('CORS_ORIGIN') ?? 'http://localhost:5173' }))

    app.get('/api/health', (context) => context.json({ status: 'ok' }))
    app.get('/api/cards/names', async (context) => {
        const parsed = cardSearchSchema.safeParse(context.req.query())
        if (!parsed.success) {
            return context.json<ApiError>({
                error: 'Enter between 2 and 100 characters to search card names.',
            }, 422)
        }
        return context.json(await cardSearch(parsed.data.q))
    })
    app.get(
        '/api/decks',
        (context) =>
            context.json(
                listDecks(context.get('ownerId'), context.req.query('includeInactive') !== 'true'),
            ),
    )
    app.get('/api/games', (context) => {
        const parsed = gameFiltersSchema.safeParse(context.req.query())
        if (!parsed.success) {
            return context.json<ApiError>({
                error: parsed.error.issues[0]?.message ?? 'Invalid filters',
            }, 422)
        }
        return context.json(listGames(context.get('ownerId'), parsed.data))
    })
    app.get('/api/games/page', (context) => {
        const parsed = gameFiltersSchema.safeParse(context.req.query())
        if (!parsed.success) {
            return context.json<ApiError>({ error: parsed.error.issues[0].message }, 422)
        }
        return context.json(pageGames(context.get('ownerId'), parsed.data))
    })
    app.get(
        '/api/decks/performance',
        (context) => context.json(deckPerformance(context.get('ownerId'))),
    )
    app.get('/api/dashboard', (context) => context.json(getDashboard(context.get('ownerId'))))

    for (const resource of ['games', 'decks'] as const) {
        app.get(`/api/${resource}/export`, (context) => {
            context.header('Content-Type', 'text/csv; charset=utf-8')
            context.header('Content-Disposition', `attachment; filename="${resource}.csv"`)
            return context.body(
                resource === 'games'
                    ? exportGames(context.get('ownerId'))
                    : exportDecks(context.get('ownerId')),
            )
        })
        app.post(`/api/${resource}/import`, async (context) => {
            if (!context.req.header('content-type')?.startsWith('text/csv')) {
                return context.json({ error: 'Send UTF-8 CSV with Content-Type: text/csv.' }, 400)
            }
            const text = await context.req.text()
            return context.json(
                resource === 'games'
                    ? importGames(context.get('ownerId'), text)
                    : importDecks(context.get('ownerId'), text),
            )
        })
    }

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
        return context.json(createGame(context.get('ownerId'), parsed.data), 201)
    })

    app.patch('/api/games/:id', async (context) => {
        const parsed = createGameSchema.safeParse(await readJson(context))
        if (!parsed.success) {
            return context.json<ApiError>({
                error: 'Please check the highlighted fields.',
                issues: Object.fromEntries(
                    parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
                ),
            }, 422)
        }
        const game = updateGame(context.get('ownerId'), context.req.param('id'), parsed.data)
        return game ? context.json(game) : context.json<ApiError>({ error: 'Game not found' }, 404)
    })
    app.delete(
        '/api/games/:id',
        (context) =>
            deleteGame(context.get('ownerId'), context.req.param('id'))
                ? context.body(null, 204)
                : context.json<ApiError>({ error: 'Game not found' }, 404),
    )

    app.post('/api/decks', async (context) => {
        const parsed = saveDeckSchema.safeParse(await readJson(context))
        if (!parsed.success) {
            return context.json<ApiError>(
                {
                    error: 'Please check the highlighted fields.',
                    issues: Object.fromEntries(
                        parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
                    ),
                },
                422,
            )
        }
        return context.json(createDeck(context.get('ownerId'), parsed.data), 201)
    })

    app.patch('/api/decks/:id', async (context) => {
        const parsed = saveDeckSchema.safeParse(await readJson(context))
        if (!parsed.success) {
            return context.json<ApiError>(
                {
                    error: 'Please check the highlighted fields.',
                    issues: Object.fromEntries(
                        parsed.error.issues.map((issue) => [issue.path.join('.'), issue.message]),
                    ),
                },
                422,
            )
        }
        const updated = updateDeck(context.get('ownerId'), context.req.param('id'), parsed.data)
        return updated
            ? context.json(updated)
            : context.json<ApiError>({ error: 'Deck not found' }, 404)
    })

    app.notFound((context) => context.json<ApiError>({ error: 'Not found' }, 404))
    app.onError((error, context) => {
        if (error instanceof HTTPException) {
            if (error.res) return error.getResponse()
            return context.json<ApiError>({ error: error.message }, error.status)
        }
        console.error(error)
        return context.json<ApiError>({ error: 'Unexpected server error' }, 500)
    })

    registerApiDocumentation(app)

    return app
}
