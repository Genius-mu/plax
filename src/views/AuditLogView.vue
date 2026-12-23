<template>
  <div>
    <div class="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1>Audit log</h1>
      <label class="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm font-medium text-muted">
        <input v-model="all" type="checkbox" class="size-4 accent-accent" @change="load(1)" />
        Show every automatic step
      </label>
    </div>

    <LoadState v-if="!logs || error" :error="error" @retry="load(1)" />
    <p v-else-if="!logs.length" class="panel p-8 text-center text-muted">Nothing has happened yet. Submissions, decisions and sign-ins will show up here.</p>
    <template v-else>
      <ol class="panel divide-y divide-line">
        <li v-for="{ log, text, detail } in rows" :key="log.id" class="gap-6 px-4 py-3.5 md:flex md:items-baseline md:px-6">
          <time class="block shrink-0 text-sm text-muted md:w-32" :datetime="log.createdAt">{{ formatDateTime(log.createdAt) }}</time>
          <div class="min-w-0 flex-1">
            <router-link v-if="log.targetType === 'VERIFICATION'" :to="`/cases/${log.targetId}`" class="font-medium hover:underline">{{ text }}</router-link>
            <span v-else class="font-medium">{{ text }}</span>
            <p v-if="detail" class="text-sm text-muted">{{ detail }}</p>
          </div>
          <span v-if="log.ipAddress" class="text-sm text-muted">IP {{ log.ipAddress }}</span>
        </li>
      </ol>
      <div v-if="page < totalPages" class="mt-4 text-center">
        <button class="btn" :disabled="loading" @click="load(page + 1)">Show older</button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import LoadState from '@/components/LoadState.vue'
import { api, errorText } from '@/lib/api'
import { describeLog, formatDateTime } from '@/lib/format'
import { onLiveChange } from '@/lib/live'
import { toast } from '@/lib/toast'
import type { LogEntry } from '@/lib/types'

const logs = ref<LogEntry[]>()
const all = ref(false)
const page = ref(1)
const totalPages = ref(1)
const loading = ref(false)
const error = ref('')
const rows = computed(() => logs.value!.map((log) => ({ log, ...describeLog(log) })) as { log: LogEntry; text: string; detail?: string }[])

async function load(wanted: number) {
  loading.value = true
  error.value = ''
  try {
    const { data } = await api.get('/audit-logs', { params: { page: wanted, all: all.value } })
    // New entries push older ones down a page, so skip any already on screen.
    const kept = wanted === 1 ? [] : logs.value!
    const seen = new Set(kept.map((l) => l.id))
    logs.value = [...kept, ...data.data.filter((l: LogEntry) => !seen.has(l.id))]
    page.value = wanted
    totalPages.value = data.pagination.totalPages
  } catch (err) {
    if (wanted === 1) error.value = errorText(err)
    else toast(errorText(err), 'bad')
  } finally {
    loading.value = false
  }
}
load(1)
onLiveChange(() => page.value === 1 && !loading.value && load(1))
</script>
