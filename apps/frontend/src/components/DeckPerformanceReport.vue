<script setup lang="ts">
import type { DeckPerformance } from '@commander-journal/shared'
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import ManaPips from '@/components/ManaPips.vue'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { Input } from '@/components/ui/input'
import ColorIdentityFilter from '@/components/ColorIdentityFilter.vue'
import { colorName, compareColors, matchesColor } from '@/lib/colors'
const props = defineProps<{ decks: DeckPerformance[] }>()
const search = ref(''),
    status = ref('active'),
    sort = ref('winRate')
const color = ref('all')
const visible = computed(() =>
    props.decks
        .filter(
            (deck) =>
                deck.name.toLocaleLowerCase().includes(search.value.trim().toLocaleLowerCase()) &&
                (status.value === 'all' || deck.active === (status.value === 'active')),
        )
        .filter((deck) => matchesColor(deck.colors, color.value))
        .sort(
            (a, b) =>
                (sort.value === 'colors'
                    ? compareColors(a.colors, b.colors)
                    : sort.value === 'winRate'
                      ? b.winRate - a.winRate
                      : b.games - a.games) || a.name.localeCompare(b.name),
        ),
)
</script>
<template>
    <Card class="deck-card full-deck-report">
        <CardHeader><CardTitle>Deck performance</CardTitle></CardHeader>
        <CardContent>
            <div class="report-filters">
                <Input
                    v-model="search"
                    placeholder="Find a deck…"
                    aria-label="Search deck performance"
                />
                <select v-model="status" class="form-select" aria-label="Deck status">
                    <option value="all">All decks</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                </select>
                <ColorIdentityFilter
                    v-model="color"
                    :identities="decks.map((deck) => deck.colors)"
                    label="Filter deck performance by color"
                />
                <select v-model="sort" class="form-select" aria-label="Sort deck performance">
                    <option value="games">Most games</option>
                    <option value="winRate">Win rate</option>
                    <option value="colors">Color (WUBRG)</option>
                </select>
            </div>
            <p class="field-hint">Lifetime results · {{ visible.length }} decks</p>
            <div v-for="deck in visible" :key="deck.id" class="deck-row">
                <div class="deck-avatar">{{ deck.name.slice(0, 1) }}</div>
                <div class="deck-info">
                    <div>
                        <strong
                            ><RouterLink
                                :to="{ path: '/decks', query: { deck: deck.id } }"
                                class="entity-link"
                                >{{ deck.name }}</RouterLink
                            ></strong
                        ><ManaPips :colors="deck.colors" /><Badge
                            v-if="!deck.active"
                            variant="outline"
                            >Archived</Badge
                        >
                    </div>
                    <span
                        >{{ colorName(deck.colors) }} ·
                        <RouterLink
                            :to="{ path: '/games', query: { deck: deck.id, result: 'win' } }"
                            class="entity-link"
                            >{{ deck.wins }} wins</RouterLink
                        >
                        ·
                        <RouterLink
                            :to="{ path: '/games', query: { deck: deck.id } }"
                            class="entity-link"
                            >{{ deck.games }} games</RouterLink
                        ></span
                    ><Progress :model-value="deck.winRate" />
                </div>
                <strong class="deck-rate">{{ deck.winRate }}%</strong>
            </div>
            <p v-if="!visible.length" class="empty-history">No decks match these filters.</p>
        </CardContent>
    </Card>
</template>
