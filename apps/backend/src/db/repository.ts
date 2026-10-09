import type {
    CreateGameInput,
    Dashboard,
    Deck,
    DeckPerformance,
    Game,
    GameFilters,
    MonthlyPerformance,
    SaveDeckInput,
} from '@commander-journal/shared'
import { and, asc, desc, eq, gte, lte } from 'drizzle-orm'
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
        throw new HTTPException(409, { message: 'A deck with this name already exists.' })
    }
}

export function listGames(ownerId: string, filters: GameFilters = {}): Game[] {
    return queryGames(ownerId, filters)
}

function queryGames(ownerId: string, filters: GameFilters = {}, id?: string): Game[] {
    const conditions = [eq(games.ownerId, ownerId)]
    if (id) conditions.push(eq(games.id, id))
    if (filters.deckId) conditions.push(eq(games.deckId, filters.deckId))
    if (filters.result) conditions.push(eq(games.result, filters.result))
    if (filters.from) conditions.push(gte(games.playedAt, filters.from))
    if (filters.to) conditions.push(lte(games.playedAt, filters.to))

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
        .orderBy(desc(games.playedAt), desc(games.createdAt))
        .limit(filters.limit ?? 10)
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

export function createGame(ownerId: string, input: CreateGameInput): Game {
    const deck = db.select({ id: decks.id }).from(decks).where(
        and(eq(decks.id, input.deckId), eq(decks.ownerId, ownerId)),
    ).get()
    if (!deck) throw new HTTPException(422, { message: 'Please choose one of your decks.' })
    const id = crypto.randomUUID()
    db.insert(games).values({ id, ownerId, ...input }).run()
    const [created] = queryGames(ownerId, { limit: 1 }, id)
    if (!created) throw new Error('The game was inserted but could not be read back')
    return created
}

interface TotalsRow {
    games: number
    wins: number
    winRate: number
    averagePlayerCount: number
    favoriteDeck: string | null
}

export function getDashboard(ownerId: string): Dashboard {
    const totals = sqlite.prepare(`
    SELECT
      COUNT(*) AS games,
      COALESCE(SUM(result = 'win'), 0) AS wins,
      COALESCE(ROUND(100.0 * SUM(result = 'win') / NULLIF(COUNT(*), 0), 1), 0) AS winRate,
      COALESCE(ROUND(AVG(player_count), 1), 0) AS averagePlayerCount,
      (SELECT d.name FROM games g JOIN decks d ON d.id = g.deck_id
       WHERE g.owner_id = ? AND d.owner_id = g.owner_id
       GROUP BY g.deck_id ORDER BY COUNT(*) DESC, d.name LIMIT 1) AS favoriteDeck
    FROM games WHERE owner_id = ?
  `).get(ownerId, ownerId) as unknown as TotalsRow

    const byDeck = sqlite.prepare(`
    SELECT d.id, d.name, d.colors, COUNT(g.id) AS games,
      COALESCE(SUM(g.result = 'win'), 0) AS wins,
      COALESCE(ROUND(100.0 * SUM(g.result = 'win') / NULLIF(COUNT(g.id), 0), 1), 0) AS winRate
    FROM decks d LEFT JOIN games g ON g.deck_id = d.id AND g.owner_id = d.owner_id
    WHERE d.owner_id = ? AND d.active = 1 GROUP BY d.id ORDER BY games DESC, d.name
  `).all(ownerId).map((row) => {
        const value = row as Record<string, unknown>
        return { ...value, colors: JSON.parse(String(value.colors)) } as unknown as DeckPerformance
    })

    const byMonth = sqlite.prepare(`
    SELECT substr(played_at, 1, 7) AS month, COUNT(*) AS games,
      SUM(result = 'win') AS wins,
      ROUND(100.0 * SUM(result = 'win') / COUNT(*), 1) AS winRate
    FROM games WHERE owner_id = ? GROUP BY month ORDER BY month DESC LIMIT 7
  `).all(ownerId).reverse() as unknown as MonthlyPerformance[]

    return { totals, byDeck, byMonth, recentGames: listGames(ownerId, { limit: 6 }) }
}
