import axios from 'axios'

export const TOKEN_KEY = 'plax_token'
export const USER_KEY = 'plax_user'

export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL ?? '/api' })

api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

let onSessionEnd = () => {}
export const whenSessionEnds = (fn: () => void) => (onSessionEnd = fn)

api.interceptors.response.use(undefined, (error) => {
  // A wrong password on the login form is also a 401, but there is no session to end then.
  if (error.response?.status === 401 && localStorage.getItem(TOKEN_KEY)) onSessionEnd()
  return Promise.reject(error)
})

/** A sentence to show the person, whatever went wrong. */
export function errorText(err: unknown): string {
  if (axios.isAxiosError(err)) {
    const message = err.response?.data?.error?.message
    if (message) return message
    if (!err.response || err.response.status >= 500) return 'Plax could not be reached. Check your connection and try again.'
  }
  return 'Something went wrong. Try again.'
}

export interface AppInfo {
  demoMode: boolean
  sandbox: boolean
}
let info: Promise<AppInfo> | undefined
export function getAppInfo() {
  info ??= api.get('/health').then(
    (r) => r.data,
    () => {
      info = undefined
      return { demoMode: false, sandbox: false }
    },
  )
  return info
}
