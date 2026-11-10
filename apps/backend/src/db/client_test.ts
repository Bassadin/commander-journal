import { deepStrictEqual, equal, throws } from 'node:assert/strict'
import { cpSync } from 'node:fs'
import { getTableConfig } from 'drizzle-orm/sqlite-core'
import { migrationsFolder } from './paths.ts'
import { decks, games } from './schema.ts'

const directory = Deno.makeTempDirSync({ prefix: 'commander-journal-test-' })
Deno.env.set('DATABASE_URL', `${directory}/nested/journal.sqlite`)
const { sqlite, runMigrations } = await import('./client.ts')

Deno.test('file-backed databases create their directory and keep migrations safe', () => {
    try {
        const folder = migrationsFolder
        const legacyFolder = `${directory}/legacy-migrations`
        Deno.mkdirSync(legacyFolder)
        for (const entry of Deno.readDirSync(folder)) {
            if (entry.isDirectory && entry.name.startsWith('20260805')) {
                cpSync(`${folder}/${entry.name}`, `${legacyFolder}/${entry.name}`, {
                    recursive: true,
                })
            }
        }
        runMigrations(legacyFolder)
        sqlite.prepare(
            'INSERT INTO decks (id, owner_id, name, commander, colors, theme, commander_bracket, decklist_url, notes, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        )
            .run(
                'legacy-deck',
                'alice',
                'Legacy',
                'Commander',
                '["G"]',
                'Lands',
                3,
                'https://example.com',
                'Keep me',
                0,
            )
        sqlite.prepare(
            'INSERT INTO games (id, owner_id, played_at, player_count, deck_id, result) VALUES (?, ?, ?, ?, ?, ?)',
        )
            .run('legacy-game', 'alice', '2026-08-05', 4, 'legacy-deck', 'win')
        const before = sqlite.prepare('SELECT * FROM decks').get()
        runMigrations(folder)
        deepStrictEqual(sqlite.prepare('SELECT * FROM decks').get(), before)
        equal(sqlite.prepare('SELECT COUNT(*) AS count FROM games').get()?.count, 1)
        throws(() => sqlite.prepare("DELETE FROM decks WHERE id = 'legacy-deck'").run())
        equal(Deno.statSync(`${directory}/nested/journal.sqlite`).isFile, true)
        equal(sqlite.prepare('PRAGMA journal_mode').get()?.journal_mode, 'wal')
        equal(sqlite.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1)
        throws(() => runMigrations(`${directory}/missing-migrations`))
        equal(sqlite.prepare('PRAGMA foreign_keys').get()?.foreign_keys, 1)
        deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
        // Drizzle evaluates index/check callbacks when reading the table configuration.
        equal(getTableConfig(decks).checks.length, 1)
        equal(getTableConfig(games).checks.length, 2)
        throws(() =>
            sqlite.prepare(
                "INSERT INTO decks (id, name, colors, commander_bracket) VALUES ('bad', 'Bad', '[]', 6)",
            ).run()
        )
    } finally {
        sqlite.close()
        Deno.removeSync(directory, { recursive: true })
    }
})
