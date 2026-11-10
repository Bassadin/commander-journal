import { runMigrations } from './client.ts'
import { migrationsFolder } from './paths.ts'

runMigrations(migrationsFolder)
console.log(`Applied database migrations from ${migrationsFolder}`)
