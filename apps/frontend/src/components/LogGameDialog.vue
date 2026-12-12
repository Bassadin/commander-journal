<script setup lang="ts">
import type { CreateGameInput, Deck, Game, GameResult } from '@commander-journal/shared'
import { computed, ref, watch } from 'vue'
import { CheckIcon, PencilIcon, PlusIcon, SearchIcon } from '@lucide/vue'
import { api, errorIssues, errorMessage } from '@/lib/api'
import { localIsoDate } from '@/lib/dates'
import FormField from '@/components/FormField.vue'
import FormInput from '@/components/FormInput.vue'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'

const props = defineProps<{ decks: Deck[]; game?: Game; floating?: boolean }>()
const emit = defineEmits<{ created: [] }>()

const open = ref(false)
/** Opens the dialog, e.g. from the "Log game" app shortcut. */
defineExpose({
    show() {
        open.value = true
    },
})
const saving = ref(false)
const error = ref<string | null>(null)
const issues = ref<Record<string, string>>({})
const deckSearch = ref('')
const deckMenuOpen = ref(false)
const highlightedDeckIndex = ref(0)
let defaultDate = localIsoDate(new Date())
const form = ref({
    playedAt: defaultDate,
    playerCount: 4,
    deckId: '',
    result: 'loss' as GameResult,
    wentFirst: false,
    commanderCasts: 1 as number | string,
    notes: '',
})

watch(open, (isOpen) => {
    if (!isOpen) return
    error.value = null
    issues.value = {}
    if (props.game) {
        form.value = {
            playedAt: props.game.playedAt,
            playerCount: props.game.playerCount,
            deckId: props.game.deck.id,
            result: props.game.result,
            wentFirst: props.game.wentFirst,
            commanderCasts: props.game.commanderCasts ?? '',
            notes: props.game.notes ?? '',
        }
        const selected = props.decks.find((deck) => deck.id === props.game!.deck.id)
        deckSearch.value = selected ? deckLabel(selected) : props.game.deck.name
    } else if (form.value.playedAt === defaultDate) {
        // Keep a chosen backdate, but don't let a tab left open default to yesterday.
        defaultDate = localIsoDate(new Date())
        form.value.playedAt = defaultDate
    }
})

const filteredDecks = computed(() => {
    const query = deckSearch.value.trim().toLocaleLowerCase()
    const selected = props.decks.find((deck) => deck.id === form.value.deckId)
    // The input shows the selected deck's label until the user starts a new search.
    if (!query || (selected && deckSearch.value === deckLabel(selected))) return props.decks

    return props.decks.filter((deck) =>
        `${deck.name} ${deck.commander ?? ''}`.toLocaleLowerCase().includes(query),
    )
})

function deckLabel(deck: Deck): string {
    return deck.commander ? `${deck.name} — ${deck.commander}` : deck.name
}

function selectDeck(deck: Deck) {
    form.value.deckId = deck.id
    deckSearch.value = deckLabel(deck)
    deckMenuOpen.value = false
}

function searchDecks(value: string | number) {
    deckSearch.value = String(value)
    form.value.deckId = ''
    highlightedDeckIndex.value = 0
    deckMenuOpen.value = true
}

function focusDeckSearch(event: FocusEvent) {
    deckMenuOpen.value = true
    highlightedDeckIndex.value = Math.max(
        0,
        filteredDecks.value.findIndex((deck) => deck.id === form.value.deckId),
    )
    const input = event.target as HTMLInputElement
    input.select()
}

function blurDeckSearch(event: FocusEvent) {
    const container = event.currentTarget as HTMLElement
    const nextTarget = event.relatedTarget
    if (nextTarget instanceof Node && container.contains(nextTarget)) return

    deckMenuOpen.value = false
    const selected = props.decks.find((deck) => deck.id === form.value.deckId)
    deckSearch.value = selected ? deckLabel(selected) : ''
}

function navigateDecks(direction: 1 | -1) {
    deckMenuOpen.value = true
    if (!filteredDecks.value.length) return
    highlightedDeckIndex.value =
        (highlightedDeckIndex.value + direction + filteredDecks.value.length) %
        filteredDecks.value.length
}

function selectHighlightedDeck() {
    if (!deckMenuOpen.value) {
        deckMenuOpen.value = true
        return
    }
    const deck = filteredDecks.value[highlightedDeckIndex.value]
    if (deck) selectDeck(deck)
}

watch(
    () => props.decks,
    (decks) => {
        const selected = decks.find((deck) => deck.id === form.value.deckId)
        if (selected) {
            deckSearch.value = deckLabel(selected)
        } else if (decks[0]) {
            selectDeck(decks[0])
        }
    },
    { immediate: true },
)

async function submit() {
    saving.value = true
    error.value = null
    issues.value = {}
    try {
        const input: CreateGameInput = {
            ...form.value,
            playerCount: Number(form.value.playerCount),
            commanderCasts:
                form.value.commanderCasts === '' ? null : Number(form.value.commanderCasts),
            notes: form.value.notes.trim() || null,
        }
        if (props.game) await api.updateGame(props.game.id, input)
        else await api.createGame(input)
        open.value = false
        form.value.notes = ''
        emit('created')
    } catch (caught) {
        error.value = errorMessage(caught, 'Could not save the game.')
        issues.value = errorIssues(caught)
    } finally {
        saving.value = false
    }
}
</script>

