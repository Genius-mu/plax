<template>
  <AuthShell title="Sign in" intro="Review customer IDs and keep a record of every decision.">
    <div v-if="demo" class="panel mb-6 p-5">
      <p class="mb-3 font-semibold">Just looking? Open the demo workspace.</p>
      <div class="flex flex-wrap gap-2">
        <button class="btn btn-primary" :disabled="busy" @click="signIn('admin@plax.io', 'password123')">Demo as admin</button>
        <button class="btn" :disabled="busy" @click="signIn('reviewer@plax.io', 'password123')">Demo as reviewer</button>
      </div>
    </div>

    <form class="panel space-y-4 p-5" @submit.prevent="signIn(email, password)">
      <label class="field">
        <span>Email</span>
        <input v-model="email" class="input" type="email" autocomplete="email" required />
      </label>
      <label class="field">
        <span>Password</span>
        <input v-model="password" class="input" type="password" autocomplete="current-password" required />
      </label>
      <p v-if="error" class="text-sm text-bad" role="alert">{{ error }}</p>
      <button class="btn w-full" :class="{ 'btn-primary': !demo }" :disabled="busy">{{ busy ? 'Signing in' : 'Sign in' }}</button>
    </form>

    <p class="mt-6 text-sm text-muted">
      New to Plax? <router-link to="/register" class="link">Create a workspace</router-link>
    </p>
  </AuthShell>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import AuthShell from '@/components/AuthShell.vue'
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
