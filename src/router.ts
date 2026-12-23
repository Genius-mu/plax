import { createRouter, createWebHistory } from 'vue-router'
import { whenSessionEnds } from '@/lib/api'
import { useAuth } from '@/lib/auth'
import { toast } from '@/lib/toast'

declare module 'vue-router' {
  interface RouteMeta {
    title: string
    access: 'staff' | 'admin' | 'guest' | 'public'
  }
}

export const router = createRouter({
  history: createWebHistory(),
  scrollBehavior: (_to, _from, saved) => saved ?? { top: 0 },
  routes: [
    { path: '/', redirect: '/dashboard' },
    { path: '/login', component: () => import('@/views/LoginView.vue'), meta: { title: 'Sign in', access: 'guest' } },
    { path: '/register', component: () => import('@/views/RegisterView.vue'), meta: { title: 'Create a workspace', access: 'guest' } },
    {
      path: '/',
      component: () => import('@/components/AppShell.vue'),
      children: [
        { path: 'dashboard', component: () => import('@/views/OverviewView.vue'), meta: { title: 'Overview', access: 'staff' } },
        { path: 'cases', component: () => import('@/views/CasesView.vue'), meta: { title: 'Cases', access: 'staff' } },
        { path: 'cases/:id', component: () => import('@/views/CaseView.vue'), props: true, meta: { title: 'Case', access: 'staff' } },
        { path: 'audit-log', component: () => import('@/views/AuditLogView.vue'), meta: { title: 'Audit log', access: 'admin' } },
        { path: 'settings', component: () => import('@/views/SettingsView.vue'), meta: { title: 'Settings', access: 'staff' } },
      ],
    },
    { path: '/verify', redirect: '/verify/demo' },
    { path: '/verify/:slug', component: () => import('@/views/VerifyView.vue'), props: true, meta: { title: 'Verify your identity', access: 'public' } },
    { path: '/status/:id', component: () => import('@/views/StatusView.vue'), props: true, meta: { title: 'Verification status', access: 'public' } },
    // Addresses used by the first version
    { path: '/verifications', redirect: '/cases' },
    { path: '/audit-logs', redirect: '/audit-log' },
    { path: '/:rest(.*)*', component: () => import('@/views/NotFoundView.vue'), meta: { title: 'Page not found', access: 'public' } },
  ],
})

router.beforeEach((to) => {
  const auth = useAuth()
  const { access } = to.meta
  if ((access === 'staff' || access === 'admin') && !auth.user) {
    return { path: '/login', query: to.path === '/dashboard' ? {} : { next: to.fullPath } }
  }
  if ((access === 'guest' && auth.user) || (access === 'admin' && !auth.isAdmin)) return '/dashboard'
})

router.afterEach((to) => {
  document.title = `${to.meta.title} | Plax`
})

whenSessionEnds(() => {
  const { access } = router.currentRoute.value.meta
  useAuth().logout()
  if (access === 'staff' || access === 'admin') {
    toast('You were signed out. Sign in again to continue.', 'bad')
    router.push({ path: '/login', query: { next: router.currentRoute.value.fullPath } })
  }
})
