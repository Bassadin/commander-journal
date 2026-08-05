import { migrate } from 'drizzle-orm/node-sqlite/migrator'
import { db } from './client.ts'

const migrationsFolder = new URL('../../drizzle', import.meta.url).pathname

migrate(db, { migrationsFolder })
console.log(`Applied database migrations from ${migrationsFolder}`)
