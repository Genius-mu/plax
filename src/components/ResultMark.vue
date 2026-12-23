<template>
  <svg viewBox="0 0 64 64" class="size-16" :class="colors[tone]" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <circle cx="32" cy="32" r="29" pathLength="1" class="line" transform="rotate(-90 32 32)" />
    <path v-if="tone === 'ok'" d="m20 33 8.5 8.5L45 25" pathLength="1" class="line mark" />
    <path v-else-if="tone === 'bad'" d="M23 23l18 18M41 23 23 41" pathLength="1" class="line mark" />
    <path v-else d="M32 17v16l10 6" pathLength="1" class="line mark" />
  </svg>
</template>

<script setup lang="ts">
defineProps<{ tone: 'ok' | 'bad' | 'review' }>()
const colors = { ok: 'text-ok', bad: 'text-bad', review: 'text-review' }
</script>

<style scoped>
.line { stroke-dasharray: 1; stroke-dashoffset: 1; animation: draw 0.55s var(--ease-out) forwards; }
.mark { animation-delay: 0.35s; animation-duration: 0.4s; }
</style>
