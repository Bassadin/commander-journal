import type { Deck, GamePage } from '@commander-journal/shared'
import { expect, type APIRequestContext, type Page, test } from '@playwright/test'
import {
    createDeck,
    createNamedDeck,
    csvFile,
    stubCardNames,
    textsWith,
    uniqueTag,
} from './support.ts'

const deckHeader = 'id,name,commander,colors,theme,commanderBracket,active,decklistUrl,notes'
const gameHeader = 'id,playedAt,playerCount,deckName,result,wentFirst,commanderCasts,notes'

async function storedDecks(request: APIRequestContext) {
    const response = await request.get('/api/decks?includeInactive=true')
    expect(response.ok()).toBe(true)
    const decks: Deck[] = await response.json()
    return decks
}

function libraryNames(page: Page, tag: string) {
    return () => textsWith(page.locator('.library-deck strong'), tag)
}

test.beforeEach(async ({ page }) => {
    // The deck editor looks up commander names; keep that away from the real card catalog.
    await stubCardNames(page, [])
})

test('imports decks from CSV and updates existing decks by ID', async ({ page, request }) => {
    const tag = uniqueTag()
    const existing = await createNamedDeck(request, `${tag} Original`, ['W'], { theme: 'Tokens' })
    const renamed = `${tag} Renamed`,
        created = `${tag} Imported`
    await page.goto('/decks')
    await expect(page.getByRole('button', { name: new RegExp(existing.name) })).toBeVisible()

    await page.getByRole('button', { name: 'Import decks' }).click()
    await page
        .getByLabel('CSV file')
        .setInputFiles(
            csvFile('decks.csv', [
                deckHeader,
                `${existing.id},${renamed},Lord Windgrace,B|R|G,Lands,4,false,https://moxfield.com/decks/e2e,"Retired, ""for now"""`,
                `,${created},,U|R,,,true,,`,
            ]),
        )
    await expect(page.getByRole('dialog').getByText('decks.csv')).toBeVisible()
    await page.getByRole('button', { name: 'Import CSV' }).click()

    await expect(page.getByRole('status')).toHaveText('1 created, 1 updated.')
    await expect(page.getByRole('dialog')).toBeHidden()
    await expect.poll(libraryNames(page, tag)).toEqual([created, renamed])
    const updated = page.getByRole('button', { name: new RegExp(renamed) })
    await expect(updated).toContainText('Jund')
    await expect(updated).toContainText('B4')
    await expect(updated.getByText('archived')).toBeVisible()
    await expect(page.getByRole('button', { name: new RegExp(created) })).toContainText('Izzet')

    await updated.click()
    await expect(page.locator('#deck-name')).toHaveValue(renamed)
    await expect(page.locator('#commander')).toHaveValue('Lord Windgrace')
    await expect(page.locator('#deck-theme')).toHaveValue('Lands')
    await expect(page.getByLabel('Commander bracket')).toHaveValue('4')
    await expect(page.locator('#deck-notes')).toHaveValue('Retired, "for now"')
    await expect(page.locator('#deck-active')).not.toBeChecked()
    await expect(page.getByRole('link', { name: 'Open decklist' })).toHaveAttribute(
        'href',
        'https://moxfield.com/decks/e2e',
    )

    // The row with an ID updated that deck in place instead of creating a new one.
    const decks = await storedDecks(request)
    expect(decks.find((deck) => deck.id === existing.id)?.name).toBe(renamed)
    expect(decks.filter((deck) => deck.name.includes(tag))).toHaveLength(2)
})

test('re-importing a deck export updates every deck in place', async ({ page, request }) => {
    const tag = uniqueTag()
    const quoted = await createNamedDeck(request, `${tag} Quoted`, ['B'], {
        notes: 'Says "hello", then leaves',
    })
    await page.goto('/decks')

    const downloading = page.waitForEvent('download')
    await page.getByRole('link', { name: 'Export decks' }).click()
    const exported = await (await downloading).path()
    const before = await storedDecks(request)

    await page.getByRole('button', { name: 'Import decks' }).click()
    await page.getByLabel('CSV file').setInputFiles(exported)
    await page.getByRole('button', { name: 'Import CSV' }).click()
    await expect(page.getByRole('status')).toHaveText(`0 created, ${before.length} updated.`)

    const after = await storedDecks(request)
    expect(after).toEqual(before)
    expect(after.find((deck) => deck.id === quoted.id)?.notes).toBe('Says "hello", then leaves')
})

