import { createRouter, createWebHistory } from 'vue-router'
import DashboardView from '@/views/DashboardView.vue'
import DecksView from '@/views/DecksView.vue'

export const router = createRouter({
    history: createWebHistory(),
    routes: [
        { path: '/', name: 'overview', component: DashboardView, meta: { title: 'Overview' } },
        { path: '/decks', name: 'decks', component: DecksView, meta: { title: 'Decks' } },
    ],
})
