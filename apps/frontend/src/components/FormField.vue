<script setup lang="ts">
import { Label } from '@/components/ui/label'
defineProps<{ id: string; label: string; error?: string }>()
</script>

<template>
    <div class="grid gap-2">
        <Label :for="id">{{ label }}</Label>
        <slot
            :attrs="{
                'aria-invalid': Boolean(error),
                'aria-describedby': error ? `${id}-error` : undefined,
            }"
        />
        <p v-if="error" :id="`${id}-error`" class="form-error" role="alert">{{ error }}</p>
    </div>
</template>
