import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import App from './App.vue'
import DashboardView from './views/DashboardView.vue'
import GamesView from './views/GamesView.vue'
import DecksView from './views/DecksView.vue'
import LogGameDialog from './components/LogGameDialog.vue'
import { api } from '@/lib/api'
import { deck, game, dashboard } from './test-fixtures'

vi.mock('@/lib/api', () => ({ api: { decks: vi.fn(), games: vi.fn(), dashboard: vi.fn() } }))
enableAutoUnmount(afterEach)
beforeEach(() => {
    vi.mocked(api.decks).mockResolvedValue([deck])
    vi.mocked(api.games).mockResolvedValue([game])
    vi.mocked(api.dashboard).mockResolvedValue(dashboard)
})

async function render() {
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', name: 'overview', component: DashboardView, meta: { title: 'Overview' } },
            {
                path: '/games',
                name: 'games',
                component: GamesView,
                meta: { title: 'Game history' },
            },
            { path: '/decks', name: 'decks', component: DecksView },
        ],
    })
    await router.push('/')
    await router.isReady()
    const wrapper = mount(App, { global: { plugins: [router] } })
    await flushPromises()
    return { wrapper, router }
}

it('navigates between views and closes the mobile menu', async () => {
    const { wrapper, router } = await render()
    expect(wrapper.get('.topbar').text()).toContain('Overview')
    await wrapper.get('.mobile-menu').trigger('click')
    expect(wrapper.get('.sidebar').classes()).toContain('open')
    await wrapper.get('a[href="/games"]').trigger('click')
    await flushPromises()
    expect(wrapper.get('.sidebar').classes()).not.toContain('open')
    expect(wrapper.get('.topbar').text()).toContain('Game history')
    await router.push('/decks')
    await flushPromises()
    expect(wrapper.get('.topbar').text()).toContain('Overview')
    wrapper.getComponent(DecksView).vm.$emit('decksChanged')
    await flushPromises()
    expect(api.decks).toHaveBeenLastCalledWith()
})

it('refreshes the current view and deck choices when a game is created', async () => {
    const { wrapper, router } = await render()
    await router.push('/games')
    await flushPromises()
    const calls = vi.mocked(api.games).mock.calls.length
    wrapper.getComponent(LogGameDialog).vm.$emit('created')
    await flushPromises()
    expect(api.games).toHaveBeenCalledTimes(calls + 1)
    expect(api.decks).toHaveBeenLastCalledWith()
})
