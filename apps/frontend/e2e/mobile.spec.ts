import { expect, type Locator, type Page, test } from '@playwright/test'
import { createDeck, createGame, stubCardNames, uniqueTag } from './support.ts'

const phone = { width: 360, height: 780 }
test.use({ viewport: phone, isMobile: true, hasTouch: true })

test.beforeEach(async ({ page }) => {
    // The deck editor looks up commander names; keep that away from the real card catalog.
    await stubCardNames(page, [])
})

async function expectNoHorizontalOverflow(page: Page) {
    await expect
        .poll(() => page.locator('html').evaluate((html) => html.scrollWidth - html.clientWidth))
        .toBeLessThanOrEqual(0)
}

async function expectWithinPhoneWidth(locator: Locator) {
    const box = await locator.boundingBox()
    expect(box).not.toBeNull()
    expect(box!.x).toBeGreaterThanOrEqual(0)
    expect(box!.x + box!.width).toBeLessThanOrEqual(phone.width)
}

const menuButton = (page: Page) => page.getByRole('button', { name: 'Toggle navigation' })

const pages = [
    { path: '/', heading: 'Your game overview' },
    { path: '/games', heading: 'Game history' },
    { path: '/decks', heading: 'Deck configuration' },
]

for (const { path, heading } of pages) {
    test(`renders ${path} at phone width without horizontal overflow`, async ({
        page,
        request,
    }) => {
        // Make sure tables and lists have content to lay out.
        const deck = await createDeck(request, 'Pocket')
        await createGame(request, deck.id, 'win')
        await page.goto(path)
        await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        await expect(page.getByText(/Loading your/)).toHaveCount(0)

        await expectNoHorizontalOverflow(page)
        await expect(page.getByRole('navigation', { name: 'Main navigation' })).not.toBeInViewport()
        await expect(menuButton(page)).toBeInViewport()
        await expect(page.getByRole('button', { name: 'Log game' })).toBeInViewport()
        await expect(page.getByRole('button', { name: 'New game' })).toBeInViewport()
        await expectWithinPhoneWidth(page.getByRole('heading', { name: heading }))
    })
}

test('navigates the main pages with the phone menu', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })
    await expect(nav).not.toBeInViewport()

    const destinations = [
        { link: 'Game history', url: /\/games$/, heading: 'Game history' },
        { link: 'Decks', url: /\/decks$/, heading: 'Deck configuration' },
        { link: 'Overview', url: /\/$/, heading: 'Your game overview' },
    ]
    for (const { link, url, heading } of destinations) {
        await menuButton(page).click()
        await expect(nav).toBeInViewport()
        await nav.getByRole('link', { name: link }).click()
        await expect(page).toHaveURL(url)
        await expect(page.getByRole('heading', { name: heading })).toBeVisible()
        // Choosing a page closes the drawer again.
        await expect(nav).not.toBeInViewport()
        await expectNoHorizontalOverflow(page)
    }
})

test('closes the phone menu without choosing a page', async ({ page }) => {
    await page.goto('/')
    const nav = page.getByRole('navigation', { name: 'Main navigation' })

    await menuButton(page).click()
    await expect(nav).toBeInViewport()
    await page.getByRole('button', { name: 'Close navigation' }).click()
    await expect(nav).not.toBeInViewport()

    await menuButton(page).click()
    await expect(nav).toBeInViewport()
    // Tap the dimmed page to the right of the drawer.
    await page.mouse.click(phone.width - 20, phone.height / 2)
    await expect(nav).not.toBeInViewport()

    await menuButton(page).click()
    await expect(nav).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(nav).not.toBeInViewport()
    await expect(menuButton(page)).toHaveAttribute('aria-expanded', 'false')
})

test('logs a game and filters the history at phone width', async ({ page, request }) => {
    const deck = await createDeck(request, 'Handheld')
    await page.goto('/games')
    await page.getByRole('button', { name: 'New game' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await expectWithinPhoneWidth(dialog)
    await page.locator('#deck-search').fill(deck.name)
    await page.getByRole('option', { name: deck.name }).click()
    await page.locator('.win-option').click()
    await page.getByRole('button', { name: 'Save game' }).click()
    await expect(dialog).toBeHidden()

    await page.locator('#history-deck').selectOption({ label: deck.name })
    await expect(page.getByText('1–1 of 1')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr')).toContainText(deck.name)
    await expect(page.locator('tbody tr').getByRole('button', { name: 'Edit' })).toBeVisible()
    await expectNoHorizontalOverflow(page)
})

test('creates a deck and opens the CSV import at phone width', async ({ page }) => {
    const name = `Phone deck ${uniqueTag()}`
    await page.goto('/decks')
    await page.getByRole('button', { name: 'New deck' }).click()
    await page.locator('#deck-name').fill(name)
    await page.locator('.color-picker').getByRole('button', { name: /Red/ }).click()
    await page.getByRole('button', { name: 'Save deck' }).click()
    await expect(page.getByText('Saved.')).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(name) })).toContainText('Red')
    await expectNoHorizontalOverflow(page)

    await page.getByRole('button', { name: 'Import decks' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('heading', { name: 'Import decks CSV' })).toBeVisible()
    await expectWithinPhoneWidth(dialog)
    await expect(dialog.getByRole('button', { name: 'Import CSV' })).toBeDisabled()
})

test('names the phone menu button and reports whether the menu is open', async ({ page }) => {
    await page.goto('/')
    const button = menuButton(page)
    await expect(button).toHaveAccessibleName('Toggle navigation')
    await expect(button).toHaveAttribute('aria-controls', 'app-sidebar')
    await expect(button).toHaveAttribute('aria-expanded', 'false')
    await button.click()
    await expect(button).toHaveAttribute('aria-expanded', 'true')
    await page
        .getByRole('navigation', { name: 'Main navigation' })
        .getByRole('link', { name: 'Game history' })
        .click()
    await expect(button).toHaveAttribute('aria-expanded', 'false')
})
