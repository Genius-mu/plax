<template>
  <AuthShell title="Sign in" intro="Review customer IDs and keep a record of every decision.">
    <form class="space-y-4" @submit.prevent="signIn(email, password)">
      <label class="field">
        <span>Email</span>
        <input v-model="email" class="input" type="email" autocomplete="email" required />
      </label>
      <label class="field">
        <span>Password</span>
        <PasswordInput v-model="password" autocomplete="current-password" required />
      </label>
      <Transition name="open"><p v-if="error" class="text-sm text-bad" role="alert">{{ error }}</p></Transition>
      <button class="btn btn-primary w-full" :disabled="busy">
        <LoaderCircle v-if="busy" class="size-4 animate-spin" />{{ busy ? 'Signing in' : 'Sign in' }}
      </button>
    </form>

    <div v-if="demo" class="mt-8 border-t border-line pt-6">
      <p class="mb-3 text-sm text-muted">Just looking? Open a workspace filled with sample cases.</p>
      <div class="grid grid-cols-2 gap-2">
        <button class="btn" :disabled="busy" @click="signIn('admin@plax.io', 'password123')">Demo as admin</button>
        <button class="btn" :disabled="busy" @click="signIn('reviewer@plax.io', 'password123')">Demo as reviewer</button>
      </div>
    </div>

    <p class="mt-8 text-sm text-muted">New to Plax? <router-link to="/register" class="link">Create a workspace</router-link></p>
  </AuthShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { LoaderCircle } from '@lucide/vue'
import AuthShell from '@/components/AuthShell.vue'
import PasswordInput from '@/components/PasswordInput.vue'
import { errorText, getAppInfo } from '@/lib/api'
import { useAuth } from '@/lib/auth'

const auth = useAuth()
const route = useRoute()
const router = useRouter()

const email = ref('')
const password = ref('')
const error = ref('')
const busy = ref(false)
const demo = ref(false)
getAppInfo().then((i) => (demo.value = i.demoMode))

async function signIn(withEmail: string, withPassword: string) {
  busy.value = true
  error.value = ''
  try {
    await auth.login(withEmail, withPassword)
    // Only follow paths inside this site, never "//somewhere-else".
    const next = String(route.query.next ?? '')
    await router.push(/^\/[^/\\]/.test(next) ? next : '/dashboard')
  } catch (err) {
    error.value = errorText(err)
  } finally {
    busy.value = false
  }
}
</script>
