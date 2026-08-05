<script setup lang="ts">
import type { CommanderBracket, Deck, SaveDeckInput } from '@commander-journal/shared'
import { computed, onMounted, ref } from 'vue'
import { ArchiveIcon, ExternalLinkIcon, PlusIcon, RefreshCwIcon, SaveIcon } from '@lucide/vue'
import ManaPips from '@/components/ManaPips.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api } from '@/lib/api'

defineProps<{ refreshKey?: number }>()
const emit = defineEmits<{ decksChanged: [] }>()

const colorOptions = [
    { value: 'W', label: 'White' },
    { value: 'U', label: 'Blue' },
    { value: 'B', label: 'Black' },
    { value: 'R', label: 'Red' },
    { value: 'G', label: 'Green' },
    { value: 'C', label: 'Colorless' },
]

const bracketOptions: { value: CommanderBracket; label: string }[] = [
    { value: 1, label: 'Exhibition' },
    { value: 2, label: 'Core' },
    { value: 3, label: 'Upgraded' },
    { value: 4, label: 'Optimized' },
    { value: 5, label: 'cEDH' },
]

const decks = ref<Deck[]>([])
const selectedId = ref<string | null>(null)
const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const saved = ref(false)
const form = ref({
    name: '',
    commander: '',
    theme: '',
    commanderBracket: '' as CommanderBracket | '',
    colors: [] as string[],
    decklistUrl: '',
    notes: '',
    active: true,
})
const selectedDeck = computed(
    () => decks.value.find((deck) => deck.id === selectedId.value) ?? null,
)
const activeDeckCount = computed(() => decks.value.filter((deck) => deck.active).length)

async function load() {
    loading.value = true
    error.value = null
    try {
        decks.value = await api.decks(true)
        if (!selectedId.value && decks.value[0]) selectDeck(decks.value[0])
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : 'Could not load decks.'
    } finally {
        loading.value = false
    }
}

function selectDeck(deck: Deck) {
    selectedId.value = deck.id
    form.value = {
        name: deck.name,
        commander: deck.commander ?? '',
        theme: deck.theme ?? '',
        commanderBracket: deck.commanderBracket ?? '',
        colors: [...deck.colors],
        decklistUrl: deck.decklistUrl ?? '',
        notes: deck.notes ?? '',
        active: deck.active,
    }
    saved.value = false
}

function newDeck() {
    selectedId.value = null
    form.value = {
        name: '',
        commander: '',
        theme: '',
        commanderBracket: '',
        colors: [],
        decklistUrl: '',
        notes: '',
        active: true,
    }
    saved.value = false
}

function toggleColor(color: string) {
    form.value.colors = form.value.colors.includes(color)
        ? form.value.colors.filter((current) => current !== color)
        : [...form.value.colors, color]
}

async function save() {
    saving.value = true
    saved.value = false
    error.value = null
    const input: SaveDeckInput = {
        name: form.value.name.trim(),
        commander: form.value.commander.trim() || null,
        theme: form.value.theme.trim() || null,
        commanderBracket: form.value.commanderBracket || null,
        colors: form.value.colors,
        decklistUrl: form.value.decklistUrl.trim() || null,
        notes: form.value.notes.trim() || null,
        active: form.value.active,
    }
    try {
        const deck = selectedId.value
            ? await api.updateDeck(selectedId.value, input)
            : await api.createDeck(input)
        await load()
        selectDeck(deck)
        saved.value = true
        emit('decksChanged')
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : 'Could not save this deck.'
    } finally {
        saving.value = false
    }
}

onMounted(load)
</script>

