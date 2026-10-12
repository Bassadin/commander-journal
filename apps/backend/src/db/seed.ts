import { count, eq } from 'drizzle-orm'
import currentDecksSnapshot from '../../seed/current-decks-snapshot.json' with { type: 'json' }
import snapshot from '../../seed/google-sheet-snapshot.json' with { type: 'json' }
import { db } from './client.ts'
import { decks, games, type NewDeckRow, type NewGameRow, sampleImports } from './schema.ts'

interface SheetRecord {
    playedAt: string
    playerCount: number
    deck: string
    result: 'win' | 'loss'
    wentFirst: boolean
    commanderCasts: number | null
    notes: string | null
}

interface CurrentDeckRecord {
    name: string
    commander: string
    colors: string[]
    theme: string | null
    decklistUrl: string | null
}

function slugify(value: string): string {
    return value
        .normalize('NFKD')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
}

const records = snapshot.records as SheetRecord[]
const currentDecks = currentDecksSnapshot.decks as CurrentDeckRecord[]
const currentDeckByName = new Map(currentDecks.map((deck) => [deck.name, deck]))
const deckNames = [
    ...new Set([...records.map((record) => record.deck), ...currentDecks.map((deck) => deck.name)]),
].sort((a, b) => a.localeCompare(b))
const deckIds = new Map(
    deckNames.map((name, index) => [name, `deck-${slugify(name)}-${index + 1}`]),
)

const deckSeeds: NewDeckRow[] = deckNames.map((name) => ({
    id: deckIds.get(name)!,
    ownerId: 'local-user',
    name,
    commander: currentDeckByName.get(name)?.commander ?? null,
    colors: currentDeckByName.get(name)?.colors ?? [],
    theme: currentDeckByName.get(name)?.theme ?? null,
    commanderBracket: null,
    decklistUrl: currentDeckByName.get(name)?.decklistUrl ?? null,
    notes: null,
    active: currentDeckByName.has(name),
}))

const gameSeeds: NewGameRow[] = records.map((record, index) => ({
    id: `sheet-${String(index + 1).padStart(4, '0')}`,
    ownerId: 'local-user',
    playedAt: record.playedAt,
    playerCount: record.playerCount,
    deckId: deckIds.get(record.deck)!,
    result: record.result,
    wentFirst: record.wentFirst,
    commanderCasts: record.commanderCasts,
    notes: record.notes,
}))

export function seedSheetSnapshot(
    ownerId = Deno.env.get('LOCAL_USER_ID') ?? 'local-user',
): boolean {
    if (db.select().from(sampleImports).where(eq(sampleImports.ownerId, ownerId)).get()) {
        return false
    }
    const [{ value }] = db.select({ value: count() }).from(games).where(
        eq(games.ownerId, ownerId),
    ).all()
    if (value > 0) {
        db.insert(sampleImports).values({ ownerId }).onConflictDoNothing().run()
        return false
    }

    // Keep the original local-user IDs compatible with existing journals.
    const prefix = ownerId === 'local-user' ? '' : `${ownerId}:`
    const existingDecks = db.select({ name: decks.name, id: decks.id }).from(decks).where(
        eq(decks.ownerId, ownerId),
    ).all()
    const existingIds = new Map(existingDecks.map((deck) => [deck.name, deck.id]))
    const seededIds = new Map(deckSeeds.map((deck) => [
        deck.id,
        existingIds.get(deck.name) ?? `${prefix}${deck.id}`,
    ]))
    db.transaction((tx) => {
        tx.insert(sampleImports).values({ ownerId }).run()
        const missingDecks = deckSeeds.filter((deck) => !existingIds.has(deck.name)).map((
            deck,
        ) => ({
            ...deck,
            id: `${prefix}${deck.id}`,
            ownerId,
        }))
        if (missingDecks.length) tx.insert(decks).values(missingDecks).run()
        for (let offset = 0; offset < gameSeeds.length; offset += 75) {
            tx.insert(games).values(
                gameSeeds.slice(offset, offset + 75).map((game) => ({
                    ...game,
                    id: `${prefix}${game.id}`,
                    deckId: seededIds.get(game.deckId)!,
                    ownerId,
                })),
            ).run()
        }
    })
    return true
}

if (import.meta.main) {
    console.log(
        seedSheetSnapshot()
            ? `Imported ${gameSeeds.length} games, ${currentDecks.length} current decks, and historical deck references from the Google Sheet snapshots`
            : 'Database already contains games',
    )
}
