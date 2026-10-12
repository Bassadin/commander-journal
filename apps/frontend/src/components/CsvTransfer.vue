<script setup lang="ts">
import { ref, watch } from 'vue'
import { ApiRequestError, api } from '@/lib/api'
import { Button } from '@/components/ui/button'
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog'
const props = defineProps<{ resource: 'games' | 'decks' }>()
const emit = defineEmits<{ imported: [] }>()
const open = ref(false),
    saving = ref(false),
    file = ref<File | null>(null)
const error = ref<string | null>(null),
    issues = ref<Record<string, string>>({}),
    result = ref<string | null>(null)
watch(open, () => {
    file.value = null
    error.value = null
    issues.value = {}
})
function choose(event: Event) {
    file.value = (event.target as HTMLInputElement).files?.[0] ?? null
    error.value = null
    result.value = null
}
async function importFile() {
    if (!file.value) return
    saving.value = true
    error.value = null
    issues.value = {}
    try {
        if (file.value.size > 10 * 1024 * 1024)
            throw new Error('Choose a CSV file smaller than 10 MiB.')
        const imported = await api.importCsv(props.resource, await file.value.text())
        result.value = `${imported.created} created, ${imported.updated} updated.`
        open.value = false
        emit('imported')
    } catch (caught) {
        error.value = caught instanceof Error ? caught.message : 'Could not import CSV.'
        if (caught instanceof ApiRequestError) issues.value = caught.issues
    } finally {
        saving.value = false
    }
}
</script>
<template>
    <div class="csv-transfer action-row">
        <Button as="a" variant="outline" :href="`/api/${resource}/export`" download
            >Export {{ resource }}</Button
        >
        <Dialog v-model:open="open">
            <DialogTrigger as-child
                ><Button variant="outline">Import {{ resource }}</Button></DialogTrigger
            >
            <DialogContent>
                <DialogHeader
                    ><DialogTitle>Import {{ resource }} CSV</DialogTitle
                    ><DialogDescription
                        >Use the columns from an exported CSV. Existing IDs update records; blank
                        IDs create new records. The entire file must be valid before anything is
                        saved.</DialogDescription
                    ></DialogHeader
                >
                <p v-if="resource === 'games'" class="field-hint">
                    Import deck CSV first when moving a journal. Games match decks by name,
                    including archived decks.
                </p>
                <label class="grid gap-2"
                    >CSV file<input
                        type="file"
                        accept=".csv,text/csv"
                        :disabled="saving"
                        @change="choose"
                /></label>
                <p v-if="file">{{ file.name }}</p>
                <p v-if="error" class="form-error" role="alert">{{ error }}</p>
                <ul v-if="Object.keys(issues).length" class="form-error">
                    <li v-for="(message, field) in issues" :key="field">
                        {{ field }}: {{ message }}
                    </li>
                </ul>
                <Button :disabled="!file || saving" @click="importFile">{{
                    saving ? 'Importing…' : 'Import CSV'
                }}</Button>
            </DialogContent>
        </Dialog>
        <span v-if="result" class="save-success" role="status">{{ result }}</span>
    </div>
</template>
