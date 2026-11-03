<script setup lang="ts">
import type { Game } from '@commander-journal/shared'
import ManaPips from '@/components/ManaPips.vue'
defineProps<{ deck: Game['deck'] }>()
</script>
<template>
    <div class="table-deck">
        <span>{{ deck.name.slice(0, 1) }}</span>
        <div>
            <strong>{{ deck.name }}</strong
            ><ManaPips :colors="deck.colors" />
        </div>
    </div>
</template>
