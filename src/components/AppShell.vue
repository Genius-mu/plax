<template>
  <div class="md:flex">
    <!-- Side menu on larger screens -->
    <aside
      class="sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-line bg-ink/70 p-3 md:flex"
      :class="collapsed ? 'w-[68px]' : 'w-60'"
    >
      <div class="mb-6 flex h-11 items-center" :class="collapsed ? 'justify-center' : 'justify-between pl-2'">
        <BrandMark v-if="!collapsed" />
        <button class="rounded-lg p-2 text-muted hover:bg-raised hover:text-white" :aria-label="collapsed ? 'Expand menu' : 'Collapse menu'" @click="toggle">
          <component :is="collapsed ? PanelLeftOpen : PanelLeftClose" class="size-5" />
        </button>
      </div>

      <nav class="flex flex-1 flex-col gap-1" aria-label="Main">
        <router-link
          v-for="item in items"
          :key="item.to"
          :to="item.to"
          class="flex h-11 items-center gap-3 rounded-[10px] font-medium text-muted hover:bg-raised hover:text-white"
          :class="[collapsed ? 'justify-center' : 'px-3', isActive(item.to) && '!bg-white !text-ink']"
          :aria-current="isActive(item.to) ? 'page' : undefined"
          :title="collapsed ? item.label : undefined"
        >
          <component :is="item.icon" class="size-5 shrink-0" />
          <span :class="{ 'sr-only': collapsed }">{{ item.label }}</span>
        </router-link>
      </nav>

      <div class="flex items-center gap-2" :class="collapsed ? 'justify-center' : 'pl-3'">
        <div v-if="!collapsed" class="min-w-0 flex-1">
          <p class="truncate text-sm font-semibold">{{ auth.user?.fullName }}</p>
          <p class="truncate text-[13px] text-muted">{{ auth.user?.organizationName }}</p>
        </div>
        <button class="rounded-lg p-2.5 text-muted hover:bg-raised hover:text-white" aria-label="Sign out" title="Sign out" @click="signOut">
          <LogOut class="size-5" />
        </button>
      </div>
    </aside>

    <!-- Top bar and bottom tabs on phones -->
    <header class="flex items-center justify-between px-4 pt-4 md:hidden">
      <BrandMark />
      <button class="rounded-lg p-2.5 text-muted" aria-label="Sign out" @click="signOut"><LogOut class="size-5" /></button>
    </header>

    <main class="mx-auto w-full min-w-0 max-w-6xl px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-9">
      <router-view :key="route.path" />
    </main>

    <nav class="fixed inset-x-0 bottom-0 z-40 flex border-t border-line bg-panel pb-[env(safe-area-inset-bottom)] md:hidden" aria-label="Main">
      <router-link
        v-for="item in items"
        :key="item.to"
        :to="item.to"
        class="flex flex-1 flex-col items-center gap-1 py-2.5 text-xs font-semibold"
        :class="isActive(item.to) ? 'text-white' : 'text-muted'"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >
        <component :is="item.icon" class="size-5" />
        {{ item.label }}
      </router-link>
    </nav>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { IdCard, LayoutDashboard, LogOut, PanelLeftClose, PanelLeftOpen, ScrollText, Settings } from '@lucide/vue'
import BrandMark from './BrandMark.vue'
import { useAuth } from '@/lib/auth'

const auth = useAuth()
const route = useRoute()
const router = useRouter()

const items = computed(() => [
  { to: '/dashboard', label: 'Overview', icon: LayoutDashboard },
  { to: '/cases', label: 'Cases', icon: IdCard },
  ...(auth.isAdmin ? [{ to: '/audit-log', label: 'Audit log', icon: ScrollText }] : []),
  { to: '/settings', label: 'Settings', icon: Settings },
])
const isActive = (to: string) => route.path === to || route.path.startsWith(`${to}/`)

const collapsed = ref(localStorage.getItem('plax_sidebar_collapsed') === 'true')
function toggle() {
  collapsed.value = !collapsed.value
  localStorage.setItem('plax_sidebar_collapsed', String(collapsed.value))
}

function signOut() {
  auth.logout()
  router.push('/login')
}

auth.refresh().catch(() => {})
</script>
