<template>
  <span class="relative block">
    <input v-model="value" v-bind="$attrs" class="input !pr-12" :type="shown ? 'text' : 'password'" />
    <button type="button" class="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-lg text-muted hover:text-white" :aria-label="shown ? 'Hide password' : 'Show password'" @click="shown = !shown">
      <component :is="shown ? EyeOff : Eye" class="size-4.5" />
    </button>
  </span>
</template>

<script setup lang="ts">
import { ref } from 'vue'
import { Eye, EyeOff } from '@lucide/vue'

defineOptions({ inheritAttrs: false })
const value = defineModel<string>({ required: true })
const shown = ref(false)
</script>
