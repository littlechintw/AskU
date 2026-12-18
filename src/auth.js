// 只有後台會 import 這個檔案，Auth SDK 因此不會進到提問頁的打包檔。
import { getAuth, connectAuthEmulator, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'firebase/auth'
import { app, useEmulator } from './firebase.js'

export const auth = getAuth(app)
if (useEmulator) connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true })

export function signInWithGoogle() {
  const provider = new GoogleAuthProvider()
  provider.setCustomParameters({ prompt: 'select_account' })
  return signInWithPopup(auth, provider)
}

export function logOut() {
  return signOut(auth)
}

export { onAuthStateChanged }
