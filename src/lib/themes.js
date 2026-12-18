// 風格同時給 CSS 變數與 canvas 繪圖使用。id 清單要和 firestore.rules 的 validStyle 一致。
export const THEMES = [
  { id: 'paper', name: '奶油紙', bg: '#f6efe4', card: '#fffdf8', ink: '#2b2622', muted: '#8a7f74', accent: '#d9643a', onAccent: '#ffffff' },
  { id: 'mint', name: '薄荷', bg: '#dff1e7', card: '#f8fffb', ink: '#173127', muted: '#5f7d70', accent: '#1f8a5b', onAccent: '#ffffff' },
  { id: 'night', name: '夜空', bg: '#141a2e', card: '#1f2742', ink: '#eef1ff', muted: '#9aa3c7', accent: '#f2c14e', onAccent: '#1a1a1a' },
]

export const DEFAULT_THEME = 'paper'

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

export function themeVars(id) {
  const t = getTheme(id)
  return {
    '--bg': t.bg,
    '--card': t.card,
    '--ink': t.ink,
    '--muted': t.muted,
    '--accent': t.accent,
    '--on-accent': t.onAccent,
  }
}
