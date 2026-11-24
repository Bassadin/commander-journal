import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, mount } from '@vue/test-utils'
import { ref } from 'vue'
import UpdateNotice from './UpdateNotice.vue'

const needRefresh = ref(false)
const updateServiceWorker = vi.fn()
const registration = { installing: null, update: vi.fn() }

vi.mock('virtual:pwa-register/vue', () => ({
    useRegisterSW: (options: { onRegisteredSW: (url: string, reg: unknown) => void }) => {
        options.onRegisteredSW('/sw.js', registration)
        return { needRefresh, offlineReady: ref(false), updateServiceWorker }
    },
}))
enableAutoUnmount(afterEach)
afterEach(() => {
    needRefresh.value = false
    vi.useRealTimers()
})

it('stays hidden until a new version is waiting', async () => {
    const wrapper = mount(UpdateNotice)
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
    needRefresh.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[role="status"]').text()).toContain('New version available')
})

it('reloads into the new version or dismisses the notice', async () => {
    needRefresh.value = true
    const wrapper = mount(UpdateNotice)
    await wrapper.get('button:not([aria-label])').trigger('click')
    expect(updateServiceWorker).toHaveBeenCalledOnce()
    await wrapper.get('button[aria-label="Dismiss update notice"]').trigger('click')
    expect(wrapper.find('[role="status"]').exists()).toBe(false)
})

it('checks for a new version every hour while online', () => {
    vi.useFakeTimers()
    mount(UpdateNotice)
    vi.advanceTimersByTime(60 * 60 * 1000)
    expect(registration.update).toHaveBeenCalledOnce()
})
