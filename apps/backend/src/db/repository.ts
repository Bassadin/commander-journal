import type {
    CreateGameInput,
    Dashboard,
    Deck,
    DeckPerformance,
    Game,
    GameFilters,
    GamePage,
    MonthlyPerformance,
    SaveDeckInput,
    TurnOrderPerformance,
    WinStreaks,
    WinSummary,
} from '@commander-journal/shared'
import { and, asc, count, desc, eq, gte, lte } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import { db, sqlite } from './client.ts'
import { decks, games } from './schema.ts'

export function listDecks(ownerId: string, activeOnly = true): Deck[] {
    const query = db.select().from(decks)
    const rows = activeOnly
        ? query
            .where(and(eq(decks.ownerId, ownerId), eq(decks.active, true)))
            .orderBy(asc(decks.name))
            .all()
        : query
            .where(eq(decks.ownerId, ownerId))
            .orderBy(desc(decks.active), asc(decks.name))
            .all()
    return rows.map((deck) => ({
        id: deck.id,
        name: deck.name,
        commander: deck.commander,
        colors: deck.colors,
        theme: deck.theme,
        commanderBracket: deck.commanderBracket as Deck['commanderBracket'],
        active: deck.active,
        decklistUrl: deck.decklistUrl,
        notes: deck.notes,
    }))
}

export function createDeck(ownerId: string, input: SaveDeckInput): Deck {
    assertUniqueDeckName(ownerId, input.name)
    const id = crypto.randomUUID()
    db.insert(decks).values({ id, ownerId, ...input }).run()
    return listDecks(ownerId, false).find((deck) => deck.id === id)!
}

export function updateDeck(ownerId: string, id: string, input: SaveDeckInput): Deck | null {
    const existing = db.select().from(decks).where(
        and(eq(decks.id, id), eq(decks.ownerId, ownerId)),
    ).get()
    if (!existing) return null
    assertUniqueDeckName(ownerId, input.name, id)
    const result = db.update(decks).set(input).where(
        and(eq(decks.id, id), eq(decks.ownerId, ownerId)),
    ).run()
    if (result.changes === 0) return null
    return listDecks(ownerId, false).find((deck) => deck.id === id) ?? null
}

function assertUniqueDeckName(ownerId: string, name: string, exceptId?: string) {
    const existing = db.select({ id: decks.id }).from(decks).where(
        and(eq(decks.ownerId, ownerId), eq(decks.name, name)),
    ).get()
    if (existing && existing.id !== exceptId) {
        const message = 'A deck with this name already exists.'
        throw new HTTPException(409, {
            message,
            res: Response.json({ error: message, issues: { name: message } }, { status: 409 }),
        })
    }
}

export function listGames(ownerId: string, filters: GameFilters = {}): Game[] {
    return queryGames(ownerId, filters)
}

function queryGames(ownerId: string, filters: GameFilters = {}, id?: string): Game[] {
    const conditions = gameConditions(ownerId, filters)
    if (id) conditions.push(eq(games.id, id))

    return db
        .select({
            id: games.id,
            playedAt: games.playedAt,
            playerCount: games.playerCount,
            result: games.result,
            wentFirst: games.wentFirst,
            commanderCasts: games.commanderCasts,
            notes: games.notes,
            deckId: decks.id,
            deckName: decks.name,
            commander: decks.commander,
            colors: decks.colors,
        })
        .from(games)
        .innerJoin(decks, and(eq(games.deckId, decks.id), eq(decks.ownerId, ownerId)))
        .where(and(...conditions))
        .orderBy(desc(games.playedAt), desc(games.createdAt), desc(games.id))
        .limit(filters.limit ?? 10)
        .offset(filters.offset ?? 0)
        .all()
        .map((row) => ({
            id: row.id,
            playedAt: row.playedAt,
            playerCount: row.playerCount,
            result: row.result,
            wentFirst: row.wentFirst,
            commanderCasts: row.commanderCasts,
            notes: row.notes,
            deck: {
                id: row.deckId,
                name: row.deckName,
                commander: row.commander,
                colors: row.colors,
            },
        }))
}

