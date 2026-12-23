<template>
  <LoadState v-if="!item" :error="error" @retry="load" />

  <div v-else>
    <button class="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-muted hover:text-white" @click="back">
      <ArrowLeft class="size-4" />Cases
    </button>

    <header class="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2">
      <h1 class="!text-3xl">{{ name }}</h1>
      <StatusBadge :status="item.status" />
      <p class="w-full text-sm text-muted">Submitted {{ formatDateTime(item.createdAt) }}</p>
    </header>

    <div class="grid items-start gap-6 lg:grid-cols-[1fr_20rem]">
      <!-- On phones the columns dissolve so the decision sits right under the photos. -->
      <div class="contents lg:block lg:space-y-6">
        <!-- The actual job: is this the same person? -->
        <section class="panel order-1 p-5 md:p-6">
          <h2 class="mb-4">Compare the ID and the selfie</h2>
          <div class="grid grid-cols-1 gap-3 sm:grid-cols-[1.9fr_1fr]">
            <figure v-if="idDocument" class="relative">
              <SecureImage :path="`/verifications/${item.id}/files/${idDocument.id}`" :alt="`${name}'s ID`" class="aspect-[8/5] sm:aspect-auto sm:h-64" />
              <figcaption class="mt-2 text-sm text-muted">{{ documentLabel(idDocument.type) }}</figcaption>
              <div v-if="stamped" class="pointer-events-none absolute inset-x-0 top-0 grid h-[calc(100%-1.75rem)] place-items-center rounded-lg bg-white/40">
                <span class="stamp bg-white/85 text-3xl [animation:stamp-in_.35s_var(--ease-out)]" :class="stamped === 'APPROVED' ? 'text-[#0c8a5b]' : 'text-[#c23636]'">{{ stamped === 'APPROVED' ? 'Approved' : 'Rejected' }}</span>
              </div>
            </figure>
            <figure v-if="selfie">
              <SecureImage :path="`/verifications/${item.id}/files/${selfie.id}`" :alt="`${name}'s selfie`" class="h-64" />
              <figcaption class="mt-2 text-sm text-muted">Selfie</figcaption>
            </figure>
          </div>
        </section>

        <section class="panel order-3 p-5 md:p-6">
          <h2 class="mb-4">What the customer entered</h2>
          <dl class="grid grid-cols-1 gap-x-6 gap-y-4 sm:grid-cols-2">
            <div v-for="row in details" :key="row.label">
              <dt class="text-sm text-muted">{{ row.label }}</dt>
              <dd class="break-words font-medium" :class="{ 'text-bad': row.bad }">{{ row.value }}</dd>
            </div>
          </dl>
        </section>
      </div>

      <div class="contents lg:sticky lg:top-6 lg:block lg:space-y-6">
        <!-- Findings and decision together -->
        <section class="panel order-2 p-5 md:p-6" :class="{ '!border-review/60': item.status === 'MANUAL_REVIEW' }">
          <h2>{{ heading }}</h2>

          <template v-if="isChecking(item.status)">
            <p class="mt-2 text-muted">This takes a few seconds. The page updates by itself.</p>
          </template>
          <template v-else-if="item.status === 'FAILED'">
            <p class="mt-2 text-muted">{{ item.lastError }}</p>
            <button class="btn btn-primary mt-4 w-full" :disabled="busy" @click="retry">Run checks again</button>
          </template>
          <template v-else>
            <p v-if="item.rejectionReason" class="mt-2">{{ item.rejectionReason }}</p>
            <ul v-if="findings.length" class="mt-4 space-y-3">
              <li v-for="s in findings" :key="s.id" class="flex gap-2.5">
                <TriangleAlert class="mt-0.5 size-5 shrink-0" :class="s.severity === 'LOW' ? 'text-muted' : s.severity === 'MEDIUM' ? 'text-wait' : 'text-bad'" />
                <span>
                  <span class="block font-semibold">{{ signalLabel(s.code) }}</span>
                  <span class="block text-sm text-muted">{{ s.description }}</span>
                </span>
              </li>
            </ul>
            <p v-else-if="!item.riskSignals.length" class="mt-2 text-muted">The checks found no problems.</p>

            <div class="mt-5">
              <div class="mb-1.5 flex justify-between text-sm"><span class="text-muted">Risk score</span><span class="font-semibold">{{ item.riskScore }} of 100</span></div>
              <div class="h-1.5 overflow-hidden rounded-full bg-raised">
                <div class="h-full origin-left rounded-full [animation:grow-x_.6s_var(--ease-out)]" :class="item.riskScore >= 75 ? 'bg-bad' : item.riskScore >= 25 ? 'bg-wait' : 'bg-ok'" :style="{ width: `${Math.max(2, item.riskScore)}%` }"></div>
              </div>
            </div>
          </template>

          <div v-if="item.status === 'MANUAL_REVIEW'" class="mt-6 border-t border-line pt-5">
            <form v-if="rejecting" class="space-y-3" @submit.prevent="decide('REJECTED')">
              <label class="field">
                <span>Why are you rejecting this?</span>
                <textarea ref="reasonBox" v-model="reason" class="input" rows="3" maxlength="500" required></textarea>
                <span class="mt-1.5 block text-[13px] text-muted">Only your team sees this.</span>
              </label>
              <button class="btn btn-reject w-full" :disabled="busy || !reason.trim()">Reject {{ item.customer.firstName }}</button>
              <button type="button" class="btn w-full" @click="rejecting = false">Cancel</button>
            </form>
            <div v-else class="grid grid-cols-2 gap-2">
              <button class="btn btn-approve" :disabled="busy" @click="decide('APPROVED')"><Check class="size-4" />Approve</button>
              <button class="btn btn-reject" :disabled="busy" @click="startReject"><X class="size-4" />Reject</button>
            </div>
          </div>
        </section>

        <section class="panel order-4 p-5 md:p-6">
          <h2 class="mb-4">History</h2>
          <ol class="space-y-3">
            <li v-for="log in item.history" :key="log.id" class="text-sm">
              <span class="block">{{ describeLog(log, 'this case').text }}</span>
              <span class="text-muted">{{ formatDateTime(log.createdAt) }}</span>
            </li>
          </ol>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { ArrowLeft, Check, TriangleAlert, X } from '@lucide/vue'
