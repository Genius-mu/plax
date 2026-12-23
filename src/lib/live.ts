import { onUnmounted } from 'vue'
import { api, TOKEN_KEY } from './api'
import { toast } from './toast'
import type { Status } from './types'

// One open connection per tab, on which the server announces which case changed.
// fetch is used because the browser's own EventSource cannot send the sign-in token.

// The server sends something every 20 seconds, so a longer silence means the connection is dead.
const SILENCE_MS = 45_000

const listeners = new Set<() => void>()
let pending: ReturnType<typeof setTimeout> | undefined

function refreshPages() {
  // A case moves through several steps quickly; one refresh covers them all.
  pending ??= setTimeout(() => {
    pending = undefined
    listeners.forEach((fn) => fn())
  }, 250)
}

async function listen(stop: AbortSignal) {
  const connection = new AbortController()
  const signal = AbortSignal.any([stop, connection.signal])
  try {
    return await read(signal)
  } finally {
    connection.abort() // also closes a connection we gave up on
  }
}

async function read(signal: AbortSignal) {
  const response = await fetch(`${api.defaults.baseURL}/live`, {
    headers: { Authorization: `Bearer ${localStorage.getItem(TOKEN_KEY)}` },
    signal,
  })
  if (response.status === 401) return false
  if (!response.ok || !response.body) throw new Error('Live updates are unavailable')

  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader()
  let text = ''
  for (;;) {
    let watchdog: ReturnType<typeof setTimeout> | undefined
    const silence = new Promise<never>((_, reject) => {
      watchdog = setTimeout(() => reject(new Error('Connection went quiet')), SILENCE_MS)
    })
    const { done, value } = await Promise.race([reader.read(), silence]).finally(() => clearTimeout(watchdog))
    if (done) return true
    text += value
    const messages = text.split('\n\n')
    text = messages.pop()!
    for (const message of messages) {
      if (!message.startsWith('data: ')) continue
      const change: { id: string; status: Status } = JSON.parse(message.slice(6))
      if (change.status === 'MANUAL_REVIEW') toast('A new case needs review')
      refreshPages()
    }
  }
}

/** Keeps the connection open, reconnecting after drops. Returns a function that closes it. */
export function connectLive() {
  const controller = new AbortController()
  void (async () => {
    let first = true
    while (!controller.signal.aborted) {
      if (!first) refreshPages() // catch up on anything missed while disconnected
      first = false
      try {
        if (!(await listen(controller.signal))) return
      } catch {
        // Offline or the server is restarting; try again below.
      }
      await new Promise((resolve) => setTimeout(resolve, 3000))
    }
  })()
  return () => controller.abort()
}

/** Runs `fn` whenever a case in the workspace changes, for as long as the page is open. */
export function onLiveChange(fn: () => void) {
  listeners.add(fn)
  onUnmounted(() => listeners.delete(fn))
}
