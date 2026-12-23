<template>
  <div class="max-w-3xl space-y-6">
    <h1>Settings</h1>

    <template v-if="auth.isAdmin">
      <section class="panel p-5 md:p-6">
        <h2>Workspace</h2>
        <form class="mb-6 mt-4 flex flex-col gap-2 sm:flex-row sm:items-end" @submit.prevent="rename">
          <label class="field flex-1">
            <span>Name customers see</span>
            <input v-model="workspaceName" class="input" required maxlength="60" />
          </label>
          <button class="btn" :disabled="busy || workspaceName.trim() === auth.user?.organizationName">Save name</button>
        </form>
        <p class="label">Customer link</p>
        <ShareLink />
      </section>

      <section class="panel p-5 md:p-6">
        <h2>Team</h2>
        <p class="mt-1 text-sm text-muted">Reviewers decide cases. Admins also see the audit log and manage the workspace.</p>

        <p v-if="teamError" class="mt-4 text-bad" role="alert">{{ teamError }}</p>
        <ul class="my-4 divide-y divide-line border-y border-line">
          <li v-for="m in team" :key="m.id" class="flex flex-wrap items-center gap-3 py-3">
            <span class="min-w-0 flex-1" :class="{ 'opacity-60': m.role === 'DISABLED' }">
              <span class="block truncate font-semibold">{{ m.fullName }}{{ m.id === auth.user?.id ? ' (you)' : '' }}</span>
              <span class="block truncate text-sm text-muted">{{ m.email }}</span>
            </span>
            <span v-if="m.id === auth.user?.id" class="px-3 text-sm font-medium">Admin</span>
            <select v-else class="input !w-auto" :value="m.role" :aria-label="`Access for ${m.fullName}`" @change="changeRole(m, $event)">
              <option value="REVIEWER">Reviewer</option>
              <option value="ADMIN">Admin</option>
              <option value="DISABLED">No access</option>
            </select>
          </li>
        </ul>

        <Transition name="open"><div v-if="added" class="mb-4 rounded-lg border border-ok/50 bg-ok/10 p-4">
          <p class="font-semibold">{{ added.name }} can now sign in</p>
          <p class="mb-3 mt-1 text-sm">Send them this temporary password. It is shown only once, and they can change it in Settings.</p>
          <div class="flex gap-2">
            <input class="input font-mono" readonly :value="added.password" aria-label="Temporary password" />
            <button class="btn" @click="copy(added.password, 'Password')"><Copy class="size-4" />Copy</button>
          </div>
        </div></Transition>

        <form v-if="adding" class="grid gap-4 sm:grid-cols-2" @submit.prevent="addMember">
          <label class="field"><span>Name</span><input v-model="member.fullName" class="input" required maxlength="100" /></label>
          <label class="field"><span>Email</span><input v-model="member.email" class="input" type="email" required /></label>
          <label class="field">
            <span>Role</span>
            <select v-model="member.role" class="input"><option value="REVIEWER">Reviewer</option><option value="ADMIN">Admin</option></select>
          </label>
          <div class="flex items-end gap-2.5">
            <button class="btn btn-primary" :disabled="busy">Add person</button>
            <button type="button" class="btn" @click="adding = false">Cancel</button>
          </div>
        </form>
        <button v-else class="btn" @click="openAdd"><UserPlus class="size-4" />Add a person</button>
      </section>
    </template>

    <section class="panel p-5 md:p-6">
      <h2>Your password</h2>
      <form class="mt-4 grid gap-4 sm:grid-cols-2" @submit.prevent="changePassword">
        <label class="field"><span>Current password</span><PasswordInput v-model="current" autocomplete="current-password" required /></label>
        <label class="field"><span>New password</span><PasswordInput v-model="next" autocomplete="new-password" required minlength="8" maxlength="72" /></label>
        <div><button class="btn" :disabled="busy">Change password</button></div>
      </form>
    </section>
  </div>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { Copy, UserPlus } from '@lucide/vue'
import PasswordInput from '@/components/PasswordInput.vue'
import ShareLink from '@/components/ShareLink.vue'
import { api, errorText } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { copy, toast } from '@/lib/toast'
import type { Member } from '@/lib/types'

const auth = useAuth()
const busy = ref(false)

/** Runs one save at a time and reports how it went. */
async function save(action: () => Promise<unknown>, done?: string) {
  busy.value = true
  try {
    await action()
    if (done) toast(done)
    return true
  } catch (err) {
    toast(errorText(err), 'bad')
    return false
  } finally {
    busy.value = false
  }
}

const workspaceName = ref(auth.user?.organizationName ?? '')
const rename = () =>
  save(async () => {
    await api.patch('/workspace', { name: workspaceName.value })
    await auth.refresh()
  }, 'Name saved')

const team = ref<Member[]>([])
const teamError = ref('')
const adding = ref(false)
const added = ref<{ name: string; password: string }>()
const member = reactive({ fullName: '', email: '', role: 'REVIEWER' })

async function loadTeam() {
  try {
    team.value = (await api.get('/team')).data.data
    teamError.value = ''
  } catch (err) {
    teamError.value = errorText(err)
  }
}
if (auth.isAdmin) loadTeam()

function openAdd() {
  Object.assign(member, { fullName: '', email: '', role: 'REVIEWER' })
  added.value = undefined
  adding.value = true
}
const addMember = () =>
  save(async () => {
    const { data } = await api.post('/team', member)
    added.value = { name: data.data.member.fullName, password: data.data.temporaryPassword }
    adding.value = false
    await loadTeam()
  })

async function changeRole(m: Member, e: Event) {
  const select = e.target as HTMLSelectElement
  const role = select.value as Member['role']
  const ok = await save(
    () => api.patch(`/team/${m.id}`, { role }),
    role === 'DISABLED' ? `${m.fullName} no longer has access` : `${m.fullName} is now ${role === 'ADMIN' ? 'an admin' : 'a reviewer'}`,
  )
  if (ok) m.role = role
  else select.value = m.role
}

const current = ref('')
const next = ref('')
async function changePassword() {
  if (await save(() => api.post('/auth/password', { current: current.value, next: next.value }), 'Password changed')) {
    current.value = next.value = ''
  }
}
</script>
