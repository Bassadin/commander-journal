import { runMigrations } from './client.ts'

const migrationsFolder = new URL('../../drizzle', import.meta.url).pathname

runMigrations(migrationsFolder)
console.log(`Applied database migrations from ${migrationsFolder}`)
