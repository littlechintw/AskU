import { createRouter, createWebHistory } from 'vue-router'
import Ask from './views/Ask.vue'

export default createRouter({
  history: createWebHistory(),
  routes: [
    { path: '/', component: () => import('./views/Home.vue') },
    { path: '/admin', component: () => import('./views/Admin.vue') },
    // 提問頁是最常被開啟的頁面，直接打包進主程式。
    { path: '/:handle', component: Ask },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})
