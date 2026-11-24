import { deepStrictEqual, equal, throws } from 'node:assert/strict'
import { cpSync } from 'node:fs'
import { drizzle } from 'drizzle-orm/node-sqlite'
import { migrate } from 'drizzle-orm/node-sqlite/migrator'
import { migrationsFolder } from './paths.ts'

const ownerForeignKeyMigration = '20261124124954_games_deck_owner_fk'

// Copies every migration that ran before the composite owner foreign key, so a
// database can be put into the state that existed before it.
function migrationsBefore(name: string, target: string) {
    Deno.mkdirSync(target)
    for (const entry of Deno.readDirSync(migrationsFolder)) {
        if (entry.isDirectory && entry.name < name) {
            cpSync(`${migrationsFolder}/${entry.name}`, `${target}/${entry.name}`, {
                recursive: true,
            })
        }
    }
}

Deno.test('the owner foreign key migration refuses games that point at another owner’s deck', () => {
    const directory = Deno.makeTempDirSync({ prefix: 'commander-journal-migration-test-' })
    const db = drizzle(`${directory}/journal.sqlite`)
    const sqlite = db.$client
    // Mirror runMigrations() in client.ts, which cannot be imported here because it
    // opens the database named by DATABASE_URL as a side effect.
    const runMigrations = (folder: string) => {
        sqlite.exec('PRAGMA foreign_keys = OFF')
        try {
            migrate(db, { migrationsFolder: folder })
        } finally {
            sqlite.exec('PRAGMA foreign_keys = ON')
        }
    }
    try {
        const earlierMigrations = `${directory}/earlier-migrations`
        migrationsBefore(ownerForeignKeyMigration, earlierMigrations)
        runMigrations(earlierMigrations)

        sqlite.exec(`
            INSERT INTO decks (id, owner_id, name, colors) VALUES ('alice-deck', 'alice', 'Alice', '["G"]');
            INSERT INTO games (id, owner_id, played_at, player_count, deck_id, result)
                VALUES ('alice-game', 'alice', '2026-08-05', 4, 'alice-deck', 'win'),
                       ('bob-game', 'bob', '2026-08-06', 4, 'alice-deck', 'loss');
        `)
        const gamesBefore = sqlite.prepare('SELECT * FROM games ORDER BY id').all()

        // Drizzle wraps the SQLite error; the guard's CHECK failure is the cause.
        throws(
            () => runMigrations(migrationsFolder),
            (error: Error) =>
                error.message.includes('__games_deck_owner_guard') &&
                error.cause instanceof Error &&
                error.cause.message.includes('CHECK constraint failed'),
        )
        // The failed migration is rolled back as a whole.
        deepStrictEqual(sqlite.prepare('SELECT * FROM games ORDER BY id').all(), gamesBefore)
        deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_list(games)').all().length, 1)
        equal(
            sqlite.prepare(
                "SELECT COUNT(*) AS count FROM sqlite_master WHERE name = 'decks_owner_id_unique'",
            )
                .get()?.count,
            0,
        )

        sqlite.exec("DELETE FROM games WHERE id = 'bob-game'")
        runMigrations(migrationsFolder)
        deepStrictEqual(
            sqlite.prepare('SELECT * FROM games ORDER BY id').all(),
            gamesBefore.slice(0, 1),
        )
        deepStrictEqual(
            sqlite.prepare('PRAGMA foreign_key_list(games)').all().map((key) => [key.from, key.to]),
            [['owner_id', 'owner_id'], ['deck_id', 'id']],
        )
        deepStrictEqual(sqlite.prepare('PRAGMA foreign_key_check').all(), [])
    } finally {
        sqlite.close()
        Deno.removeSync(directory, { recursive: true })
    }
})
