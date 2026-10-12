import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import CommanderSelection from './CommanderSelection.vue'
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
    vi.mocked(api.cardNames).mockImplementation(async (query) =>
        query.includes('Ishai')
            ? ['Ishai, Ojutai Dragonspeaker']
            : query.includes('Reyhan')
              ? ['Reyhan, Last of the Abzan']
              : ['Lord Windgrace'],
    )
})
afterEach(() => vi.useRealTimers())

it('resolves EDHREC links and toggles a partner without losing the second name', async () => {
    const wrapper = mount(CommanderSelection, { props: { modelValue: 'Ishai / Reyhan' } })
    expect(wrapper.find('#partner-commander').exists()).toBe(true)
    await vi.advanceTimersByTimeAsync(300)
    await flushPromises()
    const links = wrapper.findAll('.edhrec-link')
    expect(links[0]!.attributes('href')).toBe(
        'https://edhrec.com/commanders/ishai-ojutai-dragonspeaker',
    )
    expect(links[1]!.attributes('href')).toBe(
        'https://edhrec.com/commanders/reyhan-last-of-the-abzan',
    )
    expect(links[0]!.attributes('rel')).toBe('noopener noreferrer')
    await wrapper.get('input[type="checkbox"]').setValue(false)
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['Ishai'])
    await wrapper.get('input[type="checkbox"]').setValue(true)
    expect(wrapper.emitted('update:modelValue')?.at(-1)).toEqual(['Ishai // Reyhan'])
})

it('syncs deck changes and permits a blank commander', async () => {
    const wrapper = mount(CommanderSelection, { props: { modelValue: 'Lord Windgrace' } })
    await wrapper.setProps({ modelValue: '' })
    expect((wrapper.get('#commander').element as HTMLInputElement).value).toBe('')
    expect(wrapper.find('.edhrec-link').exists()).toBe(false)
})