<template>
    <main class="decks-page">
        <section class="page-heading">
            <div>
                <p class="eyebrow">Your armory</p>
                <h1>Deck configuration</h1>
                <p>Keep Commander details and decklist links next to your match history.</p>
            </div>
            <Button class="gap-2" @click="newDeck"><PlusIcon :size="15" /> New deck</Button>
        </section>

        <div v-if="loading" class="state-panel">
            <RefreshCwIcon class="spin" /> Loading your decks…
        </div>
        <div v-else class="deck-manager">
            <Card class="deck-library">
                <CardHeader>
                    <div>
                        <p class="eyebrow">Library</p>
                        <CardTitle>
                            {{ activeDeckCount }} active ·
                            {{ decks.length - activeDeckCount }} archived
                        </CardTitle>
                    </div>
                </CardHeader>
                <CardContent>
                    <button
                        v-for="deck in decks"
                        :key="deck.id"
                        type="button"
                        class="library-deck"
                        :class="{ selected: selectedId === deck.id }"
                        @click="selectDeck(deck)"
                    >
                        <span class="deck-avatar">{{ deck.name.slice(0, 1) }}</span>
                        <span
                            ><strong>{{ deck.name }}</strong
                            ><small>{{ deck.commander || 'Commander not set' }}</small></span
                        >
                        <ManaPips :colors="deck.colors" />
                        <Badge v-if="deck.commanderBracket" variant="secondary">
                            B{{ deck.commanderBracket }}
                        </Badge>
                        <Badge v-if="!deck.active" variant="outline"
                            ><ArchiveIcon :size="10" /> archived</Badge
                        >
                    </button>
                </CardContent>
            </Card>

            <Card class="deck-editor">
                <form @submit.prevent="save">
                    <CardHeader>
                        <div>
                            <p class="eyebrow">{{ selectedDeck ? 'Edit deck' : 'New deck' }}</p>
                            <CardTitle>{{ selectedDeck?.name ?? 'Untitled deck' }}</CardTitle>
                        </div>
                        <a
                            v-if="selectedDeck?.decklistUrl"
                            :href="selectedDeck.decklistUrl"
                            target="_blank"
                            rel="noreferrer"
                            class="decklist-link"
                        >
                            Open decklist <ExternalLinkIcon :size="13" />
                        </a>
                    </CardHeader>
                    <CardContent class="deck-form">
                        <div class="form-grid">
                            <div class="grid gap-2">
                                <Label for="deck-name">Deck name</Label
                                ><Input
                                    id="deck-name"
                                    v-model="form.name"
                                    placeholder="e.g. Windgrace"
                                    required
                                />
                            </div>
                            <div class="grid gap-2">
                                <Label for="commander">Commander</Label
                                ><Input
                                    id="commander"
                                    v-model="form.commander"
                                    placeholder="e.g. Lord Windgrace"
                                />
                            </div>
                        </div>

                        <div class="grid gap-2">
                            <Label for="deck-theme">Theme / archetype</Label>
                            <Input
                                id="deck-theme"
                                v-model="form.theme"
                                placeholder="e.g. Lands matter"
                            />
                        </div>

                        <div class="grid gap-2">
                            <Label for="commander-bracket">Commander bracket</Label>
                            <select
                                id="commander-bracket"
                                v-model="form.commanderBracket"
                                class="form-select"
                            >
                                <option value="">Not set</option>
                                <option
                                    v-for="bracket in bracketOptions"
                                    :key="bracket.value"
                                    :value="bracket.value"
                                >
                                    Bracket {{ bracket.value }} — {{ bracket.label }}
                                </option>
                            </select>
                            <small class="field-hint">
                                Wizards' five matchmaking tiers, from Exhibition through cEDH.
                            </small>
                        </div>

                        <fieldset class="grid gap-2">
                            <Label as="legend">Color identity</Label>
                            <div class="color-picker">
                                <button
                                    v-for="color in colorOptions"
                                    :key="color.value"
                                    type="button"
                                    class="color-choice"
                                    :class="[
                                        `mana-${color.value.toLowerCase()}`,
                                        { selected: form.colors.includes(color.value) },
                                    ]"
                                    :aria-pressed="form.colors.includes(color.value)"
                                    @click="toggleColor(color.value)"
                                >
                                    <strong>{{ color.value }}</strong
                                    ><span>{{ color.label }}</span>
                                </button>
                            </div>
                        </fieldset>

                        <div class="grid gap-2">
                            <Label for="decklist-url">Decklist URL</Label>
                            <Input
                                id="decklist-url"
                                v-model="form.decklistUrl"
                                type="url"
                                placeholder="https://moxfield.com/decks/…"
                            />
                            <small class="field-hint"
                                >Moxfield, Archidekt, TappedOut, or any public decklist URL.</small
                            >
                        </div>
                        <div class="grid gap-2">
                            <Label for="deck-notes">Notes</Label
                            ><Textarea
                                id="deck-notes"
                                v-model="form.notes"
                                class="min-h-24"
                                placeholder="Power level, game plan, recent changes…"
                            />
                        </div>

                        <label class="check-row">
                            <input v-model="form.active" type="checkbox" />
                            <span
                                ><strong>Active deck</strong
                                ><small
                                    >Archived decks remain in historical game statistics.</small
                                ></span
                            >
                        </label>

                        <div class="editor-actions">
                            <span v-if="error" class="form-error">{{ error }}</span>
                            <span v-else-if="saved" class="save-success">Saved.</span>
                            <Button
                                type="submit"
                                class="gap-2"
                                :disabled="saving || !form.name.trim()"
                            >
                                <SaveIcon :size="14" /> {{ saving ? 'Saving…' : 'Save deck' }}
                            </Button>
                        </div>
                    </CardContent>
                </form>
            </Card>
        </div>
    </main>
</template>
