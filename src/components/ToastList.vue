<template>
  <TransitionGroup
    name="toast"
    tag="div"
    class="fixed inset-x-4 bottom-20 z-50 flex flex-col items-center gap-2 pointer-events-none md:bottom-6"
    role="status"
    aria-live="polite"
  >
    <div
      v-for="t in toasts"
      :key="t.id"
      class="flex items-center gap-2.5 rounded-xl border border-edge bg-raised px-4 py-3 text-sm font-medium shadow-xl shadow-black/40"
    >
      <CircleCheck v-if="t.tone === 'ok'" class="size-5 shrink-0 text-ok" />
      <CircleAlert v-else class="size-5 shrink-0 text-bad" />
      {{ t.text }}
    </div>
  </TransitionGroup>
</template>

<script setup lang="ts">
import { CircleAlert, CircleCheck } from '@lucide/vue'
import { toasts } from '@/lib/toast'
</script>
