import { ref } from 'vue'

export interface Toast {
  id: number
  text: string
  tone: 'ok' | 'bad'
}
export const toasts = ref<Toast[]>([])
let nextId = 0

export function toast(text: string, tone: Toast['tone'] = 'ok') {
  const id = nextId++
  toasts.value = [{ id, text, tone }] // only the latest matters
  setTimeout(() => (toasts.value = toasts.value.filter((t) => t.id !== id)), 5000)
}

export async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text)
    toast(`${what} copied`)
  } catch {
    toast('Your browser blocked copying. Select the text and copy it yourself.', 'bad')
  }
}
