import { afterEach, expect, it } from 'vitest'
import { createMemoryHistory, createRouter, type RouteLocationNormalized } from 'vue-router'
import { createScrollBehavior } from './navigation'

const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/', component: {} }],
})
const route = (path: string): RouteLocationNormalized => ({
    ...router.resolve(path),
    name: 'overview',
})
const from = route('/')
afterEach(() => document.body.replaceChildren())

it('scrolls to existing anchors and restores saved positions', async () => {
    const scroll = createScrollBehavior()
    const el = document.createElement('section')
    el.id = 'analytics'
    document.body.append(el)
    expect(await scroll(route('/#analytics'), from, null)).toEqual({
        el,
        top: 80,
        behavior: 'smooth',
    })
    expect(await scroll(from, from, { left: 2, top: 350 })).toEqual({ left: 2, top: 350 })
    expect(await scroll(from, from, null)).toEqual({ left: 0, top: 0 })
})

it('waits for dashboard data to render an anchor', async () => {
    const scroll = createScrollBehavior()
    const result = scroll(route('/#analytics'), from, null)
    const unrelated = document.createElement('div')
    document.body.append(unrelated)
    await Promise.resolve()
    const el = document.createElement('section')
    el.id = 'analytics'
    document.body.append(el)
    expect(await result).toEqual({ el, top: 80, behavior: 'smooth' })
})

it('cancels pending anchor scrolling when navigating away', async () => {
    const scroll = createScrollBehavior()
    const result = scroll(route('/#analytics'), from, null)
    await scroll(from, from, null)
    expect(await result).toBe(false)
})
