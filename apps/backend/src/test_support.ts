// deno-coverage-ignore-file
import type { CreateGameInput, SaveDeckInput } from '@commander-journal/shared'
import { migrationsFolder } from './db/paths.ts'

// Set the path before importing the database so tests never open a user's journal.
Deno.env.set('DATABASE_URL', ':memory:')
export const { db, sqlite, runMigrations } = await import('./db/client.ts')
runMigrations(migrationsFolder)

export function resetDatabase() {
    sqlite.exec('DELETE FROM games; DELETE FROM decks; DELETE FROM sample_imports;')
}

export const deckInput: SaveDeckInput = {
    name: 'Windgrace',
    commander: 'Lord Windgrace',
    colors: ['B', 'R', 'G'],
    theme: 'Lands matter',
    commanderBracket: 3,
    decklistUrl: 'https://example.com/decks/windgrace',
    notes: null,
    active: true,
}

export function gameInput(
    deckId: string,
    overrides: Partial<CreateGameInput> = {},
): CreateGameInput {
    return {
        playedAt: '2026-08-05',
        playerCount: 4,
        deckId,
        result: 'win',
        wentFirst: false,
        commanderCasts: 1,
        notes: null,
        ...overrides,
    }
}
