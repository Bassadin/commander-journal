import { expect, test } from '@playwright/test'
import { createDeck, createGame, createNamedDeck, textsWith, uniqueTag } from './support.ts'

test('searches, filters and sorts the deck performance report', async ({ page, request }) => {
    const tag = uniqueTag()
    const alpha = await createNamedDeck(request, `${tag} Alpha`, ['W'])
    const bravo = await createNamedDeck(request, `${tag} Bravo`, ['B', 'U'])
    const charlie = await createNamedDeck(request, `${tag} Charlie`, ['R'], { active: false })
    const delta = await createNamedDeck(request, `${tag} Delta`, [])
    for (const result of ['win', 'loss', 'loss'] as const)
        await createGame(request, alpha.id, result)
    await createGame(request, bravo.id, 'win')
    await createGame(request, charlie.id, 'loss')
    await createGame(request, charlie.id, 'loss')
    await page.goto('/analytics')

    const report = page.locator('.full-deck-report')
    const shown = () => textsWith(report.locator('.deck-info strong'), tag)
    const status = page.getByLabel('Deck status')
    const color = page.getByLabel('Filter deck performance by color')
    const sort = page.getByLabel('Sort deck performance')

    // The report defaults to active decks, so archived ones need "All decks".
    await status.selectOption({ label: 'All decks' })
    // The search ignores case.
    await page.getByLabel('Search deck performance').fill(tag.toUpperCase())
    await expect(report.getByText('Lifetime results · 4 decks')).toBeVisible()
    await expect.poll(shown).toEqual([bravo.name, alpha.name, charlie.name, delta.name])
    const bravoRow = report.locator('.deck-row', { hasText: bravo.name })
    await expect(bravoRow).toContainText('Dimir · 1 wins · 1 games')
    await expect(bravoRow.locator('.deck-rate')).toHaveText('100%')
    await expect(
        report.locator('.deck-row', { hasText: alpha.name }).locator('.deck-rate'),
    ).toHaveText('33.3%')
    await expect(report.locator('.deck-row', { hasText: charlie.name })).toContainText('Archived')
    await expect(report.locator('.deck-row', { hasText: delta.name })).toContainText(
        'Colors not set · 0 wins · 0 games',
    )

    // Equal win rates fall back to the deck name.
    await sort.selectOption({ label: 'Win rate' })
    await expect.poll(shown).toEqual([bravo.name, alpha.name, charlie.name, delta.name])
    await sort.selectOption({ label: 'Color (WUBRG)' })
    await expect.poll(shown).toEqual([alpha.name, charlie.name, bravo.name, delta.name])

    await status.selectOption({ label: 'Archived' })
    await expect.poll(shown).toEqual([charlie.name])
    await status.selectOption({ label: 'Active' })
    await expect.poll(shown).toEqual([alpha.name, bravo.name, delta.name])
    await status.selectOption({ label: 'All decks' })

    await color.selectOption({ label: 'Blue' })
    await expect.poll(shown).toEqual([bravo.name])
    await color.selectOption({ label: 'Dimir (UB)' })
    await expect.poll(shown).toEqual([bravo.name])
    await color.selectOption({ label: 'Colors not set' })
    await expect.poll(shown).toEqual([delta.name])
    await color.selectOption({ label: 'Red' })
    await expect.poll(shown).toEqual([charlie.name])

    // Filters combine: the only red deck is archived.
    await status.selectOption({ label: 'Active' })
    await expect(report.getByText('No decks match these filters.')).toBeVisible()
    await expect(report.getByText('Lifetime results · 0 decks')).toBeVisible()

    await status.selectOption({ label: 'All decks' })
    await color.selectOption({ label: 'All colors' })
    await page.getByLabel('Search deck performance').fill(`${tag} br`)
    await expect.poll(shown).toEqual([bravo.name])
})

test('expands the pod-size table on the analytics page', async ({ page, request }) => {
    const deck = await createDeck(request, 'Octet')
    // No other test records three- or eight-player pods, so these rows only hold these games.
    await createGame(request, deck.id, 'loss', 3)
    await createGame(request, deck.id, 'win', 8)
    await createGame(request, deck.id, 'loss', 8)
    await page.goto('/analytics')

    const card = page.locator('.pod-size-card')
    await expect(card.getByText('Pod-adjusted performance')).toBeVisible()
    const table = card.getByRole('table')
    await expect(table).toBeHidden()

    await card.getByText('Win rates by pod size').click()
    await expect(table).toBeVisible()
    await expect(table.getByRole('columnheader')).toHaveText([
        'Players',
        'Games',
        'Wins',
        'Win rate',
        'Baseline',
        'Vs. baseline',
    ])
    // Pod sizes are listed from smallest to largest.
    const rows = table.locator('tbody tr')
    await expect(rows.first().getByRole('cell')).toHaveText(['3', '1', '0', '0%', '33.3%', '0.00×'])
    await expect(rows.last().getByRole('cell')).toHaveText(['8', '2', '1', '50%', '12.5%', '4.00×'])

    await card.getByText('Win rates by pod size').click()
    await expect(table).toBeHidden()
})
