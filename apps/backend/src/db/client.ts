import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { drizzle } from 'drizzle-orm/node-sqlite'

export const databasePath = Deno.env.get('DATABASE_URL') ?? './data/commander-journal.sqlite'

if (databasePath !== ':memory:') {
    mkdirSync(dirname(databasePath), { recursive: true })
}

export const db = drizzle(databasePath)
export const sqlite = db.$client

sqlite.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;')
