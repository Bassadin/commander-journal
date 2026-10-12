<script setup lang="ts">
import type { TurnOrderPerformance, WinStreaks } from '@commander-journal/shared'
import { computed } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const props = defineProps<{ turnOrder: TurnOrderPerformance; streaks: WinStreaks }>()
const groups = computed(() => [
    {
        label: 'Went first',
        winRate: props.turnOrder.adjusted.wentFirstWinRate,
        games: props.turnOrder.adjusted.wentFirstGames,
    },
    {
        label: 'Did not go first',
        winRate: props.turnOrder.adjusted.didNotGoFirstWinRate,
        games: props.turnOrder.adjusted.didNotGoFirstGames,
    },
])
const comparison = computed(() => {
    const points = props.turnOrder.adjusted.advantagePoints
    if (points === null)
        return 'Record games in both turn-order groups at the same pod size to compare.'
    if (points === 0) return 'No observed difference in win rate.'
    return `${points > 0 ? '+' : ''}${points} percentage points when going first`
})
</script>

<template>
    <div class="insights-grid">
        <Card class="turn-order-card">
            <CardHeader
                ><div>
                    <p class="eyebrow">Turn order</p>
                    <CardTitle>Going first</CardTitle>
                </div>
                <Badge variant="outline">Lifetime</Badge></CardHeader
            >
            <CardContent>
                <p class="field-hint">Pod-adjusted win rates</p>
                <div class="insight-metrics">
                    <div v-for="group in groups" :key="group.label">
                        <span>{{ group.label }}</span>
                        <strong>{{ group.winRate === null ? '—' : `${group.winRate}%` }}</strong>
                        <small
                            >{{ group.games }} {{ group.games === 1 ? 'game' : 'games' }} in shared
                            pod sizes</small
                        >
                    </div>
                </div>
                <p class="insight-comparison">{{ comparison }}</p>
                <p v-if="turnOrder.adjusted.playerCounts.length" class="field-hint">
                    Same pod-size mix · {{ turnOrder.adjusted.playerCounts.join(', ') }} players
                </p>
                <p class="field-hint">
                    Adjusted for pod size; deck choice can still affect the comparison.
                </p>
            </CardContent>
        </Card>
        <Card class="streak-card">
            <CardHeader
                ><div>
                    <p class="eyebrow">Consecutive victories</p>
                    <CardTitle>Win streaks</CardTitle>
                </div>
                <Badge variant="outline">Lifetime</Badge></CardHeader
            >
            <CardContent>
                <div class="insight-metrics">
                    <div
                        v-for="streak in [
                            { label: 'Current win streak', count: streaks.current },
                            { label: 'Longest win streak', count: streaks.best },
                        ]"
                        :key="streak.label"
                    >
                        <span>{{ streak.label }}</span
                        ><strong>{{ streak.count }}</strong>
                        <small>{{ streak.count === 1 ? 'win' : 'wins' }} in a row</small>
                    </div>
                </div>
                <p class="field-hint streak-note">
                    Across all decks, in game history order. Games on the same date follow that
                    order too.
                </p>
            </CardContent>
        </Card>
    </div>
</template>

<style scoped>
.insights-grid {
    grid-column: 1 / -1;
    display: grid;
    grid-template-columns: minmax(0, 1.35fr) minmax(330px, 0.85fr);
    gap: 14px;
}
.insights-grid :deep([data-slot='card-content']) {
    padding: 6px 20px 20px;
}
.insight-metrics {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 16px;
}
.insight-metrics > div {
    display: grid;
    gap: 5px;
}
.insight-metrics span,
.insight-metrics small {
    font-size: 11px;
    color: var(--muted-foreground);
}
.insight-metrics strong {
    font-size: 28px;
    font-weight: 600;
    line-height: 1.2;
}
.insight-comparison {
    margin: 16px 0 5px;
    font-size: 12px;
    font-weight: 600;
}
.streak-note {
    margin-top: 20px;
}
@media (max-width: 1000px) {
    .insights-grid {
        grid-template-columns: 1fr;
    }
}
</style>
