import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { drizzle } from 'drizzle-orm/node-sqlite'
import { migrate } from 'drizzle-orm/node-sqlite/migrator'

export const databasePath = Deno.env.get('DATABASE_URL') ?? './data/commander-journal.sqlite'

if (databasePath !== ':memory:') {
    mkdirSync(dirname(databasePath), { recursive: true })
}

export const db = drizzle(databasePath)
export const sqlite = db.$client

sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')

export function runMigrations(migrationsFolder: string) {
    // drizzle's migrator runs all pending migrations inside one transaction, and
    // PRAGMA foreign_keys is a no-op once a transaction is open, so it must be
    // toggled off before migrate() starts for table-rebuild migrations to work.
    sqlite.exec('PRAGMA foreign_keys = OFF')
    try {
        migrate(db, { migrationsFolder })
    } finally {
        sqlite.exec('PRAGMA foreign_keys = ON')
    }
}
