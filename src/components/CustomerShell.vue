<template>
  <div class="relative min-h-dvh overflow-clip">
    <Guilloche class="pointer-events-none absolute -right-96 -top-96 w-[46rem] max-w-none opacity-20 sm:-right-72 sm:-top-72 sm:opacity-30" />
    <main class="relative mx-auto w-full max-w-xl px-4 pb-16 pt-8 md:pt-14"><slot /></main>
    <p class="relative pb-8 text-center text-sm text-muted">Identity checks by Plax</p>
  </div>
</template>

<script setup lang="ts">
import Guilloche from './Guilloche.vue'
</script>
