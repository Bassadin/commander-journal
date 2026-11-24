import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { defineConfig, devices } from '@playwright/test'

const apiUrl = 'http://localhost:18000'
const webUrl = 'http://localhost:15174'
// The service worker and manifest only exist in a production build, served by vite preview.
const previewUrl = 'http://localhost:15175'
// Workers reload this file, so the throwaway journal is only created once per run.
process.env.E2E_DATA_DIR ??= mkdtempSync(join(tmpdir(), 'commander-journal-e2e-'))

export default defineConfig({
    testDir: './e2e',
    forbidOnly: Boolean(process.env.CI),
    reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
    // Every test shares one journal, and dashboard totals span all of its games.
    workers: 1,
    use: {
        trace: 'retain-on-failure',
        ...devices['Desktop Chrome'],
        // CI installs Playwright's Chromium; locally use the installed Chrome.
        channel: process.env.CI ? undefined : 'chrome',
    },
    projects: [
        { name: 'app', testIgnore: 'pwa.spec.ts', use: { baseURL: webUrl } },
        {
            name: 'pwa',
            testMatch: 'pwa.spec.ts',
            use: {
                baseURL: previewUrl,
                // In CI, use the full Chromium build ("new headless") instead of the default
                // chromium-headless-shell, which has no installability checks: it reports no
                // errors even for a page without a manifest.
                channel: process.env.CI ? 'chromium' : 'chrome',
            },
        },
    ],
    webServer: [
        {
            command: 'deno run --allow-net --allow-env --allow-read --allow-write src/main.ts',
            cwd: '../backend',
            url: `${apiUrl}/api/health`,
            reuseExistingServer: false,
            env: {
                DATABASE_URL: join(process.env.E2E_DATA_DIR, 'journal.sqlite'),
                PORT: '18000',
                SEED_SAMPLE_DATA: 'false',
                CORS_ORIGIN: webUrl,
                LOCAL_USER_ID: 'e2e-user',
            },
        },
        {
            command: 'pnpm exec vite --port 15174 --strictPort',
            url: webUrl,
            reuseExistingServer: false,
            env: { VITE_API_PROXY_TARGET: apiUrl },
        },
        {
            // vite preview reuses the dev server's /api proxy.
            command: 'pnpm exec vite build && pnpm exec vite preview --port 15175 --strictPort',
            url: previewUrl,
            reuseExistingServer: false,
            timeout: 120_000,
            env: { VITE_API_PROXY_TARGET: apiUrl },
        },
    ],
})
