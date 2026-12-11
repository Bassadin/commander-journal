import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import ThemeToggle from './ThemeToggle.vue'
import { THEME_STORAGE_KEY, nextTheme } from '@/lib/theme'

enableAutoUnmount(afterEach)

function mockSystemDark(dark: boolean) {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((query: string) => ({
            matches: dark && query.includes('dark'),
            media: query,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            onchange: null,
            dispatchEvent: vi.fn(),
        })),
    )
}

beforeEach(() => {
    localStorage.clear()
    document.documentElement.className = ''
})
afterEach(() => vi.unstubAllGlobals())

const html = () => document.documentElement.classList

it('cycles System, Light, Dark', () => {
    expect(nextTheme('auto')).toBe('light')
    expect(nextTheme('light')).toBe('dark')
    expect(nextTheme('dark')).toBe('auto')
})

it('follows the system theme until the user picks one, and remembers the choice', async () => {
    mockSystemDark(true)
    const wrapper = mount(ThemeToggle)
    await flushPromises()
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('Theme: System. Switch to Light.')
    expect(html().contains('dark')).toBe(true)

    await button.trigger('click')
    await flushPromises()
    expect(button.attributes('aria-label')).toBe('Theme: Light. Switch to Dark.')
    expect(html().contains('dark')).toBe(false)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light')

    await button.trigger('click')
    await flushPromises()
    expect(html().contains('dark')).toBe(true)
    expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark')
})

it('starts light when the system is light and nothing is stored', async () => {
    mockSystemDark(false)
    mount(ThemeToggle)
    await flushPromises()
    expect(html().contains('dark')).toBe(false)
})
