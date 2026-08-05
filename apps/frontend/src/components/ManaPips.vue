<script setup lang="ts">
defineProps<{ colors: string[] }>()

const names: Record<string, string> = {
    W: 'White',
    U: 'Blue',
    B: 'Black',
    R: 'Red',
    G: 'Green',
    C: 'Colorless',
}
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
