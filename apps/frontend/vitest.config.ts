import path from 'node:path'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { configDefaults, defineConfig } from 'vitest/config'

export default defineConfig({
    // VitePWA only provides virtual:pwa-register/vue here, which is a no-op outside builds.
    plugins: [vue(), VitePWA({ injectRegister: false })],
    resolve: { alias: { '@': path.resolve(import.meta.dirname, './src') } },
    test: {
        environment: 'jsdom',
        exclude: [...configDefaults.exclude, 'e2e/**'],
        clearMocks: true,
        restoreMocks: true,
        coverage: {
            provider: 'v8',
            reporter: ['text', 'html', 'lcov'],
            include: [
                'src/lib/**/*.ts',
                'src/views/**/*.vue',
                'src/components/*.vue',
                'src/App.vue',
            ],
            exclude: ['src/**/*.test.ts', 'src/components/HelloWorld.vue'],
            thresholds: { lines: 80, statements: 80, functions: 80, branches: 75 },
        },
    },
})
