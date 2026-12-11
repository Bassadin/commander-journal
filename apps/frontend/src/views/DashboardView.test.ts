import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import DashboardView from './DashboardView.vue'
import { api } from '@/lib/api'
import { dashboard, game } from '../test-fixtures'

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})
enableAutoUnmount(afterEach)
beforeEach(() => vi.mocked(api.dashboard).mockResolvedValue(dashboard))
const options = { global: { stubs: { RouterLink: RouterLinkStub } } }

it('renders totals, deck performance, monthly activity and recent games', async () => {
    const wrapper = mount(DashboardView, options)
    expect(wrapper.text()).toContain('Loading your games')
    await flushPromises()
    expect(wrapper.text()).toContain('33.3%')
    expect(wrapper.text()).toContain('Windgrace')
    expect(wrapper.text()).toContain('3 games with this deck')
    expect(wrapper.text()).toContain('Aug')
    expect(wrapper.text()).toContain('Going first')
    expect(wrapper.text()).toContain('Win streaks')
    expect(wrapper.find('#recent tbody').text()).toContain('win')
})

it('retries API failures and refreshes when a game is logged', async () => {
    vi.mocked(api.dashboard).mockRejectedValueOnce(new Error('Offline'))
    const wrapper = mount(DashboardView, { ...options, props: { refreshKey: 0 } })
    await flushPromises()
    expect(wrapper.text()).toContain('Offline')
    await wrapper.get('.error-state button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('33.3%')
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    expect(api.dashboard).toHaveBeenCalledTimes(3)
})

it('handles an empty journal and fallback errors', async () => {
    vi.mocked(api.dashboard).mockResolvedValueOnce({
        ...dashboard,
        totals: {
            games: 0,
            wins: 0,
            winRate: 0,
            averagePlayerCount: 0,
            favoriteDeck: null,
            favoriteDeckId: null,
            favoriteDeckGames: 0,
        },
        byDeck: [],
        turnOrder: {
            wentFirst: { games: 0, wins: 0, winRate: null },
            didNotGoFirst: { games: 0, wins: 0, winRate: null },
            advantagePoints: null,
            adjusted: {
                wentFirstWinRate: null,
                didNotGoFirstWinRate: null,
                advantagePoints: null,
                wentFirstGames: 0,
                didNotGoFirstGames: 0,
                playerCounts: [],
            },
        },
        podSize: {
            overall: {
                games: 0,
                wins: 0,
                winRate: null,
                baselineWinRate: null,
                performanceRatio: null,
            },
            byPlayerCount: [],
        },
        winStreaks: { current: 0, best: 0 },
        byMonth: [],
        recentGames: [],
    })
    const wrapper = mount(DashboardView, { ...options, props: { refreshKey: 0 } })
    await flushPromises()
    expect(wrapper.text()).toContain('0%')
    expect(wrapper.text()).toContain('—')
    vi.mocked(api.dashboard).mockRejectedValueOnce('error')
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    expect(wrapper.text()).toContain('Could not load the dashboard')
})

it('renders losing games and unknown commander casts', async () => {
    vi.mocked(api.dashboard).mockResolvedValue({
        ...dashboard,
        recentGames: [{ ...game, result: 'loss', commanderCasts: null }],
    })
    const wrapper = mount(DashboardView, options)
    await flushPromises()
    expect(wrapper.find('#recent tbody').text()).toContain('loss')
})

it('links summary tiles to filtered history and the most played deck', async () => {
    const wrapper = mount(DashboardView, options)
    await flushPromises()
    const targets = wrapper
        .findAllComponents(RouterLinkStub)
        .filter((link) => link.classes('metric-link'))
        .map((link) => link.props('to'))
    expect(targets).toEqual([
        '/games',
        { path: '/games', query: { result: 'win' } },
        { path: '/decks', query: { deck: dashboard.totals.favoriteDeckId } },
        { path: '/', hash: '#analytics' },
    ])
})

it('shows the app version in the footer', async () => {
    vi.stubEnv('VITE_APP_VERSION', 'v1.2.3')
    const wrapper = mount(DashboardView, options)
    await flushPromises()
    expect(wrapper.get('footer').text()).toContain('Commander Journal v1.2.3 · local-first draft')
    vi.unstubAllEnvs()
})
