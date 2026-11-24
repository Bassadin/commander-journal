<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import FormField from '@/components/FormField.vue'
import { Input } from '@/components/ui/input'
import { api } from '@/lib/api'
import { resolveCardName } from '@/lib/commanders'

defineProps<{ id: string; label: string; error?: string }>()
const model = defineModel<string>({ required: true })
const emit = defineEmits<{ resolved: [name: string | null] }>()
const open = ref(false),
    loading = ref(false),
    suggestions = ref<string[]>([]),
    highlighted = ref(0)
const searchError = ref('')
let timer: ReturnType<typeof setTimeout> | undefined
let controller: AbortController | undefined
let requestId = 0

function schedule() {
    clearTimeout(timer)
    controller?.abort()
    const current = ++requestId
    highlighted.value = 0
    searchError.value = ''
    const query = model.value.trim()
    const known = suggestions.value.find(
        (name) => name.toLocaleLowerCase() === query.toLocaleLowerCase(),
    )
    emit('resolved', known ?? null)
    loading.value = false
    if (!open.value && known) return
    suggestions.value = []
    if (query.length < 2) return
    loading.value = true
    timer = setTimeout(async () => {
        controller = new AbortController()
        try {
            const names = await api.cardNames(query, controller.signal)
            if (current === requestId) {
                suggestions.value = names ?? []
                emit('resolved', resolveCardName(query, suggestions.value))
            }
        } catch (error) {
            if (current === requestId && !controller.signal.aborted)
                searchError.value =
                    error instanceof Error
                        ? error.message
                        : 'Suggestions unavailable. You can still type a full card name.'
        } finally {
            if (current === requestId) loading.value = false
        }
    }, 300)
}
watch(model, schedule, { immediate: true })
function choose(name: string) {
    clearTimeout(timer)
    controller?.abort()
    requestId++
    loading.value = false
    model.value = name
    open.value = false
    emit('resolved', name)
}
function navigate(direction: number) {
    if (!open.value) {
        open.value = true
        schedule()
        return
    }
    if (suggestions.value.length)
        highlighted.value =
            (highlighted.value + direction + suggestions.value.length) % suggestions.value.length
}
function enter(event: KeyboardEvent) {
    if (!open.value) return
    const name = suggestions.value[highlighted.value]
    if (name) {
        event.preventDefault()
        choose(name)
    }
}
function focus() {
    open.value = true
    schedule()
}
function close() {
    open.value = false
    schedule()
}
function blur(event: FocusEvent) {
    if (
        event.relatedTarget instanceof Node &&
        (event.currentTarget as HTMLElement).contains(event.relatedTarget)
    )
        return
    open.value = false
    schedule()
}
onBeforeUnmount(() => {
    clearTimeout(timer)
    controller?.abort()
    requestId++
})
</script>
<template>
    <FormField :id="id" :label="label" :error="error">
        <div class="card-autocomplete" @focusout="blur">
            <Input
                :id="id"
                v-model="model"
                role="combobox"
                autocomplete="off"
                placeholder="Search card names…"
                :aria-expanded="open"
                :aria-controls="`${id}-options`"
                aria-autocomplete="list"
                :aria-activedescendant="
                    open && suggestions.length ? `${id}-option-${highlighted}` : undefined
                "
                :aria-invalid="Boolean(error)"
                :aria-describedby="error ? `${id}-error` : undefined"
                @focus="focus"
                @keydown.down.prevent="navigate(1)"
                @keydown.up.prevent="navigate(-1)"
                @keydown.enter="enter"
                @keydown.esc.prevent="close"
            />
            <div
                v-if="open && model.trim().length >= 2"
                :id="`${id}-options`"
                class="card-options"
                role="listbox"
                :aria-label="`${label} suggestions`"
            >
                <p v-if="loading" role="status">Loading card names…</p>
                <p v-else-if="searchError" role="status">{{ searchError }}</p>
                <p v-else-if="!suggestions.length" role="status">
                    No matching cards. You can still type a full name.
                </p>
                <button
                    v-for="(name, index) in suggestions"
                    :id="`${id}-option-${index}`"
                    :key="name"
                    type="button"
                    role="option"
                    :aria-selected="highlighted === index"
                    :class="{ highlighted: highlighted === index }"
                    @mousedown.prevent
                    @click="choose(name)"
                >
                    {{ name }}
                </button>
            </div>
        </div>
    </FormField>
</template>
<style scoped>
.card-autocomplete {
    position: relative;
}
.card-options {
    position: absolute;
    top: calc(100% + 4px);
    left: 0;
    right: 0;
    z-index: var(--z-popover);
    max-height: 240px;
    overflow-y: auto;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--popover);
    box-shadow: var(--shadow-popover);
    padding: 4px;
}
.card-options button {
    display: block;
    width: 100%;
    padding: 8px;
    text-align: left;
    border-radius: 4px;
    font-size: 12px;
}
.card-options button:hover,
.card-options button.highlighted {
    background: var(--accent);
}
.card-options p {
    padding: 8px;
    font-size: 11px;
    color: var(--muted-foreground);
}
</style>
