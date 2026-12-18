// 風格同時給 CSS 變數與 canvas 繪圖使用。
// id 清單要和 firestore.rules 的 validStyle 一致（tests/themes.test.mjs 會檢查）。
// bg → bg2 是背景漸層；想要純色就把兩個設成一樣。
const LIGHT_DANGER = '#c0392b'
const DARK_DANGER = '#ff8f80'

// decor：背景循環飄動的圖案。emoji 主題只用一個 emoji，鋪得比較滿也比較明顯。
export const THEMES = [
  { id: 'paper', name: '奶油紙', decor: ['✏️', '💌', '📎'], bg: '#f6efe4', bg2: '#f0e2cc', card: '#fffdf8', ink: '#2b2622', muted: '#8a7f74', accent: '#d9643a', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'mint', name: '薄荷', decor: ['🍃', '🍀', '🌱'], bg: '#dff1e7', bg2: '#c8e8d6', card: '#f8fffb', ink: '#173127', muted: '#5f7d70', accent: '#1f8a5b', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'sakura', name: '櫻花', decor: ['🌸', '🎀', '🍡'], bg: '#fde8ee', bg2: '#f8cfdc', card: '#fffafb', ink: '#4a2433', muted: '#96687a', accent: '#e0577f', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'ocean', name: '海洋', decor: ['🫧', '🐟', '🐚'], bg: '#d9eefb', bg2: '#b3dbf5', card: '#f7fcff', ink: '#0f2c45', muted: '#557690', accent: '#1479c9', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'lavender', name: '薰衣草', decor: ['🦋', '🔮', '💜'], bg: '#ebe4fb', bg2: '#d5c8f4', card: '#fcfaff', ink: '#2c2350', muted: '#70649c', accent: '#7652d6', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'sunset', name: '夕陽', decor: ['☁️', '🌤️', '🧡'], bg: '#ffdcb5', bg2: '#f8aaa1', card: '#fff8f1', ink: '#4a1f1a', muted: '#7d4f46', accent: '#e2542f', onAccent: '#ffffff', danger: '#b02a1c' },
  { id: 'night', name: '夜空', decor: ['⭐', '🌙', '✨'], bg: '#141a2e', bg2: '#252d55', card: '#1f2742', ink: '#eef1ff', muted: '#9aa3c7', accent: '#f2c14e', onAccent: '#1a1a1a', danger: DARK_DANGER },
  { id: 'forest', name: '森林', decor: ['🌿', '🍄', '🦊'], bg: '#12241c', bg2: '#1f4031', card: '#1d382c', ink: '#eaf5ee', muted: '#9dbcaa', accent: '#7fd49b', onAccent: '#10231a', danger: DARK_DANGER },
  { id: 'mono', name: '墨黑', decor: ['🖤', '🤍', '🎱'], bg: '#101010', bg2: '#262626', card: '#1c1c1c', ink: '#f5f5f5', muted: '#a3a3a3', accent: '#ffffff', onAccent: '#111111', danger: DARK_DANGER },

  { id: 'emoji_hearthands', emoji: '🫶', name: '🫶 比心', bg: '#ffe9d6', bg2: '#ffd0c2', card: '#fffaf5', ink: '#4a2a1c', muted: '#8a5a45', accent: '#dc5a24', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_hearteyes', emoji: '😍', name: '😍 愛心眼', bg: '#ffe1e6', bg2: '#ffc2cf', card: '#fffafb', ink: '#4a1626', muted: '#8f4f61', accent: '#e63462', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_cry', emoji: '😭', name: '😭 爆哭', bg: '#dcecff', bg2: '#b9d6fb', card: '#f8fbff', ink: '#12294a', muted: '#51698c', accent: '#2f74e0', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_peek', emoji: '🫣', name: '🫣 偷看', bg: '#efe6ff', bg2: '#ffe3c9', card: '#fdfbff', ink: '#33234d', muted: '#72608f', accent: '#8a56e0', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_joy', emoji: '😂', name: '😂 笑死', bg: '#fff4c2', bg2: '#ffe08a', card: '#fffdf2', ink: '#3d3000', muted: '#7a6820', accent: '#f5b800', onAccent: '#2b2200', danger: LIGHT_DANGER },
  { id: 'emoji_heart', emoji: '❤️', name: '❤️ 愛心', bg: '#ffdada', bg2: '#ffb3b3', card: '#fff8f8', ink: '#4a0f0f', muted: '#8f4848', accent: '#d92626', onAccent: '#ffffff', danger: '#b01e1e' },
  { id: 'emoji_sweat', emoji: '😅', name: '😅 苦笑', bg: '#d9f6f2', bg2: '#b8e6f2', card: '#f6fffe', ink: '#0f3338', muted: '#4a777d', accent: '#0e8c9c', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_love', emoji: '🥰', name: '🥰 戀愛', bg: '#ffe8f3', bg2: '#ffd0e8', card: '#fffafd', ink: '#4a1836', muted: '#8f5276', accent: '#e0408f', onAccent: '#ffffff', danger: LIGHT_DANGER },
  { id: 'emoji_hot', emoji: '🥵', name: '🥵 好熱', bg: '#ffd9c2', bg2: '#ff9d7a', card: '#fff7f2', ink: '#4a150a', muted: '#7d4030', accent: '#e03a12', onAccent: '#ffffff', danger: '#a82408' },
]

export const DEFAULT_THEME = 'paper'

export function getTheme(id) {
  return THEMES.find((t) => t.id === id) ?? THEMES[0]
}

export function themeVars(id) {
  const t = getTheme(id)
  return {
    '--bg': t.bg,
    '--bg2': t.bg2,
    '--card': t.card,
    '--ink': t.ink,
    '--muted': t.muted,
    '--accent': t.accent,
    '--on-accent': t.onAccent,
    '--danger': t.danger,
  }
}

// 色票：一般主題左上是背景色、右下是強調色；emoji 主題則是底色上放那個 emoji。
export function swatchStyle(t) {
  if (t.emoji) return { background: `linear-gradient(135deg, ${t.bg}, ${t.bg2})` }
  return { background: `linear-gradient(135deg, ${t.bg} 50%, ${t.accent} 50%)` }
}

// ---- 背景圖案 ----
// 一塊可無縫拼接的磁磚，網頁背景（SVG）與下載圖片（canvas）共用同一份排法。
export const DECOR_TILE = 220
export const DECOR_SPOTS = [
  { x: 32, y: 46, size: 34, rotate: -12 },
  { x: 140, y: 32, size: 26, rotate: 15 },
  { x: 86, y: 118, size: 40, rotate: 8 },
  { x: 188, y: 108, size: 24, rotate: -20 },
  { x: 28, y: 184, size: 28, rotate: 20 },
  { x: 136, y: 190, size: 34, rotate: -8 },
]
export const EMOJI_FONT = '"Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif'

export function decorGlyphs(t) {
  return t.emoji ? [t.emoji] : (t.decor ?? [])
}

export function decorOpacity(t) {
  return t.emoji ? 0.5 : 0.3
}

export function decorTileUrl(id) {
  const glyphs = decorGlyphs(getTheme(id))
  if (!glyphs.length) return 'none'
  const texts = DECOR_SPOTS.map((spot, i) =>
    `<text x="${spot.x}" y="${spot.y}" font-size="${spot.size}" text-anchor="middle" dominant-baseline="central" `
    + `transform="rotate(${spot.rotate} ${spot.x} ${spot.y})">${glyphs[i % glyphs.length]}</text>`).join('')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${DECOR_TILE}" height="${DECOR_TILE}" `
    + `font-family='${EMOJI_FONT.replace(/"/g, '')}'>${texts}</svg>`
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`
}
