import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import AnalyticsView from './AnalyticsView.vue'
import { api } from '@/lib/api'
import { dashboard } from '../test-fixtures'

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

it('renders deck performance, turn order, streaks and pod-adjusted performance', async () => {
    const wrapper = mount(AnalyticsView, options)
    expect(wrapper.text()).toContain('Loading your games')
    await flushPromises()
    expect(wrapper.text()).toContain('Deck performance')
    expect(wrapper.text()).toContain('Going first')
    expect(wrapper.text()).toContain('Win streaks')
    expect(wrapper.text()).toContain('Pod-adjusted performance')
})

it('retries API failures and refreshes when a game is logged', async () => {
    vi.mocked(api.dashboard).mockRejectedValueOnce(new Error('Offline'))
    const wrapper = mount(AnalyticsView, { ...options, props: { refreshKey: 0 } })
    await flushPromises()
    expect(wrapper.text()).toContain('Offline')
    await wrapper.get('.error-state button').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Going first')
    await wrapper.setProps({ refreshKey: 1 })
    await flushPromises()
    expect(api.dashboard).toHaveBeenCalledTimes(3)
})
