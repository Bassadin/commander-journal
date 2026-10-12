<script setup lang="ts">
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import { useHead, useSeoMeta } from '@unhead/vue'
import { pageMetadata } from '@/lib/page-metadata'

const route = useRoute()
const metadata = computed(() => pageMetadata(route.path, route.hash))
useSeoMeta({
    title: () => metadata.value.title,
    description: () => metadata.value.description,
    ogTitle: () => metadata.value.title,
    ogDescription: () => metadata.value.description,
    ogType: 'website',
    ogSiteName: 'Commander Journal',
    ogLocale: 'en_US',
    ogUrl: () => metadata.value.canonical,
    twitterCard: 'summary',
    twitterTitle: () => metadata.value.title,
    twitterDescription: () => metadata.value.description,
})
useHead(() => ({
    link: metadata.value.canonical ? [{ rel: 'canonical', href: metadata.value.canonical }] : [],
}))
</script>
<template></template>
