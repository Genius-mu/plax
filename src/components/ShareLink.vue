<template>
  <div class="flex flex-col gap-2" :class="{ 'sm:flex-row': !stacked }">
    <input class="input" readonly :value="url" aria-label="Customer link" @focus="($event.target as HTMLInputElement).select()" />
    <div class="flex gap-2">
      <button class="btn flex-1" @click="copy(url, 'Link')"><Copy class="size-4" />Copy link</button>
      <a class="btn flex-1" :href="url" target="_blank"><ExternalLink class="size-4" />Open</a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { Copy, ExternalLink } from '@lucide/vue'
import { useAuth } from '@/lib/auth'
import { copy } from '@/lib/toast'

defineProps<{ stacked?: boolean }>()
const auth = useAuth()
const url = computed(() => `${location.origin}/verify/${auth.user?.organizationSlug}`)
</script>
