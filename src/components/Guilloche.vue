<template>
  <svg viewBox="-100 -100 200 200" fill="none" aria-hidden="true">
    <defs>
      <linearGradient :id="id" x1="0" y1="0" x2="1" y2="1">
        <stop stop-color="#6fd0ea" />
        <stop offset="1" stop-color="#b79bff" />
      </linearGradient>
    </defs>
    <path v-for="d in paths" :key="d" :d="d" :stroke="`url(#${id})`" stroke-width="0.8" vector-effect="non-scaling-stroke" />
  </svg>
</template>

<script lang="ts">
// The interlaced line rosettes printed on passports and banknotes. Drawn once, never animated.
function ring(phase: number, radius: number, depth: number, waves: number) {
  let d = ''
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * Math.PI * 2
    const r = radius + depth * Math.sin(waves * a + phase) + depth * 0.45 * Math.cos(waves * 2 * a - phase)
    d += `${i ? 'L' : 'M'}${(r * Math.cos(a)).toFixed(2)} ${(r * Math.sin(a)).toFixed(2)}`
  }
  return d + 'Z'
}
const paths = [
  ...Array.from({ length: 22 }, (_, i) => ring((i / 22) * Math.PI * 0.7, 74, 15, 12)),
  ...Array.from({ length: 18 }, (_, i) => ring((i / 18) * Math.PI * 0.8, 38, 12, 8)),
]
</script>

<script setup lang="ts">
import { useId } from 'vue'
const id = useId()
</script>
