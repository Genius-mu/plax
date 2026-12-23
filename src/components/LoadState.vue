<template>
  <div v-if="error" class="panel flex flex-col items-start gap-4 p-6" role="alert">
    <p>{{ error }}</p>
    <button class="btn" @click="$emit('retry')">Try again</button>
  </div>
  <div v-else class="flex justify-center py-20" role="status">
    <LoaderCircle class="size-7 animate-spin text-muted" />
    <span class="sr-only">Loading</span>
  </div>
</template>

<script setup lang="ts">
import { LoaderCircle } from '@lucide/vue'

defineProps<{ error?: string }>()
defineEmits<{ retry: [] }>()
</script>
