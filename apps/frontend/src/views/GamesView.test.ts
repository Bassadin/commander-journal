import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, config, mount, RouterLinkStub } from '@vue/test-utils'
import GamesView from './GamesView.vue'
import { api } from '@/lib/api'
import { deck, game } from '../test-fixtures'
import { dateRange } from '@/lib/date-ranges'

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})

it('navigates pages, resets the offset on filtering and recovers after deleting the last page', async () => {
    vi.mocked(api.gamePage).mockResolvedValueOnce({
        items: [game],
        total: 26,
        limit: 25,
        offset: 0,
    })
    const wrapper = mount(GamesView)
    await flushPromises()
    await wrapper.get('.pagination-controls button:last-child').trigger('click')
    await flushPromises()
    expect(api.gamePage).toHaveBeenCalledWith(expect.objectContaining({ offset: 25 }))
    expect(api.gamePage).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0 }))
    vi.mocked(api.gamePage).mockResolvedValueOnce({
        items: [game],
        total: 60,
        limit: 25,
        offset: 0,
    })
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    vi.mocked(api.gamePage).mockResolvedValueOnce({
        items: [game],
        total: 60,
        limit: 25,
        offset: 25,
    })
    await wrapper.get('.pagination-controls button:last-child').trigger('click')
    await flushPromises()
    await wrapper.get('#history-result').setValue('win')
    await flushPromises()
    expect(api.gamePage).toHaveBeenLastCalledWith(
        expect.objectContaining({ offset: 0, result: 'win' }),
    )
})
config.global.stubs = { ...config.global.stubs, RouterLink: RouterLinkStub }
enableAutoUnmount(afterEach)
beforeEach(() => {
    vi.mocked(api.decks).mockResolvedValue([deck])
    vi.mocked(api.gamePage).mockResolvedValue({ items: [game], total: 1, limit: 25, offset: 0 })
})

it('applies quick date ranges while preserving other filters and supports custom dates', async () => {
    const wrapper = mount(GamesView)
    await flushPromises()
    await wrapper.get('#history-result').setValue('win')
    const buttons = wrapper.findAll('.date-presets button')
    for (const [index, preset] of ['all', 'week', 'month', 'year'].entries()) {
        await buttons[index]!.trigger('click')
        await flushPromises()
        expect(api.gamePage).toHaveBeenLastCalledWith(
            expect.objectContaining({
                ...dateRange(preset as import('@/lib/date-ranges').DatePreset),
                result: 'win',
                offset: 0,
            }),
        )
        expect(buttons[index]!.attributes('aria-pressed')).toBe('true')
    }
    await wrapper.get('#history-from').setValue('2020-01-01')
    await flushPromises()
    expect(buttons.every((button) => button.attributes('aria-pressed') === 'false')).toBe(true)
    await buttons[0]!.trigger('click')
    await flushPromises()
    expect(api.gamePage).toHaveBeenLastCalledWith(
        expect.objectContaining({ from: '', to: '', result: 'win' }),
    )
})

it('loads archived deck choices and displays game history', async () => {
    const wrapper = mount(GamesView)
    expect(wrapper.text()).toContain('Loading your games')
    await flushPromises()
    expect(api.decks).toHaveBeenCalledWith(true)
    expect(wrapper.find('tbody').text()).toContain('Windgrace')
    expect(wrapper.find('tbody').text()).toContain('Great game')
    expect(wrapper.text()).toContain('1 game')
})

it('applies every filter and clears them', async () => {
    const wrapper = mount(GamesView)
    await flushPromises()
    await wrapper.get('#history-deck').setValue(deck.id)
    await wrapper.get('#history-result').setValue('loss')
    await wrapper.get('#history-from').setValue('2026-08-01')
    await wrapper.get('#history-to').setValue('2026-08-31')
    await flushPromises()
    expect(api.gamePage).toHaveBeenLastCalledWith({
        deckId: deck.id,
        result: 'loss',
        from: '2026-08-01',
        to: '2026-08-31',
        limit: 25,
        offset: 0,
    })
    expect(wrapper.text()).toContain('4 active')
    await wrapper.get('.text-button').trigger('click')
    await flushPromises()
    expect(api.gamePage).toHaveBeenLastCalledWith({
        deckId: '',
        result: undefined,
        from: '',
        to: '',
        limit: 25,
        offset: 0,
    })
})

