<script setup lang="ts">
import type { MonthlyPerformance } from '@commander-journal/shared'
import { computed, ref } from 'vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

const props = defineProps<{ months: MonthlyPerformance[] }>()
const activeMonth = ref<string | null>(null)
const step = computed(() =>
    Math.max(1, Math.ceil(Math.max(0, ...props.months.map((m) => m.games)) / 4)),
)
const maximum = computed(() => step.value * 4)
const ticks = computed(() => [4, 3, 2, 1, 0].map((n) => n * step.value))
function monthLabel(month: string, full = false) {
    return new Intl.DateTimeFormat('en', {
        month: full ? 'long' : 'short',
        ...(full ? { year: 'numeric' as const } : {}),
        timeZone: 'UTC',
    }).format(new Date(`${month}-01T00:00:00Z`))
}
function summary(month: MonthlyPerformance) {
    return `${monthLabel(month.month, true)}: ${month.games} games, ${month.wins} wins, ${month.winRate}% win rate`
}
</script>

<template>
    <Card class="chart-card">
        <CardHeader>
            <div>
                <p class="eyebrow">Momentum</p>
                <CardTitle>Games &amp; win rate</CardTitle>
            </div>
            <Badge variant="outline">Last 7 months</Badge>
        </CardHeader>
        <CardContent>
            <div class="chart-legend">
                <span><i class="games-dot" /> Games</span><span><i class="wins-dot" /> Wins</span>
            </div>
            <div class="axis-title">Games / wins</div>
            <div class="monthly-plot" aria-label="Monthly games and wins">
                <div class="y-axis" aria-label="Game count axis">
                    <span v-for="tick in ticks" :key="tick">{{ tick }}</span>
                </div>
                <div class="bar-chart">
                    <div
                        v-for="month in months"
                        :key="month.month"
                        class="bar-group"
                        tabindex="0"
                        :aria-label="summary(month)"
                        :aria-describedby="
                            activeMonth === month.month ? `month-tooltip-${month.month}` : undefined
                        "
                        @mouseenter="activeMonth = month.month"
                        @mouseleave="activeMonth = null"
                        @focus="activeMonth = month.month"
                        @blur="activeMonth = null"
                        @click="activeMonth = activeMonth === month.month ? null : month.month"
                        @keydown.esc="activeMonth = null"
                    >
                        <div class="bar-track">
                            <div
                                class="bar-games"
                                :style="{ height: `${(month.games / maximum) * 100}%` }"
                            />
                            <div
                                class="bar-wins"
                                :style="{ height: `${(month.wins / maximum) * 100}%` }"
                            />
                        </div>
                        <strong>{{ month.winRate }}%</strong
                        ><span>{{ monthLabel(month.month) }}</span>
                        <div
                            v-if="activeMonth === month.month"
                            :id="`month-tooltip-${month.month}`"
                            role="tooltip"
                            class="month-tooltip"
                        >
                            <b>{{ monthLabel(month.month, true) }}</b>
                            <span>{{ month.games }} games · {{ month.wins }} wins</span>
                            <span>{{ month.winRate }}% win rate</span>
                        </div>
                    </div>
                </div>
            </div>
        </CardContent>
    </Card>
</template>

<style scoped>
.axis-title {
    font-size: 10px;
    color: var(--muted-foreground);
    margin-bottom: 8px;
}
.monthly-plot {
    display: grid;
    grid-template-columns: 30px minmax(0, 1fr);
    gap: 8px;
}
.y-axis {
    height: 180px;
    display: flex;
    flex-direction: column;
    justify-content: space-between;
    font-size: 10px;
    color: var(--muted-foreground);
    text-align: right;
}
.y-axis span {
    line-height: 0;
}
.bar-chart {
    height: 222px;
    padding-top: 0;
    border: 0;
    background: none;
    position: relative;
}
.bar-chart::before {
    content: '';
    position: absolute;
    inset: 0 0 auto;
    height: 180px;
    border-bottom: 1px solid var(--border);
    background: repeating-linear-gradient(
        to top,
        transparent 0,
        transparent 44px,
        var(--border) 45px
    );
    pointer-events: none;
}
.bar-group {
    position: relative;
    grid-template-rows: 180px 16px 20px;
    cursor: pointer;
    border-radius: 4px;
}
.bar-group:focus-visible {
    outline: 2px solid var(--ring);
    outline-offset: 3px;
}
.month-tooltip {
    position: absolute;
    top: 8px;
    left: 50%;
    transform: translateX(-50%);
    z-index: var(--z-tooltip);
    display: grid;
    gap: 4px;
    width: max-content;
    max-width: 200px;
    padding: 10px 12px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--popover);
    color: var(--popover-foreground);
    box-shadow: var(--shadow-tooltip);
    font-size: 11px;
    pointer-events: none;
}
.bar-group:first-child .month-tooltip {
    left: 0;
    transform: none;
}
.bar-group:last-child .month-tooltip {
    left: auto;
    right: 0;
    transform: none;
}
</style>
