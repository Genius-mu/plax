import { computed, ref } from 'vue'
import { defineStore } from 'pinia'
import { api, TOKEN_KEY, USER_KEY } from './api'
import type { User } from './types'

function savedUser(): User | null {
  try {
    return localStorage.getItem(TOKEN_KEY) ? JSON.parse(localStorage.getItem(USER_KEY) ?? 'null') : null
  } catch {
    return null
  }
}

export const useAuth = defineStore('auth', () => {
  const user = ref<User | null>(savedUser())
  const isAdmin = computed(() => user.value?.role === 'ADMIN')

  function save(next: User) {
    user.value = next
    localStorage.setItem(USER_KEY, JSON.stringify(next))
  }
  async function start(path: string, body: object) {
    const { data } = await api.post(path, body)
    localStorage.setItem(TOKEN_KEY, data.data.token)
    save(data.data.user)
  }
  const login = (email: string, password: string) => start('/auth/login', { email, password })
  const register = (form: { fullName: string; organizationName: string; email: string; password: string }) =>
    start('/auth/register', form)

  /** Picks up a role or workspace name that changed since the last visit. */
  async function refresh() {
    if (user.value) save((await api.get('/auth/me')).data.data)
  }
  function logout() {
    user.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
  }
  return { user, isAdmin, login, register, refresh, logout }
})
