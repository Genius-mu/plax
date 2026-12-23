<template>
  <main class="mx-auto w-full max-w-xl px-4 pb-16 pt-6 md:pt-12">
    <LoadState v-if="!data" :error="error" @retry="load" />
    <section v-else class="panel p-6 md:p-8">
      <template v-if="checking">
        <h1>Checking your identity</h1>
        <p class="mb-6 mt-2 text-muted">This takes a few seconds.</p>
        <ol class="space-y-4" aria-live="polite">
          <li v-for="(s, i) in stages" :key="s.label" class="flex items-center gap-3" :class="i > current ? 'text-muted' : 'font-semibold'">
            <CircleCheck v-if="i < current" class="size-6 text-ok" />
            <LoaderCircle v-else-if="i === current" class="size-6 animate-spin text-accent" />
            <Circle v-else class="size-6 text-line" />
            {{ s.label }}
          </li>
        </ol>
      </template>
      <div v-else aria-live="polite">
        <component :is="result.icon" class="mb-4 size-12" :class="result.color" stroke-width="1.75" />
        <h1>{{ result.title }}</h1>
        <p class="mt-2 text-muted">{{ result.text }}</p>
        <div v-if="data.status !== 'APPROVED'" class="mt-6 flex flex-wrap gap-2">
          <button v-if="data.status !== 'REJECTED'" class="btn" @click="copy(link, 'Link')"><Copy class="size-4" />Copy the link to this page</button>
          <router-link v-else :to="`/verify/${data.organization.slug}`" class="btn btn-primary">Try again</router-link>
        </div>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import { Circle, CircleCheck, CircleX, Clock, Copy, LoaderCircle } from '@lucide/vue'
import LoadState from '@/components/LoadState.vue'
import { api, errorText } from '@/lib/api'
import { isChecking } from '@/lib/format'
import { copy } from '@/lib/toast'
import type { Status } from '@/lib/types'

const props = defineProps<{ id: string }>()
const data = ref<{ status: Status; organization: { name: string; slug: string } }>()
const error = ref('')
const link = location.href
let timer: ReturnType<typeof setTimeout> | undefined
let gone = false

const stages: { label: string; statuses: Status[] }[] = [
  { label: 'Reading your ID', statuses: ['SUBMITTED', 'PROCESSING', 'OCR_SCANNING'] },
  { label: 'Comparing your selfie', statuses: ['BIOMETRIC_MATCH'] },
  { label: 'Finishing up', statuses: ['RISK_SCORING'] },
]
const checking = computed(() => !!data.value && isChecking(data.value.status))
const current = computed(() => stages.findIndex((s) => s.statuses.includes(data.value!.status)))

const result = computed(() => {
  const org = data.value!.organization.name
  switch (data.value!.status) {
    case 'APPROVED':
      return { icon: CircleCheck, color: 'text-ok', title: "You're verified", text: `${org} can see that your identity is confirmed. You can close this page.` }
    case 'REJECTED':
      return { icon: CircleX, color: 'text-bad', title: "We couldn't verify you", text: `Try again with a valid ID and clear, well-lit photos. If it keeps happening, contact ${org}.` }
    default:
      return { icon: Clock, color: 'text-review', title: 'A person is taking a look', text: `Someone at ${org} needs to check your submission. Keep the link to this page and come back to see the result.` }
  }
})

async function load() {
  error.value = ''
  try {
    const response = await api.get(`/status/${encodeURIComponent(props.id)}`)
    if (gone) return
    data.value = response.data.data
  } catch (err) {
    if (!data.value) return (error.value = errorText(err)) // otherwise keep showing the last known status
  }
  if (gone || ['APPROVED', 'REJECTED'].includes(data.value!.status)) return
  timer = setTimeout(load, checking.value ? 600 : 15_000)
}
load()
onUnmounted(() => {
  gone = true
  clearTimeout(timer)
})
</script>
