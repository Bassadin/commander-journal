<script setup lang="ts">
import type { Deck, Game, GameResult } from '@commander-journal/shared'
import { computed, onMounted, ref, watch } from 'vue'
import { RefreshCwIcon, SlidersHorizontalIcon, UsersIcon } from '@lucide/vue'
import ManaPips from '@/components/ManaPips.vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { api } from '@/lib/api'

const props = defineProps<{ refreshKey?: number }>()
const games = ref<Game[]>([])
const decks = ref<Deck[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
const filters = ref<{ deckId: string; result: '' | GameResult; from: string; to: string }>({
    deckId: '',
    result: '',
    from: '',
    to: '',
})
const activeFilters = computed(() => Object.values(filters.value).filter(Boolean).length)
let latestRequest = 0

function formatDate(date: string) {
    return new Intl.DateTimeFormat('en', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date(`${date}T12:00:00`))
}

async function load() {
    const requestId = ++latestRequest
    loading.value = true
    error.value = null
    try {
        const result = await api.games({
            ...filters.value,
            result: filters.value.result || undefined,
            limit: 1000,
        })
        if (requestId === latestRequest) games.value = result
    } catch (caught) {
        if (requestId === latestRequest) {
            error.value =
                caught instanceof Error ? caught.message : 'Could not load the game history.'
        }
    } finally {
        if (requestId === latestRequest) loading.value = false
    }
}

function resetFilters() {
    filters.value = { deckId: '', result: '', from: '', to: '' }
}

onMounted(async () => {
    void load()
    try {
        decks.value = await api.decks(true)
    } catch {
        /* history works without deck choices */
    }
})
watch(filters, load, { deep: true })
watch(() => props.refreshKey, load)
</script>

<template>
    <main class="games-page">
        <section class="page-heading">
            <div>
                <p class="eyebrow">The record</p>
                <h1>Game history</h1>
                <p>Explore every recorded pod and narrow it down when you need an answer.</p>
            </div>
        </section>

        <Card class="history-filters">
            <CardHeader>
                <div>
                    <p class="eyebrow">Filter</p>
                    <CardTitle
                        ><SlidersHorizontalIcon :size="16" />
                        {{ activeFilters ? `${activeFilters} active` : 'All games' }}</CardTitle
                    >
                </div>
                <button
                    v-if="activeFilters"
                    class="text-button"
                    type="button"
                    @click="resetFilters"
                >
                    Clear filters
                </button>
            </CardHeader>
            <CardContent class="filter-grid">
                <div class="grid gap-2">
                    <Label for="history-deck">Deck</Label
                    ><select id="history-deck" v-model="filters.deckId" class="form-select">
                        <option value="">All decks</option>
                        <option v-for="deck in decks" :key="deck.id" :value="deck.id">
                            {{ deck.name }}
                        </option>
                    </select>
                </div>
                <div class="grid gap-2">
                    <Label for="history-result">Result</Label
                    ><select id="history-result" v-model="filters.result" class="form-select">
                        <option value="">All results</option>
                        <option value="win">Wins</option>
                        <option value="loss">Losses</option>
                    </select>
                </div>
                <div class="grid gap-2">
                    <Label for="history-from">From</Label
                    ><input
                        id="history-from"
                        v-model="filters.from"
                        class="form-input"
                        type="date"
                    />
                </div>
                <div class="grid gap-2">
                    <Label for="history-to">To</Label
                    ><input id="history-to" v-model="filters.to" class="form-input" type="date" />
                </div>
            </CardContent>
        </Card>

        <div v-if="loading" class="state-panel">
            <RefreshCwIcon class="spin" /> Loading your games…
        </div>
        <div v-else-if="error" class="state-panel error-state">{{ error }}</div>
        <Card v-else class="recent-card history-card">
            <CardHeader
                ><div>
                    <p class="eyebrow">Matches</p>
                    <CardTitle
                        >{{ games.length }} {{ games.length === 1 ? 'game' : 'games' }}</CardTitle
                    >
                </div></CardHeader
            >
            <CardContent>
                <div v-if="games.length" class="table-scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Deck</th>
                                <th>Pod</th>
                                <th>First</th>
                                <th>Casts</th>
                                <th>Result</th>
                                <th>Notes</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="game in games" :key="game.id">
                                <td>{{ formatDate(game.playedAt) }}</td>
                                <td>
                                    <div class="table-deck">
                                        <span>{{ game.deck.name.slice(0, 1) }}</span>
                                        <div>
                                            <strong>{{ game.deck.name }}</strong
                                            ><ManaPips :colors="game.deck.colors" />
                                        </div>
                                    </div>
                                </td>
                                <td><UsersIcon :size="15" /> {{ game.playerCount }}</td>
                                <td>{{ game.wentFirst ? 'Yes' : 'No' }}</td>
                                <td>{{ game.commanderCasts ?? '—' }}</td>
                                <td>
                                    <Badge
                                        :class="
                                            game.result === 'win' ? 'result-win' : 'result-loss'
                                        "
                                        >{{ game.result }}</Badge
                                    >
                                </td>
                                <td class="notes-cell">{{ game.notes || '—' }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-else class="empty-history">No games match these filters.</div>
            </CardContent>
        </Card>
    </main>
</template>
