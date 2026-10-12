<script setup lang="ts">
import { colorOptions } from '@/lib/colors'
defineProps<{ colors: string[] }>()

const names: Record<string, string> = Object.fromEntries(
    colorOptions.map((color) => [color.value, color.label]),
)
</script>

<template>
    <span class="mana-pips" :aria-label="colors.map((color) => names[color]).join(', ')">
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