function gameConditions(ownerId: string, filters: GameFilters) {
    const conditions = [eq(games.ownerId, ownerId), eq(decks.ownerId, ownerId)]
    if (filters.deckId) conditions.push(eq(games.deckId, filters.deckId))
    if (filters.result) conditions.push(eq(games.result, filters.result))
    if (filters.from) conditions.push(gte(games.playedAt, filters.from))
    if (filters.to) conditions.push(lte(games.playedAt, filters.to))
    return conditions
}

export function pageGames(ownerId: string, filters: GameFilters = {}): GamePage {
    const { total } = db.select({ total: count() }).from(games)
        .innerJoin(decks, eq(games.deckId, decks.id)).where(
            and(...gameConditions(ownerId, filters)),
        ).get()!
    return {
        items: listGames(ownerId, filters),
        total,
        limit: filters.limit ?? 10,
        offset: filters.offset ?? 0,
    }
}

function assertOwnedDeck(ownerId: string, deckId: string) {
    const deck = db.select({ id: decks.id }).from(decks).where(
        and(eq(decks.id, deckId), eq(decks.ownerId, ownerId)),
    ).get()
    if (!deck) {
        throw new HTTPException(422, {
            message: 'Please choose one of your decks.',
            res: Response.json({
                error: 'Please choose one of your decks.',
                issues: { deckId: 'Choose a deck from your journal.' },
            }, { status: 422 }),
        })
    }
}

export function createGame(ownerId: string, input: CreateGameInput): Game {
    assertOwnedDeck(ownerId, input.deckId)
    const id = crypto.randomUUID()
    db.insert(games).values({ id, ownerId, ...input }).run()
    const [created] = queryGames(ownerId, { limit: 1 }, id)
    if (!created) throw new Error('The game was inserted but could not be read back')
    return created
}

export function updateGame(ownerId: string, id: string, input: CreateGameInput): Game | null {
    const existing = db.select({ id: games.id }).from(games).where(
        and(eq(games.id, id), eq(games.ownerId, ownerId)),
    ).get()
    if (!existing) return null
    assertOwnedDeck(ownerId, input.deckId)
    db.update(games).set(input).where(and(eq(games.id, id), eq(games.ownerId, ownerId))).run()
    return queryGames(ownerId, { limit: 1 }, id)[0] ?? null
}

export function deleteGame(ownerId: string, id: string): boolean {
    return db.delete(games).where(and(eq(games.id, id), eq(games.ownerId, ownerId))).run().changes >
        0
}

export function deckPerformance(ownerId: string): DeckPerformance[] {
    return sqlite.prepare(`
        SELECT d.id, d.name, d.colors, d.active, COUNT(g.id) AS games,
          COALESCE(SUM(g.result = 'win'), 0) AS wins,
          COALESCE(ROUND(100.0 * SUM(g.result = 'win') / NULLIF(COUNT(g.id), 0), 1), 0) AS winRate
        FROM decks d LEFT JOIN games g ON g.deck_id = d.id AND g.owner_id = d.owner_id
        WHERE d.owner_id = ? GROUP BY d.id ORDER BY games DESC, d.name
    `).all(ownerId).map((row) => ({
        ...row,
        colors: JSON.parse(String(row.colors)),
        active: Boolean(row.active),
    })) as unknown as DeckPerformance[]
}

interface TotalsRow {
    games: number
    wins: number
    winRate: number
    averagePlayerCount: number
    favoriteDeck: string | null
    favoriteDeckGames: number
}

function turnOrderPerformance(ownerId: string): TurnOrderPerformance {
    const rows = sqlite.prepare(`
        SELECT went_first AS wentFirst, COUNT(*) AS games,
            SUM(result = 'win') AS wins,
            ROUND(100.0 * SUM(result = 'win') / COUNT(*), 1) AS winRate
        FROM games WHERE owner_id = ? GROUP BY went_first
    `).all(ownerId) as unknown as (WinSummary & { wentFirst: number })[]
    const summary = (first: number): WinSummary => {
        const row = rows.find((row) => row.wentFirst === first)
        return row
            ? { games: row.games, wins: row.wins, winRate: row.winRate }
            : { games: 0, wins: 0, winRate: null }
    }
    const wentFirst = summary(1), didNotGoFirst = summary(0)
    return {
        wentFirst,
        didNotGoFirst,
        advantagePoints: wentFirst.winRate === null || didNotGoFirst.winRate === null
            ? null
            : Math.round(
                1000 *
                    (wentFirst.wins / wentFirst.games - didNotGoFirst.wins / didNotGoFirst.games),
            ) / 10,
    }
}

