import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createHead, renderDOMHead } from '@unhead/vue/client'
import App from './App.vue'
import AnalyticsView from './views/AnalyticsView.vue'
import DashboardView from './views/DashboardView.vue'
import GamesView from './views/GamesView.vue'
import DecksView from './views/DecksView.vue'
import LogGameDialog from './components/LogGameDialog.vue'
import { api } from '@/lib/api'
import { deck, game, dashboard } from './test-fixtures'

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
    vi.mocked(api.gamePage).mockResolvedValue({ items: [game], total: 1, limit: 25, offset: 0 })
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
            {
                path: '/analytics',
                name: 'analytics',
                component: AnalyticsView,
                meta: { title: 'Analytics' },
            },
        ],
    })
    await router.push('/')
    await router.isReady()
    const head = createHead()
    const wrapper = mount(App, { global: { plugins: [router, head] } })
    await flushPromises()
    return { wrapper, router, head }
}

it('updates page titles and SEO metadata without duplicating tags during navigation', async () => {
    const { router, head } = await render()
    await renderDOMHead(head)
    expect(document.title).toBe('Overview | Commander Journal')
    for (const [path, title] of [
        ['/games', 'Game history'],
        ['/decks', 'Decks'],
        ['/analytics', 'Analytics'],
    ]) {
        await router.push(path!)
        await flushPromises()
        await renderDOMHead(head)
        expect(document.title).toBe(`${title} | Commander Journal`)
        expect(document.querySelectorAll('meta[name="description"]')).toHaveLength(1)
        expect(document.querySelector('meta[property="og:title"]')?.getAttribute('content')).toBe(
            `${title} | Commander Journal`,
        )
        expect(document.querySelector('meta[name="twitter:title"]')?.getAttribute('content')).toBe(
            `${title} | Commander Journal`,
        )
    }
})

it('navigates between views and closes the mobile menu', async () => {
    const { wrapper, router } = await render()
    expect(wrapper.get('.topbar').text()).toContain('Overview')
    const menuButton = wrapper.get('.mobile-menu')
    expect(menuButton.attributes('aria-label')).toBe('Toggle navigation')
    expect(menuButton.attributes('aria-controls')).toBe(wrapper.get('.sidebar').attributes('id'))
    expect(menuButton.attributes('aria-expanded')).toBe('false')
    await menuButton.trigger('click')
    expect(wrapper.get('.sidebar').classes()).toContain('open')
    expect(menuButton.attributes('aria-expanded')).toBe('true')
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

it('closes the mobile menu with its close button, the backdrop and Escape', async () => {
    const { wrapper } = await render()
    const sidebar = () => wrapper.get('.sidebar')
    const backdrop = () => wrapper.find('[data-testid="sidebar-backdrop"]')
    expect(backdrop().exists()).toBe(false)

    await wrapper.get('.mobile-menu').trigger('click')
    expect(backdrop().exists()).toBe(true)
    await wrapper.get('button[aria-label="Close navigation"]').trigger('click')
    expect(sidebar().classes()).not.toContain('open')
    expect(backdrop().exists()).toBe(false)

    await wrapper.get('.mobile-menu').trigger('click')
    await backdrop().trigger('click')
    expect(sidebar().classes()).not.toContain('open')

    await wrapper.get('.mobile-menu').trigger('click')
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    await flushPromises()
    expect(sidebar().classes()).not.toContain('open')
    expect(wrapper.get('.mobile-menu').attributes('aria-expanded')).toBe('false')
})

it('refreshes the current view and deck choices when a game is created', async () => {
    const { wrapper, router } = await render()
    await router.push('/games')
    await flushPromises()
    const calls = vi.mocked(api.gamePage).mock.calls.length
    wrapper.getComponent(LogGameDialog).vm.$emit('created')
    await flushPromises()
    expect(api.gamePage).toHaveBeenCalledTimes(calls + 1)
    expect(api.decks).toHaveBeenLastCalledWith()
})

it('links Analytics to its page and the crown logo back to Overview', async () => {
    const { wrapper, router } = await render()
    await router.push('/games')
    await flushPromises()
    await wrapper.get('a[href="/analytics"]').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/analytics')
    expect(wrapper.get('a[href="/analytics"]').classes()).toContain('active')
    expect(wrapper.get('.primary-nav a[href="/"]').classes()).not.toContain('active')
    expect(wrapper.find('#analytics').exists()).toBe(true)
    await wrapper.get('.mobile-menu').trigger('click')
    await wrapper.get('a.brand').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/')
    expect(wrapper.get('.sidebar').classes()).not.toContain('open')
    expect(wrapper.get('.brand svg').classes().join(' ')).toContain('crown')
})

it('opens the log game dialog from the installed app shortcut', async () => {
    const { wrapper, router } = await render()
    expect(document.body.textContent).not.toContain('Log a Commander game')
    await router.push('/games?action=log-game&page=2')
    await flushPromises()
    expect(document.body.textContent).toContain('Log a Commander game')
    expect(router.currentRoute.value.fullPath).toBe('/games?page=2')
    wrapper.unmount()
    document.body.replaceChildren()
})
