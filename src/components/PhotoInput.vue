<template>
  <div>
    <div class="grid aspect-[8/5] w-full place-items-center overflow-hidden rounded-lg border border-dashed border-edge bg-ink">
      <video v-show="cameraOn" ref="video" autoplay playsinline muted class="size-full object-contain" :class="{ '-scale-x-100': kind === 'selfie' }"></video>
      <img v-if="photo && !cameraOn" :src="photo" :alt="kind === 'selfie' ? 'Your selfie' : 'Photo of your ID'" class="size-full object-contain" />
      <div v-if="!photo && !cameraOn" class="px-6 text-center text-muted">
        <component :is="kind === 'selfie' ? ScanFace : IdCard" class="mx-auto mb-3 size-10" stroke-width="1.5" />
        <p class="text-sm">{{ hint }}</p>
      </div>
    </div>

    <div class="mt-3 flex flex-wrap gap-2">
      <template v-if="cameraOn">
        <button type="button" class="btn btn-primary" :disabled="!ready" @click="snap"><Camera class="size-4" />Take photo</button>
        <button type="button" class="btn" @click="stop">Cancel</button>
      </template>
      <template v-else>
        <button type="button" class="btn" @click="start"><Camera class="size-4" />{{ photo ? 'Retake' : 'Use camera' }}</button>
        <button type="button" class="btn" @click="file!.click()"><Upload class="size-4" />{{ photo ? 'Choose another' : 'Upload a photo' }}</button>
        <button v-if="sample && !photo" type="button" class="btn" @click="useSample">Use a sample</button>
      </template>
      <input ref="file" type="file" accept="image/*" class="hidden" @change="pick" />
    </div>
    <p v-if="problem" class="mt-2 text-sm text-bad" role="alert">{{ problem }}</p>
  </div>
</template>

<script setup lang="ts">
import { onUnmounted, ref } from 'vue'
import { Camera, IdCard, ScanFace, Upload } from '@lucide/vue'
import { captureFrame, readPhoto, samplePhoto } from '@/lib/image'

const props = defineProps<{ kind: 'document' | 'selfie'; hint: string; sample?: boolean; sampleName?: { first: string; last: string } }>()
const photo = defineModel<string>({ required: true })

const video = ref<HTMLVideoElement>()
const file = ref<HTMLInputElement>()
const cameraOn = ref(false)
const ready = ref(false)
const problem = ref('')
let stream: MediaStream | undefined
let gone = false

async function start() {
  problem.value = ''
  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: { facingMode: props.kind === 'selfie' ? 'user' : 'environment', width: { ideal: 1920 } },
    })
  } catch {
    problem.value = 'The camera is not available. Allow it in your browser, or upload a photo instead.'
    return
  }
  if (gone) return stop()
  cameraOn.value = true
  video.value!.srcObject = stream
  video.value!.onloadeddata = () => (ready.value = true)
}

async function useSample() {
  photo.value = await samplePhoto(props.kind, props.sampleName)
}

function stop() {
  stream?.getTracks().forEach((t) => t.stop())
  stream = undefined
  cameraOn.value = ready.value = false
}

function snap() {
  photo.value = captureFrame(video.value!)
  stop()
}

async function pick(e: Event) {
  const input = e.target as HTMLInputElement
  const chosen = input.files?.[0]
  input.value = ''
  if (!chosen) return
  problem.value = ''
  try {
    photo.value = await readPhoto(chosen)
  } catch {
    problem.value = 'That file could not be opened as a photo. Try a JPG or PNG.'
  }
}

onUnmounted(() => {
  gone = true
  stop()
})
</script>
