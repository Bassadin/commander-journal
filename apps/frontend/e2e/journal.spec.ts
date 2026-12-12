import { randomUUID } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, test } from '@playwright/test'
import { createDeck, createGame, stubCardNames } from './support.ts'

test('logs a game with the deck picker, then edits and deletes it', async ({ page, request }) => {
    const first = await createDeck(request, 'Alpha')
    const second = await createDeck(request, 'Beta')
    await page.goto('/')
    await page.getByRole('button', { name: 'Log game' }).click()

    // Focusing the field with a preselected deck must offer every deck, not "no matches".
    await page.locator('#deck-search').click()
    await expect(page.getByRole('option', { name: first.name })).toBeVisible()
    await expect(page.getByRole('option', { name: second.name })).toBeVisible()
    await page.locator('#deck-search').fill(second.name)
    await page.getByRole('option', { name: second.name }).click()
    await page.locator('.win-option').click()
    await page.locator('#notes').fill('logged by playwright')
    await page.getByRole('button', { name: 'Save game' }).click()

    await expect(page.locator('#recent tbody tr').first()).toContainText('logged by playwright')

    await page.goto('/games')
    const row = page.locator('tbody tr', { hasText: 'logged by playwright' })
    await row.getByRole('button', { name: 'Edit' }).click()
    await page.locator('#notes').fill('edited by playwright')
    await page.getByRole('button', { name: 'Save game' }).click()
    const edited = page.locator('tbody tr', { hasText: 'edited by playwright' })
    await expect(edited).toBeVisible()

    await edited.getByRole('button', { name: 'Delete' }).click()
    await page.getByRole('dialog').getByRole('button', { name: 'Delete game' }).click()
    await expect(edited).toHaveCount(0)
})

test('logs a game from the floating button on every page', async ({ page, request }) => {
    const deck = await createDeck(request, 'Floating')
    await page.goto('/decks')
    await page.getByRole('button', { name: 'New game' }).click()
    await page.locator('#deck-search').fill(deck.name)
    await page.getByRole('option', { name: deck.name }).click()
    await page.locator('#notes').fill('logged from the floating button')
    await page.getByRole('button', { name: 'Save game' }).click()

    await page.goto('/games')
    await expect(page.locator('tbody tr').first()).toContainText('logged from the floating button')
    await expect(page.getByRole('button', { name: 'New game' })).toBeInViewport()
})

test('filters game history and resets pagination', async ({ page, request }) => {
    const deck = await createDeck(request, 'Paged')
    for (let index = 0; index < 30; index++) {
        await createGame(request, deck.id, index % 2 ? 'win' : 'loss')
    }
    await page.goto('/games')
    await page.locator('#history-deck').selectOption({ label: deck.name })
    await expect(page.getByText('1–25 of 30')).toBeVisible()
    await page.getByRole('button', { name: 'Next' }).click()
    await expect(page.getByText('26–30 of 30')).toBeVisible()
    await page.locator('#history-result').selectOption('win')
    await expect(page.getByText('15 games')).toBeVisible()
    await expect(page.getByText('1–15 of 15')).toBeVisible()
    await page.getByRole('button', { name: 'Clear filters' }).click()
    await expect(page.locator('#history-deck')).toHaveValue('')
})

test('rejects a reversed date range without breaking the page', async ({ page }) => {
    await page.goto('/games')
    await page.locator('#history-from').fill('2026-02-01')
    await page.locator('#history-to').fill('2026-01-01')
    await expect(page.getByText('The start date must be on or before the end date.')).toBeVisible()
    await page.getByRole('button', { name: 'All time' }).click()
    await expect(page.locator('#history-from')).toHaveValue('')
})

test('creates a partner deck with EDHREC links and archives it', async ({ page }) => {
    await stubCardNames(page, ['Tymna the Weaver', 'Thrasios, Triton Hero'])
    const name = `Partners ${randomUUID().slice(0, 8)}`
    await page.goto('/decks')
    await page.getByRole('button', { name: 'New deck' }).click()
    await page.locator('#deck-name').fill(name)
    await page.locator('#commander').fill('tymna')
    await page.getByRole('option', { name: 'Tymna the Weaver' }).click()
    await page.getByLabel('Partner commanders').check()
    await page.locator('#partner-commander').fill('thrasios')
    await page.getByRole('option', { name: 'Thrasios, Triton Hero' }).click()
    // Scoped to the picker: library entries also mention colors, e.g. Black in their mana pips.
    await page.locator('.color-picker').getByRole('button', { name: /Black/ }).click()
    await page.getByRole('button', { name: 'Save deck' }).click()

    await expect(page.getByText('Saved.')).toBeVisible()
    await expect(page.getByRole('link', { name: 'Commander on EDHREC' })).toHaveAttribute(
        'href',
        'https://edhrec.com/commanders/tymna-the-weaver',
    )
    await expect(page.getByRole('link', { name: 'Partner on EDHREC' })).toHaveAttribute(
        'href',
        'https://edhrec.com/commanders/thrasios-triton-hero',
    )

    await page.locator('#deck-active').uncheck()
    await page.getByRole('button', { name: 'Save deck' }).click()
    await expect(
        page.getByRole('button', { name: new RegExp(name) }).getByText('archived'),
    ).toBeVisible()
})