function winStreaks(ownerId: string): WinStreaks {
    // Each loss starts a new group when reading newest first. Group zero is
    // the current winning run; all other groups are historical winning runs.
    // Use the same ordering as history and no pagination limit.
    const row = sqlite.prepare(`
        WITH ordered AS (
            SELECT result, SUM(result = 'loss') OVER (
                ORDER BY played_at DESC, created_at DESC, id DESC
                ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
            ) AS loss_group
            FROM games WHERE owner_id = ?
        ), runs AS (
            SELECT loss_group, COUNT(*) AS wins FROM ordered
            WHERE result = 'win' GROUP BY loss_group
        )
        SELECT COALESCE((SELECT wins FROM runs WHERE loss_group = 0), 0) AS current,
            COALESCE((SELECT MAX(wins) FROM runs), 0) AS best
    `).get(ownerId) as unknown as WinStreaks
    return { current: row.current, best: row.best }
}

export function getDashboard(ownerId: string, now = new Date()): Dashboard {
    const totals = sqlite.prepare(`
    SELECT
      COUNT(*) AS games,
      COALESCE(SUM(result = 'win'), 0) AS wins,
      COALESCE(ROUND(100.0 * SUM(result = 'win') / NULLIF(COUNT(*), 0), 1), 0) AS winRate,
      COALESCE(ROUND(AVG(player_count), 1), 0) AS averagePlayerCount,
      (SELECT d.name FROM games g JOIN decks d ON d.id = g.deck_id
       WHERE g.owner_id = ? AND d.owner_id = g.owner_id
       GROUP BY g.deck_id ORDER BY COUNT(*) DESC, d.name LIMIT 1) AS favoriteDeck,
      COALESCE((SELECT COUNT(*) FROM games g JOIN decks d ON d.id = g.deck_id
       WHERE g.owner_id = ? AND d.owner_id = g.owner_id
       GROUP BY g.deck_id ORDER BY COUNT(*) DESC, d.name LIMIT 1), 0) AS favoriteDeckGames
    FROM games WHERE owner_id = ?
  `).get(ownerId, ownerId, ownerId) as unknown as TotalsRow

    const byDeck = deckPerformance(ownerId)
    const year = now.getUTCFullYear()
    const months = Array.from(
        { length: 7 },
        (_, index) =>
            new Date(Date.UTC(year, now.getUTCMonth() - 6 + index, 1)).toISOString().slice(0, 7),
    )
    const rows = sqlite.prepare(`
    SELECT substr(played_at, 1, 7) AS month, COUNT(*) AS games,
      SUM(result = 'win') AS wins,
      ROUND(100.0 * SUM(result = 'win') / COUNT(*), 1) AS winRate
    FROM games WHERE owner_id = ? AND played_at >= ? AND played_at < ? GROUP BY month
  `).all(
            ownerId,
            `${months[0]}-01`,
            new Date(Date.UTC(year, now.getUTCMonth() + 1, 1)).toISOString().slice(0, 10),
        ) as unknown as MonthlyPerformance[]
    const byMonth = months.map((month) =>
        rows.find((row) => row.month === month) ?? { month, games: 0, wins: 0, winRate: 0 }
    )
    const seasonTotals = sqlite.prepare(
        `SELECT COUNT(*) AS games, COALESCE(SUM(result = 'win'), 0) AS wins,
        COALESCE(ROUND(100.0 * SUM(result = 'win') / NULLIF(COUNT(*), 0), 1), 0) AS winRate
        FROM games WHERE owner_id = ? AND played_at >= ? AND played_at < ?`,
    ).get(ownerId, `${year}-01-01`, `${year + 1}-01-01`) as unknown as Pick<
        Dashboard['season'],
        'games' | 'wins' | 'winRate'
    >

    return {
        turnOrder: turnOrderPerformance(ownerId),
        winStreaks: winStreaks(ownerId),
        totals,
        byDeck,
        byMonth,
        season: { year, ...seasonTotals },
        recentGames: listGames(ownerId, { limit: 6 }),
    }
}
