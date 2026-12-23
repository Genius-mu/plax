<template>
  <!-- One 9-second loop: the card is scanned, each check completes, the stamp lands. -->
  <div class="w-[25rem]" aria-hidden="true">
    <div class="card relative overflow-hidden rounded-2xl bg-[#eef5f1] text-[#23231f] shadow-2xl shadow-black/50">
      <Guilloche class="absolute -right-32 -top-16 w-80 opacity-30 [filter:brightness(0.45)]" />
      <div class="relative flex items-center justify-between bg-brand px-5 py-3 text-[#23240a]">
        <span class="font-semibold">National ID card</span><span class="text-sm font-medium">Specimen</span>
      </div>
      <div class="relative flex gap-5 p-5">
        <div class="h-32 w-26 shrink-0 overflow-hidden rounded-md bg-[#b3dedb]" v-html="portrait"></div>
        <dl class="grid flex-1 content-between text-sm">
          <div v-for="[label, value] in fields" :key="label">
            <dt class="text-xs text-[#5d625c]">{{ label }}</dt>
            <dd class="font-semibold">{{ value }}</dd>
          </div>
        </dl>
      </div>
      <p class="relative truncate border-t border-[#cdd8d1] px-5 py-3 font-mono text-xs tracking-[0.14em] text-[#5d625c]">IDPLX482019357&lt;&lt;&lt;ADEYEMI&lt;&lt;TOBI&lt;&lt;&lt;&lt;</p>
      <div class="scan-line"></div>
      <span class="stamp loop-stamp absolute bottom-14 right-5 text-xl text-[#0c8a5b]">Approved</span>
    </div>

    <ul class="mt-7 space-y-3.5">
      <li v-for="(check, i) in checks" :key="check" class="flex items-center gap-3">
        <svg viewBox="0 0 24 24" class="size-6" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <circle cx="12" cy="12" r="10" class="stroke-edge" />
          <g class="stroke-ok" :class="`tick tick-${i}`"><circle cx="12" cy="12" r="10" /><path d="m8 12.4 2.7 2.7L16 9.6" /></g>
        </svg>
        <span class="font-medium">{{ check }}</span>
      </li>
    </ul>
  </div>
</template>

<script setup lang="ts">
import Guilloche from './Guilloche.vue'
import { samplePerson, portraitSvg } from '@/lib/image'

const portrait = portraitSvg(samplePerson)
const fields = [
  ['Surname', 'Adeyemi'],
  ['Given name', 'Tobi'],
  ['Date of expiry', '14 March 2031'],
]
const checks = ['ID details read', 'Selfie compared with the photo', 'Risk scored']
</script>

<style scoped>
.scan-line {
  position: absolute;
  inset-inline: 0;
  height: 4.5rem;
  border-bottom: 2px solid #1fa39d;
  background: linear-gradient(transparent, rgb(31 163 157 / 0.24));
  animation: sweep 9s linear infinite;
}
.tick { animation: tick-0 9s infinite; }
.tick-1 { animation-name: tick-1; }
.tick-2 { animation-name: tick-2; }
.loop-stamp { animation: land 9s infinite; }

@keyframes sweep {
  0% { top: -4.5rem; opacity: 1; }
  38% { top: 100%; opacity: 1; }
  39%, 100% { top: 100%; opacity: 0; }
}
@keyframes tick-0 { 0%, 14% { opacity: 0; } 17%, 95% { opacity: 1; } 100% { opacity: 0; } }
@keyframes tick-1 { 0%, 27% { opacity: 0; } 30%, 95% { opacity: 1; } 100% { opacity: 0; } }
@keyframes tick-2 { 0%, 39% { opacity: 0; } 42%, 95% { opacity: 1; } 100% { opacity: 0; } }
@keyframes land {
  0%, 46% { opacity: 0; transform: rotate(-9deg) scale(1.7); }
  49%, 95% { opacity: 1; transform: rotate(-9deg) scale(1); }
  100% { opacity: 0; transform: rotate(-9deg) scale(1); }
}
/* Without motion, show the finished state. */
@media (prefers-reduced-motion: reduce) {
  .scan-line { display: none; }
  .tick, .loop-stamp { animation: none; }
}
</style>
