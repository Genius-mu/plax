<template>
  <AuthShell title="Create a workspace" intro="You get your own customer link and case list. You can add your team afterwards.">
    <form class="space-y-4" @submit.prevent="submit">
      <label class="field">
        <span>Your name</span>
        <input v-model="form.fullName" class="input" autocomplete="name" required maxlength="100" />
      </label>
      <label class="field">
        <span>Business or workspace name</span>
        <input v-model="form.organizationName" class="input" autocomplete="organization" required maxlength="60" />
        <span class="mt-1.5 block text-[13px] text-muted">Customers see this name when they verify.</span>
      </label>
      <label class="field">
        <span>Email</span>
        <input v-model="form.email" class="input" type="email" autocomplete="email" required />
      </label>
      <label class="field">
        <span>Password</span>
        <PasswordInput v-model="form.password" autocomplete="new-password" required minlength="8" maxlength="72" />
        <span class="mt-1.5 block text-[13px] text-muted">At least 8 characters.</span>
      </label>
      <Transition name="open"><p v-if="error" class="text-sm text-bad" role="alert">{{ error }}</p></Transition>
      <button class="btn btn-primary w-full" :disabled="busy">{{ busy ? 'Creating workspace' : 'Create workspace' }}</button>
    </form>
    <p class="mt-6 text-sm text-muted">
      Already have an account? <router-link to="/login" class="link">Sign in</router-link>
    </p>
  </AuthShell>
</template>

<script setup lang="ts">
import { reactive, ref } from 'vue'
import { useRouter } from 'vue-router'
import AuthShell from '@/components/AuthShell.vue'
import PasswordInput from '@/components/PasswordInput.vue'
import { errorText } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const auth = useAuth()
const router = useRouter()
const form = reactive({ fullName: '', organizationName: '', email: '', password: '' })
const error = ref('')
const busy = ref(false)

async function submit() {
  busy.value = true
  error.value = ''
  try {
    await auth.register({ ...form })
    await router.push('/dashboard')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>
