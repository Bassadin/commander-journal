<script setup lang="ts">
import type { Deck } from '@commander-journal/shared'
import { computed, onMounted, ref, useTemplateRef, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import {
    BookOpenIcon,
    ChartNoAxesCombinedIcon,
    ChevronRightIcon,
    CrownIcon,
    LayoutDashboardIcon,
    MenuIcon,
    SwordsIcon,
    XIcon,
} from '@lucide/vue'
import { useEventListener } from '@vueuse/core'
import LogGameDialog from '@/components/LogGameDialog.vue'
import PageMetadata from '@/components/PageMetadata.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import UpdateNotice from '@/components/UpdateNotice.vue'
import { Button } from '@/components/ui/button'
import { api } from '@/lib/api'

const route = useRoute()
const router = useRouter()
const logGameDialog = useTemplateRef('logGameDialog')
const decks = ref<Deck[]>([])
const refreshKey = ref(0)
const mobileNavOpen = ref(false)
const pageTitle = computed(() => String(route.meta.title ?? 'Overview'))

async function loadDecks() {
    try {
        decks.value = await api.decks()
    } catch {
        decks.value = []
    }
}

async function onGameCreated() {
    refreshKey.value += 1
    await loadDecks()
}

function closeNavigation() {
    mobileNavOpen.value = false
}

// Escape closes the phone drawer, like the backdrop and the close button do.
useEventListener(document, 'keydown', (event: KeyboardEvent) => {
    if (event.key === 'Escape' && mobileNavOpen.value) closeNavigation()
})

onMounted(() => {
    void loadDecks()
})

// The installed app's "Log game" shortcut opens /?action=log-game.
watch(
    () => route.query.action,
    (action) => {
        if (action !== 'log-game') return
        logGameDialog.value?.show()
        const query = { ...route.query }
        delete query.action
        void router.replace({ query, hash: route.hash })
    },
    { immediate: true, flush: 'post' },
)
</script>

<template>
    <div class="app-shell">
        <PageMetadata />
        <aside id="app-sidebar" class="sidebar" :class="{ open: mobileNavOpen }">
            <RouterLink
                to="/"
                class="brand"
                aria-label="Commander Journal overview"
                @click="closeNavigation"
            >
                <span class="brand-mark"><CrownIcon :size="20" /></span>
                <span>Commander<br /><strong>Journal</strong></span>
            </RouterLink>
            <Button
                class="sidebar-close"
                variant="ghost"
                size="icon"
                aria-label="Close navigation"
                @click="closeNavigation"
            >
                <XIcon />
            </Button>

            <nav class="primary-nav" aria-label="Main navigation">
                <RouterLink
                    to="/"
                    :class="{ active: route.name === 'overview' && !route.hash }"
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
                <RouterLink
                    to="/analytics"
                    :class="{ active: route.name === 'analytics' }"
                    @click="closeNavigation"
                >
                    <ChartNoAxesCombinedIcon /> Analytics
                </RouterLink>
            </nav>
        </aside>

        <div
            v-if="mobileNavOpen"
            class="sidebar-backdrop"
            aria-hidden="true"
            data-testid="sidebar-backdrop"
            @click="closeNavigation"
        />

        <div class="main-column">
            <header class="topbar">
                <Button
                    class="mobile-menu"
                    variant="ghost"
                    size="icon"
                    aria-label="Toggle navigation"
                    :aria-expanded="mobileNavOpen"
                    aria-controls="app-sidebar"
                    @click="mobileNavOpen = !mobileNavOpen"
                >
                    <MenuIcon />
                </Button>
                <div>
                    <span>Journal</span><ChevronRightIcon :size="14" /><strong>{{
                        pageTitle
                    }}</strong>
                </div>
                <div class="topbar-actions">
                    <ThemeToggle />
                    <LogGameDialog ref="logGameDialog" :decks="decks" @created="onGameCreated" />
                </div>
            </header>

            <RouterView v-slot="{ Component }">
                <component :is="Component" :refresh-key="refreshKey" @decks-changed="loadDecks" />
            </RouterView>
            <LogGameDialog floating :decks="decks" @created="onGameCreated" />
            <UpdateNotice />
        </div>
    </div>
</template>
