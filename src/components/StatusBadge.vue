<template>
  <span class="inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold" :class="tones[info.tone]">
    <span class="size-1.5 rounded-full bg-current" :class="{ 'animate-pulse': info.tone === 'wait' }"></span>
    {{ info.label }}
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { statusInfo } from '@/lib/format'
import type { Status } from '@/lib/types'

const props = defineProps<{ status: Status }>()
const info = computed(() => statusInfo(props.status))
const tones = {
  ok: 'bg-ok/15 text-ok',
  review: 'bg-review/15 text-review',
  wait: 'bg-wait/15 text-wait',
  bad: 'bg-bad/15 text-bad',
}
</script>
