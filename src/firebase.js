// 提問頁只需要 Firestore，所以用體積小很多的 lite 版；Auth 另外在後台才載入（見 auth.js）。
import { initializeApp } from 'firebase/app'
import { getFirestore, connectFirestoreEmulator } from 'firebase/firestore/lite'
import { initializeAppCheck, ReCaptchaV3Provider } from 'firebase/app-check'

const env = import.meta.env
const hasConfig = Boolean(env.VITE_FIREBASE_API_KEY && env.VITE_FIREBASE_PROJECT_ID)

if (!hasConfig && env.PROD) {
  throw new Error('缺少 Firebase 設定：請依 .env.example 建立 .env.local 後重新建置。')
}

// 本機開發且沒填設定（或明確要求）時，連到 Firebase 模擬器的 demo 專案。
export const useEmulator = env.DEV && (!hasConfig || env.VITE_USE_EMULATOR === '1')

const config = useEmulator
  ? { apiKey: 'demo-key', authDomain: 'demo-asku.firebaseapp.com', projectId: 'demo-asku' }
  : {
      apiKey: env.VITE_FIREBASE_API_KEY,
      authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
      projectId: env.VITE_FIREBASE_PROJECT_ID,
      appId: env.VITE_FIREBASE_APP_ID,
    }

export const app = initializeApp(config)

if (!useEmulator && env.VITE_RECAPTCHA_SITE_KEY) {
  initializeAppCheck(app, {
    provider: new ReCaptchaV3Provider(env.VITE_RECAPTCHA_SITE_KEY),
    isTokenAutoRefreshEnabled: true,
  })
}

export const db = getFirestore(app)
if (useEmulator) connectFirestoreEmulator(db, '127.0.0.1', 8080)

export const HANDLE_PATTERN = /^[a-z0-9_]{3,20}$/
export const RESERVED_HANDLES = ['admin', 'assets', 'api', 'login', 'index']
