import test from 'node:test'
import assert from 'node:assert/strict'
import { classifySource } from '../src/lib/sources.js'

test('?src= 參數優先於跳轉來源', () => {
  assert.deepEqual(
    classifySource({ search: '?src=ig', referrer: 'https://t.co/abc' }),
    { source: 'ig', sourceVia: 'param' },
  )
  assert.deepEqual(classifySource({ search: '?src=IGCF' }), { source: 'igcf', sourceVia: 'param' })
  assert.deepEqual(classifySource({ search: '?src=x' }), { source: 'x', sourceVia: 'param' })
})

test('無法辨識的 src 歸為 other', () => {
  assert.deepEqual(classifySource({ search: '?src=threads' }), { source: 'other', sourceVia: 'param' })
})

test('空的 src 視為沒帶參數', () => {
  assert.deepEqual(classifySource({ search: '?src=' }), { source: 'direct', sourceVia: 'none' })
})

test('從 t.co 與 x.com 系列網域跳入歸為 X', () => {
  for (const host of ['t.co', 'x.com', 'www.x.com', 'mobile.twitter.com', 'twitter.com']) {
    assert.deepEqual(
      classifySource({ referrer: `https://${host}/whatever` }),
      { source: 'x', sourceVia: 'referrer' },
      host,
    )
  }
})

test('相似主機名稱不會被誤判', () => {
  for (const host of ['evil-x.com', 'x.com.evil.tw', 'nott.co', 'at.co', 'instagram.com.evil.tw']) {
    assert.deepEqual(
      classifySource({ referrer: `https://${host}/` }),
      { source: 'direct', sourceVia: 'none' },
      host,
    )
  }
})

test('Instagram 跳轉來源與 App 線索', () => {
  assert.deepEqual(
    classifySource({ referrer: 'https://l.instagram.com/?u=x' }),
    { source: 'ig', sourceVia: 'referrer' },
  )
  assert.deepEqual(
    classifySource({ userAgent: 'Mozilla/5.0 (iPhone) AppleWebKit Mobile Instagram 310.0.0' }),
    { source: 'ig', sourceVia: 'ua' },
  )
})

test('什麼都沒有時是 direct', () => {
  assert.deepEqual(classifySource({}), { source: 'direct', sourceVia: 'none' })
  assert.deepEqual(classifySource({ referrer: 'not a url' }), { source: 'direct', sourceVia: 'none' })
})
