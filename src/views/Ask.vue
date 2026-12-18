<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore/lite'
import { db, HANDLE_PATTERN } from '../firebase.js'
import { classifySource } from '../lib/sources.js'
import { THEMES, DEFAULT_THEME, themeVars } from '../lib/themes.js'

const MAX_LENGTH = 500
const COOLDOWN_MS = 20_000

const route = useRoute()
const handle = String(route.params.handle).toLowerCase()

// 進站當下就記錄來源，之後在站內操作不會再改變。
const origin = classifySource({
  search: window.location.search,
  referrer: document.referrer,
  userAgent: navigator.userAgent,
})

const state = ref('loading') // loading | ready | missing | error | sent
const box = ref(null)
const boxUid = ref('')
const text = ref('')
const style = ref(DEFAULT_THEME)
const sending = ref(false)
const error = ref('')

const heading = computed(() => box.value?.title || '匿名問我任何事')
const remaining = computed(() => MAX_LENGTH - text.value.length)

onMounted(async () => {
  if (!HANDLE_PATTERN.test(handle)) {
    state.value = 'missing'
    return
  }
  try {
    const handleSnap = await getDoc(doc(db, 'handles', handle))
    if (!handleSnap.exists()) {
      state.value = 'missing'
      return
    }
    boxUid.value = handleSnap.data().uid
    const boxSnap = await getDoc(doc(db, 'boxes', boxUid.value))
    if (!boxSnap.exists()) {
      state.value = 'missing'
      return
    }
    box.value = boxSnap.data()
    style.value = box.value.style || DEFAULT_THEME
    document.title = heading.value
    state.value = 'ready'
  } catch (e) {
    console.error(e)
    state.value = 'error'
  }
})

async function submit() {
  error.value = ''
  const body = text.value.trim()
  if (!body) return

  const key = `asku:last:${handle}`
  const last = Number(localStorage.getItem(key) || 0)
  if (Date.now() - last < COOLDOWN_MS) {
    error.value = '送得太快了，請稍等幾秒再試。'
    return
  }

  sending.value = true
  try {
    await addDoc(collection(db, 'boxes', boxUid.value, 'questions'), {
      text: body,
      style: style.value,
      source: origin.source,
      sourceVia: origin.sourceVia,
      status: 'new',
      createdAt: serverTimestamp(),
    })
    localStorage.setItem(key, String(Date.now()))
    text.value = ''
    state.value = 'sent'
  } catch (e) {
    console.error(e)
    error.value = '送出失敗，請稍後再試。'
  } finally {
    sending.value = false
  }
}
</script>

<template>
  <main class="page" :style="themeVars(style)">
    <div class="wrap">
      <p v-if="state === 'loading'" class="muted center">載入中…</p>

      <div v-else-if="state === 'missing'" class="center">
        <h1>找不到這個提問箱</h1>
        <p class="muted">請確認連結是否正確。</p>
      </div>

      <div v-else-if="state === 'error'" class="center">
        <h1>暫時無法載入</h1>
        <p class="muted">請稍後重新整理頁面。</p>
      </div>

      <div v-else-if="state === 'sent'" class="center">
        <h1>已送出 🎉</h1>
        <p>你的問題已經匿名送達。</p>
        <button class="primary" @click="state = 'ready'">再問一題</button>
      </div>

      <template v-else>
        <h1>{{ heading }}</h1>
        <p v-if="box.ownerName" class="muted">給 {{ box.ownerName }} 的匿名提問</p>

        <form class="card" @submit.prevent="submit">
          <textarea
            v-model="text"
            :maxlength="MAX_LENGTH"
            placeholder="想問什麼？對方不會知道你是誰。"
            aria-label="提問內容"
            required
          ></textarea>
          <div class="row between" style="margin-top: 12px">
            <div class="swatches" role="group" aria-label="選擇風格">
              <button
                v-for="t in THEMES"
                :key="t.id"
                type="button"
                class="swatch"
                :style="{ background: t.bg }"
                :title="t.name"
                :aria-label="t.name"
                :aria-pressed="style === t.id"
                @click="style = t.id"
              ></button>
            </div>
            <span class="muted">{{ remaining }}</span>
          </div>
          <p v-if="error" class="error" style="margin-top: 12px">{{ error }}</p>
          <button class="primary" style="width: 100%; margin-top: 12px" :disabled="sending || !text.trim()">
            {{ sending ? '送出中…' : '匿名送出' }}
          </button>
        </form>
        <p class="muted center">不需要登入，對方不會知道你是誰。</p>
      </template>
    </div>
  </main>
</template>
