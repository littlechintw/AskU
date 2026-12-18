<script setup>
import { ref, reactive, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import {
  doc, getDoc, updateDoc, deleteDoc, writeBatch, collection, query, where, orderBy, limit, startAfter,
  getDocs, getCount, serverTimestamp,
} from 'firebase/firestore/lite'
import { db, HANDLE_PATTERN, RESERVED_HANDLES } from '../firebase.js'
import { auth, signInWithGoogle, logOut, onAuthStateChanged } from '../auth.js'
import { SOURCE_LABELS, isGuessed } from '../lib/sources.js'
import { THEMES, DEFAULT_THEME, themeVars } from '../lib/themes.js'
import { FORMATS, drawCard, downloadCanvas } from '../lib/card.js'
import Backdrop from '../components/Backdrop.vue'

const PAGE_SIZE = 20
const TABS = [
  { id: 'new', name: '新題目' },
  { id: 'answered', name: '已回覆' },
  { id: 'archived', name: '已封存' },
]

const phase = ref('loading') // loading | signedOut | notAllowed | claim | ready | error
const user = ref(null)
const box = ref(null)
const notice = ref('')
const error = ref('')

function flash(message) {
  notice.value = message
  setTimeout(() => { if (notice.value === message) notice.value = '' }, 2500)
}

// ---- 登入與提問箱 ----

let unsubscribe = () => {}
onMounted(() => {
  document.title = '後台｜AskU'
  unsubscribe = onAuthStateChanged(auth, async (u) => {
    user.value = u
    box.value = null
    error.value = ''
    if (!u) {
      phase.value = 'signedOut'
      return
    }
    phase.value = 'loading'
    try {
      const snap = await getDoc(doc(db, 'boxes', u.uid))
      if (snap.exists()) {
        box.value = snap.data()
        Object.assign(settings, { title: box.value.title, ownerName: box.value.ownerName, style: box.value.style })
        phase.value = 'ready'
        loadQuestions(true)
        return
      }
      const allowed = await getDoc(doc(db, 'allowlist', u.email ?? '-')).then((s) => s.exists(), () => false)
      phase.value = allowed ? 'claim' : 'notAllowed'
    } catch (e) {
      console.error(e)
      phase.value = 'error'
    }
  })
})
onUnmounted(() => unsubscribe())

async function signIn() {
  error.value = ''
  try {
    await signInWithGoogle()
  } catch (e) {
    if (e.code !== 'auth/popup-closed-by-user' && e.code !== 'auth/cancelled-popup-request') {
      console.error(e)
      error.value = '登入失敗，請再試一次。'
    }
  }
}

const newHandle = ref('')
const claiming = ref(false)

async function claimHandle() {
  error.value = ''
  const handle = newHandle.value.trim().toLowerCase()
  if (!HANDLE_PATTERN.test(handle) || RESERVED_HANDLES.includes(handle)) {
    error.value = '代號需為 3–20 個小寫英文、數字或底線，且不能是保留字。'
    return
  }
  claiming.value = true
  try {
    if ((await getDoc(doc(db, 'handles', handle))).exists()) {
      error.value = '這個代號已經有人使用。'
      return
    }
    const data = { handle, title: '', ownerName: '', style: DEFAULT_THEME, createdAt: serverTimestamp() }
    const batch = writeBatch(db)
    batch.set(doc(db, 'handles', handle), { uid: user.value.uid })
    batch.set(doc(db, 'boxes', user.value.uid), data)
    await batch.commit()
    box.value = { ...data }
    Object.assign(settings, { title: '', ownerName: '', style: DEFAULT_THEME })
    phase.value = 'ready'
    loadQuestions(true)
  } catch (e) {
    console.error(e)
    error.value = '建立失敗，代號可能剛被別人使用，請換一個再試。'
  } finally {
    claiming.value = false
  }
}

// ---- 分享連結 ----

const shareLinks = computed(() => {
  const base = `${window.location.origin}/${box.value.handle}`
  return [
    { name: '一般', url: base },
    { name: 'Instagram 公開', url: `${base}?src=ig` },
    { name: 'Instagram 摯友', url: `${base}?src=igcf` },
    { name: 'X／Twitter', url: `${base}?src=x` },
  ]
})

async function copy(url) {
  try {
    await navigator.clipboard.writeText(url)
    flash('已複製連結')
  } catch {
    flash('複製失敗，請手動選取')
  }
}

// ---- 設定 ----

const settings = reactive({ title: '', ownerName: '', style: DEFAULT_THEME })
const savingSettings = ref(false)

async function saveSettings() {
  savingSettings.value = true
  error.value = ''
  try {
    const patch = { title: settings.title.trim(), ownerName: settings.ownerName.trim(), style: settings.style }
    await updateDoc(doc(db, 'boxes', user.value.uid), patch)
    Object.assign(box.value, patch)
    flash('已儲存設定')
  } catch (e) {
    console.error(e)
    error.value = '儲存設定失敗。'
  } finally {
    savingSettings.value = false
  }
}

// ---- 題目 ----

const tab = ref('new')
const questions = ref([])
const loadingQuestions = ref(false)
const hasMore = ref(false)
let cursor = null

const questionsCol = () => collection(db, 'boxes', user.value.uid, 'questions')
const questionRef = (id) => doc(db, 'boxes', user.value.uid, 'questions', id)

async function loadQuestions(reset = false) {
  if (loadingQuestions.value) return
  loadingQuestions.value = true
  error.value = ''
  const forTab = tab.value
  try {
    if (reset) {
      questions.value = []
      cursor = null
    }
    const parts = [where('status', '==', forTab), orderBy('createdAt', 'desc')]
    if (cursor) parts.push(startAfter(cursor))
    const snap = await getDocs(query(questionsCol(), ...parts, limit(PAGE_SIZE)))
    if (forTab !== tab.value) return // 載入途中切換了分頁
    cursor = snap.docs.at(-1) ?? cursor
    hasMore.value = snap.size === PAGE_SIZE
    questions.value.push(...snap.docs.map((d) => {
      const data = d.data()
      return { id: d.id, ...data, draft: data.answer ?? '', busy: false }
    }))
  } catch (e) {
    console.error(e)
    error.value = '載入題目失敗。'
  } finally {
    loadingQuestions.value = false
    if (forTab !== tab.value) loadQuestions(true)
  }
}

function switchTab(id) {
  if (tab.value === id) return
  tab.value = id
  loadQuestions(true)
}

const removeFromList = (q) => { questions.value = questions.value.filter((x) => x.id !== q.id) }

async function run(q, action, failMessage) {
  q.busy = true
  error.value = ''
  try {
    await action()
  } catch (e) {
    console.error(e)
    error.value = failMessage
  } finally {
    q.busy = false
  }
}

function saveAnswer(q) {
  const answer = q.draft.trim()
  if (!answer) return
  return run(q, async () => {
    await updateDoc(questionRef(q.id), { answer, status: 'answered', answeredAt: serverTimestamp() })
    q.answer = answer
    q.status = 'answered'
    if (tab.value !== 'answered') removeFromList(q)
    flash('已儲存回覆')
  }, '儲存回覆失敗。')
}

function setStatus(q, status) {
  return run(q, async () => {
    await updateDoc(questionRef(q.id), { status })
    removeFromList(q)
  }, '更新失敗。')
}

function remove(q) {
  if (!window.confirm('確定要永久刪除這一題嗎？此動作無法復原。')) return
  return run(q, async () => {
    await deleteDoc(questionRef(q.id))
    removeFromList(q)
    if (imageFor.value?.id === q.id) imageFor.value = null
  }, '刪除失敗。')
}

function formatTime(ts) {
  return ts?.toDate ? ts.toDate().toLocaleString('zh-TW', { dateStyle: 'medium', timeStyle: 'short' }) : ''
}

// ---- 問答圖片 ----

const imageFor = ref(null)
const imageOptions = reactive({ format: 'story', themeId: DEFAULT_THEME, withAnswer: true })
const canvas = ref(null)

function openImage(q) {
  imageFor.value = q
  imageOptions.themeId = q.style || box.value.style
  imageOptions.withAnswer = Boolean(q.draft.trim())
}

function redraw() {
  const q = imageFor.value
  if (!q || !canvas.value) return
  drawCard(canvas.value, {
    question: q.text,
    answer: imageOptions.withAnswer ? q.draft.trim() : '',
    themeId: imageOptions.themeId,
    format: imageOptions.format,
    title: box.value.title || '匿名提問',
    label: `${window.location.host}/${box.value.handle}`,
  })
}

watch([imageFor, imageOptions], () => nextTick(redraw), { deep: true })

async function download() {
  try {
    await downloadCanvas(canvas.value, `asku-${imageFor.value.id}-${imageOptions.format}.png`)
  } catch (e) {
    console.error(e)
    error.value = '下載圖片失敗。'
  }
}

// ---- 統計 ----

const stats = ref(null)
const loadingStats = ref(false)

async function loadStats() {
  loadingStats.value = true
  error.value = ''
  try {
    const count = async (...constraints) => (await getCount(query(questionsCol(), ...constraints))).data().count
    const sources = Object.keys(SOURCE_LABELS)
    const [total, ...bySource] = await Promise.all([
      count(),
      ...sources.map((s) => count(where('source', '==', s))),
    ])
    stats.value = { total, bySource: sources.map((s, i) => ({ name: SOURCE_LABELS[s], count: bySource[i] })) }
  } catch (e) {
    console.error(e)
    error.value = '載入統計失敗。'
  } finally {
    loadingStats.value = false
  }
}
</script>

<template>
  <main class="page" :style="themeVars(phase === 'ready' ? settings.style : DEFAULT_THEME)">
    <Backdrop :theme="phase === 'ready' ? settings.style : DEFAULT_THEME" />
    <div class="wrap wide">
      <div class="row between">
        <h1 style="margin: 8px 0">後台</h1>
        <div v-if="user" class="row">
          <span class="muted">{{ user.email }}</span>
          <button class="small" @click="logOut">登出</button>
        </div>
      </div>

      <Transition name="toast">
        <p v-if="notice" class="toast" role="status">{{ notice }}</p>
      </Transition>
      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <p v-if="phase === 'loading'" class="muted">載入中…</p>

      <div v-else-if="phase === 'signedOut'" class="card center">
        <p>登入後即可管理你的提問箱。</p>
        <button class="primary" @click="signIn">使用 Google 登入</button>
      </div>

      <div v-else-if="phase === 'notAllowed'" class="card">
        <h2>尚未受邀</h2>
        <p>目前只有受邀的帳號可以開提問箱。請把下面這個信箱提供給站長，加入名單後重新整理即可。</p>
        <p><code>{{ user.email }}</code></p>
      </div>

      <div v-else-if="phase === 'error'" class="card">
        <p>載入失敗，請重新整理頁面。</p>
      </div>

      <form v-else-if="phase === 'claim'" class="card" @submit.prevent="claimHandle">
        <h2>建立你的提問箱</h2>
        <p class="muted">選一個代號，會成為提問箱網址的一部分。建立後無法更改。</p>
        <label for="handle">代號（3–20 個小寫英文、數字或底線）</label>
        <input id="handle" v-model="newHandle" type="text" maxlength="20" autocapitalize="none" autocomplete="off" required />
        <button class="primary" style="margin-top: 16px" :disabled="claiming">{{ claiming ? '建立中…' : '建立提問箱' }}</button>
      </form>

      <template v-else>
        <section class="card">
          <h2>分享連結</h2>
          <p class="muted">不同連結會在題目上標記來源，方便你知道大家從哪裡來。</p>
          <div v-for="link in shareLinks" :key="link.url" class="link-row">
            <span>{{ link.name }}</span>
            <code>{{ link.url }}</code>
            <button class="small" @click="copy(link.url)">複製</button>
          </div>
        </section>

        <section class="card">
          <details>
            <summary><strong>提問箱設定</strong></summary>
            <form @submit.prevent="saveSettings">
              <label for="title">頁面標題（留空則顯示「匿名問我任何事」）</label>
              <input id="title" v-model="settings.title" type="text" maxlength="80" />
              <label for="owner">顯示名稱（留空則不顯示）</label>
              <input id="owner" v-model="settings.ownerName" type="text" maxlength="40" />
              <label for="style">預設風格</label>
              <select id="style" v-model="settings.style">
                <option v-for="t in THEMES" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
              <button class="primary" style="margin-top: 16px" :disabled="savingSettings">儲存設定</button>
            </form>
          </details>
        </section>

        <section class="card">
          <div class="row between">
            <h2 style="margin: 0">來源統計</h2>
            <button class="small" :disabled="loadingStats" @click="loadStats">{{ stats ? '重新整理' : '載入統計' }}</button>
          </div>
          <div v-if="stats" class="stats" style="margin-top: 12px">
            <div><strong>{{ stats.total }}</strong>全部</div>
            <div v-for="s in stats.bySource" :key="s.name"><strong>{{ s.count }}</strong>{{ s.name }}</div>
          </div>
        </section>

        <Transition name="panel">
          <section v-if="imageFor" class="card">
            <div class="row between">
              <h2 style="margin: 0">製作圖片</h2>
              <button class="small" @click="imageFor = null">關閉</button>
            </div>
            <div class="row" style="margin-top: 12px">
              <button
                v-for="(f, id) in FORMATS" :key="id" class="small"
                :class="{ active: imageOptions.format === id }" @click="imageOptions.format = id"
              >{{ f.name }}</button>
              <select v-model="imageOptions.themeId" style="width: auto" aria-label="圖片風格">
                <option v-for="t in THEMES" :key="t.id" :value="t.id">{{ t.name }}</option>
              </select>
              <label style="margin: 0"><input v-model="imageOptions.withAnswer" type="checkbox" /> 包含回覆</label>
            </div>
            <canvas ref="canvas" class="preview"></canvas>
            <div class="center"><button class="primary" @click="download">下載 PNG</button></div>
          </section>
        </Transition>

        <div class="row" style="margin-top: 24px">
          <button v-for="t in TABS" :key="t.id" :class="{ active: tab === t.id }" @click="switchTab(t.id)">{{ t.name }}</button>
        </div>

        <TransitionGroup name="list" tag="div" class="list">
          <article v-for="q in questions" :key="q.id" class="card">
            <div class="row between">
              <span class="badge">{{ SOURCE_LABELS[q.source] ?? q.source }}<template v-if="isGuessed(q)">（推測）</template></span>
              <span class="muted">{{ formatTime(q.createdAt) }}</span>
            </div>
            <p class="question-text">{{ q.text }}</p>
            <textarea v-model="q.draft" maxlength="2000" placeholder="寫下你的回覆…" aria-label="回覆" style="min-height: 80px"></textarea>
            <div class="row" style="margin-top: 12px">
              <button class="primary small" :disabled="q.busy || !q.draft.trim()" @click="saveAnswer(q)">
                <span v-if="q.busy" class="spinner" aria-hidden="true"></span>儲存回覆
              </button>
              <button class="small" @click="openImage(q)">製作圖片</button>
              <span class="grow"></span>
              <button v-if="q.status !== 'archived'" class="small" :disabled="q.busy" @click="setStatus(q, 'archived')">封存</button>
              <button v-else class="small" :disabled="q.busy" @click="setStatus(q, q.answer ? 'answered' : 'new')">取消封存</button>
              <button class="small danger" :disabled="q.busy" @click="remove(q)">刪除</button>
            </div>
          </article>
        </TransitionGroup>

        <p v-if="loadingQuestions" class="muted center">載入中…</p>
        <p v-else-if="!questions.length" class="muted center" style="margin-top: 24px">這裡還沒有題目。</p>
        <div v-if="hasMore && !loadingQuestions" class="center">
          <button @click="loadQuestions()">載入更多</button>
        </div>
      </template>
    </div>
  </main>
</template>
