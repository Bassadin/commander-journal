<script setup lang="ts">
import { computed } from 'vue'
import { colorIdentity, colorName, colorOptions, compareColors } from '@/lib/colors'
const props = defineProps<{ identities: string[][]; label?: string }>()
const model = defineModel<string>({ default: 'all' })
const combinations = computed(() =>
    [...new Set(props.identities.map(colorIdentity))]
        .filter((identity) => identity.length > 1)
        .map((identity) => ({ identity, name: colorName([...identity]) }))
        .sort((a, b) => compareColors([...a.identity], [...b.identity])),
)
</script>
<template>
    <select
        v-model="model"
        class="form-select color-identity-filter"
        :aria-label="label ?? 'Filter decks by color'"
    >
        <option value="all">All colors</option>
        <optgroup label="Contains color">
            <option
                v-for="color in colorOptions.filter((color) => color.value !== 'C')"
                :key="color.value"
                :value="`contains:${color.value}`"
            >
                {{ color.label }}
            </option>
            <option value="identity:">Colorless</option>
            <option value="identity:?">Colors not set</option>
        </optgroup>
        <optgroup v-if="combinations.length" label="Exact combination">
            <option
                v-for="combination in combinations"
                :key="combination.identity"
                :value="`identity:${combination.identity}`"
            >
                {{ combination.name }} ({{ combination.identity }})
            </option>
        </optgroup>
    </select>
</template>
