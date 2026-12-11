import { computed } from 'vue'
import { useColorMode } from '@vueuse/core'

export type ThemeChoice = 'auto' | 'light' | 'dark'

/** localStorage key for the theme choice. index.html reads it too, before the app loads. */
export const THEME_STORAGE_KEY = 'commander-journal-theme'

const order: ThemeChoice[] = ['auto', 'light', 'dark']
const labels: Record<ThemeChoice, string> = { auto: 'System', light: 'Light', dark: 'Dark' }

export function themeLabel(choice: ThemeChoice) {
    return labels[choice]
}

export function nextTheme(choice: ThemeChoice): ThemeChoice {
    return order[(order.indexOf(choice) + 1) % order.length]!
}

/**
 * The user's theme choice. "auto" follows the operating system. The .dark class
 * on <html> switches the color tokens in tokens.css.
 */
export function useTheme() {
    const { store } = useColorMode({ storageKey: THEME_STORAGE_KEY, disableTransition: true })
    const choice = computed<ThemeChoice>({
        get: () => store.value,
        set: (value) => {
            store.value = value
        },
    })
    function cycle() {
        choice.value = nextTheme(choice.value)
    }
    return { choice, cycle }
}
