<script setup lang="ts">
import type { Dashboard } from '@commander-journal/shared'
import { onMounted, ref, watch } from 'vue'
import { RefreshCwIcon } from '@lucide/vue'
import DeckPerformanceReport from '@/components/DeckPerformanceReport.vue'
import GameInsights from '@/components/GameInsights.vue'
import PodSizeReport from '@/components/PodSizeReport.vue'
import { Button } from '@/components/ui/button'
import { api, errorMessage } from '@/lib/api'

const props = defineProps<{ refreshKey?: number }>()
const dashboard = ref<Dashboard | null>(null)
const loading = ref(true)
const error = ref<string | null>(null)
async function load() {
    loading.value = true
    error.value = null
    try {
        dashboard.value = await api.dashboard()
    } catch (caught) {
        error.value = errorMessage(caught, 'Could not load the analytics.')
    } finally {
        loading.value = false
    }
}

watch(() => props.refreshKey, load)
onMounted(load)
</script>

<template>
    <main id="analytics">
        <section class="page-heading">
            <div>
                <p class="eyebrow">Beyond the totals</p>
                <h1>Analytics</h1>
                <p>Deck performance, turn order, streaks and win rates adjusted for pod size.</p>
            </div>
        </section>

        <div v-if="loading" class="state-panel">
            <RefreshCwIcon class="spin" /> Loading your games…
        </div>
        <div v-else-if="error" class="state-panel error-state">
            <div>
                <strong>Couldn’t reach the journal API.</strong><span>{{ error }}</span>
            </div>
            <Button variant="outline" @click="load">Try again</Button>
        </div>

        <section v-else-if="dashboard" class="analytics-grid single-column">
            <DeckPerformanceReport :decks="dashboard.byDeck" />
            <GameInsights :turn-order="dashboard.turnOrder" :streaks="dashboard.winStreaks" />
            <PodSizeReport :performance="dashboard.podSize" />
        </section>
    </main>
</template>
