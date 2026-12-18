// 判斷提問者從哪裡來。優先順序：?src= 參數 → 跳轉來源 → Instagram App 線索 → direct。
// 純函式，瀏覽器與 Node 測試共用。

const X_HOSTS = new Set([
  't.co',
  'x.com', 'www.x.com', 'mobile.x.com',
  'twitter.com', 'www.twitter.com', 'mobile.twitter.com',
])

const IG_HOSTS = new Set([
  'instagram.com', 'www.instagram.com', 'l.instagram.com', 'lm.instagram.com',
])

const KNOWN_PARAMS = new Set(['ig', 'igcf', 'x'])

export const SOURCE_LABELS = {
  ig: 'Instagram',
  igcf: 'Instagram 摯友',
  x: 'X／Twitter',
  direct: '直接開啟',
  other: '其他',
}

export function classifySource({ search = '', referrer = '', userAgent = '' } = {}) {
  const src = new URLSearchParams(search).get('src')
  if (src) {
    const value = src.trim().toLowerCase()
    return { source: KNOWN_PARAMS.has(value) ? value : 'other', sourceVia: 'param' }
  }

  let host = ''
  try {
    host = new URL(referrer).hostname.toLowerCase()
  } catch {
    // 沒有或無法解析的跳轉來源
  }
  // 主機名稱必須完全相符，避免 evil-x.com 這類相似網域被誤判。
  if (X_HOSTS.has(host)) return { source: 'x', sourceVia: 'referrer' }
  if (IG_HOSTS.has(host)) return { source: 'ig', sourceVia: 'referrer' }

  if (/\bInstagram\b/.test(userAgent)) return { source: 'ig', sourceVia: 'ua' }

  return { source: 'direct', sourceVia: 'none' }
}

// 沒有明確用 ?src= 標記、只是推測出來的來源。
export function isGuessed(question) {
  return question.sourceVia === 'referrer' || question.sourceVia === 'ua'
}
