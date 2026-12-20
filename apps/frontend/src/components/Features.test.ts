import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, config, mount, RouterLinkStub } from '@vue/test-utils'
import type { DeckPerformance } from '@commander-journal/shared'
import CsvTransfer from './CsvTransfer.vue'
import DeleteGameDialog from './DeleteGameDialog.vue'
import DeckPerformanceReport from './DeckPerformanceReport.vue'
import PaginationControls from './PaginationControls.vue'
import FormField from './FormField.vue'
import { api, ApiRequestError } from '@/lib/api'
import { game } from '../test-fixtures'

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})
afterEach(() => document.body.replaceChildren())
config.global.stubs = { ...config.global.stubs, RouterLink: RouterLinkStub }
enableAutoUnmount(afterEach)

it('paginates and disables navigation at both ends or while loading', async () => {
    const wrapper = mount(PaginationControls, { props: { total: 60, limit: 25, offset: 0 } })
    expect(wrapper.text()).toContain('1–25 of 60')
    expect(wrapper.findAll('button')[0]?.attributes('disabled')).toBeDefined()
    await wrapper.findAll('button')[1]?.trigger('click')
    expect(wrapper.emitted('change')).toEqual([[25]])
    await wrapper.setProps({ offset: 50 })
    await wrapper.findAll('button')[0]?.trigger('click')
    expect(wrapper.emitted('change')?.[1]).toEqual([25])
    expect(wrapper.findAll('button')[1]?.attributes('disabled')).toBeDefined()
    await wrapper.setProps({ total: 0, offset: 0, loading: true })
    expect(wrapper.text()).toContain('0–0 of 0')
})

it('shows every deck, filters archived decks and searches/sorts the full report', async () => {
    const decks: DeckPerformance[] = Array.from({ length: 7 }, (_, index) => ({
        id: String(index),
        name: `Deck ${index}`,
        colors: [],
        active: index !== 6,
        games: index,
        wins: index ? 1 : 0,
        winRate: index ? 100 / index : 0,
    }))
    const wrapper = mount(DeckPerformanceReport, { props: { decks } })
    // Defaults to active decks sorted by win rate.
    expect(wrapper.findAll('.deck-row')).toHaveLength(6)
    expect(wrapper.findAll('.deck-row')[0]?.text()).toContain('Deck 1')
    await wrapper.get('select[aria-label="Deck status"]').setValue('all')
    expect(wrapper.findAll('.deck-row')).toHaveLength(7)
    await wrapper.get('select[aria-label="Deck status"]').setValue('archived')
    expect(wrapper.findAll('.deck-row')).toHaveLength(1)
    expect(wrapper.text()).toContain('Deck 6')
    await wrapper.get('select[aria-label="Deck status"]').setValue('active')
    await wrapper.get('select[aria-label="Sort deck performance"]').setValue('winRate')
    expect(wrapper.findAll('.deck-row')[0]?.text()).toContain('Deck 1')
    await wrapper.get('input').setValue('unknown')
    expect(wrapper.text()).toContain('No decks match')
})

it('filters the performance report by included colors and exact identities and sorts by color', async () => {
    const decks: DeckPerformance[] = [
        {
            id: '1',
            name: 'Jund deck',
            colors: ['G', 'R', 'B'],
            active: true,
            games: 4,
            wins: 1,
            winRate: 25,
        },
        {
            id: '2',
            name: 'Orzhov deck',
            colors: ['B', 'W'],
            active: true,
            games: 2,
            wins: 1,
            winRate: 50,
        },
        {
            id: '3',
            name: 'White deck',
            colors: ['W'],
            active: true,
            games: 1,
            wins: 1,
            winRate: 100,
        },
    ]
    const wrapper = mount(DeckPerformanceReport, { props: { decks } })
    await wrapper.get('.color-identity-filter').setValue('contains:B')
    expect(wrapper.findAll('.deck-row')).toHaveLength(2)
    await wrapper.get('select[aria-label="Sort deck performance"]').setValue('colors')
    expect(wrapper.findAll('.deck-row')[0]!.text()).toContain('Orzhov')
    await wrapper.get('.color-identity-filter').setValue('identity:WB')
    expect(wrapper.findAll('.deck-row')).toHaveLength(1)
    expect(wrapper.text()).toContain('Orzhov · 1 wins · 2 games')
})

