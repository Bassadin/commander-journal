import { createApp } from './app.ts'
import { runMigrations } from './db/client.ts'
import { seedSheetSnapshot } from './db/seed.ts'

const migrationsFolder = new URL('../drizzle', import.meta.url).pathname
runMigrations(migrationsFolder)

if ((Deno.env.get('SEED_SAMPLE_DATA') ?? 'true') === 'true') {
    seedSheetSnapshot()
}

const app = createApp()
const port = Number(Deno.env.get('PORT') ?? '8000')
console.log(`Commander Journal API listening on http://localhost:${port}`)
Deno.serve({ port, hostname: '0.0.0.0' }, app.fetch)
