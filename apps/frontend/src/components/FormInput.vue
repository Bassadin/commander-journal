<script setup lang="ts">
import FormField from '@/components/FormField.vue'
import { Input } from '@/components/ui/input'
defineOptions({ inheritAttrs: false })
defineProps<{ id: string; label: string; error?: string }>()
const model = defineModel<string | number>({ required: true })
</script>
<template>
    <FormField :id="id" :label="label" :error="error">
        <Input
            :id="id"
            v-model="model"
            v-bind="$attrs"
            :aria-invalid="Boolean(error)"
            :aria-describedby="error ? `${id}-error` : undefined"
        />
        <slot />
    </FormField>
</template>
