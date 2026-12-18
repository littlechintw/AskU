// 需要 Firestore 模擬器：npm run test:rules
import test, { before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing'
import {
  doc, getDoc, getDocs, setDoc, updateDoc, deleteDoc, addDoc, collection, writeBatch, serverTimestamp,
} from 'firebase/firestore'

let env
const ALICE = { uid: 'alice', email: 'alice@example.com' }
const BOB = { uid: 'bob', email: 'bob@example.com' }
const MALLORY = { uid: 'mallory', email: 'mallory@example.com' }

const as = (u) => env.authenticatedContext(u.uid, { email: u.email, email_verified: true }).firestore()
const anon = () => env.unauthenticatedContext().firestore()

const boxData = (handle) => ({ handle, title: '', ownerName: '', style: 'paper', createdAt: serverTimestamp() })
const question = (over = {}) => ({
  text: '你好嗎？', style: 'paper', source: 'direct', sourceVia: 'none', status: 'new', createdAt: serverTimestamp(), ...over,
})

function claim(db, user, handle) {
  const batch = writeBatch(db)
  batch.set(doc(db, 'handles', handle), { uid: user.uid })
  batch.set(doc(db, 'boxes', user.uid), boxData(handle))
  return batch.commit()
}

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-asku',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(() => env.cleanup())

beforeEach(async () => {
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore()
    await setDoc(doc(db, 'allowlist', ALICE.email), {})
    await setDoc(doc(db, 'allowlist', BOB.email), {})
  })
})

test('名單上的人可以開提問箱', async () => {
  await assertSucceeds(claim(as(ALICE), ALICE, 'alice_box'))
})

test('不在名單上的人不能開提問箱', async () => {
  await assertFails(claim(as(MALLORY), MALLORY, 'mallory'))
})

test('信箱未驗證不能開提問箱', async () => {
  const db = env.authenticatedContext(ALICE.uid, { email: ALICE.email, email_verified: false }).firestore()
  await assertFails(claim(db, ALICE, 'alice_box'))
})

test('代號格式不合或是保留字會被拒絕', async () => {
  for (const handle of ['ab', 'Alice', 'has-dash', 'admin', 'x'.repeat(21)]) {
    await assertFails(claim(as(ALICE), ALICE, handle))
  }
})

test('已被使用的代號搶不走', async () => {
  await assertSucceeds(claim(as(ALICE), ALICE, 'shared'))
  await assertFails(claim(as(BOB), BOB, 'shared'))
  await assertFails(setDoc(doc(as(BOB), 'handles', 'shared'), { uid: BOB.uid }))
  await assertFails(deleteDoc(doc(as(BOB), 'handles', 'shared')))
})

test('不能只寫其中一份文件，也不能一人佔多個代號', async () => {
  await assertFails(setDoc(doc(as(ALICE), 'handles', 'solo'), { uid: ALICE.uid }))
  await assertFails(setDoc(doc(as(ALICE), 'boxes', ALICE.uid), boxData('solo')))
  await assertSucceeds(claim(as(ALICE), ALICE, 'first'))
  await assertFails(setDoc(doc(as(ALICE), 'handles', 'second'), { uid: ALICE.uid }))
  await assertFails(claim(as(ALICE), ALICE, 'second'))
})

test('不能替別人開提問箱', async () => {
  const db = as(ALICE)
  const batch = writeBatch(db)
  batch.set(doc(db, 'handles', 'bobby'), { uid: BOB.uid })
  batch.set(doc(db, 'boxes', BOB.uid), boxData('bobby'))
  await assertFails(batch.commit())
})

test('箱主可以改設定，但不能改代號；別人不能改', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  const ref = doc(as(ALICE), 'boxes', ALICE.uid)
  await assertSucceeds(updateDoc(ref, { title: '週末問答箱', style: 'night' }))
  await assertFails(updateDoc(ref, { handle: 'other' }))
  await assertFails(updateDoc(ref, { style: 'neon' }))
  await assertFails(updateDoc(ref, { title: 'x'.repeat(81) }))
  await assertFails(updateDoc(ref, { extra: 1 }))
  await assertFails(updateDoc(doc(as(BOB), 'boxes', ALICE.uid), { title: 'hacked' }))
})

test('提問箱可單筆公開讀取，但不能列舉', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  await assertSucceeds(getDoc(doc(anon(), 'handles', 'alice_box')))
  await assertSucceeds(getDoc(doc(anon(), 'boxes', ALICE.uid)))
  await assertFails(getDocs(collection(anon(), 'boxes')))
  await assertFails(getDocs(collection(anon(), 'handles')))
})

test('名單只能查自己', async () => {
  await assertSucceeds(getDoc(doc(as(ALICE), 'allowlist', ALICE.email)))
  await assertFails(getDoc(doc(as(MALLORY), 'allowlist', ALICE.email)))
  await assertFails(getDocs(collection(as(ALICE), 'allowlist')))
  await assertFails(setDoc(doc(as(MALLORY), 'allowlist', MALLORY.email), {}))
})

test('任何人都能匿名發問', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  await assertSucceeds(addDoc(collection(anon(), 'boxes', ALICE.uid, 'questions'), question()))
  await assertSucceeds(addDoc(collection(anon(), 'boxes', ALICE.uid, 'questions'), question({ source: 'x', sourceVia: 'referrer', style: 'night' })))
})

test('不合規的題目會被拒絕', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  const col = collection(anon(), 'boxes', ALICE.uid, 'questions')
  await assertFails(addDoc(col, question({ text: '' })))
  await assertFails(addDoc(col, question({ text: 'x'.repeat(501) })))
  await assertFails(addDoc(col, question({ text: 123 })))
  await assertFails(addDoc(col, question({ style: 'neon' })))
  await assertFails(addDoc(col, question({ source: 'tiktok' })))
  await assertFails(addDoc(col, question({ status: 'answered' })))
  await assertFails(addDoc(col, question({ answer: '自問自答' })))
  await assertFails(addDoc(col, question({ createdAt: new Date(0) })))
  await assertFails(addDoc(collection(anon(), 'boxes', 'nobody', 'questions'), question()))
})

test('只有箱主讀得到題目', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  const ref = await addDoc(collection(anon(), 'boxes', ALICE.uid, 'questions'), question())
  await assertSucceeds(getDocs(collection(as(ALICE), 'boxes', ALICE.uid, 'questions')))
  await assertFails(getDoc(doc(anon(), ref.path)))
  await assertFails(getDocs(collection(as(BOB), 'boxes', ALICE.uid, 'questions')))
})

test('箱主可以回覆、封存、刪除，但不能改題目內容', async () => {
  await claim(as(ALICE), ALICE, 'alice_box')
  const created = await addDoc(collection(anon(), 'boxes', ALICE.uid, 'questions'), question())
  const ref = doc(as(ALICE), created.path)
  await assertSucceeds(updateDoc(ref, { answer: '很好！', status: 'answered', answeredAt: serverTimestamp() }))
  await assertSucceeds(updateDoc(ref, { status: 'archived' }))
  await assertFails(updateDoc(ref, { text: '被竄改的題目' }))
  await assertFails(updateDoc(ref, { source: 'ig' }))
  await assertFails(updateDoc(ref, { status: 'weird' }))
  await assertFails(updateDoc(ref, { answer: 'x'.repeat(2001) }))
  await assertFails(updateDoc(doc(as(BOB), created.path), { status: 'archived' }))
  await assertFails(deleteDoc(doc(as(BOB), created.path)))
  await assertSucceeds(deleteDoc(ref))
})
