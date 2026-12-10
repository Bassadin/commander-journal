import { type OpenAPIHono, z } from '@hono/zod-openapi'
import {
    cardSearchSchema,
    createGameSchema,
    gameFiltersSchema,
    saveDeckSchema,
} from './validation.ts'

export interface AppEnv {
    Variables: { ownerId: string }
}

const error = z.object({ error: z.string(), issues: z.record(z.string(), z.string()).optional() })
    .openapi('ApiError')
const deck = saveDeckSchema.extend({ id: z.string() }).openapi('Deck')
const game = createGameSchema.omit({ deckId: true }).extend({
    id: z.string(),
    deck: deck.pick({ id: true, name: true, commander: true, colors: true }),
}).openapi('Game')
const performance = z.object({
    id: z.string(),
    name: z.string(),
    colors: z.array(z.string()),
    active: z.boolean(),
    games: z.number(),
    wins: z.number(),
    winRate: z.number(),
}).openapi('DeckPerformance')
const season = z.object({
    year: z.number(),
    games: z.number(),
    wins: z.number(),
    winRate: z.number(),
}).openapi('Season')
const winSummary = z.object({
    games: z.number().int().nonnegative(),
    wins: z.number().int().nonnegative(),
    winRate: z.number().nullable().describe('Win percentage, or null when no games are recorded.'),
}).openapi('WinSummary')
const podPerformance = winSummary.extend({
    baselineWinRate: z.number().nullable().describe(
        'Average equal-chance win percentage: average of 100 / playerCount.',
    ),
    performanceRatio: z.number().nullable().describe(
        'Actual wins divided by the sum of 1 / playerCount over all games; 1 is the equal-chance baseline.',
    ),
}).openapi('PodPerformance')
const dashboard = z.object({
    podSize: z.object({
        overall: podPerformance,
        byPlayerCount: z.array(podPerformance.extend({ playerCount: z.number().int() })),
    }),
    turnOrder: z.object({
        wentFirst: winSummary,
        didNotGoFirst: winSummary,
        advantagePoints: z.number().nullable().describe(
            'Went-first win rate minus did-not-go-first win rate, in percentage points. Null unless both groups have games.',
        ),
        adjusted: z.object({
            wentFirstWinRate: z.number().nullable(),
            didNotGoFirstWinRate: z.number().nullable(),
            advantagePoints: z.number().nullable(),
            wentFirstGames: z.number().int().nonnegative(),
            didNotGoFirstGames: z.number().int().nonnegative(),
            playerCounts: z.array(z.number().int()),
        }).describe(
            'Both turn-order groups are standardized to the pooled pod-size distribution, using only player counts present in both groups. Rates and differences are null when no pod sizes overlap.',
        ),
    }),
    winStreaks: z.object({
        current: z.number().int().nonnegative().describe(
            'Consecutive wins from the newest game, or zero when the newest game is a loss.',
        ),
        best: z.number().int().nonnegative().describe(
            'Longest lifetime run of consecutive wins. Order: playedAt, createdAt, id descending, as in game history.',
        ),
    }),
    totals: z.object({
        games: z.number(),
        wins: z.number(),
        winRate: z.number(),
        averagePlayerCount: z.number(),
        favoriteDeck: z.string().nullable(),
        favoriteDeckId: z.string().nullable().describe('ID of the most played deck.'),
        favoriteDeckGames: z.number().int().nonnegative(),
    }),
    season,
    byDeck: z.array(performance),
    byMonth: z.array(
        z.object({ month: z.string(), games: z.number(), wins: z.number(), winRate: z.number() }),
    ),
    recentGames: z.array(game),
}).openapi('Dashboard')
const imported = z.object({ created: z.number(), updated: z.number() }).openapi('ImportResult')
const json = (schema: z.ZodType) => ({
    description: 'Success',
    content: { 'application/json': { schema } },
})
const errors = Object.fromEntries(
    [400, 404, 409, 413, 422, 500, 503].map((
        status,
    ) => [status, {
        ...json(error),
        description: 'Request failed; no partial CSV imports are saved.',
    }]),
)

export function registerApiDocumentation(app: OpenAPIHono<AppEnv>) {
    const read = (path: string, schema: z.ZodType, query?: z.ZodObject) =>
        app.openAPIRegistry.registerPath({
            method: 'get',
            path,
            request: query ? { query } : undefined,
            responses: { 200: json(schema), ...errors },
        })
    read('/api/health', z.object({ status: z.literal('ok') }))
    read('/api/cards/names', z.array(z.string()), cardSearchSchema)
    read('/api/dashboard', dashboard)
    read('/api/season', season)
    read(
        '/api/decks',
        z.array(deck),
        z.object({ includeInactive: z.enum(['true', 'false']).optional() }),
    )
    read('/api/decks/performance', z.array(performance))
    read('/api/games', z.array(game), gameFiltersSchema)
    read(
        '/api/games/page',
        z.object({ items: z.array(game), total: z.number(), limit: z.number(), offset: z.number() })
            .openapi('GamePage'),
        gameFiltersSchema,
    )
    for (
        const [resource, schema, result] of [['games', createGameSchema, game], [
            'decks',
            saveDeckSchema,
            deck,
        ]] as const
    ) {
        for (const method of ['post', 'patch'] as const) {
            app.openAPIRegistry.registerPath({
                method,
                path: `/api/${resource}${method === 'patch' ? '/{id}' : ''}`,
                request: {
                    params: method === 'patch' ? z.object({ id: z.string().min(1) }) : undefined,
                    body: { required: true, content: { 'application/json': { schema } } },
                },
                responses: { [method === 'post' ? 201 : 200]: json(result), ...errors },
            })
        }
        app.openAPIRegistry.registerPath({
            method: 'get',
            path: `/api/${resource}/export`,
            responses: {
                200: {
                    description: `Complete ${resource} CSV for the current owner.`,
                    content: { 'text/csv': { schema: z.string() } },
                },
                ...errors,
            },
        })
        app.openAPIRegistry.registerPath({
            method: 'post',
            path: `/api/${resource}/import`,
            description:
                'UTF-8 CSV with export headers. Existing IDs update records; blank IDs create new ones. Import decks before games. Maximum 10 MiB and 10,000 records. All rows are saved in one transaction.',
            request: { body: { required: true, content: { 'text/csv': { schema: z.string() } } } },
            responses: { 200: json(imported), ...errors },
        })
    }
    app.openAPIRegistry.registerPath({
        method: 'delete',
        path: '/api/games/{id}',
        request: { params: z.object({ id: z.string().min(1) }) },
        responses: { 204: { description: 'Game deleted' }, ...errors },
    })
    app.doc31('/api/openapi.json', {
        openapi: '3.1.0',
        info: {
            title: 'Commander Journal API',
            version: '0.2.0',
            description:
                'Single-user API scoped to LOCAL_USER_ID. Authentication and per-request owners are planned; no authentication scheme is currently enabled.',
        },
        servers: [{ url: '/' }],
    })
    app.get(
        '/api/docs',
        (context) =>
            context.html(
                `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Commander Journal API</title><link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.33.1/swagger-ui.css"></head><body><div id="swagger-ui"></div><script src="https://unpkg.com/swagger-ui-dist@5.33.1/swagger-ui-bundle.js"></script><script>SwaggerUIBundle({url:'/api/openapi.json',dom_id:'#swagger-ui'});</script></body></html>`,
            ),
    )
}
