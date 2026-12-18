import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { THEMES, DEFAULT_THEME, getTheme } from '../src/lib/themes.js'

test('風格清單與 firestore.rules 的 validStyle 一致', () => {
  const rules = readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8')
  const match = rules.match(/function validStyle\(s\)\s*{\s*return s in \[([^\]]*)\]/)
  assert.ok(match, '在 firestore.rules 找不到 validStyle')
  const allowed = match[1].split(',').map((s) => s.trim().replace(/'/g, '')).sort()
  assert.deepEqual(THEMES.map((t) => t.id).sort(), allowed)
})

test('每個風格都有完整的顏色欄位，且 id 不重複', () => {
  const hex = /^#[0-9a-f]{6}$/
  for (const t of THEMES) {
    for (const key of ['bg', 'bg2', 'card', 'ink', 'muted', 'accent', 'onAccent', 'danger']) {
      assert.match(t[key] ?? '', hex, `${t.id}.${key}`)
    }
    assert.ok(t.name, t.id)
  }
  assert.equal(new Set(THEMES.map((t) => t.id)).size, THEMES.length)
})

// WCAG 對比：內文至少 4.5，按鈕文字與次要文字至少 3。
function luminance(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x)
  return (hi + 0.05) / (lo + 0.05)
}

test('每個風格的文字對比足夠', () => {
  for (const t of THEMES) {
    for (const [fg, bg, min, what] of [
      [t.ink, t.card, 4.5, '卡片內文'],
      [t.ink, t.bg, 4.5, '背景上的標題'],
      [t.ink, t.bg2, 4.5, '漸層末端的標題'],
      [t.onAccent, t.accent, 3, '按鈕文字'],
      [t.muted, t.bg, 3, '背景上的次要文字'],
      [t.muted, t.bg2, 3, '漸層末端的次要文字'],
      [t.muted, t.card, 3, '卡片上的次要文字'],
      [t.danger, t.card, 3, '錯誤訊息'],
    ]) {
      const ratio = contrast(fg, bg)
      assert.ok(ratio >= min, `${t.id} ${what}：${ratio.toFixed(2)} < ${min}`)
    }
  }
})

test('預設風格存在，未知 id 會退回第一個', () => {
  assert.equal(getTheme(DEFAULT_THEME).id, DEFAULT_THEME)
  assert.equal(getTheme('does-not-exist').id, THEMES[0].id)
})