import LoadState from '@/components/LoadState.vue'
import SecureImage from '@/components/SecureImage.vue'
import StatusBadge from '@/components/StatusBadge.vue'
import { api, errorText } from '@/lib/api'
import { countryName, describeLog, documentLabel, formatDateTime, formatDay, isChecking, signalLabel } from '@/lib/format'
import { onLiveChange } from '@/lib/live'
import { toast } from '@/lib/toast'
import type { Case, LogEntry } from '@/lib/types'

const props = defineProps<{ id: string }>()
const router = useRouter()

const item = ref<Case & { history: LogEntry[] }>()
const error = ref('')
const busy = ref(false)
const rejecting = ref(false)
const reason = ref('')
const stamped = ref<'APPROVED' | 'REJECTED'>()
const reasonBox = ref<HTMLTextAreaElement>()
let timer: ReturnType<typeof setTimeout> | undefined
let gone = false

const name = computed(() => `${item.value!.customer.firstName} ${item.value!.customer.lastName}`)
const selfie = computed(() => item.value!.documents.find((d) => d.type === 'SELFIE'))
const idDocument = computed(() => item.value!.documents.find((d) => d.type !== 'SELFIE'))
// An automatic rejection repeats the finding as its reason, so don't say it twice.
const findings = computed(() => item.value!.riskSignals.filter((s) => s.description !== item.value!.rejectionReason))

const heading = computed(() => {
  const c = item.value!
  if (isChecking(c.status)) return 'Checking now'
  if (c.status === 'FAILED') return 'The checks could not finish'
  if (c.status === 'MANUAL_REVIEW') return 'Your decision'
  return `${c.status === 'APPROVED' ? 'Approved' : 'Rejected'} by ${c.reviewer?.fullName ?? 'Plax automatically'}`
})

const details = computed(() => {
  const { customer } = item.value!
  const doc = idDocument.value
  return [
    { label: 'Name', value: name.value },
    { label: 'Email', value: customer.email },
    { label: 'Lives in', value: countryName(customer.country) },
    ...(doc
      ? [
          { label: 'Document', value: `${documentLabel(doc.type)}, ${countryName(doc.issueCountry)}` },
          { label: 'Document number', value: doc.documentNumber || 'Not given' },
          {
            label: 'Expires',
            value: doc.expiryDate ? formatDay(doc.expiryDate) : 'Not given',
            bad: item.value!.riskSignals.some((s) => s.code === 'EXPIRED_DOC'),
          },
        ]
      : []),
  ] as { label: string; value: string; bad?: boolean }[]
})

async function load() {
  clearTimeout(timer)
  error.value = ''
  try {
    const { data } = await api.get(`/verifications/${props.id}`)
    if (gone) return
    item.value = data.data
    if (isChecking(item.value!.status)) timer = setTimeout(load, 1500)
  } catch (err) {
    if (!item.value) error.value = errorText(err)
  }
}
load()
// Shows a decision a colleague makes while this page is open. Ignored while making our own.
onLiveChange(() => !busy.value && load())
onUnmounted(() => {
  gone = true
  clearTimeout(timer)
})

function back() {
  // Return to the list with its filters when that is where they came from.
  if (String(router.options.history.state.back ?? '').startsWith('/cases')) router.back()
  else router.push('/cases')
}

async function startReject() {
  rejecting.value = true
  await nextTick()
  reasonBox.value?.focus()
}

async function decide(decision: 'APPROVED' | 'REJECTED') {
  busy.value = true
  try {
    const { data } = await api.patch(`/verifications/${props.id}/decision`, { decision, reason: reason.value.trim() || undefined })
    // Let the stamp land before moving on, so it is clear which case was decided.
    stamped.value = decision
    await new Promise((resolve) => setTimeout(resolve, 850))
    if (gone) return
    const done = `${name.value} ${decision === 'APPROVED' ? 'approved' : 'rejected'}.`
    const { nextId } = data.data
    toast(nextId ? `${done} Here is the next case.` : `${done} That was the last one waiting.`)
    router.replace(nextId ? `/cases/${nextId}` : '/dashboard')
  } catch (err) {
    toast(errorText(err), 'bad')
    rejecting.value = false
    await load()
    busy.value = false // stays locked on success, while the page moves on
  }
}

async function retry() {
  busy.value = true
  try {
    await api.post(`/verifications/${props.id}/retry`)
  } catch (err) {
    toast(errorText(err), 'bad')
  }
  busy.value = false
  timer = setTimeout(load, 300)
}
</script>
