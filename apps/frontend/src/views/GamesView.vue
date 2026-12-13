<script setup lang="ts">
import type { Deck, Game, GameResult } from '@commander-journal/shared'
import { computed, inject, onMounted, ref, watch } from 'vue'
import { routerKey } from 'vue-router'
import { RefreshCwIcon, SlidersHorizontalIcon, UsersIcon } from '@lucide/vue'
import GameDeckCell from '@/components/GameDeckCell.vue'
import GameResultBadge from '@/components/GameResultBadge.vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { api, errorMessage } from '@/lib/api'
import { formatGameDate } from '@/lib/dates'
import LogGameDialog from '@/components/LogGameDialog.vue'
import DeleteGameDialog from '@/components/DeleteGameDialog.vue'
import PaginationControls from '@/components/PaginationControls.vue'
import DateRangePresets from '@/components/DateRangePresets.vue'
import CsvTransfer from '@/components/CsvTransfer.vue'

const props = defineProps<{
    refreshKey?: number
    deckId?: string
    result?: string
    from?: string
    to?: string
}>()
const total = ref(0),
    offset = ref(0)
const limit = 25
const games = ref<Game[]>([])
const decks = ref<Deck[]>([])
const loading = ref(true)
const error = ref<string | null>(null)
type HistoryFilters = { deckId: string; result: '' | GameResult; from: string; to: string }
// Filters live in the URL (?deck=&result=&from=&to=) so other pages can link to a filtered history.
function filtersFromProps(): HistoryFilters {
    return {
        deckId: props.deckId ?? '',
        result: props.result === 'win' || props.result === 'loss' ? props.result : '',
        from: props.from ?? '',
        to: props.to ?? '',
    }
}
const filters = ref<HistoryFilters>(filtersFromProps())
const router = inject(routerKey, null)
const activeFilters = computed(() => Object.values(filters.value).filter(Boolean).length)
let latestRequest = 0

async function load() {
    const requestId = ++latestRequest
    loading.value = true
    error.value = null
    try {
        const result = await api.gamePage({
            ...filters.value,
            result: filters.value.result || undefined,
            limit,
            offset: offset.value,
        })
        if (requestId === latestRequest) {
            total.value = result.total
            if (offset.value >= result.total && offset.value > 0) {
                offset.value = Math.max(0, Math.ceil(result.total / limit) - 1) * limit
                await load()
                return
            }
            games.value = result.items
        }
    } catch (caught) {
        if (requestId === latestRequest) {
            error.value = errorMessage(caught, 'Could not load the game history.')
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
watch(
    filters,
    ({ deckId, result, from, to }) => {
        offset.value = 0
        void load()
        if (!router) return
        const current = router.currentRoute.value
        const query = { ...current.query, deck: deckId, result, from, to }
        for (const key of ['deck', 'result', 'from', 'to'] as const)
            if (!query[key]) delete query[key]
        void router.replace({ query, hash: current.hash })
    },
    { deep: true },
)
watch(
    () => [props.deckId, props.result, props.from, props.to],
    () => {
        const next = filtersFromProps()
        if (JSON.stringify(next) !== JSON.stringify(filters.value)) filters.value = next
    },
)
watch(() => props.refreshKey, load)
async function changed() {
    await load()
}
function changePage(next: number) {
    offset.value = next
    void load()
}
</script>

<template>
    <main class="games-page">
        <section class="page-heading">
            <div>
                <p class="eyebrow">The record</p>
                <h1>Game history</h1>
                <p>Explore every recorded pod and narrow it down when you need an answer.</p>
            </div>
            <CsvTransfer resource="games" @imported="changed" />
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
                <DateRangePresets
                    :from="filters.from"
                    :to="filters.to"
                    @change="filters = { ...filters, ...$event }"
                />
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
                    <CardTitle>{{ total }} {{ total === 1 ? 'game' : 'games' }}</CardTitle>
                </div></CardHeader
            >
            <CardContent>
                <div v-if="games.length" class="table-scroll">
                    <table class="history-table">
                        <thead>
                            <tr>
                                <th>Date</th>
                                <th>Deck</th>
                                <th>Pod</th>
                                <th>First</th>
                                <th>Casts</th>
                                <th>Result</th>
                                <th>Notes</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="game in games" :key="game.id">
                                <td class="cell-date">{{ formatGameDate(game.playedAt) }}</td>
                                <td class="cell-deck">
                                    <GameDeckCell :deck="game.deck" />
                                </td>
                                <td class="cell-pod">
                                    <UsersIcon :size="15" /> {{ game.playerCount }}
                                </td>
                                <td class="cell-first">
                                    <Badge :class="game.wentFirst ? 'result-win' : 'result-loss'">{{
                                        game.wentFirst ? 'Yes' : 'No'
                                    }}</Badge>
                                </td>
                                <td class="cell-casts">{{ game.commanderCasts ?? '—' }}</td>
                                <td class="cell-result">
                                    <GameResultBadge :result="game.result" />
                                </td>
                                <td class="notes-cell" :class="{ 'notes-empty': !game.notes }">
                                    {{ game.notes || '—' }}
                                </td>
                                <td class="cell-actions">
                                    <div class="action-row">
                                        <LogGameDialog
                                            :decks="decks"
                                            :game="game"
                                            @created="changed"
                                        /><DeleteGameDialog :game="game" @deleted="changed" />
                                    </div>
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div>
                <div v-else class="empty-history">No games match these filters.</div>
                <PaginationControls
                    :total="total"
                    :offset="offset"
                    :limit="limit"
                    :loading="loading"
                    @change="changePage"
                />
            </CardContent>
        </Card>
    </main>
</template>
