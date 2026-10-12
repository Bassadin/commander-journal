<script setup lang="ts">
import type { Dashboard } from '@commander-journal/shared'
import { onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import {
    BookOpenIcon,
    CalendarDaysIcon,
    ChevronRightIcon,
    RefreshCwIcon,
    SwordsIcon,
    TrophyIcon,
    UsersIcon,
} from '@lucide/vue'
import ManaPips from '@/components/ManaPips.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import MonthlyActivityChart from '@/components/MonthlyActivityChart.vue'
import GameInsights from '@/components/GameInsights.vue'
import PodSizeReport from '@/components/PodSizeReport.vue'
import DeckPerformanceReport from '@/components/DeckPerformanceReport.vue'
import { Separator } from '@/components/ui/separator'
import { api } from '@/lib/api'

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
        error.value = caught instanceof Error ? caught.message : 'Could not load the dashboard.'
    } finally {
        loading.value = false
    }
}

function formatDate(date: string) {
    return new Intl.DateTimeFormat('en', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    }).format(new Date(`${date}T12:00:00`))
}

watch(() => props.refreshKey, load)
onMounted(load)
</script>

<template>
    <main id="dashboard">
        <section class="page-heading">
            <div>
                <p class="eyebrow">Your command zone</p>
                <h1>Good evening, Basti.</h1>
                <p>Here’s how your decks have been performing at the table.</p>
            </div>
            <div class="heading-date">
                <CalendarDaysIcon :size="16" /> Updated from your local journal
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

        <template v-else-if="dashboard">
            <section class="metric-grid" aria-label="Summary statistics">
                <Card>
                    <CardHeader
                        ><CardTitle>Total games</CardTitle
                        ><span class="metric-icon"><BookOpenIcon /></span
                    ></CardHeader>
                    <CardContent
                        ><strong>{{ dashboard.totals.games }}</strong
                        ><small>all recorded matches</small></CardContent
                    >
                </Card>
                <Card>
                    <CardHeader
                        ><CardTitle>Win rate</CardTitle
                        ><span class="metric-icon win"><TrophyIcon /></span
                    ></CardHeader>
                    <CardContent
                        ><strong>{{ dashboard.totals.winRate }}%</strong
                        ><small>{{ dashboard.totals.wins }} victories</small></CardContent
                    >
                </Card>
                <Card>
                    <CardHeader
                        ><CardTitle>Most played</CardTitle
                        ><span class="metric-icon"><SwordsIcon /></span
                    ></CardHeader>
                    <CardContent
                        ><strong class="metric-name">{{
                            dashboard.totals.favoriteDeck ?? '—'
                        }}</strong
                        ><small
                            >{{ dashboard.totals.favoriteDeckGames }}
                            {{ dashboard.totals.favoriteDeckGames === 1 ? 'game' : 'games' }} with
                            this deck</small
                        ></CardContent
                    >
                </Card>
                <Card>
                    <CardHeader
                        ><CardTitle>Average pod</CardTitle
                        ><span class="metric-icon"><UsersIcon /></span
                    ></CardHeader>
                    <CardContent
                        ><strong>{{ dashboard.totals.averagePlayerCount }}</strong
                        ><small>players per game</small></CardContent
                    >
                </Card>
            </section>

            <section id="analytics" class="analytics-grid">
                <GameInsights :turn-order="dashboard.turnOrder" :streaks="dashboard.winStreaks" />
                <PodSizeReport :performance="dashboard.podSize" />
                <MonthlyActivityChart :months="dashboard.byMonth" />

                <DeckPerformanceReport :decks="dashboard.byDeck" />
            </section>

            <Card id="recent" class="recent-card">
                <CardHeader>
                    <div>
                        <p class="eyebrow">Latest entries</p>
                        <CardTitle>Recent games</CardTitle>
                    </div>
                    <Button as-child variant="ghost" size="sm"
                        ><RouterLink to="/games">View all <ChevronRightIcon /></RouterLink
                    ></Button>
                </CardHeader>
                <CardContent>
                    <div class="table-scroll">
                        <table>
                            <thead>
                                <tr>
                                    <th>Date</th>
                                    <th>Deck</th>
                                    <th>Pod</th>
                                    <th>Result</th>
                                    <th>Notes</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr v-for="game in dashboard.recentGames" :key="game.id">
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
                </CardContent>
            </Card>
        </template>

        <Separator />
        <footer id="about">
            <span>Commander Journal · local-first draft</span
            ><span>Vue · shadcn-vue · Deno · Drizzle · SQLite</span>
        </footer>
    </main>
</template>
