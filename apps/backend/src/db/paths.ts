import { fileURLToPath } from 'node:url'

// fileURLToPath (unlike URL#pathname) yields a native path on every platform,
// e.g. C:\... on Windows instead of /C:/...
export const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url))
