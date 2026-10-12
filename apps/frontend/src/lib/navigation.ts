import type { RouterScrollBehavior } from 'vue-router'

export function createScrollBehavior(): RouterScrollBehavior {
    let cancelPending: (() => void) | undefined
    return (to, _from, savedPosition) => {
        cancelPending?.()
        cancelPending = undefined
        if (savedPosition) return savedPosition
        if (!to.hash) return { left: 0, top: 0 }
        const target = () => document.getElementById(to.hash.slice(1))
        const position = (el: HTMLElement) => ({ el, top: 80, behavior: 'smooth' as const })
        const existing = target()
        if (existing) return position(existing)
        // Dashboard sections arrive after the API response, including on deep links.
        return new Promise((resolve) => {
            const observer = new MutationObserver(() => {
                const el = target()
                if (el) {
                    observer.disconnect()
                    cancelPending = undefined
                    resolve(position(el))
                }
            })
            observer.observe(document.body, { childList: true, subtree: true })
            cancelPending = () => {
                observer.disconnect()
                resolve(false)
            }
        })
    }
}
