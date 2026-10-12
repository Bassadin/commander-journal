<script setup lang="ts">
import type { Game } from '@commander-journal/shared'
import { ref } from 'vue'
import { api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
const props = defineProps<{ game: Game }>()
const emit = defineEmits<{ deleted: [] }>()
const open = ref(false),
    saving = ref(false),
    error = ref<string | null>(null)
async function remove() {
    saving.value = true
    error.value = null
    try {
        await api.deleteGame(props.game.id)
        open.value = false
        emit('deleted')
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : 'Could not delete the game.'
    } finally {
        saving.value = false
    }
}
</script>
<template>
    <Dialog v-model:open="open">
        <DialogTrigger as-child><Button variant="outline">Delete</Button></DialogTrigger>
        <DialogContent>
            <DialogHeader
                ><DialogTitle>Delete this game?</DialogTitle
                ><DialogDescription
                    >{{ game.deck.name }} on {{ game.playedAt }}. This permanently removes the game
                    and updates your statistics.</DialogDescription
                ></DialogHeader
            >
            <p v-if="error" class="form-error" role="alert">{{ error }}</p>
            <div class="action-row">
                <Button variant="outline" :disabled="saving" @click="open = false">Cancel</Button
                ><Button variant="destructive" :disabled="saving" @click="remove">{{
                    saving ? 'Deleting…' : 'Delete game'
                }}</Button>
            </div>
        </DialogContent>
    </Dialog>
</template>
