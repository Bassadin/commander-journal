import { createRouter, createWebHistory, type LocationQuery } from 'vue-router'
import { createScrollBehavior } from '@/lib/navigation'
import AnalyticsView from '@/views/AnalyticsView.vue'
import DashboardView from '@/views/DashboardView.vue'
import DecksView from '@/views/DecksView.vue'
import GamesView from '@/views/GamesView.vue'

function queryText(query: LocationQuery, key: string) {
    const value = query[key]
    return typeof value === 'string' && value ? value : undefined
}

export const router = createRouter({
    history: createWebHistory(),
    scrollBehavior: createScrollBehavior(),
    routes: [
        { path: '/', name: 'overview', component: DashboardView, meta: { title: 'Overview' } },
        {
            path: '/decks',
            name: 'decks',
            component: DecksView,
            meta: { title: 'Decks' },
            props: (route) => ({ deckId: queryText(route.query, 'deck') }),
        },
        {
            path: '/games',
            name: 'games',
            component: GamesView,
            meta: { title: 'Game history' },
            props: (route) => ({
                deckId: queryText(route.query, 'deck'),
                result: queryText(route.query, 'result'),
                from: queryText(route.query, 'from'),
                to: queryText(route.query, 'to'),
            }),
        },
        {
            path: '/analytics',
            name: 'analytics',
            component: AnalyticsView,
            meta: { title: 'Analytics' },
        },
    ],
})
