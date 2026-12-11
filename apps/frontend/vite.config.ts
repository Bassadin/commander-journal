import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'
import vue from '@vitejs/plugin-vue'

/**
 * The version shown in the page footer. Release images pass the tag in VITE_APP_VERSION.
 * Otherwise use the nearest git tag, and where there is no .git (a local Docker build),
 * the version in the root package.json.
 */
function appVersion() {
    if (process.env.VITE_APP_VERSION) return process.env.VITE_APP_VERSION
    try {
        return execFileSync('git', ['describe', '--tags', '--always'], {
            cwd: import.meta.dirname,
            stdio: ['ignore', 'pipe', 'ignore'],
        })
            .toString()
            .trim()
    } catch {
        const root = path.resolve(import.meta.dirname, '../../package.json')
        return (JSON.parse(readFileSync(root, 'utf8')) as { version: string }).version
    }
}
// Vite exposes VITE_* variables from process.env as import.meta.env.
process.env.VITE_APP_VERSION = appVersion()

// https://vite.dev/config/
export default defineConfig({
    envDir: path.resolve(import.meta.dirname, '../..'),
    plugins: [
        vue(),
        tailwindcss(),
        // Installable app with an offline app shell. The service worker is only built for
        // production (`vite build`); the dev server does not register one.
        VitePWA({
            // A new build waits until the user reloads from the update notice (UpdateNotice.vue).
            registerType: 'prompt',
            // UpdateNotice.vue registers the worker through virtual:pwa-register/vue.
            injectRegister: false,
            // globPatterns below already precaches the icons in public/.
            includeManifestIcons: false,
            manifest: {
                id: '/',
                name: 'Commander Journal',
                short_name: 'Journal',
                description:
                    'Track Commander games, compare deck performance, and explore win rates and streaks.',
                start_url: '/',
                scope: '/',
                display: 'standalone',
                // Matches theme-color in index.html and the favicon tile.
                theme_color: '#0b2113',
                background_color: '#0b2113',
                icons: [
                    { src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
                    { src: '/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
                    {
                        src: '/maskable-icon-512x512.png',
                        sizes: '512x512',
                        type: 'image/png',
                        purpose: 'maskable',
                    },
                ],
                shortcuts: [
                    {
                        name: 'Log game',
                        url: '/?action=log-game',
                        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
                    },
                    {
                        name: 'Game history',
                        short_name: 'Games',
                        url: '/games',
                        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
                    },
                    {
                        name: 'Decks',
                        url: '/decks',
                        icons: [{ src: '/pwa-192x192.png', sizes: '192x192', type: 'image/png' }],
                    },
                ],
            },
            workbox: {
                // The app shell: the hashed JS and CSS bundles, index.html and the icons. The plugin
                // adds the manifest itself.
                globPatterns: ['**/*.{js,css,html,svg,png}'],
                // Client-side routes such as /games load the cached index.html offline.
                navigateFallback: '/index.html',
                navigateFallbackDenylist: [/^\/api(?:\/|$)/],
                // Stats and the game list must never be stale, and per-user auth will follow.
                // GET requests go straight to the network; other methods are not intercepted.
                // Workbox copies this function into sw.js as source text, so it can't use closures.
                runtimeCaching: [
                    {
                        urlPattern: ({ sameOrigin, url }) =>
                            sameOrigin &&
                            (url.pathname === '/api' || url.pathname.startsWith('/api/')),
                        handler: 'NetworkOnly',
                    },
                ],
                cleanupOutdatedCaches: true,
                // One self-contained sw.js instead of sw.js plus a workbox-<hash>.js chunk.
                inlineWorkboxRuntime: true,
            },
        }),
    ],
    resolve: {
        alias: {
            '@': path.resolve(import.meta.dirname, './src'),
        },
    },
    server: {
        host: '0.0.0.0',
        port: 5173,
        proxy: {
            '/api': process.env.VITE_API_PROXY_TARGET ?? 'http://localhost:8000',
        },
    },
})