<template>
    <Dialog v-model:open="open">
        <DialogTrigger as-child>
            <Button
                v-if="floating"
                size="icon"
                aria-label="New game"
                title="New game"
                class="floating-log-game fixed z-30 size-14 rounded-full bg-cta text-cta-foreground shadow-lg hover:bg-cta-hover"
            >
                <PlusIcon class="size-6" />
            </Button>
            <Button
                v-else-if="game"
                variant="ghost"
                size="icon"
                aria-label="Edit game"
                title="Edit game"
            >
                <PencilIcon :size="16" />
            </Button>
            <Button
                v-else
                class="gap-2 rounded-xl bg-cta text-cta-foreground shadow-sm hover:bg-cta-hover"
            >
                <PlusIcon :size="16" />
                Log game
            </Button>
        </DialogTrigger>
        <DialogContent class="game-dialog sm:max-w-xl">
            <form class="grid gap-5" @submit.prevent="submit">
                <DialogHeader>
                    <DialogTitle>{{
                        game ? 'Edit a Commander game' : 'Log a Commander game'
                    }}</DialogTitle>
                    <DialogDescription>
                        The same data as your spreadsheet, with fewer clicks.
                    </DialogDescription>
                </DialogHeader>

                <div class="grid gap-4 sm:grid-cols-2">
                    <FormInput
                        id="played-at"
                        v-model="form.playedAt"
                        label="Date"
                        :error="issues.playedAt"
                        type="date"
                        required
                    />
                    <FormInput
                        id="player-count"
                        v-model="form.playerCount"
                        label="Players"
                        :error="issues.playerCount"
                        type="number"
                        min="2"
                        max="8"
                        required
                    />
                    <FormField
                        id="deck-search"
                        v-slot="{ attrs }"
                        label="Deck"
                        class="sm:col-span-2"
                        :error="issues.deckId"
                    >
                        <div class="deck-combobox" @focusout="blurDeckSearch">
                            <SearchIcon class="deck-combobox-search" :size="15" />
                            <Input
                                id="deck-search"
                                v-bind="attrs"
                                :model-value="deckSearch"
                                class="deck-combobox-input"
                                role="combobox"
                                autocomplete="off"
                                aria-autocomplete="list"
                                aria-controls="deck-options"
                                :aria-expanded="deckMenuOpen"
                                :aria-activedescendant="
                                    deckMenuOpen && filteredDecks[highlightedDeckIndex]
                                        ? `deck-option-${highlightedDeckIndex}`
                                        : undefined
                                "
                                placeholder="Search by deck or commander…"
                                @update:model-value="searchDecks"
                                @focus="focusDeckSearch"
                                @keydown.down.prevent="navigateDecks(1)"
                                @keydown.up.prevent="navigateDecks(-1)"
                                @keydown.enter.prevent="selectHighlightedDeck"
                                @keydown.escape.prevent="deckMenuOpen = false"
                            />
                            <div
                                v-if="deckMenuOpen"
                                id="deck-options"
                                class="deck-combobox-menu"
                                role="listbox"
                            >
                                <p v-if="!filteredDecks.length" class="deck-combobox-empty">
                                    No deck or commander matches “{{ deckSearch }}”.
                                </p>
                                <template v-else>
                                    <button
                                        v-for="(deck, index) in filteredDecks"
                                        :id="`deck-option-${index}`"
                                        :key="deck.id"
                                        type="button"
                                        class="deck-combobox-option"
                                        :class="{ highlighted: highlightedDeckIndex === index }"
                                        role="option"
                                        :aria-selected="form.deckId === deck.id"
                                        @mouseenter="highlightedDeckIndex = index"
                                        @mousedown.prevent="selectDeck(deck)"
                                        @click="selectDeck(deck)"
                                    >
                                        <span
                                            class="deck-avatar deck-avatar-sm"
                                            aria-hidden="true"
                                            >{{ deck.name.slice(0, 1) }}</span
                                        >
                                        <span class="deck-option-text">
                                            <strong>{{ deck.name }}</strong>
                                            <small>{{
                                                deck.commander || 'Commander not set'
                                            }}</small>
                                        </span>
                                        <span v-if="deck.commanderBracket" class="deck-bracket">
                                            B{{ deck.commanderBracket }}
                                        </span>
                                        <CheckIcon
                                            v-if="form.deckId === deck.id"
                                            class="deck-combobox-check"
                                            :size="15"
                                        />
                                    </button>
                                </template>
                            </div>
                        </div>
                    </FormField>
                    <fieldset class="grid gap-2">
                        <Label as="legend">Result</Label>
                        <div class="segmented-control">
                            <label class="win-option" :class="{ active: form.result === 'win' }">
                                <input v-model="form.result" type="radio" value="win" /> Win
                            </label>
                            <label class="loss-option" :class="{ active: form.result === 'loss' }">
                                <input v-model="form.result" type="radio" value="loss" /> Loss
                            </label>
                        </div>
                    </fieldset>
                    <FormInput
                        id="casts"
                        v-model="form.commanderCasts"
                        label="Commander casts"
                        :error="issues.commanderCasts"
                        type="number"
                        min="0"
                    />
                    <label class="check-row sm:col-span-2">
                        <input v-model="form.wentFirst" type="checkbox" />
                        <span>
                            <strong>Went first</strong>
                            <small>You took the first turn of the game.</small>
                        </span>
                    </label>
                    <FormField
                        id="notes"
                        v-slot="{ attrs }"
                        label="Notes"
                        class="sm:col-span-2"
                        :error="issues.notes"
                    >
                        <Textarea
                            id="notes"
                            v-bind="attrs"
                            v-model="form.notes"
                            placeholder="Turn-one Sol Ring, memorable finish…"
                        />
                    </FormField>
                </div>

                <p v-if="error" class="form-error">{{ error }}</p>
                <DialogFooter>
                    <Button type="submit" :disabled="saving || !form.deckId">
                        {{ saving ? 'Saving…' : 'Save game' }}
                    </Button>
                </DialogFooter>
            </form>
        </DialogContent>
    </Dialog>
</template>
