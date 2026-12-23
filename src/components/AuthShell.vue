<template>
  <main class="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center px-4 py-10">
    <BrandMark class="mb-8" />
    <h1>{{ title }}</h1>
    <p class="mb-7 mt-2 text-muted">{{ intro }}</p>
    <slot />
  </main>
</template>

<script setup lang="ts">
import BrandMark from './BrandMark.vue'

defineProps<{ title: string; intro: string }>()
</script>
