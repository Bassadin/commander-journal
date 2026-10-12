<script setup lang="ts">
import { ref, watch } from 'vue'
import { ExternalLinkIcon } from '@lucide/vue'
import CardNameAutocomplete from '@/components/CardNameAutocomplete.vue'
import { commanderPage, splitCommanders } from '@/lib/commanders'
defineProps<{ error?: string }>()
const model = defineModel<string>({ required: true })
const first = ref(''),
    second = ref(''),
    partners = ref(false)
const resolvedFirst = ref<string | null>(null),
    resolvedSecond = ref<string | null>(null)
watch(
    model,
    (value) => {
        const parsed = splitCommanders(value)
        if (parsed.first === first.value && parsed.second === (partners.value ? second.value : ''))
            return
        first.value = parsed.first
        second.value = parsed.second
        partners.value = Boolean(parsed.second)
    },
    { immediate: true },
)
function update() {
    model.value = [
        first.value.trim(),
        ...(partners.value && second.value.trim() ? [second.value.trim()] : []),
    ].join(' // ')
}
function toggle() {
    update()
}
</script>
<template>
    <div class="commander-selection">
        <CardNameAutocomplete
            id="commander"
            v-model="first"
            label="Commander"
            :error="error"
            @update:model-value="update"
            @resolved="resolvedFirst = $event"
        />
        <label class="partner-toggle"
            ><input v-model="partners" type="checkbox" @change="toggle" /> Partner commanders</label
        >
        <CardNameAutocomplete
            v-if="partners"
            id="partner-commander"
            v-model="second"
            label="Partner commander"
            @update:model-value="update"
            @resolved="resolvedSecond = $event"
        />
        <div class="commander-links">
            <a
                v-if="resolvedFirst"
                :href="commanderPage(resolvedFirst)!"
                class="decklist-link edhrec-link"
                target="_blank"
                rel="noopener noreferrer"
                >{{ partners ? 'Commander on EDHREC' : 'View on EDHREC' }}
                <ExternalLinkIcon :size="13"
            /></a>
            <a
                v-if="partners && resolvedSecond"
                :href="commanderPage(resolvedSecond)!"
                class="decklist-link edhrec-link"
                target="_blank"
                rel="noopener noreferrer"
                >Partner on EDHREC <ExternalLinkIcon :size="13"
            /></a>
        </div>
        <p class="field-hint">
            Choose full card names for EDHREC links. Suggestions cover card names; pairing legality
            is not checked.
        </p>
    </div>
</template>
<style scoped>
.commander-selection {
    display: grid;
    gap: 10px;
}
.partner-toggle {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12px;
}
.commander-links {
    display: flex;
    flex-wrap: wrap;
    gap: 10px 16px;
}
</style>
