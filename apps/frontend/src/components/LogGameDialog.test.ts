import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import LogGameDialog from './LogGameDialog.vue'
import { api, ApiRequestError } from '@/lib/api'
import { deck, game } from '../test-fixtures'

vi.mock('@/lib/api', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@/lib/api')>()
    return {
        ...actual,
        api: Object.fromEntries(Object.keys(actual.api).map((key) => [key, vi.fn()])),
    }
})

it('edits an existing archived game with the same form and shows field errors', async () => {
    const wrapper = mount(LogGameDialog, {
        props: { decks: [{ ...deck, active: false }], game: { ...game, commanderCasts: null } },
        attachTo: document.body,
    })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(document.querySelector<HTMLInputElement>('#casts')?.value).toBe('')
    vi.mocked(api.updateGame).mockRejectedValueOnce(
        new ApiRequestError('Check fields', 422, { commanderCasts: 'Use a whole number' }),
    )
    await submit()
    expect(document.querySelector('#casts')?.getAttribute('aria-invalid')).toBe('true')
    expect(document.body.textContent).toContain('Use a whole number')
    vi.mocked(api.updateGame).mockResolvedValueOnce(game)
    input('casts', '2')
    await flushPromises()
    await submit()
    expect(api.updateGame).toHaveBeenLastCalledWith(
        game.id,
        expect.objectContaining({ commanderCasts: 2, deckId: deck.id }),
    )
    expect(wrapper.emitted('created')).toHaveLength(1)
})
beforeEach(() => vi.mocked(api.createGame).mockResolvedValue(game))
afterEach(() => document.body.replaceChildren())
enableAutoUnmount(afterEach)

async function openDialog(decks = [deck]) {
    const wrapper = mount(LogGameDialog, { props: { decks }, attachTo: document.body })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    return wrapper
}

function input(id: string, value: string) {
    const element = document.querySelector<HTMLInputElement>(`#${id}`)!
    element.value = value
    element.dispatchEvent(new Event('input', { bubbles: true }))
}

async function submit() {
    document
        .querySelector('form')!
        .dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
    await flushPromises()
}

it('logs a game and preserves unknown casts as null', async () => {
    const wrapper = await openDialog()
    input('played-at', '2026-08-05')
    input('casts', '')
    input('notes', '  Great finish  ')
    await flushPromises()
    await submit()
    expect(api.createGame).toHaveBeenCalledWith({
        playedAt: '2026-08-05',
        playerCount: 4,
        deckId: deck.id,
        result: 'loss',
        wentFirst: false,
        commanderCasts: null,
        notes: 'Great finish',
    })
    expect(wrapper.emitted('created')).toHaveLength(1)
})

it('searches commanders and selects decks with the keyboard', async () => {
    const other = {
        ...deck,
        id: 'deck-2',
        name: 'Blue deck',
        commander: 'Talrand',
        commanderBracket: null,
    }
    const wrapper = await openDialog([deck, other])
    const search = document.querySelector<HTMLInputElement>('#deck-search')!
    search.dispatchEvent(new FocusEvent('focus'))
    input('deck-search', 'talrand')
    await flushPromises()
    expect(document.querySelector('[role=listbox]')?.textContent).toContain('Blue deck')
    expect(document.querySelector('[role=listbox]')?.textContent).not.toContain('Windgrace')
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }))
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    await submit()
    expect(api.createGame).toHaveBeenCalledWith(
        expect.objectContaining({ deckId: other.id, notes: null, commanderCasts: 1 }),
    )
    expect(wrapper.emitted('created')).toHaveLength(1)
})

it('opens the same form from the floating new game button', async () => {
    const wrapper = mount(LogGameDialog, {
        props: { decks: [deck], floating: true },
        attachTo: document.body,
    })
    const button = wrapper.get('button')
    expect(button.attributes('aria-label')).toBe('New game')
    expect(button.text()).toBe('')
    await button.trigger('click')
    await flushPromises()
    expect(document.body.textContent).toContain('Log a Commander game')
})

