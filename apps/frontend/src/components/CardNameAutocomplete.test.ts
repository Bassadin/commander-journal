import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import CardNameAutocomplete from './CardNameAutocomplete.vue'
import { api } from '@/lib/api'
vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})
enableAutoUnmount(afterEach)
beforeEach(() => {
    vi.useFakeTimers()
    vi.mocked(api.cardNames).mockResolvedValue(['Lord Windgrace', 'Soul of Windgrace'])
})
afterEach(() => vi.useRealTimers())
const props = { id: 'commander', label: 'Commander', modelValue: '' }

it('debounces searches and supports keyboard selection with accessible suggestions', async () => {
    const wrapper = mount(CardNameAutocomplete, { props })
    await wrapper.get('input').trigger('focus')
    await wrapper.setProps({ modelValue: 'wi' })
    await wrapper.setProps({ modelValue: 'wind' })
    expect(api.cardNames).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(api.cardNames).toHaveBeenCalledTimes(1)
    expect(wrapper.findAll('[role="option"]')).toHaveLength(2)
    await wrapper.get('input').trigger('keydown', { key: 'ArrowDown' })
    expect(wrapper.get('input').attributes('aria-activedescendant')).toBe('commander-option-1')
    await wrapper.get('input').trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['Soul of Windgrace'])
    expect(wrapper.get('input').attributes('aria-expanded')).toBe('false')
})

it('ignores stale results and closes the menu without discarding typed names', async () => {
    let release!: (names: string[]) => void
    vi.mocked(api.cardNames).mockImplementationOnce(
        () =>
            new Promise((resolve) => {
                release = resolve
            }),
    )
    const wrapper = mount(CardNameAutocomplete, { props: { ...props, modelValue: 'old' } })
    await wrapper.get('input').trigger('focus')
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.setProps({ modelValue: 'wind' })
    await vi.advanceTimersByTimeAsync(300)
    release(['Old card'])
    await flushPromises()
    expect(wrapper.text()).not.toContain('Old card')
    await wrapper.get('input').trigger('keydown', { key: 'Escape' })
    expect(wrapper.find('[role="listbox"]').exists()).toBe(false)
})

it('allows manual names when suggestions fail and resolves canonical names by clicking', async () => {
    vi.mocked(api.cardNames).mockRejectedValueOnce(new Error('Offline'))
    const wrapper = mount(CardNameAutocomplete, { props: { ...props, modelValue: 'wind' } })
    await wrapper.get('input').trigger('focus')
    await vi.advanceTimersByTimeAsync(300)
    expect(wrapper.text()).toContain('Offline')
    await wrapper.setProps({ modelValue: 'Windgrace' })
    await vi.advanceTimersByTimeAsync(300)
    await wrapper.findAll('[role="option"]')[0]!.trigger('click')
    expect(wrapper.emitted('resolved')?.at(-1)).toEqual(['Lord Windgrace'])
})

it('reopens with the arrow keys, ignores Enter while closed and closes on focus loss', async () => {
    const wrapper = mount(CardNameAutocomplete, { props: { ...props, modelValue: 'wind' } })
    const input = wrapper.get('input')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:modelValue')).toBeUndefined()
    await input.trigger('keydown', { key: 'ArrowDown' })
    expect(input.attributes('aria-expanded')).toBe('true')
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    expect(wrapper.findAll('[role="option"]')).toHaveLength(2)
    await input.trigger('focusout')
    expect(input.attributes('aria-expanded')).toBe('false')
})
