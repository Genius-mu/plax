<template>
  <CustomerShell>
    <LoadState v-if="!workspace" :error="error" @retry="load" />
    <template v-else>
      <p class="text-muted">{{ workspace.name }} asked you to</p>
      <h1 class="mb-6 !text-3xl">Verify your identity</h1>

      <p v-if="sandbox" class="mb-6 rounded-lg border border-wait/40 bg-[#2b261c] px-4 py-3 text-sm">
        This is a sandbox. The checks are simulated, so <strong>don't use a real ID</strong>. Sample photos are provided.
      </p>

      <ol class="mb-6 grid grid-cols-3 gap-2" aria-label="Steps">
        <li v-for="(label, i) in steps" :key="label" :aria-current="step === i ? 'step' : undefined">
          <span class="mb-2 block h-1 overflow-hidden rounded-full bg-line">
            <span class="block h-full origin-left rounded-full bg-accent transition-transform duration-500 ease-out" :class="i <= step ? 'scale-x-100' : 'scale-x-0'"></span>
          </span>
          <span class="flex items-center gap-1.5 text-sm font-semibold transition-colors" :class="i === step ? 'text-white' : 'text-muted'"><Check v-if="i < step" class="size-4 text-accent" />{{ label }}</span>
        </li>
      </ol>

      <form class="panel space-y-5 p-5 md:p-7" @submit.prevent="next">
        <Transition name="page" mode="out-in">
        <div v-if="step === 0" key="0" class="space-y-5">
          <p class="text-sm text-muted">Enter your name exactly as it appears on your ID.</p>
          <div class="grid gap-5 sm:grid-cols-2">
            <label class="field"><span>First name</span><input v-model.trim="form.firstName" class="input" autocomplete="given-name" required maxlength="100" /></label>
            <label class="field"><span>Last name</span><input v-model.trim="form.lastName" class="input" autocomplete="family-name" required maxlength="100" /></label>
          </div>
          <label class="field"><span>Email</span><input v-model.trim="form.email" class="input" type="email" autocomplete="email" required /></label>
          <label class="field">
            <span>Country you live in</span>
            <select v-model="form.country" class="input" autocomplete="country" required>
              <option value="" disabled>Choose a country</option>
              <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
            </select>
          </label>
        </div>

        <div v-else-if="step === 1" key="1" class="space-y-5">
          <fieldset>
            <legend class="label">Which ID will you use?</legend>
            <div class="grid gap-2 sm:grid-cols-3">
              <label
                v-for="d in documentTypes"
                :key="d.value"
                class="flex min-h-12 cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-sm font-semibold transition-colors has-focus-visible:outline-2 has-focus-visible:outline-accent"
                :class="form.documentType === d.value ? 'border-accent bg-accent/10' : 'border-edge hover:bg-raised'"
              >
                <input v-model="form.documentType" type="radio" name="documentType" class="accent-accent" :value="d.value" required />
                {{ d.label }}
              </label>
            </div>
          </fieldset>
          <label class="field">
            <span>Country that issued it</span>
            <select v-model="form.issueCountry" class="input" required>
              <option v-for="c in countries" :key="c.code" :value="c.code">{{ c.name }}</option>
            </select>
          </label>
          <div class="grid gap-5 sm:grid-cols-2">
            <label class="field"><span>Document number</span><input v-model.trim="form.documentNumber" class="input" autocomplete="off" required maxlength="40" /></label>
            <label class="field"><span>Expiry date</span><input v-model="form.expiryDate" class="input" type="date" required min="1990-01-01" max="2099-12-31" /></label>
          </div>
          <div>
            <p class="label">Photo of the ID</p>
            <PhotoInput v-model="form.documentImage" kind="document" hint="Lay it flat in good light. All four corners and every word should be readable." :sample="sandbox" :sample-name="{ first: form.firstName, last: form.lastName }" />
          </div>
        </div>

        <div v-else key="2" class="space-y-5">
          <div>
            <p class="label">Take a selfie</p>
            <PhotoInput v-model="form.selfieImage" kind="selfie" hint="Face the camera with nothing covering your face. We compare it with your ID." :sample="sandbox" />
          </div>
          <label v-if="sandbox" class="field">
            <span>Sandbox: choose what happens</span>
            <select v-model="form.scenario" class="input">
              <option value="">Check what I entered</option>
              <option value="NAME_MISMATCH">Name does not match (goes to review)</option>
              <option value="EXPIRED_DOC">Expired document (goes to review)</option>
              <option value="HIGH_RISK_IP">Risky connection (goes to review)</option>
              <option value="LIVENESS_FAIL">Selfie check fails (rejected)</option>
            </select>
          </label>
          <p class="text-sm text-muted">{{ workspace.name }} will be able to see your details and both photos.</p>
        </div>
        </Transition>

        <Transition name="open"><p v-if="problem" class="text-sm text-bad" role="alert">{{ problem }}</p></Transition>
        <div class="flex gap-2 pt-1">
          <button v-if="step > 0" type="button" class="btn" :disabled="sending" @click="move(step - 1)">Back</button>
          <button class="btn btn-primary flex-1" :disabled="sending">
            <LoaderCircle v-if="sending" class="size-4 animate-spin" />{{ sending ? 'Sending' : step === 2 ? 'Submit for verification' : 'Continue' }}
          </button>
        </div>
      </form>
    </template>
  </CustomerShell>
</template>

<script setup lang="ts">
import { reactive, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { Check, LoaderCircle } from '@lucide/vue'
import CustomerShell from '@/components/CustomerShell.vue'
import LoadState from '@/components/LoadState.vue'
import PhotoInput from '@/components/PhotoInput.vue'
import { api, errorText, getAppInfo } from '@/lib/api'
import { countries, documentTypes } from '@/lib/format'

const props = defineProps<{ slug: string }>()
const router = useRouter()

const steps = ['Your details', 'Your ID', 'Selfie']
const step = ref(0)
const workspace = ref<{ name: string }>()
const error = ref('')
const sandbox = ref(false)
const problem = ref('')
const sending = ref(false)
const form = reactive({
  firstName: '',
  lastName: '',
  email: '',
  country: '',
  documentType: '',
  issueCountry: '',
  documentNumber: '',
  expiryDate: '',
  documentImage: '',
  selfieImage: '',
  scenario: '',
})

watch([() => form.documentImage, () => form.selfieImage], () => (problem.value = ''))

async function load() {
  error.value = ''
  try {
    const [found, info] = await Promise.all([api.get(`/workspaces/${encodeURIComponent(props.slug)}`), getAppInfo()])
    sandbox.value = info.sandbox
    workspace.value = found.data.data
  } catch (err) {
    error.value = errorText(err)
  }
}
load()

function move(to: number) {
  problem.value = ''
  step.value = to
  window.scrollTo({ top: 0 })
}

async function next() {
  if (step.value === 0) {
    form.issueCountry ||= form.country // most people use an ID from where they live
    return move(1)
  }
  if (step.value === 1) {
    if (!form.documentImage) return (problem.value = 'Add a photo of your ID to continue.')
    return move(2)
  }
  if (!form.selfieImage) return (problem.value = 'Add a selfie to continue.')

  sending.value = true
  problem.value = ''
  try {
    const { data } = await api.post(`/workspaces/${encodeURIComponent(props.slug)}/verifications`, {
      ...form,
      scenario: form.scenario || undefined,
    })
    await router.replace(`/status/${data.data.id}`)
  } catch (err) {
    problem.value = errorText(err)
  } finally {
    sending.value = false
  }
}
</script>
