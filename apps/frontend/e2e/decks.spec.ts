import type { Deck } from '@commander-journal/shared'
import { expect, test } from '@playwright/test'
import { createDeck, createNamedDeck, stubCardNames, textsWith, uniqueTag } from './support.ts'

test.beforeEach(async ({ page }) => {
    // The deck editor looks up commander names; keep that away from the real card catalog.
    await stubCardNames(page, [])
})

test('edits an archived deck and makes it active again', async ({ page, request }) => {
    const tag = uniqueTag()
    const deck = await createNamedDeck(request, `${tag} Shelved`, ['G'], {
        theme: 'Ramp',
        active: false,
        notes: 'Waiting for new cards',
    })
    const renamed = `${tag} Revived`
    await page.goto('/decks')

    const entry = page.getByRole('button', { name: new RegExp(deck.name) })
    await expect(entry.getByText('archived')).toBeVisible()
    await entry.click()
    await expect(page.locator('#deck-name')).toHaveValue(deck.name)
    await expect(page.locator('#deck-theme')).toHaveValue('Ramp')
    await expect(page.locator('#deck-active')).not.toBeChecked()

    await page.locator('#deck-name').fill(renamed)
    await page.locator('#deck-theme').fill('Landfall')
    await page.getByLabel('Commander bracket').selectOption('3')
    const blue = page.locator('.color-picker').getByRole('button', { name: /Blue/ })
    await blue.click()
    await expect(blue).toHaveAttribute('aria-pressed', 'true')
    await page.getByLabel('Decklist URL').fill('https://moxfield.com/decks/e2e-revived')
    await page.locator('#deck-notes').fill('Back in the rotation')
    await page.locator('#deck-active').check()
    await page.getByRole('button', { name: 'Save deck' }).click()

    await expect(page.getByText('Saved.')).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(deck.name) })).toHaveCount(0)
    const revived = page.getByRole('button', { name: new RegExp(renamed) })
    await expect(revived).toContainText('Simic')
    await expect(revived).toContainText('B3')
    await expect(revived.getByText('archived')).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Open decklist' })).toHaveAttribute(
        'href',
        'https://moxfield.com/decks/e2e-revived',
    )

    // The edit is stored on the same deck, not as a copy.
    await page.reload()
    await page.getByRole('button', { name: new RegExp(renamed) }).click()
    await expect(page.locator('#deck-name')).toHaveValue(renamed)
    await expect(page.locator('#deck-theme')).toHaveValue('Landfall')
    await expect(page.getByLabel('Commander bracket')).toHaveValue('3')
    await expect(page.locator('#deck-notes')).toHaveValue('Back in the rotation')
    await expect(page.locator('#deck-active')).toBeChecked()
    const stored = await request.get('/api/decks?includeInactive=true')
    const decks: Deck[] = await stored.json()
    expect(decks.find((current) => current.id === deck.id)).toMatchObject({
        name: renamed,
        active: true,
    })

    // Only active decks are offered when logging a game.
    await page.getByRole('button', { name: 'Log game' }).click()
    await page.locator('#deck-search').fill(renamed)
    await expect(page.getByRole('option', { name: renamed })).toBeVisible()
})

test('filters the deck library by color identity and sorts it', async ({ page, request }) => {
    const tag = uniqueTag()
    const azorius = `${tag} Azorius`,
        blue = `${tag} Blue`,
        colorless = `${tag} Colorless`,
        unset = `${tag} Unset`,
        white = `${tag} White`
    // Colors are saved in the order they were picked; the identity is still WU.
    await createNamedDeck(request, azorius, ['U', 'W'])
    await createNamedDeck(request, blue, ['U'], { active: false })
    await createNamedDeck(request, colorless, ['C'])
    await createNamedDeck(request, unset, [])
    await createNamedDeck(request, white, ['W'])
    await page.goto('/decks')

    const filter = page.getByLabel('Filter decks by color')
    const sort = page.getByLabel('Sort decks')
    const shown = () => textsWith(page.locator('.library-deck strong'), tag)

    await expect(page.getByRole('button', { name: new RegExp(azorius) })).toContainText('Azorius')
    await expect(page.getByRole('button', { name: new RegExp(colorless) })).toContainText(
        'Colorless',
    )
    await expect(page.getByRole('button', { name: new RegExp(unset) })).toContainText(
        'Colors not set',
    )
    // Default order: active decks by name, then archived ones.
    await expect.poll(shown).toEqual([azorius, colorless, unset, white, blue])

    // A single color matches every deck that contains it, archived ones included.
    await filter.selectOption({ label: 'White' })
    await expect.poll(shown).toEqual([azorius, white])
    await filter.selectOption({ label: 'Blue' })
    await expect.poll(shown).toEqual([azorius, blue])
    // An exact combination only matches that identity.
    await filter.selectOption({ label: 'Azorius (WU)' })
    await expect.poll(shown).toEqual([azorius])
    await filter.selectOption({ label: 'Colorless' })
    await expect.poll(shown).toEqual([colorless])
    await filter.selectOption({ label: 'Colors not set' })
    await expect.poll(shown).toEqual([unset])
    await filter.selectOption({ label: 'All colors' })
    await expect.poll(shown).toEqual([azorius, colorless, unset, white, blue])

    await sort.selectOption({ label: 'Name' })
    await expect.poll(shown).toEqual([azorius, blue, colorless, unset, white])
    // Fewer colors first, WUBRG order within a color count, unset colors last.
    await sort.selectOption({ label: 'Color (WUBRG)' })
    await expect.poll(shown).toEqual([colorless, white, blue, azorius, unset])
    await sort.selectOption({ label: 'Color (reverse)' })
    await expect.poll(shown).toEqual([unset, azorius, blue, white, colorless])

    // Filtering and sorting combine.
    await filter.selectOption({ label: 'White' })
    await expect.poll(shown).toEqual([azorius, white])
})

test('puts the chosen deck in the URL but not the default one', async ({ page, request }) => {
    const deck = await createDeck(request, 'Url')
    await page.goto('/decks')
    await expect(page.getByLabel('Deck name')).not.toHaveValue('')
    await expect(page).toHaveURL(/\/decks$/)
    await page.locator('.library-deck').filter({ hasText: deck.name }).click()
    await expect(page).toHaveURL(`/decks?deck=${deck.id}`)
    await page.reload()
    await expect(page.getByLabel('Deck name')).toHaveValue(deck.name)
    await page.getByRole('button', { name: 'New deck' }).click()
    await expect(page).toHaveURL(/\/decks$/)
})