test('exports decks and imports games through the CSV dialog', async ({ page, request }) => {
    const deck = await createDeck(request, 'Import')
    await page.goto('/games')
    await page.locator('#history-deck').selectOption({ label: deck.name })

    const header = 'id,playedAt,playerCount,deckName,result,wentFirst,commanderCasts,notes'
    const upload = (row: string) => ({
        name: 'games.csv',
        mimeType: 'text/csv',
        buffer: Buffer.from(`${header}\n${row}\n`),
    })
    await page.getByRole('button', { name: 'Import games' }).click()
    await page
        .locator('input[type=file]')
        .setInputFiles(upload(`,not-a-date,4,${deck.name},win,true,1,bad row`))
    await page.getByRole('button', { name: 'Import CSV' }).click()
    await expect(page.getByRole('alert')).toContainText('Please check CSV record 1.')

    await page
        .locator('input[type=file]')
        .setInputFiles(upload(`,2026-01-02,4,${deck.name},win,true,1,imported by playwright`))
    await page.getByRole('button', { name: 'Import CSV' }).click()
    await expect(page.getByText('1 created, 0 updated.')).toBeVisible()
    await expect(page.locator('tbody tr')).toHaveCount(1)
    await expect(page.locator('tbody tr')).toContainText('imported by playwright')

    await page.goto('/decks')
    const downloading = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Export decks' }).click()
    const download = await downloading
    expect(download.suggestedFilename()).toBe('decks.csv')
    expect(await readFile(await download.path(), 'utf8')).toContain(deck.name)
})

test('opens analytics from a direct link', async ({ page }) => {
    await page.goto('/analytics')
    await expect(page).toHaveTitle('Analytics | Commander Journal')
    await expect(page.getByRole('heading', { name: 'Analytics', level: 1 })).toBeVisible()
    await expect(page.getByText('Going first', { exact: true })).toBeVisible()
})

test('shows monthly chart details on focus', async ({ page }) => {
    await page.goto('/')
    await page.locator('.bar-group').first().focus()
    await expect(page.getByRole('tooltip')).toContainText('win rate')
})

test('serves client routes on a direct load', async ({ page }) => {
    await page.goto('/decks')
    await expect(page).toHaveTitle('Decks | Commander Journal')
    await expect(page.getByRole('heading', { name: 'Deck configuration' })).toBeVisible()
})

test('links from analytics to decks and their filtered history', async ({ page, request }) => {
    const deck = await createDeck(request, 'Linked')
    await createGame(request, deck.id, 'win')
    await createGame(request, deck.id, 'loss')

    await page.goto('/analytics')
    const row = page.locator('.deck-row').filter({ hasText: deck.name })
    await row.getByRole('link', { name: deck.name }).click()
    await expect(page).toHaveURL(`/decks?deck=${deck.id}`)
    await expect(page.getByLabel('Deck name')).toHaveValue(deck.name)

    await page.getByRole('link', { name: 'View games' }).click()
    await expect(page).toHaveURL(`/games?deck=${deck.id}`)
    await expect(page.locator('#history-deck')).toHaveValue(deck.id)
    await expect(page.getByText('2 games')).toBeVisible()

    await page.goto('/analytics')
    await row.getByRole('link', { name: '1 wins' }).click()
    await expect(page).toHaveURL(`/games?deck=${deck.id}&result=win`)
    await expect(page.getByText('1 game', { exact: true })).toBeVisible()

    await page.locator('#history-result').selectOption('')
    await expect(page).toHaveURL(`/games?deck=${deck.id}`)
    await page.goBack()
    await expect(page).toHaveURL('/analytics')

    await page.goto('/')
    await page.getByRole('link', { name: 'Win rate' }).click()
    await expect(page).toHaveURL('/games?result=win')
    await expect(page.locator('#history-result')).toHaveValue('win')
})
