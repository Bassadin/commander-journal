<script setup lang="ts">
import type { Game } from '@commander-journal/shared'
import { RouterLink } from 'vue-router'
import ManaPips from '@/components/ManaPips.vue'
defineProps<{ deck: Game['deck'] }>()
</script>
<template>
    <div class="table-deck">
        <span>{{ deck.name.slice(0, 1) }}</span>
        <div>
            <RouterLink :to="{ path: '/decks', query: { deck: deck.id } }" class="entity-link"
                ><strong>{{ deck.name }}</strong></RouterLink
            ><ManaPips :colors="deck.colors" />
        </div>
    </div>
</template>