it('lists every deck when focusing the picker with a deck already selected', async () => {
    await openDialog([deck, { ...deck, id: 'deck-2', name: 'Blue deck', commander: 'Talrand' }])
    const search = document.querySelector<HTMLInputElement>('#deck-search')!
    search.dispatchEvent(new FocusEvent('focus'))
    await flushPromises()
    expect(document.querySelectorAll('[role=option]')).toHaveLength(2)
    expect(document.body.textContent).not.toContain('No deck or commander matches')
})

it('refreshes the default date when reopened but keeps a chosen backdate', async () => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date(2026, 0, 3, 23))
    const wrapper = mount(LogGameDialog, { props: { decks: [deck] }, attachTo: document.body })
    vi.setSystemTime(new Date(2026, 0, 4, 1))
    await wrapper.get('button').trigger('click')
    await flushPromises()
    const date = () => document.querySelector<HTMLInputElement>('#played-at')!.value
    expect(date()).toBe('2026-01-04')
    input('played-at', '2025-12-31')
    await flushPromises()
    wrapper.findComponent({ name: 'Dialog' }).vm.$emit('update:open', false)
    await flushPromises()
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(date()).toBe('2025-12-31')
    vi.useRealTimers()
})

it('allows clicking a deck option and handles unmatched search text', async () => {
    await openDialog()
    input('deck-search', 'unknown commander')
    await flushPromises()
    expect(document.body.textContent).toContain('No deck or commander matches')
    const search = document.querySelector<HTMLInputElement>('#deck-search')!
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }))
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    input('deck-search', 'Windgrace')
    await flushPromises()
    document.querySelector<HTMLElement>('[role=option]')!.click()
    await flushPromises()
    expect(search.value).toContain('Lord Windgrace')
    await submit()
    expect(api.createGame).toHaveBeenCalledWith(expect.objectContaining({ deckId: deck.id }))
})

it('retains the dialog and reports save failures', async () => {
    vi.mocked(api.createGame)
        .mockRejectedValueOnce(new Error('Could not save'))
        .mockRejectedValueOnce('failure')
    const wrapper = await openDialog()
    await submit()
    expect(document.body.textContent).toContain('Could not save')
    expect(wrapper.emitted('created')).toBeUndefined()
    await submit()
    expect(document.body.textContent).toContain('Could not save the game')
})

it('disables saving without decks and selects a deck when choices arrive', async () => {
    const wrapper = await openDialog([])
    expect(document.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(true)
    await wrapper.setProps({ decks: [deck] })
    expect(document.querySelector<HTMLButtonElement>('button[type=submit]')?.disabled).toBe(false)
    await wrapper.setProps({ decks: [{ ...deck, name: 'Renamed' }] })
    expect(document.querySelector<HTMLInputElement>('#deck-search')?.value).toContain('Renamed')
})

it('restores the selected label on blur and reopens the list with Enter', async () => {
    await openDialog()
    const search = document.querySelector<HTMLInputElement>('#deck-search')!
    search.dispatchEvent(new FocusEvent('focus'))
    await flushPromises()
    search.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await flushPromises()
    expect(search.value).toContain('Windgrace')
    search.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }))
    await flushPromises()
    expect(search.getAttribute('aria-expanded')).toBe('true')
    input('deck-search', 'invalid')
    await flushPromises()
    search.dispatchEvent(new FocusEvent('focusout', { bubbles: true }))
    await flushPromises()
    expect(search.value).toBe('')
})

it('shows an icon-only pencil to edit a game and a plus on the log game button', () => {
    const edit = mount(LogGameDialog, { props: { decks: [deck], game } })
    expect(edit.get('button').text()).toBe('')
    expect(edit.get('button').attributes('aria-label')).toBe('Edit game')
    expect(edit.get('button svg').classes().join(' ')).toContain('pencil')
    const log = mount(LogGameDialog, { props: { decks: [deck] } })
    expect(log.get('button').text()).toBe('Log game')
    expect(log.get('button svg').classes().join(' ')).toContain('plus')
})
