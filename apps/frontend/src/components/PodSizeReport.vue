<script setup lang="ts">
import type { PodSizePerformance } from '@commander-journal/shared'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
defineProps<{ performance: PodSizePerformance }>()
const percent = (value: number | null) => (value === null ? '—' : `${value}%`)
const ratio = (value: number | null) => (value === null ? '—' : `${value.toFixed(2)}×`)
</script>
<template>
    <Card class="pod-size-card">
        <CardHeader
            ><div>
                <p class="eyebrow">A fairer baseline</p>
                <CardTitle>Pod-adjusted performance</CardTitle>
            </div>
            <Badge variant="outline">Lifetime</Badge></CardHeader
        >
        <CardContent>
            <div class="pod-metrics">
                <div>
                    <span>Recorded win rate</span
                    ><strong>{{ percent(performance.overall.winRate) }}</strong>
                </div>
                <div>
                    <span>Equal-chance baseline</span
                    ><strong>{{ percent(performance.overall.baselineWinRate) }}</strong>
                </div>
                <div>
                    <span>Wins vs. baseline</span
                    ><strong>{{ ratio(performance.overall.performanceRatio) }}</strong>
                </div>
            </div>
            <p class="field-hint">
                {{ performance.overall.wins }} wins in {{ performance.overall.games }} games. The
                baseline assumes each player has an equal chance: 25% for four players, 20% for
                five. 1.00× means matching that baseline.
            </p>
            <details v-if="performance.byPlayerCount.length">
                <summary>Win rates by pod size</summary>
                <div class="table-scroll">
                    <table>
                        <thead>
                            <tr>
                                <th>Players</th>
                                <th>Games</th>
                                <th>Wins</th>
                                <th>Win rate</th>
                                <th>Baseline</th>
                                <th>Vs. baseline</th>
                            </tr>
                        </thead>
                        <tbody>
                            <tr v-for="pod in performance.byPlayerCount" :key="pod.playerCount">
                                <td>{{ pod.playerCount }}</td>
                                <td>{{ pod.games }}</td>
                                <td>{{ pod.wins }}</td>
                                <td>{{ percent(pod.winRate) }}</td>
                                <td>{{ percent(pod.baselineWinRate) }}</td>
                                <td>{{ ratio(pod.performanceRatio) }}</td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </details>
        </CardContent>
    </Card>
</template>
<style scoped>
.pod-size-card {
    grid-column: 1 / -1;
}
.pod-size-card :deep([data-slot='card-content']) {
    padding: 6px 20px 20px;
}
.pod-metrics {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 16px;
    margin-bottom: 12px;
}
.pod-metrics > div {
    display: grid;
    gap: 5px;
}
.pod-metrics span {
    color: var(--muted-foreground);
    font-size: 11px;
}
.pod-metrics strong {
    font-size: 26px;
    font-weight: 600;
}
details {
    margin-top: 14px;
}
summary {
    cursor: pointer;
    font-size: 12px;
    font-weight: 600;
}
table {
    margin-top: 10px;
    min-width: 440px;
}
@media (max-width: 440px) {
    .pod-metrics {
        gap: 8px;
    }
    .pod-metrics strong {
        font-size: 22px;
    }
}
</style>
