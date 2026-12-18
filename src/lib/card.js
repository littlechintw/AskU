// 在瀏覽器端把問答畫成 PNG，不需要任何雲端儲存。
import { getTheme, decorGlyphs, decorOpacity, DECOR_TILE, DECOR_SPOTS, EMOJI_FONT } from './themes.js'

export const FORMATS = {
  story: { name: 'IG 限動 9:16', width: 1080, height: 1920 },
  post: { name: 'IG 貼文 3:4', width: 1080, height: 1440 },
}

const FONT = '"PingFang TC", "Noto Sans TC", "Microsoft JhengHei", system-ui, sans-serif'

// 中日韓文字可逐字斷行，英數字則整個單字一起換行。
function tokenize(text) {
  return text.match(/[A-Za-z0-9À-ɏ'’._@#%&+-]+|\s|[\s\S]/gu) ?? []
}

function wrap(ctx, text, maxWidth) {
  const lines = []
  for (const paragraph of text.split('\n')) {
    let line = ''
    for (const token of tokenize(paragraph)) {
      const candidate = line + token
      if (line && ctx.measureText(candidate).width > maxWidth) {
        lines.push(line.trimEnd())
        line = token.trim() ? token : ''
        // 單一 token 比整行還寬（例如超長網址）時硬切。
        while (ctx.measureText(line).width > maxWidth) {
          let cut = line.length - 1
          while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--
          lines.push(line.slice(0, cut))
          line = line.slice(cut)
        }
      } else {
        line = candidate
      }
    }
    lines.push(line.trimEnd())
  }
  return lines
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

// 和網頁背景相同的圖案磁磚，放大後鋪滿整張圖。
function drawDecor(ctx, theme, width, height) {
  const glyphs = decorGlyphs(theme)
  if (!glyphs.length) return
  const scale = 1.8
  const tile = DECOR_TILE * scale
  ctx.save()
  ctx.globalAlpha = decorOpacity(theme)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#000'
  for (let ty = 0; ty < height; ty += tile) {
    for (let tx = 0; tx < width; tx += tile) {
      DECOR_SPOTS.forEach((spot, i) => {
        ctx.save()
        ctx.translate(tx + spot.x * scale, ty + spot.y * scale)
        ctx.rotate((spot.rotate * Math.PI) / 180)
        ctx.font = `${spot.size * scale}px ${EMOJI_FONT}`
        ctx.fillText(glyphs[i % glyphs.length], 0, 0)
        ctx.restore()
      })
    }
  }
  ctx.restore()
}

// 壓在背景圖案上的文字先描一圈底色，避免和圖案混在一起。
function haloText(ctx, text, x, y, haloColor) {
  ctx.save()
  ctx.lineJoin = 'round'
  ctx.lineWidth = 14
  ctx.strokeStyle = haloColor
  ctx.strokeText(text, x, y)
  ctx.restore()
  ctx.fillText(text, x, y)
}

function layout(ctx, { question, answer, width, scale }) {
  const margin = 96
  const pad = 64 * scale
  const header = 96 * scale
  const qSize = 52 * scale
  const aSize = 48 * scale
  const gap = 72 * scale
  const cardWidth = width - margin * 2

  ctx.font = `600 ${qSize}px ${FONT}`
  const qLines = wrap(ctx, question, cardWidth - pad * 2)
  ctx.font = `500 ${aSize}px ${FONT}`
  const aLines = answer ? wrap(ctx, answer, cardWidth - 24) : []

  const qLineHeight = qSize * 1.5
  const aLineHeight = aSize * 1.6
  const cardHeight = header + pad * 2 + qLines.length * qLineHeight
  const answerHeight = aLines.length ? gap + aLines.length * aLineHeight : 0

  return {
    margin, pad, header, qSize, aSize, gap, cardWidth,
    qLines, aLines, qLineHeight, aLineHeight, cardHeight,
    total: cardHeight + answerHeight,
  }
}

export function drawCard(canvas, { question, answer = '', themeId, format = 'story', title = '匿名提問', label = '' }) {
  const { width, height } = FORMATS[format] ?? FORMATS.story
  const theme = getTheme(themeId)
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  const background = ctx.createLinearGradient(0, 0, width, height)
  background.addColorStop(0, theme.bg)
  background.addColorStop(1, theme.bg2)
  ctx.fillStyle = background
  ctx.fillRect(0, 0, width, height)
  drawDecor(ctx, theme, width, height)

  // 內容太長就逐步縮小字級，直到放得進安全範圍。
  const available = height - 2 * (format === 'story' ? 260 : 140)
  let scale = 1
  let l = layout(ctx, { question, answer, width, scale })
  while (l.total > available && scale > 0.45) {
    scale -= 0.05
    l = layout(ctx, { question, answer, width, scale })
  }

  let y = Math.max((height - l.total) / 2, 80)

  // 題目卡片
  ctx.save()
  ctx.shadowColor = 'rgba(0, 0, 0, 0.18)'
  ctx.shadowBlur = 48
  ctx.shadowOffsetY = 16
  ctx.fillStyle = theme.card
  roundRect(ctx, l.margin, y, l.cardWidth, l.cardHeight, 44)
  ctx.fill()
  ctx.restore()

  // 卡片上緣的標題色帶
  ctx.save()
  roundRect(ctx, l.margin, y, l.cardWidth, l.cardHeight, 44)
  ctx.clip()
  ctx.fillStyle = theme.accent
  ctx.fillRect(l.margin, y, l.cardWidth, l.header)
  ctx.restore()

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = theme.onAccent
  ctx.font = `700 ${36 * scale}px ${FONT}`
  ctx.fillText(title, width / 2, y + l.header / 2, l.cardWidth - l.pad * 2)

  ctx.fillStyle = theme.ink
  ctx.font = `600 ${l.qSize}px ${FONT}`
  let ty = y + l.header + l.pad + l.qLineHeight / 2
  for (const line of l.qLines) {
    ctx.fillText(line, width / 2, ty)
    ty += l.qLineHeight
  }

  // 回覆
  if (l.aLines.length) {
    ctx.font = `500 ${l.aSize}px ${FONT}`
    ty = y + l.cardHeight + l.gap + l.aLineHeight / 2
    for (const line of l.aLines) {
      haloText(ctx, line, width / 2, ty, theme.bg2)
      ty += l.aLineHeight
    }
  }

  if (label) {
    ctx.fillStyle = theme.muted
    ctx.font = `500 30px ${FONT}`
    haloText(ctx, label, width / 2, height - (format === 'story' ? 150 : 70), theme.bg2)
  }
}

export function downloadCanvas(canvas, filename) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) return reject(new Error('無法產生圖片'))
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
      resolve()
    }, 'image/png')
  })
}
