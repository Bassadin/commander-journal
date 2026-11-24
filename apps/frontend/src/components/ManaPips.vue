<script setup lang="ts">
import { computed } from 'vue'
import { colorOptions } from '@/lib/colors'
const props = defineProps<{ colors: string[] }>()

const names: Record<string, string> = Object.fromEntries(
    colorOptions.map((color) => [color.value, color.label]),
)

// An empty identity has nothing to announce, so it gets no role or label
// rather than an unnamed image.
const label = computed(() => props.colors.map((color) => names[color]).join(', ') || undefined)
</script>

<template>
    <span class="mana-pips" :role="label ? 'img' : undefined" :aria-label="label">
        <span
            v-for="color in colors"
            :key="color"
            class="mana-pip"
            :class="`mana-${color.toLowerCase()}`"
            aria-hidden="true"
            >{{ color }}</span
        >
    </span>
</template>