it('refreshes history after a game is logged', async () => {
    const wrapper = mount(GamesView, { props: { refreshKey: 0 } })
    await flushPromises()
    vi.mocked(api.gamePage).mockResolvedValue({ items: [], total: 0, limit: 25, offset: 0 })
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    expect(wrapper.text()).toContain('No games match these filters')
})

it('keeps the newest filter response when requests finish out of order', async () => {
    let resolveOld!: (page: import('@commander-journal/shared').GamePage) => void
    vi.mocked(api.gamePage).mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                resolveOld = resolve
            }),
    )
    const wrapper = mount(GamesView)
    await flushPromises()
    vi.mocked(api.gamePage).mockResolvedValue({ items: [], total: 0, limit: 25, offset: 0 })
    await wrapper.get('#history-result').setValue('loss')
    await flushPromises()
    resolveOld({ items: [game], total: 1, limit: 25, offset: 0 })
    await flushPromises()
    expect(wrapper.text()).toContain('No games match these filters')
    expect(wrapper.find('tbody').exists()).toBe(false)
})

it('ignores a stale request error and continues without deck choices', async () => {
    let rejectOld!: (error: Error) => void
    vi.mocked(api.decks).mockRejectedValue(new Error('Decks unavailable'))
    vi.mocked(api.gamePage).mockImplementationOnce(
        () =>
            new Promise((_, reject) => {
                rejectOld = reject
            }),
    )
    const wrapper = mount(GamesView)
    await flushPromises()
    await wrapper.get('#history-result').setValue('win')
    await flushPromises()
    rejectOld(new Error('Old request failed'))
    await flushPromises()
    expect(wrapper.find('tbody').exists()).toBe(true)
    expect(wrapper.text()).not.toContain('Old request failed')
})

it('displays errors, including a fallback for non-Error rejections', async () => {
    vi.mocked(api.gamePage)
        .mockRejectedValueOnce(new Error('API unavailable'))
        .mockRejectedValueOnce('failure')
    const wrapper = mount(GamesView, { props: { refreshKey: 0 } })
    await flushPromises()
    expect(wrapper.text()).toContain('API unavailable')
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    expect(wrapper.text()).toContain('Could not load the game history')
})

it('renders losses, unknown casts, blank notes and multiple games', async () => {
    vi.mocked(api.gamePage).mockResolvedValue({
        items: [
            game,
            {
                ...game,
                id: 'game-2',
                result: 'loss',
                wentFirst: false,
                commanderCasts: null,
                notes: null,
            },
        ],
        total: 2,
        limit: 25,
        offset: 0,
    })
    const wrapper = mount(GamesView)
    await flushPromises()
    expect(wrapper.text()).toContain('2 games')
    expect(wrapper.findAll('tbody tr')[1]?.text()).toContain('No')
    expect(wrapper.findAll('tbody tr')[1]?.text()).toContain('—')
})

it('starts from filters given in the link and follows link changes', async () => {
    const wrapper = mount(GamesView, { props: { deckId: deck.id, result: 'win' } })
    await flushPromises()
    expect(api.gamePage).toHaveBeenCalledTimes(1)
    expect(api.gamePage).toHaveBeenLastCalledWith(
        expect.objectContaining({ deckId: deck.id, result: 'win', offset: 0 }),
    )
    expect((wrapper.get('#history-deck').element as HTMLSelectElement).value).toBe(deck.id)
    await wrapper.setProps({ deckId: undefined, result: 'nonsense' })
    await flushPromises()
    expect(api.gamePage).toHaveBeenLastCalledWith(
        expect.objectContaining({ deckId: '', result: undefined }),
    )
})

it('renders one card per game on phone-sized screens', async () => {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
            matches: true,
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
        })),
    )
    vi.mocked(api.gamePage).mockResolvedValue({
        items: [game, { ...game, id: 'game-2', result: 'loss', commanderCasts: null, notes: null }],
        total: 2,
        limit: 25,
        offset: 0,
    })
    const wrapper = mount(GamesView)
    await flushPromises()
    expect(wrapper.find('table').exists()).toBe(false)
    const cards = wrapper.findAll('.game-card')
    expect(cards).toHaveLength(2)
    expect(cards[0]?.classes()).toContain('game-card-win')
    expect(cards[1]?.classes()).toContain('game-card-loss')
    expect(cards[1]?.find('.game-card-notes').exists()).toBe(false)
    vi.unstubAllGlobals()
})
