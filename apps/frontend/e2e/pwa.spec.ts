// The page.evaluate callbacks run in the browser and use DOM APIs such as navigator.serviceWorker.
/// <reference lib="dom" />
import { expect, type Page, test } from '@playwright/test'

// Runs against `vite build` + `vite preview` (the "pwa" project in playwright.config.ts),
// because the dev server neither emits the manifest nor registers a service worker.

/** Width and height from a PNG's IHDR chunk. */
function pngSize(png: Buffer) {
    expect(png.subarray(1, 4).toString('ascii')).toBe('PNG')
    return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

async function waitForServiceWorker(page: Page) {
    return page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        return registration.active?.scriptURL
    })
}

test('links a valid web app manifest with installable icons', async ({ page, request }) => {
    await page.goto('/')
    const href = await page.locator('link[rel="manifest"]').getAttribute('href')
    expect(href).toBeTruthy()

    const response = await request.get(href!)
    expect(response.ok()).toBe(true)
    const manifest = await response.json()
    expect(manifest).toMatchObject({
        name: 'Commander Journal',
        short_name: 'Journal',
        start_url: '/',
        scope: '/',
        display: 'standalone',
        theme_color: '#0b2113',
        background_color: '#0b2113',
    })
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        'content',
        manifest.theme_color,
    )

    const icons = manifest.icons as { src: string; sizes: string; purpose?: string }[]
    expect(icons.map(({ sizes, purpose }) => `${sizes} ${purpose ?? 'any'}`)).toEqual([
        '192x192 any',
        '512x512 any',
        '512x512 maskable',
    ])
    const appleIcon = await page.locator('link[rel="apple-touch-icon"]').getAttribute('href')
    for (const [src, sizes] of [
        ...icons.map(({ src, sizes }) => [src, sizes]),
        [appleIcon!, '180x180'],
    ]) {
        const icon = await request.get(src!)
        expect(icon.ok(), src).toBe(true)
        expect(icon.headers()['content-type']).toBe('image/png')
        expect(pngSize(await icon.body()), src).toBe(sizes)
    }

    for (const shortcut of manifest.shortcuts as { url: string }[]) {
        expect((await request.get(shortcut.url)).ok(), shortcut.url).toBe(true)
    }
})

test('meets Chrome installability criteria', async ({ page, browserName }) => {
    test.skip(browserName !== 'chromium', 'Uses the Chrome DevTools Protocol')
    const cdp = await page.context().newCDPSession(page)
    // The same check that decides whether Chrome offers "Install"; Lighthouse dropped its
    // PWA category, so this replaces its installability audit.
    async function installabilityErrors() {
        const { installabilityErrors } = await cdp.send('Page.getInstallabilityErrors')
        // Branded Chrome (local runs) reports "in-incognito" for Playwright's incognito-like
        // contexts; Playwright's Chromium (CI) does not. It is about the browser profile, not
        // the app, so ignore it. Every other criterion (manifest, icons, service worker,
        // secure origin) has to pass.
        return installabilityErrors
            .map(({ errorId }) => errorId)
            .filter((errorId) => errorId !== 'in-incognito')
    }

    // Control: the check must report failures in this browser, or an empty list proves nothing.
    await page.goto('/api/health')
    expect(await installabilityErrors()).toContain('no-manifest')

    await page.goto('/')
    await waitForServiceWorker(page)
    expect(await installabilityErrors()).toEqual([])
    const { errors } = await cdp.send('Page.getAppManifest')
    expect(errors).toEqual([])
})

test('registers a service worker that serves the app shell offline', async ({ page, context }) => {
    await page.goto('/')
    expect(await waitForServiceWorker(page)).toMatch(/\/sw\.js$/)
    // The first load is not controlled by the new worker; a reload is.
    await page.reload()
    await expect(page.getByRole('heading', { name: 'Your game overview' })).toBeVisible()
    expect(await page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)

    await context.setOffline(true)
    // A client-side route that was never visited comes from the precached index.html.
    await page.goto('/games')
    await expect(page.getByRole('heading', { name: 'Game history' })).toBeVisible()
    // API data is never served from a cache, so offline it fails instead of going stale.
    await expect(page.locator('.error-state')).toBeVisible()
    await context.setOffline(false)

    const cachedApiUrls = await page.evaluate(async () => {
        const urls: string[] = []
        for (const name of await caches.keys()) {
            const cache = await caches.open(name)
            urls.push(...(await cache.keys()).map((request) => request.url))
        }
        return urls.filter((url) => new URL(url).pathname.startsWith('/api'))
    })
    expect(cachedApiUrls).toEqual([])
})

test('does not answer API navigations with the app shell', async ({ page }) => {
    await page.goto('/')
    await waitForServiceWorker(page)
    await page.reload()

    const response = await page.goto('/api/health')
    expect(response?.headers()['content-type']).toContain('application/json')
    await expect(page.locator('body')).not.toContainText('Commander Journal')
})
