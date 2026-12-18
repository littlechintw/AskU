<script setup>
import { onMounted } from 'vue'
import Backdrop from '../components/Backdrop.vue'
import { DEFAULT_THEME } from '../lib/themes.js'

onMounted(() => { document.title = 'AskU 匿名提問箱' })
</script>

<template>
  <main class="page">
    <Backdrop :theme="DEFAULT_THEME" />
    <div class="wrap center">
      <h1 class="rise" style="--i: 0">AskU 匿名提問箱</h1>
      <p class="rise" style="--i: 1">不用登入就能匿名發問。想問誰，請直接開啟對方分享的提問箱連結。</p>
      <div class="card rise" style="--i: 2">
        <p>已經有提問箱，或受邀開一個？</p>
        <RouterLink to="/admin"><button class="primary">進入後台</button></RouterLink>
      </div>
    </div>
  </main>
</template>
