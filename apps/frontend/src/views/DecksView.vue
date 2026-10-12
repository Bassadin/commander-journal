<script setup lang="ts">
import type { CommanderBracket, Deck, SaveDeckInput } from '@commander-journal/shared'
import { computed, onMounted, ref } from 'vue'
import { ArchiveIcon, ExternalLinkIcon, PlusIcon, RefreshCwIcon, SaveIcon } from '@lucide/vue'
import ManaPips from '@/components/ManaPips.vue'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { api, ApiRequestError } from '@/lib/api'
import FormField from '@/components/FormField.vue'
import FormInput from '@/components/FormInput.vue'
import CsvTransfer from '@/components/CsvTransfer.vue'
import ColorIdentityFilter from '@/components/ColorIdentityFilter.vue'
import { colorOptions, colorName, compareColors, matchesColor } from '@/lib/colors'

defineProps<{ refreshKey?: number }>()
const emit = defineEmits<{ decksChanged: [] }>()

const bracketOptions: { value: CommanderBracket; label: string }[] = [
    { value: 1, label: 'Exhibition' },
    { value: 2, label: 'Core' },
    { value: 3, label: 'Upgraded' },
    { value: 4, label: 'Optimized' },
    { value: 5, label: 'cEDH' },
]

const decks = ref<Deck[]>([])
const colorFilter = ref('all')
const sort = ref('roster')
const visibleDecks = computed(() =>
    decks.value
        .filter((deck) => matchesColor(deck.colors, colorFilter.value))
        .sort((a, b) => {
            if (sort.value === 'colors')
                return compareColors(a.colors, b.colors) || a.name.localeCompare(b.name)
            if (sort.value === 'colors-desc')
                return compareColors(b.colors, a.colors) || a.name.localeCompare(b.name)
            if (sort.value === 'name') return a.name.localeCompare(b.name)
            return Number(b.active) - Number(a.active) || a.name.localeCompare(b.name)
        }),
)
const selectedId = ref<string | null>(null)
const loading = ref(true)
const saving = ref(false)
const error = ref<string | null>(null)
const issues = ref<Record<string, string>>({})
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
    issues.value = {}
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
    issues.value = {}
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
    issues.value = {}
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
        if (caught instanceof ApiRequestError) issues.value = caught.issues
    } finally {
        saving.value = false
    }
}

onMounted(load)
async function imported() {
    await load()
    emit('decksChanged')
}
</script>

<template>
    <main class="decks-page">
        <section class="page-heading">
            <div>
                <p class="eyebrow">Your armory</p>
                <h1>Deck configuration</h1>
                <p>Keep Commander details and decklist links next to your match history.</p>
            </div>
            <div class="action-row">
                <CsvTransfer resource="decks" @imported="imported" /><Button
                    class="gap-2 new-deck-button"
                    @click="newDeck"
                    ><PlusIcon :size="15" /> New deck</Button
                >
            </div>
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
                    <div class="library-filters">
                        <ColorIdentityFilter
                            v-model="colorFilter"
                            :identities="decks.map((deck) => deck.colors)"
                        />
                        <select v-model="sort" class="form-select" aria-label="Sort decks">
                            <option value="roster">Active first</option>
                            <option value="name">Name</option>
                            <option value="colors">Color (WUBRG)</option>
                            <option value="colors-desc">Color (reverse)</option>
                        </select>
                    </div>
                    <p v-if="!visibleDecks.length" class="empty-history">
                        No decks match this color filter.
                    </p>
                    <button
                        v-for="deck in visibleDecks"
                        :key="deck.id"
                        type="button"
                        class="library-deck"
                        :class="{ selected: selectedId === deck.id }"
                        @click="selectDeck(deck)"
                    >
                        <span class="deck-avatar">{{ deck.name.slice(0, 1) }}</span>
                        <span
                            ><strong>{{ deck.name }}</strong
                            ><small>{{ deck.commander || 'Commander not set' }}</small
                            ><small class="color-combination">{{
                                colorName(deck.colors)
                            }}</small></span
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
                            <FormInput
                                id="deck-name"
                                label="Deck name"
                                :error="issues.name"
                                v-model="form.name"
                                placeholder="e.g. Windgrace"
                                required
                            />
                            <FormInput
                                id="commander"
                                label="Commander"
                                :error="issues.commander"
                                v-model="form.commander"
                                placeholder="e.g. Lord Windgrace"
                            />
                        </div>

                        <FormInput
                            id="deck-theme"
                            label="Theme / archetype"
                            :error="issues.theme"
                            v-model="form.theme"
                            placeholder="e.g. Lands matter"
                        />

                        <FormField
                            id="commander-bracket"
                            label="Commander bracket"
                            :error="issues.commanderBracket"
                            v-slot="{ attrs }"
                        >
                            <select
                                v-bind="attrs"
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
                        </FormField>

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

                        <FormInput
                            id="decklist-url"
                            label="Decklist URL"
                            :error="issues.decklistUrl"
                            v-model="form.decklistUrl"
                            type="url"
                            placeholder="https://moxfield.com/decks/…"
                        >
                            <small class="field-hint"
                                >Moxfield, Archidekt, TappedOut, or any public decklist URL.</small
                            >
                        </FormInput>
                        <FormField
                            id="deck-notes"
                            label="Notes"
                            :error="issues.notes"
                            v-slot="{ attrs }"
                        >
                            <Textarea
                                v-bind="attrs"
                                id="deck-notes"
                                v-model="form.notes"
                                class="min-h-24"
                                placeholder="Power level, game plan, recent changes…"
                            />
                        </FormField>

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