test('rejects a deck CSV with an invalid row and saves none of it', async ({ page, request }) => {
    const tag = uniqueTag()
    await page.goto('/decks')
    await page.getByRole('button', { name: 'Import decks' }).click()
    await page
        .getByLabel('CSV file')
        .setInputFiles(
            csvFile('decks.csv', [
                deckHeader,
                `,${tag} Valid,,W,,,true,,`,
                `,${tag} Invalid,,W,,7,true,,`,
            ]),
        )
    await page.getByRole('button', { name: 'Import CSV' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('alert')).toHaveText('Please check CSV record 2.')
    await expect(dialog.getByRole('listitem')).toContainText(['record2.commanderBracket'])
    await expect(page.getByRole('status')).toHaveCount(0)

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect(page.getByRole('button', { name: 'New deck' })).toBeVisible()
    expect(await libraryNames(page, tag)()).toEqual([])
    expect((await storedDecks(request)).filter((deck) => deck.name.includes(tag))).toEqual([])
})

test('rolls back a deck CSV import when a later row conflicts', async ({ page, request }) => {
    const tag = uniqueTag()
    const first = await createNamedDeck(request, `${tag} First`)
    const second = await createNamedDeck(request, `${tag} Second`)
    await page.goto('/decks')
    await page.getByRole('button', { name: 'Import decks' }).click()
    await page.getByLabel('CSV file').setInputFiles(
        csvFile('decks.csv', [
            deckHeader,
            `,${tag} Fresh,,G,,,true,,`,
            // Renaming the first deck to the second deck's name fails inside the transaction.
            `${first.id},${second.name},,W,,,true,,`,
        ]),
    )
    await page.getByRole('button', { name: 'Import CSV' }).click()

    await expect(page.getByRole('dialog').getByRole('alert')).toHaveText(
        'A deck name conflicts with another deck in this journal.',
    )
    await page.keyboard.press('Escape')
    await page.reload()
    await expect.poll(libraryNames(page, tag)).toEqual([first.name, second.name])
    const decks = (await storedDecks(request)).filter((deck) => deck.name.includes(tag))
    expect(decks.map((deck) => deck.name).sort()).toEqual([first.name, second.name])
})

test('rejects a game CSV with an invalid row and saves none of it', async ({ page, request }) => {
    const deck = await createDeck(request, 'Atomic')
    await page.goto('/games')
    await page.locator('#history-deck').selectOption({ label: deck.name })
    await expect(page.getByText('No games match these filters.')).toBeVisible()

    await page.getByRole('button', { name: 'Import games' }).click()
    await page
        .getByLabel('CSV file')
        .setInputFiles(
            csvFile('games.csv', [
                gameHeader,
                `,2026-01-03,4,${deck.name},win,true,1,valid row`,
                `,2026-01-04,9,${deck.name},loss,false,0,too many players`,
            ]),
        )
    await page.getByRole('button', { name: 'Import CSV' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('alert')).toHaveText('Please check CSV record 2.')
    await expect(dialog.getByRole('listitem')).toContainText(['record2.playerCount'])

    // A deck missing from the journal is reported before anything is written, too.
    await page
        .getByLabel('CSV file')
        .setInputFiles(
            csvFile('games.csv', [
                gameHeader,
                `,2026-01-03,4,${deck.name},win,true,1,valid row`,
                `,2026-01-04,4,${deck.name} missing,loss,false,0,unknown deck`,
            ]),
        )
    await page.getByRole('button', { name: 'Import CSV' }).click()
    await expect(dialog.getByRole('alert')).toHaveText(
        `Unknown deck in CSV record 2: ${deck.name} missing. Import decks first.`,
    )

    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await page.reload()
    await page.locator('#history-deck').selectOption({ label: deck.name })
    await expect(page.getByText('No games match these filters.')).toBeVisible()
    const stored = await request.get(`/api/games/page?deckId=${deck.id}`)
    const history: GamePage = await stored.json()
    expect(history.total).toBe(0)
})
