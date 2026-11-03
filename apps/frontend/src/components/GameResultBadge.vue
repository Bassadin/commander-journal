<script setup lang="ts">
import type { GameResult } from '@commander-journal/shared'
import { Badge } from '@/components/ui/badge'
defineProps<{ result: GameResult }>()
</script>
<template>
    <Badge :class="result === 'win' ? 'result-win' : 'result-loss'">{{ result }}</Badge>
</template>
