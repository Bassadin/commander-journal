import type { CreateGameInput, ImportResult, SaveDeckInput } from '@commander-journal/shared'
import { and, eq } from 'drizzle-orm'
import { HTTPException } from 'hono/http-exception'
import { db } from './db/client.ts'
import { decks, games } from './db/schema.ts'
import { listDecks, listGames } from './db/repository.ts'
import { createGameSchema, saveDeckSchema } from './validation.ts'

export const deckColumns = [
    'id',
    'name',
    'commander',
    'colors',
    'theme',
    'commanderBracket',
    'active',
    'decklistUrl',
    'notes',
]
export const gameColumns = [
    'id',
    'playedAt',
    'playerCount',
    'deckName',
    'result',
    'wentFirst',
    'commanderCasts',
    'notes',
]

function csvError(message: string, issues: Record<string, string> = {}): never {
    throw new HTTPException(422, {
        message,
        res: Response.json({ error: message, issues }, { status: 422 }),
    })
}

export function parseCsv(text: string): string[][] {
    text = text.replace(/^\uFEFF/, '')
    const rows: string[][] = []
    let row: string[] = [], value = '', quoted = false, closed = false
    for (let index = 0; index < text.length; index++) {
        const char = text[index]
        if (quoted) {
            if (char === '"' && text[index + 1] === '"') {
                value += '"'
                index++
            } else if (char === '"') {
                quoted = false
                closed = true
            } else value += char
        } else if (char === '"') {
            if (value || closed) csvError('Unexpected quote in CSV.')
            quoted = true
        } else if (char === ',' || char === '\n' || char === '\r') {
            row.push(value)
            value = ''
            closed = false
            if (char !== ',') {
                if (row.some((field) => field !== '')) rows.push(row)
                row = []
                if (char === '\r' && text[index + 1] === '\n') index++
            }
        } else {
            if (closed) csvError('Unexpected text after a quoted CSV field.')
            value += char
        }
    }
    if (quoted) csvError('Unclosed quoted CSV field.')
    row.push(value)
    if (row.some((field) => field !== '')) rows.push(row)
    return rows
}

function records(text: string, columns: string[]) {
    const [header, ...rows] = parseCsv(text)
    if (
        !header || header.length !== columns.length || new Set(header).size !== columns.length ||
        columns.some((column) => !header.includes(column))
    ) {
        csvError(`CSV headers must contain: ${columns.join(', ')}.`)
    }
    if (!rows.length || rows.length > 10000) {
        csvError('Import between 1 and 10,000 records per file.')
    }
    return rows.map((row, index) => {
        if (row.length !== header.length) {
            csvError(`Record ${index + 1} has the wrong number of fields.`)
        }
        return Object.fromEntries(header.map((column, position) => [column, row[position]]))
    })
}

