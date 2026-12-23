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

  <div v-else>
    <!-- The one loud thing on the page, and only while someone is waiting -->
    <header v-if="queue.length" class="relative mb-5 flex flex-wrap items-center justify-between gap-x-6 gap-y-5 overflow-clip rounded-2xl bg-brand px-6 py-7 text-[#23240a] md:px-8 md:py-8">
      <Guilloche class="absolute -right-16 -top-48 hidden w-[34rem] max-w-none opacity-25 brightness-0 md:block" />
      <div class="relative">
        <h1 class="on-brand !text-3xl md:!text-4xl">{{ plural(data.stats.manualReview, 'case needs', 'cases need') }} your decision</h1>
        <p class="mt-1.5 font-medium">Longest wait: {{ queue[0].customer.firstName }} {{ queue[0].customer.lastName }}, {{ timeAgo(queue[0].createdAt) }}</p>
      </div>
      <router-link :to="`/cases/${queue[0].id}`" class="btn btn-dark relative text-white">Start reviewing</router-link>
    </header>
    <header v-else class="mb-6 flex flex-wrap items-center justify-between gap-4">
      <h1>Nothing is waiting for you</h1>
      <router-link to="/cases" class="btn">See all cases</router-link>
    </header>

    <div class="grid items-start gap-5 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      <div class="grid gap-5">
        <ul v-if="queue.length" class="panel divide-y divide-line overflow-hidden">
          <li v-for="c in queue" :key="c.id">
            <router-link :to="`/cases/${c.id}`" class="group flex items-center gap-4 px-5 py-4 -outline-offset-2 transition-colors hover:bg-raised">
              <span class="grid size-10 shrink-0 place-items-center rounded-lg bg-review/12 text-sm font-semibold text-review">{{ c.customer.firstName[0] }}{{ c.customer.lastName[0] }}</span>
              <span class="min-w-0 flex-1">
                <span class="block truncate font-semibold">{{ c.customer.firstName }} {{ c.customer.lastName }}</span>
                <span class="block truncate text-sm text-muted">{{ c.riskSignals.map((s) => signalLabel(s.code)).join(', ') }}</span>
              </span>
              <span class="whitespace-nowrap text-sm text-muted">{{ timeAgo(c.createdAt) }}</span>
              <ChevronRight class="size-4 shrink-0 text-muted transition-transform group-hover:translate-x-0.5" />
            </router-link>
          </li>
        </ul>

        <section class="panel p-5 md:p-6">
          <div class="flex flex-wrap items-baseline justify-between gap-x-4">
            <h2>Submissions, last 14 days</h2>
            <p class="text-sm text-muted">{{ hovered ? `${formatDate(hovered.date)}: ${plural(hovered.count, 'case')}` : `${plural(recentTotal, 'case')} in total` }}</p>
          </div>
          <div class="mt-6 flex h-40 border-b border-edge" @mouseleave="hovered = undefined">
            <div v-for="(d, i) in data.activity" :key="d.date" class="flex flex-1 items-end justify-center px-px" @mouseenter="hovered = d" @click="hovered = d">
              <div
                class="w-full max-w-7 origin-bottom rounded-t-md bg-linear-to-t from-[#5fa9a6] to-accent transition-opacity [animation:grow-y_.6s_var(--ease-out)_backwards]"
                :class="{ 'opacity-40': hovered && hovered !== d }"
                :style="{ height: `${(d.count / peak) * 100}%`, animationDelay: `${i * 25}ms` }"
              ></div>
            </div>
          </div>
          <div class="mt-2 flex justify-between text-[13px] text-muted"><span>{{ formatDate(data.activity[0].date) }}</span><span>Today</span></div>
          <table class="sr-only">
            <caption>Submissions per day</caption>
            <tr v-for="d in data.activity" :key="d.date"><th>{{ formatDate(d.date) }}</th><td>{{ d.count }}</td></tr>
          </table>
        </section>
      </div>

      <div class="grid gap-5">
        <section class="panel p-5 md:p-6">
          <h2>All {{ plural(data.stats.total, 'case') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ data.stats.approvalRate === null ? 'No decisions yet' : `${data.stats.approvalRate}% of decided cases were approved` }}</p>
          <div class="mb-3 mt-5 flex h-2 origin-left gap-0.5 [animation:grow-x_.7s_var(--ease-out)]" aria-hidden="true">
            <div v-for="o in outcomes" :key="o.status" class="rounded-[2px]" :class="o.color" :style="{ flexGrow: o.count }"></div>
          </div>
          <ul>
            <li v-for="o in outcomes" :key="o.status">
              <router-link :to="{ path: '/cases', query: { status: o.status } }" class="-mx-2 flex items-center gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-raised">
                <span class="size-2 rounded-full" :class="o.color"></span>
                <span class="flex-1">{{ o.label }}</span>
                <span class="font-semibold tabular-nums">{{ o.count }}</span>
              </router-link>
            </li>
          </ul>
        </section>

        <section class="panel p-5 md:p-6">
          <h2>Your customer link</h2>
          <p class="mb-4 mt-1 text-sm text-muted">Send this to anyone whose identity you need to check.</p>
          <ShareLink stacked />
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronRight } from '@lucide/vue'
import Guilloche from '@/components/Guilloche.vue'
import LoadState from '@/components/LoadState.vue'
import ShareLink from '@/components/ShareLink.vue'
import { api, errorText } from '@/lib/api'
import { formatDate, plural, signalLabel, timeAgo } from '@/lib/format'
import { onLiveChange } from '@/lib/live'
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
    { status: 'FAILED', label: 'Check failed', count: s.failed, color: 'bg-edge' },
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
onLiveChange(load)
</script>
