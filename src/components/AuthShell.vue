<template>
  <div class="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
    <main class="on-ink flex flex-col px-5 py-6 sm:px-10">
      <BrandMark />
      <div class="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10">
        <h1 class="!text-3xl">{{ title }}</h1>
        <p class="mb-8 mt-2 text-muted">{{ intro }}</p>
        <slot />
      </div>
    </main>
    <aside class="relative hidden place-items-center overflow-clip border-l border-line bg-panel lg:grid">
      <Guilloche class="absolute left-1/2 top-1/2 w-[64rem] max-w-none -translate-x-1/2 -translate-y-1/2 opacity-60 [mask-image:radial-gradient(circle,transparent_24%,black_62%)]" />
      <IdScan class="relative" />
    </aside>
  </div>
</template>

<script setup lang="ts">
import BrandMark from './BrandMark.vue'
import Guilloche from './Guilloche.vue'
import IdScan from './IdScan.vue'

defineProps<{ title: string; intro: string }>()
</script>