it('connects validation errors to inputs accessibly', () => {
    const wrapper = mount(FormField, {
        props: { id: 'name', label: 'Name', error: 'Required' },
        slots: { default: '<input id="name" />' },
    })
    expect(wrapper.get('label').attributes('for')).toBe('name')
    expect(wrapper.get('#name-error').attributes('role')).toBe('alert')
    expect(wrapper.get('#name-error').text()).toBe('Required')
})

async function chooseCsv(wrapper: ReturnType<typeof mount>, file: File) {
    await wrapper.findAll('button')[0]?.trigger('click')
    await flushPromises()
    const input = document.querySelector<HTMLInputElement>('input[type=file]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [file] })
    input.dispatchEvent(new Event('change', { bubbles: true }))
    await flushPromises()
}
function importButton() {
    return [...document.querySelectorAll('button')].find(
        (button) => button.textContent?.trim() === 'Import CSV',
    )!
}

it('imports a chosen CSV and reports created/updated counts', async () => {
    vi.mocked(api.importCsv).mockResolvedValue({ created: 2, updated: 1 })
    const wrapper = mount(CsvTransfer, { props: { resource: 'games' }, attachTo: document.body })
    expect(wrapper.get('a').attributes('href')).toBe('/api/games/export')
    const file = new File(['id,playedAt'], 'games.csv', { type: 'text/csv' })
    Object.defineProperty(file, 'text', { value: async () => 'id,playedAt' })
    await chooseCsv(wrapper, file)
    importButton().click()
    await flushPromises()
    expect(api.importCsv).toHaveBeenCalledWith('games', 'id,playedAt')
    expect(wrapper.emitted('imported')).toHaveLength(1)
    expect(wrapper.text()).toContain('2 created, 1 updated')
})

it('keeps failed CSV imports open with row errors and rejects oversized files', async () => {
    const wrapper = mount(CsvTransfer, { props: { resource: 'decks' }, attachTo: document.body })
    const file = new File(['bad'], 'bad.csv')
    Object.defineProperty(file, 'text', { value: async () => 'bad' })
    await chooseCsv(wrapper, file)
    vi.mocked(api.importCsv).mockRejectedValueOnce(
        new ApiRequestError('Invalid CSV', 422, { 'record1.name': 'Required' }),
    )
    importButton().click()
    await flushPromises()
    expect(document.body.textContent).toContain('record1.name: Required')
    expect(wrapper.emitted('imported')).toBeUndefined()
    vi.mocked(api.importCsv).mockRejectedValueOnce('failure')
    importButton().click()
    await flushPromises()
    expect(document.body.textContent).toContain('Could not import CSV')
    Object.defineProperty(file, 'size', { value: 10 * 1024 * 1024 + 1 })
    importButton().click()
    await flushPromises()
    expect(document.body.textContent).toContain('smaller than 10 MiB')
})

it('confirms deletion, reports failures and emits only after success', async () => {
    const wrapper = mount(DeleteGameDialog, { props: { game }, attachTo: document.body })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    const button = () =>
        [...document.querySelectorAll('button')].find(
            (item) => item.textContent?.trim() === 'Delete game',
        )!
    vi.mocked(api.deleteGame).mockRejectedValueOnce(new Error('Offline'))
    button().click()
    await flushPromises()
    expect(document.body.textContent).toContain('Offline')
    expect(wrapper.emitted('deleted')).toBeUndefined()
    vi.mocked(api.deleteGame).mockRejectedValueOnce('failure')
    button().click()
    await flushPromises()
    expect(document.body.textContent).toContain('Could not delete the game')
    vi.mocked(api.deleteGame).mockResolvedValueOnce(undefined)
    button().click()
    await flushPromises()
    expect(api.deleteGame).toHaveBeenCalledWith(game.id)
    expect(wrapper.emitted('deleted')).toHaveLength(1)
})
