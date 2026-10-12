<script setup lang="ts">
import { computed } from 'vue'
import { Button } from '@/components/ui/button'
const props = defineProps<{ total: number; offset: number; limit: number; loading?: boolean }>()
defineEmits<{ change: [offset: number] }>()
const first = computed(() => (props.total ? props.offset + 1 : 0))
const last = computed(() => Math.min(props.offset + props.limit, props.total))
</script>
<template>
    <nav class="pagination-controls" aria-label="Game history pages">
        <span aria-live="polite">{{ first }}–{{ last }} of {{ total }}</span>
        <div class="action-row">
            <Button
                variant="outline"
                :disabled="loading || offset === 0"
                @click="$emit('change', Math.max(0, offset - limit))"
                >Previous</Button
            >
            <Button
                variant="outline"
                :disabled="loading || offset + limit >= total"
                @click="$emit('change', offset + limit)"
                >Next</Button
            >
        </div>
    </nav>
</template>
