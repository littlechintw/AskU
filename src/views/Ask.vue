<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { doc, getDoc, addDoc, collection, serverTimestamp } from 'firebase/firestore/lite'
import { db, HANDLE_PATTERN } from '../firebase.js'
import { classifySource } from '../lib/sources.js'
import { THEMES, DEFAULT_THEME, themeVars, swatchStyle } from '../lib/themes.js'
import Backdrop from '../components/Backdrop.vue'

const THEME_GROUPS = [
  { label: '選擇配色', themes: THEMES.filter((t) => !t.emoji) },
  { label: '選擇 emoji 主題', themes: THEMES.filter((t) => t.emoji) },
]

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
const errorKey = ref(0) // 每次出錯都換 key，讓抖動動畫重播
const transitionName = ref('swap')

function fail(message) {
  error.value = message
  errorKey.value++
}

// 送出成功時的彩帶：每片的方向、距離、顏色隨機。
const CONFETTI_COLORS = ['var(--accent)', '#f2c14e', '#4fb3a5', '#e8738f', '#7c8cf8']
function makeConfetti() {
  return Array.from({ length: 18 }, (_, i) => {
    const angle = (i / 18) * 360 + Math.random() * 20
    const distance = 70 + Math.random() * 70
    return {
      '--dx': `${Math.cos((angle * Math.PI) / 180) * distance}px`,
      '--dy': `${Math.sin((angle * Math.PI) / 180) * distance}px`,
      '--rot': `${Math.random() * 540 - 270}deg`,
      '--delay': `${Math.random() * 80}ms`,
      background: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    }
  })
}
const confetti = ref([])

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
    fail('送得太快了，請稍等幾秒再試。')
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
    confetti.value = makeConfetti()
    transitionName.value = 'send'
    state.value = 'sent'
  } catch (e) {
    console.error(e)
    fail('送出失敗，請稍後再試。')
  } finally {
    sending.value = false
  }
}

function askAgain() {
  transitionName.value = 'swap'
  state.value = 'ready'
}
</script>

<template>
  <main class="page" :style="themeVars(style)">
    <Backdrop :theme="style" />
    <div class="wrap">
      <Transition :name="transitionName" mode="out-in" appear>
        <p v-if="state === 'loading'" key="loading" class="muted center loading-dots">載入中<span>.</span><span>.</span><span>.</span></p>

        <div v-else-if="state === 'missing'" key="missing" class="center">
          <h1>找不到這個提問箱</h1>
          <p class="muted">請確認連結是否正確。</p>
        </div>

        <div v-else-if="state === 'error'" key="error" class="center">
          <h1>暫時無法載入</h1>
          <p class="muted">請稍後重新整理頁面。</p>
        </div>

        <div v-else-if="state === 'sent'" key="sent" class="center sent">
          <div class="sent-badge" aria-hidden="true">
            <span v-for="(piece, i) in confetti" :key="i" class="confetti" :style="piece"></span>
            <svg viewBox="0 0 64 64" width="96" height="96">
              <circle class="sent-circle" cx="32" cy="32" r="29" />
              <path class="sent-check" d="M19 33.5l9 9L45.5 24" />
            </svg>
          </div>
          <h1 class="rise" style="--i: 1">已送出</h1>
          <p class="rise" style="--i: 2">你的問題已經匿名送達。</p>
          <button class="primary rise" style="--i: 3" @click="askAgain">再問一題</button>
        </div>

        <div v-else key="ready">
          <h1 class="rise" style="--i: 0">{{ heading }}</h1>
          <p v-if="box.ownerName" class="muted rise" style="--i: 1">給 {{ box.ownerName }} 的匿名提問</p>

          <form class="card rise" style="--i: 2" @submit.prevent="submit">
            <textarea
              v-model="text"
              :maxlength="MAX_LENGTH"
              placeholder="想問什麼？對方不會知道你是誰。"
              aria-label="提問內容"
              required
            ></textarea>
            <div class="counter-row"><span class="muted counter" :class="{ low: remaining <= 50 }">{{ remaining }}</span></div>
            <div v-for="group in THEME_GROUPS" :key="group.label" class="swatches" role="group" :aria-label="group.label">
              <button
                v-for="t in group.themes"
                :key="t.id"
                type="button"
                class="swatch"
                :class="{ 'swatch-emoji': t.emoji }"
                :style="swatchStyle(t)"
                :title="t.name"
                :aria-label="t.name"
                :aria-pressed="style === t.id"
                @click="style = t.id"
              >{{ t.emoji }}</button>
            </div>
            <p v-if="error" :key="errorKey" class="error shake" style="margin-top: 12px">{{ error }}</p>
            <button class="primary send-button" :class="{ sending }" style="width: 100%; margin-top: 12px" :disabled="sending || !text.trim()">
              <span v-if="sending" class="spinner" aria-hidden="true"></span>
              {{ sending ? '送出中…' : '匿名送出' }}
            </button>
          </form>
          <p class="muted center rise" style="--i: 3">不需要登入，對方不會知道你是誰。</p>
        </div>
      </Transition>
    </div>
  </main>
</template>
