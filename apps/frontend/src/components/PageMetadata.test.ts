import { afterEach, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { createHead, renderDOMHead } from '@unhead/vue/client'
import PageMetadata from './PageMetadata.vue'

afterEach(() => vi.unstubAllEnvs())
it('renders canonical URLs from the public origin', async () => {
    vi.stubEnv('VITE_SITE_URL', 'https://journal.example')
    const router = createRouter({
        history: createMemoryHistory(),
        routes: [
            { path: '/', component: {} },
            { path: '/games', component: {} },
            { path: '/analytics', component: {} },
        ],
    })
    await router.push('/games')
    const head = createHead()
    const wrapper = mount(PageMetadata, { global: { plugins: [router, head] } })
    await flushPromises()
    await renderDOMHead(head)
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
        'https://journal.example/games',
    )
    expect(document.querySelector('meta[property="og:url"]')?.getAttribute('content')).toBe(
        'https://journal.example/games',
    )
    await router.push('/analytics')
    await flushPromises()
    await renderDOMHead(head)
    expect(document.querySelector('link[rel="canonical"]')?.getAttribute('href')).toBe(
        'https://journal.example/analytics',
    )
    wrapper.unmount()
    await renderDOMHead(head)
})
