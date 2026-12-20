<script setup lang="ts">
import FormField from '@/components/FormField.vue'
import { NumberStepper } from '@/components/ui/number-stepper'
defineOptions({ inheritAttrs: false })
defineProps<{ id: string; label: string; error?: string }>()
const model = defineModel<string | number>({ required: true })
</script>

<template>
    <FormField :id="id" v-slot="{ attrs }" :label="label" :error="error">
        <NumberStepper :id="id" v-model="model" v-bind="{ ...$attrs, ...attrs }" />
    </FormField>
</template>
