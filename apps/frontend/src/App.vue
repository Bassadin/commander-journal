<script setup lang="ts">
import type { Deck } from '@commander-journal/shared'
import { computed, onMounted, ref } from 'vue'
import { RouterLink, RouterView, useRoute } from 'vue-router'
import {
    BookOpenIcon,
    ChartNoAxesCombinedIcon,
    ChevronRightIcon,
    CircleHelpIcon,
    DicesIcon,
    LayoutDashboardIcon,
    MenuIcon,
    SwordsIcon,
    TrophyIcon,
} from '@lucide/vue'
import LogGameDialog from '@/components/LogGameDialog.vue'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { api } from '@/lib/api'

const route = useRoute()
const decks = ref<Deck[]>([])
const refreshKey = ref(0)
const mobileNavOpen = ref(false)
const pageTitle = computed(() => String(route.meta.title ?? 'Overview'))

async function loadDecks() {
    decks.value = await api.decks()
}

async function onGameCreated() {
    refreshKey.value += 1
    await loadDecks()
}

function closeNavigation() {
    mobileNavOpen.value = false
}

onMounted(loadDecks)
</script>

<template>
    <div class="app-shell">
        <aside class="sidebar" :class="{ open: mobileNavOpen }">
            <div class="brand">
                <span class="brand-mark"><DicesIcon :size="20" /></span>
                <span>Commander<br /><strong>Journal</strong></span>
            </div>

            <nav class="primary-nav" aria-label="Main navigation">
                <RouterLink
                    to="/"
                    :class="{ active: route.name === 'overview' }"
                    @click="closeNavigation"
                >
                    <LayoutDashboardIcon /> Overview
                </RouterLink>
                <RouterLink
                    to="/games"
                    :class="{ active: route.name === 'games' }"
                    @click="closeNavigation"
                >
                    <BookOpenIcon /> Game history
                </RouterLink>
                <RouterLink
                    to="/decks"
                    :class="{ active: route.name === 'decks' }"
                    @click="closeNavigation"
                >
                    <SwordsIcon /> Decks
                </RouterLink>
                <RouterLink :to="{ path: '/', hash: '#analytics' }" @click="closeNavigation">
                    <ChartNoAxesCombinedIcon /> Analytics
                </RouterLink>
            </nav>

            <div class="sidebar-spacer" />
            <div class="season-card">
                <div><TrophyIcon :size="18" /><strong>Season 2026</strong></div>
                <p>Your local journal is ready for the next pod.</p>
                <Progress :model-value="64" />
            </div>
            <nav class="secondary-nav">
                <RouterLink :to="{ path: '/', hash: '#about' }" @click="closeNavigation">
                    <CircleHelpIcon /> About this draft
                </RouterLink>
            </nav>
        </aside>

        <div class="main-column">
            <header class="topbar">
                <Button
                    class="mobile-menu"
                    variant="ghost"
                    size="icon"
                    @click="mobileNavOpen = !mobileNavOpen"
                >
                    <MenuIcon />
                </Button>
                <div>
                    <span>Journal</span><ChevronRightIcon :size="14" /><strong>{{
                        pageTitle
                    }}</strong>
                </div>
                <LogGameDialog :decks="decks" @created="onGameCreated" />
            </header>

            <RouterView v-slot="{ Component }">
                <component :is="Component" :refresh-key="refreshKey" @decks-changed="loadDecks" />
            </RouterView>
        </div>
    </div>
</template>
