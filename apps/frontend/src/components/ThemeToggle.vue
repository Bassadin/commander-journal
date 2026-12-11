<script setup lang="ts">
import { computed } from 'vue'
import { MonitorIcon, MoonIcon, SunIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { nextTheme, themeLabel, useTheme } from '@/lib/theme'

const { choice, cycle } = useTheme()
const icons = { auto: MonitorIcon, light: SunIcon, dark: MoonIcon }
const label = computed(
    () => `Theme: ${themeLabel(choice.value)}. Switch to ${themeLabel(nextTheme(choice.value))}.`,
)
</script>

<template>
    <Button
        class="theme-toggle"
        variant="ghost"
        size="icon"
        :aria-label="label"
        :title="label"
        @click="cycle"
    >
        <component :is="icons[choice]" />
    </Button>
</template>
