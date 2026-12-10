const ALLOWED_TAGS = new Set([
  'svg',
  'g',
  'path',
  'rect',
  'circle',
  'ellipse',
  'line',
  'polyline',
  'polygon',
  'text',
  'tspan',
  'defs',
  'marker',
  'lineargradient',
  'radialgradient',
  'stop',
  'title',
  'desc'
])

const DANGEROUS_ELEMENTS = /<(script|style|foreignobject|iframe|object|embed|image|use|animate)\b[\s\S]*?<\/\1\s*>/gi
const DANGEROUS_TAGS = /<\/?(script|style|foreignobject|iframe|object|embed|image|use|animate)\b[^>]*>/gi
const ATTRIBUTE = /([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)')/g

function sanitizeAttributes(raw: string): string {
  const kept: string[] = []
  for (const match of raw.matchAll(ATTRIBUTE)) {
    const name = match[1].toLowerCase()
    const value = match[2] ?? match[3] ?? ''
    if (name.startsWith('on')) continue
    if (name === 'href' || name === 'xlink:href') continue
    if (/javascript:|data:|url\(|expression|@import/i.test(value)) continue
    kept.push(`${match[1]}="${value.replace(/"/g, '&quot;')}"`)
  }
  return kept.length > 0 ? ` ${kept.join(' ')}` : ''
}

export function sanitizeSvg(raw: string | null | undefined): string | null {
  if (!raw) return null

  let svg = raw.trim()
  const start = svg.indexOf('<svg')
  const end = svg.lastIndexOf('</svg>')
  if (start === -1 || end <= start) return null
  svg = svg.slice(start, end + '</svg>'.length)

  svg = svg.replace(/<!--[\s\S]*?-->/g, '')
  svg = svg.replace(DANGEROUS_ELEMENTS, '').replace(DANGEROUS_TAGS, '')
  svg = svg.replace(/<\/?([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g, (match, tag: string, attrs: string) => {
    if (!ALLOWED_TAGS.has(tag.toLowerCase())) return ''
    if (match.startsWith('</')) return `</${tag}>`
    const selfClosing = /\/\s*$/.test(attrs)
    return `<${tag}${sanitizeAttributes(attrs)}${selfClosing ? ' /' : ''}>`
  })

  if (!/\bxmlns\s*=/.test(svg)) {
    svg = svg.replace('<svg', '<svg xmlns="http://www.w3.org/2000/svg"')
  }
  if (!/\bviewBox\s*=/i.test(svg)) {
    const width = /\bwidth\s*=\s*"?(\d+(?:\.\d+)?)/i.exec(svg)
    const height = /\bheight\s*=\s*"?(\d+(?:\.\d+)?)/i.exec(svg)
    if (!width || !height) return null
    svg = svg.replace('<svg', `<svg viewBox="0 0 ${width[1]} ${height[1]}"`)
  }

  const rootTag = /<svg\b[^>]*>/i.exec(svg)?.[0]
  if (rootTag && !/\bwidth\s*=/i.test(rootTag)) {
    const box = /\bviewBox\s*=\s*"?\s*(-?[\d.]+)[\s,]+(-?[\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)/i.exec(
      rootTag
    )
    const boxWidth = box ? Number(box[3]) : 0
    const boxHeight = box ? Number(box[4]) : 0
    if (boxWidth > 0 && boxHeight > 0) {
      const scale = Math.min(1, 460 / boxWidth)
      const width = Math.round(boxWidth * scale)
      const height = Math.round(boxHeight * scale)
      svg = svg.replace(rootTag, rootTag.replace(/^<svg/i, `<svg width="${width}" height="${height}"`))
    }
  }

  return svg
}
