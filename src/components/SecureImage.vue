<template>
  <div class="grid place-items-center overflow-hidden rounded-lg border border-line bg-ink">
    <a v-if="url" :href="url" target="_blank" class="block size-full" :title="`Open ${alt} full size`">
      <img :src="url" :alt="alt" class="size-full object-contain [animation:fade-in_.3s]" />
    </a>
    <p v-else class="p-4 text-center text-sm text-muted">{{ failed ? 'No photo on file' : 'Loading photo' }}</p>
  </div>
</template>

<script setup lang="ts">
// ID photos need the sign-in token, so they are fetched here rather than linked with a plain src.
import { onUnmounted, ref } from 'vue'
import { api } from '@/lib/api'

const props = defineProps<{ path: string; alt: string }>()
const url = ref('')
const failed = ref(false)
let gone = false

api.get(props.path, { responseType: 'blob' }).then(
  (r) => {
    if (!gone) url.value = URL.createObjectURL(r.data)
  },
  () => (failed.value = true),
)
onUnmounted(() => {
  gone = true
  if (url.value) URL.revokeObjectURL(url.value)
})
</script>
