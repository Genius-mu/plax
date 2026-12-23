<template>
  <LoadState v-if="!data" :error="error" @retry="load" />

  <!-- A brand-new workspace -->
  <div v-else-if="data.stats.total === 0" class="max-w-2xl">
    <h1>Send your first customer a link</h1>
    <p class="mb-6 mt-2 text-muted">
      They add their details, a photo of their ID and a selfie. Plax checks them, and anything doubtful lands here for you to decide.
    </p>
    <ShareLink />
  </div>

  <div v-else class="space-y-6">
    <section class="panel p-5 md:p-7">
      <div class="flex flex-wrap items-center justify-between gap-4">
        <h1>{{ queue.length ? `${plural(data.stats.manualReview, 'case needs', 'cases need')} your decision` : 'Nothing is waiting for you' }}</h1>
        <router-link v-if="queue.length" :to="`/cases/${queue[0].id}`" class="btn btn-primary">Start reviewing</router-link>
        <router-link v-else to="/cases" class="btn">See all cases</router-link>
      </div>
      <ul v-if="queue.length" class="mt-5 divide-y divide-line border-t border-line">
        <li v-for="c in queue" :key="c.id">
          <router-link :to="`/cases/${c.id}`" class="-mx-2 flex items-center gap-4 rounded-lg px-2 py-3.5 hover:bg-raised">
            <span class="min-w-0 flex-1 sm:flex sm:items-baseline sm:gap-4">
              <span class="block truncate font-semibold sm:w-48">{{ c.customer.firstName }} {{ c.customer.lastName }}</span>
              <span class="block text-sm text-muted">{{ c.riskSignals.map((s) => signalLabel(s.code)).join(', ') }}</span>
            </span>
            <span class="whitespace-nowrap text-sm text-muted">{{ timeAgo(c.createdAt) }}</span>
            <ChevronRight class="size-4 shrink-0 text-muted" />
          </router-link>
        </li>
      </ul>
    </section>

    <div class="grid gap-6 lg:grid-cols-2">
      <section class="panel p-5 md:p-7">
        <h2>All {{ plural(data.stats.total, 'case') }}</h2>
        <p class="mt-1 text-sm text-muted">
          {{ data.stats.approvalRate === null ? 'No decisions yet' : `${data.stats.approvalRate}% of decided cases were approved` }}
        </p>
        <div class="mb-3 mt-6 flex h-3 gap-0.5" aria-hidden="true">
          <div v-for="o in outcomes" :key="o.status" class="rounded-[3px]" :class="o.color" :style="{ flexGrow: o.count }"></div>
        </div>
        <ul>
          <li v-for="o in outcomes" :key="o.status">
            <router-link :to="{ path: '/cases', query: { status: o.status } }" class="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 hover:bg-raised">
              <span class="size-2.5 rounded-full" :class="o.color"></span>
              <span class="flex-1">{{ o.label }}</span>
              <span class="font-semibold tabular-nums">{{ o.count }}</span>
            </router-link>
          </li>
        </ul>
      </section>

      <section class="panel flex flex-col p-5 md:p-7">
        <h2>Submissions, last 14 days</h2>
        <p class="mt-1 text-sm text-muted">{{ hovered ? `${formatDate(hovered.date)}: ${plural(hovered.count, 'case')}` : `${plural(recentTotal, 'case')} in total` }}</p>
        <div class="mt-6 flex min-h-36 flex-1 border-b border-[#4a5872]" @mouseleave="hovered = undefined">
          <div
            v-for="d in data.activity"
            :key="d.date"
            class="flex flex-1 items-end justify-center px-px"
            @mouseenter="hovered = d"
            @click="hovered = d"
          >
            <div class="w-full max-w-6 rounded-t bg-accent" :class="{ 'opacity-50': hovered && hovered !== d }" :style="{ height: `${(d.count / peak) * 100}%` }"></div>
          </div>
        </div>
        <div class="mt-2 flex justify-between text-[13px] text-muted">
          <span>{{ formatDate(data.activity[0].date) }}</span><span>Today</span>
        </div>
        <table class="sr-only">
          <caption>Submissions per day</caption>
          <tr v-for="d in data.activity" :key="d.date"><th>{{ formatDate(d.date) }}</th><td>{{ d.count }}</td></tr>
        </table>
      </section>
    </div>

    <section class="panel p-5 md:p-7">
      <h2>Your customer link</h2>
      <p class="mb-4 mt-1 text-sm text-muted">Send this to anyone whose identity you need to check.</p>
      <ShareLink />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from '@lucide/vue'
import LoadState from '@/components/LoadState.vue'
import ShareLink from '@/components/ShareLink.vue'
import { api, errorText } from '@/lib/api'
import { formatDate, plural, signalLabel, timeAgo } from '@/lib/format'
import type { Case, Dashboard } from '@/lib/types'

const data = ref<Dashboard>()
const queue = ref<Case[]>([])
const error = ref('')
const hovered = ref<{ date: string; count: number }>()

const peak = computed(() => Math.max(1, ...data.value!.activity.map((d) => d.count)))
const recentTotal = computed(() => data.value!.activity.reduce((sum, d) => sum + d.count, 0))
const outcomes = computed(() => {
  const s = data.value!.stats
  return [
    { status: 'APPROVED', label: 'Approved', count: s.approved, color: 'bg-ok' },
    { status: 'MANUAL_REVIEW', label: 'Needs review', count: s.manualReview, color: 'bg-review' },
    { status: 'IN_PROGRESS', label: 'Checking now', count: s.inProgress, color: 'bg-wait' },
    { status: 'REJECTED', label: 'Rejected', count: s.rejected, color: 'bg-bad' },
    { status: 'FAILED', label: 'Check failed', count: s.failed, color: 'bg-slate-500' },
  ].filter((o) => o.count > 0)
})

async function load() {
  error.value = ''
  try {
    const [dashboard, waiting] = await Promise.all([
      api.get('/dashboard'),
      api.get('/verifications', { params: { status: 'MANUAL_REVIEW', limit: 5 } }),
    ])
    queue.value = waiting.data.data
    data.value = dashboard.data.data
  } catch (err) {
    error.value = errorText(err)
  }
}
load()
</script>
