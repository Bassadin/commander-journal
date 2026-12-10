import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, config, mount, RouterLinkStub } from '@vue/test-utils'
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
config.global.stubs = { ...config.global.stubs, RouterLink: RouterLinkStub }
enableAutoUnmount(afterEach)
beforeEach(() => {
    vi.mocked(api.decks).mockResolvedValue([deck])
    vi.mocked(api.createDeck).mockResolvedValue(deck)
    vi.mocked(api.updateDeck).mockResolvedValue(deck)
})

it('filters by included colors or exact combinations and sorts the deck library by color', async () => {
    vi.mocked(api.decks).mockResolvedValue([
        { ...deck, id: 'orzhov', name: 'Orzhov deck', colors: ['B', 'W'] },
        { ...deck, id: 'white', name: 'White deck', colors: ['W'] },
        { ...deck, id: 'jund', name: 'Jund deck', colors: ['R', 'G', 'B'] },
    ])
    const wrapper = mount(DecksView)
    await flushPromises()
    expect(wrapper.text()).toContain('Orzhov')
    await wrapper.get('.color-identity-filter').setValue('contains:B')
    expect(wrapper.findAll('.library-deck')).toHaveLength(2)
    await wrapper.get('select[aria-label="Sort decks"]').setValue('colors')
    expect(wrapper.findAll('.library-deck')[0]!.text()).toContain('Orzhov deck')
    await wrapper.get('select[aria-label="Sort decks"]').setValue('colors-desc')
    expect(wrapper.findAll('.library-deck')[0]!.text()).toContain('Jund deck')
    await wrapper.get('.color-identity-filter').setValue('identity:WB')
    expect(wrapper.findAll('.library-deck')).toHaveLength(1)
    await wrapper.get('.color-identity-filter').setValue('contains:U')
    expect(wrapper.text()).toContain('No decks match this color filter')
    await wrapper.get('.color-identity-filter').setValue('all')
    await wrapper.get('select[aria-label="Sort decks"]').setValue('name')
    expect(wrapper.findAll('.library-deck')[0]!.text()).toContain('Jund deck')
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
    expect(wrapper.get('.decklist-url').attributes('href')).toBe(deck.decklistUrl)
    await wrapper.findAll('.library-deck')[1]?.trigger('click')
    expect(wrapper.find('.decklist-url').exists()).toBe(false)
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
    await wrapper.get('#deck-active').setValue(false)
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

it('edits imported partner names and saves both canonical card names together', async () => {
    vi.mocked(api.decks).mockResolvedValue([{ ...deck, commander: 'Ishai / Reyhan' }])
    const wrapper = mount(DecksView)
    await flushPromises()
    expect(wrapper.find('#partner-commander').exists()).toBe(true)
    await wrapper.get('#commander').setValue('Ishai, Ojutai Dragonspeaker')
    await wrapper.get('#partner-commander').setValue('Reyhan, Last of the Abzan')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(api.updateDeck).toHaveBeenCalledWith(
        deck.id,
        expect.objectContaining({
            commander: 'Ishai, Ojutai Dragonspeaker // Reyhan, Last of the Abzan',
        }),
    )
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

it('opens the deck named in the link and links to its games', async () => {
    const other = { ...deck, id: 'other', name: 'Other deck' }
    vi.mocked(api.decks).mockResolvedValue([deck, other])
    const wrapper = mount(DecksView, { props: { deckId: 'other' } })
    await flushPromises()
    expect((wrapper.get('#deck-name').element as HTMLInputElement).value).toBe('Other deck')
    expect(wrapper.getComponent(RouterLinkStub).props('to')).toEqual({
        path: '/games',
        query: { deck: 'other' },
    })
    await wrapper.setProps({ deckId: deck.id })
    expect((wrapper.get('#deck-name').element as HTMLInputElement).value).toBe(deck.name)
})
