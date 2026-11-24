<script setup lang="ts">
import { onUnmounted } from 'vue'
import { RefreshCwIcon, XIcon } from '@lucide/vue'
import { useRegisterSW } from 'virtual:pwa-register/vue'
import { Button } from '@/components/ui/button'

// An installed app can stay open for days without a navigation, which is when browsers
// normally look for a new service worker, so also check every hour.
const updateCheckInterval = 60 * 60 * 1000
let updateCheck: ReturnType<typeof setInterval> | undefined

const { needRefresh, updateServiceWorker } = useRegisterSW({
    onRegisteredSW(_url, registration) {
        if (!registration) return
        updateCheck = setInterval(() => {
            if (navigator.onLine && !registration.installing) void registration.update()
        }, updateCheckInterval)
    },
})
onUnmounted(() => clearInterval(updateCheck))
</script>

<template>
    <div v-if="needRefresh" class="update-notice" role="status">
        <RefreshCwIcon :size="16" aria-hidden="true" />
        <p>New version available</p>
        <Button size="sm" @click="updateServiceWorker()">Reload</Button>
        <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Dismiss update notice"
            @click="needRefresh = false"
        >
            <XIcon />
        </Button>
    </div>
</template>
