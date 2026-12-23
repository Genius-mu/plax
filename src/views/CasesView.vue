<template>
  <div>
    <h1 class="mb-5">Cases</h1>

    <div class="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div class="-mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1.5 pt-0.5 lg:-mx-0.5 lg:px-0.5" role="group" aria-label="Filter by status">
        <button
          v-for="f in filters"
          :key="f.value"
          class="min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition-colors md:min-h-9"
          :class="status === f.value ? 'chip-on text-white' : 'text-muted hover:text-white'"
          :aria-pressed="status === f.value"
          @click="go({ status: f.value })"
        >
          {{ f.label }}
        </button>
      </div>
      <label class="relative lg:w-72">
        <span class="sr-only">Search cases</span>
        <Search class="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" />
        <input v-model="search" class="input !pl-9" type="search" placeholder="Name, email or ID number" />
      </label>
    </div>

    <LoadState v-if="!cases || error" :error="error" @retry="load()" />

    <div v-else-if="cases.length === 0" class="panel p-8 text-center">
      <p class="font-semibold">{{ search || status ? 'No cases match' : 'No cases yet' }}</p>
      <button v-if="search || status" class="btn mt-4" @click="clear">Show all cases</button>
      <p v-else class="mt-1 text-muted">Send your customer link from the <router-link class="link" to="/dashboard">overview</router-link> to get your first one.</p>
    </div>

    <template v-else>
      <div class="panel overflow-hidden transition-opacity" :class="{ 'opacity-60': loading }">
      <div class="hidden grid-cols-[1.4fr_9rem_1.4fr_7rem] gap-x-4 border-b border-line px-6 py-3 text-sm text-muted md:grid" aria-hidden="true">
        <span>Customer</span><span>Status</span><span>Findings</span><span class="text-right">Submitted</span>
      </div>
      <ul class="divide-y divide-line">
        <li v-for="c in cases" :key="c.id">
          <router-link
            :to="`/cases/${c.id}`"
            class="grid grid-cols-[1fr_auto] items-center gap-x-4 gap-y-1.5 px-4 py-4 -outline-offset-2 transition-colors hover:bg-raised md:grid-cols-[1.4fr_9rem_1.4fr_7rem] md:px-6 md:py-3.5"
          >
            <span class="min-w-0">
              <span class="block truncate font-semibold">{{ c.customer.firstName }} {{ c.customer.lastName }}</span>
              <span class="block truncate text-sm text-muted">{{ c.customer.email }}</span>
            </span>
            <span><StatusBadge :status="c.status" /></span>
            <span class="text-sm text-muted">{{ summary(c) }}</span>
            <span class="text-right text-sm text-muted">{{ timeAgo(c.createdAt) }}</span>
          </router-link>
        </li>
      </ul>
      </div>

      <div class="mt-4 flex items-center justify-between gap-4 text-sm text-muted">
        <span>{{ plural(pagination.total, 'case') }}</span>
        <div v-if="pagination.totalPages > 1" class="flex items-center gap-3">
          <button class="btn" :disabled="pagination.page <= 1" @click="go({ page: pagination.page - 1 })">Previous</button>
          <span>{{ pagination.page }} of {{ pagination.totalPages }}</span>
          <button class="btn" :disabled="pagination.page >= pagination.totalPages" @click="go({ page: pagination.page + 1 })">Next</button>
        </div>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Search } from '@lucide/vue'
import LoadState from '@/components/LoadState.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { api, errorText } from '@/lib/api'
import { isChecking, plural, signalLabel, timeAgo } from '@/lib/format'
import { onLiveChange } from '@/lib/live'
import type { Case, Pagination } from '@/lib/types'

const route = useRoute()
const router = useRouter()

const filters = [
  { value: '', label: 'All' },
  { value: 'MANUAL_REVIEW', label: 'Needs review' },
  { value: 'IN_PROGRESS', label: 'Checking' },
  { value: 'APPROVED', label: 'Approved' },
  { value: 'REJECTED', label: 'Rejected' },
  { value: 'FAILED', label: 'Check failed' },
]

// The address holds the filters, so Back, refresh and shared links all keep them.
const status = computed(() => String(route.query.status ?? ''))
const search = ref(String(route.query.search ?? ''))

const cases = ref<Case[]>()
const pagination = ref<Pagination>({ page: 1, total: 0, totalPages: 1 })
const loading = ref(false)
const error = ref('')
let latest = 0
let timer: ReturnType<typeof setTimeout> | undefined

function go(change: { status?: string; page?: number }) {
  const page = change.page ?? 1
  router.replace({
    query: {
      status: (change.status ?? status.value) || undefined,
      search: search.value.trim() || undefined,
      page: page > 1 ? page : undefined,
    },
  })
}
function clear() {
  search.value = ''
  go({ status: '' })
}

function summary(c: Case) {
  if (isChecking(c.status)) return 'Checks are running'
  if (c.status === 'FAILED') return 'Open to run the checks again'
  return c.riskSignals.map((s) => signalLabel(s.code)).join(', ') || 'No problems found'
}

/** A quiet load is a background refresh: no dimming, and a failure keeps the current list. */
async function load(quiet = false) {
  const request = ++latest
  clearTimeout(timer)
  if (!quiet) {
    loading.value = true
    error.value = ''
  }
  try {
    const { data } = await api.get('/verifications', { params: route.query })
    if (request !== latest) return // a newer search has started
    cases.value = data.data
    pagination.value = data.pagination
    if (cases.value!.some((c) => isChecking(c.status))) timer = setTimeout(() => load(true), 2000)
  } catch (err) {
    if (request === latest && !quiet) error.value = errorText(err)
  } finally {
    if (request === latest) loading.value = false
  }
}

let typing: ReturnType<typeof setTimeout> | undefined
watch(search, () => {
  clearTimeout(typing)
  typing = setTimeout(() => go({}), 300)
})
watch(() => route.query, () => route.path === '/cases' && load(), { immediate: true })
onLiveChange(() => load(true))
onUnmounted(() => {
  latest++
  clearTimeout(timer)
  clearTimeout(typing)
})
</script>
