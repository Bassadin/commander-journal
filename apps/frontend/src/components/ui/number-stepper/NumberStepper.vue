<script setup lang="ts">
import type { HTMLAttributes } from 'vue'
import { computed } from 'vue'
import { MinusIcon, PlusIcon } from '@lucide/vue'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'

defineOptions({ inheritAttrs: false })

const props = withDefaults(
    defineProps<{
        min?: number
        max?: number
        step?: number
        class?: HTMLAttributes['class']
    }>(),
    { min: 0, max: Number.POSITIVE_INFINITY, step: 1 },
)

/** An empty string means "no value", e.g. unknown commander casts. */
const model = defineModel<string | number>({ required: true })

const current = computed(() => (model.value === '' ? null : Number(model.value)))
const canDecrement = computed(() => current.value !== null && current.value > props.min)
const canIncrement = computed(() => current.value === null || current.value < props.max)

function change(direction: 1 | -1) {
    const base = current.value ?? (direction === 1 ? props.min - props.step : props.min)
    model.value = Math.min(props.max, Math.max(props.min, base + direction * props.step))
}
</script>

<template>
    <div data-slot="number-stepper" :class="cn('flex items-stretch gap-2', props.class)">
        <Button
            type="button"
            variant="outline"
            size="icon-lg"
            class="shrink-0 h-10 w-12"
            aria-label="Decrease"
            :disabled="!canDecrement"
            @click="change(-1)"
        >
            <MinusIcon />
        </Button>
        <Input
            v-model="model"
            v-bind="$attrs"
            type="number"
            inputmode="numeric"
            :min="min"
            :max="max"
            :step="step"
            class="h-10 text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        />
        <Button
            type="button"
            variant="outline"
            size="icon-lg"
            class="shrink-0 h-10 w-12"
            aria-label="Increase"
            :disabled="!canIncrement"
            @click="change(1)"
        >
            <PlusIcon />
        </Button>
    </div>
</template>
