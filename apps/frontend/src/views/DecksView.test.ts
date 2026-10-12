import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import DecksView from './DecksView.vue'
import { api } from '@/lib/api'
import { deck } from '../test-fixtures'

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})
enableAutoUnmount(afterEach)
beforeEach(() => {
    vi.mocked(api.decks).mockResolvedValue([deck])
    vi.mocked(api.createDeck).mockResolvedValue(deck)
    vi.mocked(api.updateDeck).mockResolvedValue(deck)
})

it('loads deck metadata and displays active and archived decks', async () => {
    vi.mocked(api.decks).mockResolvedValue([
        deck,
        {
            ...deck,
            id: 'archived',
            name: 'Old deck',
            active: false,
            commander: null,
            commanderBracket: null,
            decklistUrl: null,
        },
    ])
    const wrapper = mount(DecksView)
    expect(wrapper.text()).toContain('Loading your decks')
    await flushPromises()
    expect(api.decks).toHaveBeenCalledWith(true)
    expect(wrapper.text()).toContain('1 active · 1 archived')
    expect((wrapper.get('#deck-name').element as HTMLInputElement).value).toBe(deck.name)
    expect(wrapper.get('.decklist-link').attributes('href')).toBe(deck.decklistUrl)
    await wrapper.findAll('.library-deck')[1]?.trigger('click')
    expect(wrapper.find('.decklist-link').exists()).toBe(false)
    expect((wrapper.get('#commander').element as HTMLInputElement).value).toBe('')
})

it('updates metadata, colors, bracket and archive status', async () => {
    const wrapper = mount(DecksView)
    await flushPromises()
    await wrapper.get('#deck-name').setValue('  Renamed  ')
    await wrapper.get('#commander').setValue('')
    await wrapper.get('#deck-theme').setValue('')
    await wrapper.get('#commander-bracket').setValue('5')
    await wrapper.get('#decklist-url').setValue('')
    await wrapper.get('#deck-notes').setValue('  Updated  ')
    await wrapper.get('.mana-b.color-choice').trigger('click')
    await wrapper.get('.mana-u.color-choice').trigger('click')
    await wrapper.get('input[type=checkbox]').setValue(false)
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.updateDeck).toHaveBeenCalledWith(deck.id, {
        name: 'Renamed',
        commander: null,
        theme: null,
        colors: ['R', 'G', 'U'],
        commanderBracket: 5,
        decklistUrl: null,
        notes: 'Updated',
        active: false,
    })
    expect(wrapper.emitted('decksChanged')).toHaveLength(1)
    expect(wrapper.text()).toContain('Saved.')
})

it('creates a new deck with nullable optional fields', async () => {
    const wrapper = mount(DecksView)
    await flushPromises()
    await wrapper.get('.new-deck-button').trigger('click')
    expect(wrapper.text()).toContain('Untitled deck')
    await wrapper.get('#deck-name').setValue('New deck')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.createDeck).toHaveBeenCalledWith({
        name: 'New deck',
        commander: null,
        theme: null,
        commanderBracket: null,
        colors: [],
        decklistUrl: null,
        notes: null,
        active: true,
    })
})

it('shows load and save errors without reporting success', async () => {
    vi.mocked(api.decks).mockRejectedValueOnce(new Error('Decks unavailable'))
    const wrapper = mount(DecksView)
    await flushPromises()
    expect(wrapper.text()).toContain('Decks unavailable')
    await wrapper.get('#deck-name').setValue('New deck')
    vi.mocked(api.createDeck).mockRejectedValueOnce(new Error('Duplicate name'))
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Duplicate name')
    expect(wrapper.emitted('decksChanged')).toBeUndefined()
    vi.mocked(api.createDeck).mockRejectedValueOnce('failure')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.text()).toContain('Could not save this deck')
})

it('handles an empty library and non-Error load failures', async () => {
    vi.mocked(api.decks).mockResolvedValueOnce([])
    const empty = mount(DecksView)
    await flushPromises()
    expect(empty.text()).toContain('0 active · 0 archived')
    vi.mocked(api.decks).mockRejectedValueOnce('failure')
    const failed = mount(DecksView)
    await flushPromises()
    expect(failed.text()).toContain('Could not load decks')
})