export function encodeCsv(columns: string[], rows: Record<string, unknown>[]): string {
    const cell = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`
    return [
        columns.join(','),
        ...rows.map((row) => columns.map((column) => cell(row[column])).join(',')),
    ].join('\r\n') + '\r\n'
}

export function exportDecks(ownerId: string): string {
    return encodeCsv(
        deckColumns,
        listDecks(ownerId, false).map((deck) => ({ ...deck, colors: deck.colors.join('|') })),
    )
}

export function exportGames(ownerId: string): string {
    // SQLite's maximum LIMIT bypasses the API's page size cap for complete exports.
    return encodeCsv(
        gameColumns,
        listGames(ownerId, { limit: 2147483647 }).map((game) => ({
            ...game,
            deckName: game.deck.name,
        })),
    )
}

function optional(value: string) {
    return value === '' ? null : value
}
function number(value: string) {
    return value.trim() === '' ? NaN : Number(value)
}
function boolean(value: string): boolean | string {
    return value === 'true' ? true : value === 'false' ? false : value
}

function validate<T>(
    result: { success: true; data: T } | {
        success: false
        error: { issues: { path: PropertyKey[]; message: string }[] }
    },
    index: number,
): T {
    if (!result.success) {
        csvError(
            `Please check CSV record ${index + 1}.`,
            Object.fromEntries(
                result.error.issues.map((
                    issue,
                ) => [`record${index + 1}.${issue.path.join('.')}`, issue.message]),
            ),
        )
    }
    return result.data
}

function unique(values: string[], label: string) {
    const present = values.filter(Boolean)
    if (new Set(present).size !== present.length) csvError(`Duplicate ${label} in CSV.`)
}

function ownedIds(table: typeof games | typeof decks, ownerId: string, ids: string[]) {
    for (const id of ids.filter(Boolean)) {
        if (id.length > 160) csvError('Record IDs must not exceed 160 characters.')
        const record = db.select({ ownerId: table.ownerId }).from(table).where(eq(table.id, id))
            .get()
        if (record && record.ownerId !== ownerId) {
            csvError('An imported record ID is unavailable in this journal.')
        }
    }
}

export function importDecks(ownerId: string, text: string): ImportResult {
    const rows = records(text, deckColumns)
    unique(rows.map((row) => row.id), 'deck IDs')
    const parsed = rows.map((row, index) => ({
        id: row.id,
        input: validate<SaveDeckInput>(
            saveDeckSchema.safeParse({
                name: row.name,
                commander: optional(row.commander),
                colors: row.colors ? row.colors.split('|') : [],
                theme: optional(row.theme),
                commanderBracket: row.commanderBracket === '' ? null : number(row.commanderBracket),
                active: boolean(row.active),
                decklistUrl: optional(row.decklistUrl),
                notes: optional(row.notes),
            }),
            index,
        ),
    }))
    unique(parsed.map((row) => row.input.name), 'deck names')
    ownedIds(decks, ownerId, rows.map((row) => row.id))
    return db.transaction((tx) => {
        const result = { created: 0, updated: 0 }
        for (const { id, input } of parsed) {
            const existing = id
                ? tx.select().from(decks).where(and(eq(decks.id, id), eq(decks.ownerId, ownerId)))
                    .get()
                : undefined
            const byName = tx.select().from(decks).where(
                and(eq(decks.name, input.name), eq(decks.ownerId, ownerId)),
            ).get()
            if (existing && byName && existing.id !== byName.id) {
                csvError('A deck name conflicts with another deck in this journal.')
            }
            const target = existing ?? byName
            if (target) {
                tx.update(decks).set(input).where(eq(decks.id, target.id)).run()
                result.updated++
            } else {
                tx.insert(decks).values({ ...input, ownerId, id: id || crypto.randomUUID() }).run()
                result.created++
            }
        }
        return result
    })
}

export function importGames(ownerId: string, text: string): ImportResult {
    const rows = records(text, gameColumns)
    unique(rows.map((row) => row.id), 'game IDs')
    const ownedDecks = new Map(listDecks(ownerId, false).map((deck) => [deck.name, deck.id]))
    const parsed = rows.map((row, index) => {
        const deckId = ownedDecks.get(row.deckName)
        if (!deckId) {
            csvError(
                `Unknown deck in CSV record ${index + 1}: ${row.deckName}. Import decks first.`,
            )
        }
        return {
            id: row.id,
            input: validate<CreateGameInput>(
                createGameSchema.safeParse({
                    playedAt: row.playedAt,
                    playerCount: number(row.playerCount),
                    deckId,
                    result: row.result,
                    wentFirst: boolean(row.wentFirst),
                    commanderCasts: row.commanderCasts === '' ? null : number(row.commanderCasts),
                    notes: optional(row.notes),
                }),
                index,
            ),
        }
    })
    ownedIds(games, ownerId, rows.map((row) => row.id))
    return db.transaction((tx) => {
        const result = { created: 0, updated: 0 }
        for (const { id, input } of parsed) {
            const existing = id
                ? tx.select({ id: games.id }).from(games).where(
                    and(eq(games.id, id), eq(games.ownerId, ownerId)),
                ).get()
                : undefined
            if (existing) {
                tx.update(games).set(input).where(eq(games.id, existing.id)).run()
                result.updated++
            } else {
                tx.insert(games).values({ ...input, ownerId, id: id || crypto.randomUUID() }).run()
                result.created++
            }
        }
        return result
    })
}
