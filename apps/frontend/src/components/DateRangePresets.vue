<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
import { dateRange, type DatePreset } from '@/lib/date-ranges'

const props = defineProps<{ from: string; to: string }>()
const emit = defineEmits<{ change: [range: { from: string; to: string }] }>()
const presets: { id: DatePreset; label: string }[] = [
    { id: 'all', label: 'All time' },
    { id: 'week', label: 'Last 7 days' },
    { id: 'month', label: 'Last 30 days' },
    { id: 'year', label: 'This year' },
]
const active = computed(
    () =>
        presets.find(({ id }) => {
            const range = dateRange(id)
            return range.from === props.from && range.to === props.to
        })?.id,
)
</script>

<template>
    <div class="date-presets" role="group" aria-label="Quick date filters">
        <Button
            v-for="preset in presets"
            :key="preset.id"
            size="sm"
            :variant="active === preset.id ? 'default' : 'outline'"
            :aria-pressed="active === preset.id"
            @click="emit('change', dateRange(preset.id))"
        >
            {{ preset.label }}
        </Button>
    </div>
</template>

<style scoped>
.date-presets {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    grid-column: 1 / -1;
}
</style>
