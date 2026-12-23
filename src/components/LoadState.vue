<template>
  <div v-if="error" class="panel flex flex-col items-start gap-4 p-6" role="alert">
    <p>{{ error }}</p>
    <button class="btn" @click="$emit('retry')">Try again</button>
  </div>
  <!-- Appears only if loading is slow enough to notice -->
  <div v-else class="space-y-5 [animation:fade-in_.2s_.2s_both]" role="status">
    <div class="h-8 w-56 animate-pulse rounded-lg bg-raised"></div>
    <div class="h-56 animate-pulse rounded-[14px] bg-panel"></div>
    <div class="h-40 animate-pulse rounded-[14px] bg-panel"></div>
    <span class="sr-only">Loading</span>
  </div>
</template>

<script setup lang="ts">
defineProps<{ error?: string }>()
defineEmits<{ retry: [] }>()
</script>
