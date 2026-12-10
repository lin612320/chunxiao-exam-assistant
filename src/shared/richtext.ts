import katex from 'katex'

export type RichOptions = { mathOutput?: 'html' | 'mathml' }

export type MathSegment =
  | { type: 'text'; value: string }
  | { type: 'math'; value: string; display: boolean }

export type RichBlock =
  | { kind: 'text'; lines: string[] }
  | { kind: 'table'; header: string[]; rows: string[][] }

const MATH_PATTERN = /\$\$([\s\S]+?)\$\$|\$([^$\n]+?)\$/g

const SYMBOLS: Record<string, string> = {
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  epsilon: 'ε',
  varepsilon: 'ε',
  zeta: 'ζ',
  eta: 'η',
  theta: 'θ',
  vartheta: 'ϑ',
  iota: 'ι',
  kappa: 'κ',
  lambda: 'λ',
  mu: 'μ',
  nu: 'ν',
  xi: 'ξ',
  pi: 'π',
  rho: 'ρ',
  sigma: 'σ',
  tau: 'τ',
  upsilon: 'υ',
  phi: 'φ',
  varphi: 'φ',
  chi: 'χ',
  psi: 'ψ',
  omega: 'ω',
  Gamma: 'Γ',
  Delta: 'Δ',
  Theta: 'Θ',
  Lambda: 'Λ',
  Xi: 'Ξ',
  Pi: 'Π',
  Sigma: 'Σ',
  Phi: 'Φ',
  Psi: 'Ψ',
  Omega: 'Ω',
  times: '×',
  div: '÷',
  pm: '±',
  mp: '∓',
  cdot: '·',
  cdots: '⋯',
  ldots: '…',
  leq: '≤',
  le: '≤',
  geq: '≥',
  ge: '≥',
  neq: '≠',
  ne: '≠',
  approx: '≈',
  equiv: '≡',
  sim: '∼',
  simeq: '≃',
  cong: '≅',
  propto: '∝',
  infty: '∞',
  partial: '∂',
  nabla: '∇',
  sum: '∑',
  prod: '∏',
  int: '∫',
  iint: '∬',
  oint: '∮',
  in: '∈',
  notin: '∉',
  subset: '⊂',
  subseteq: '⊆',
  supset: '⊃',
  supseteq: '⊇',
  cup: '∪',
  cap: '∩',
  forall: '∀',
  exists: '∃',
  emptyset: '∅',
  therefore: '∴',
  because: '∵',
  perp: '⊥',
  parallel: '∥',
  angle: '∠',
  triangle: '△',
  circ: '∘',
  degree: '°',
  to: '→',
  rightarrow: '→',
  leftarrow: '←',
  leftrightarrow: '↔',
  Rightarrow: '⇒',
  Leftarrow: '⇐',
  Leftrightarrow: '⇔',
  ll: '≪',
  gg: '≫',
  oplus: '⊕',
  otimes: '⊗',
  lfloor: '⌊',
  rfloor: '⌋',
  lceil: '⌈',
  rceil: '⌉',
  quad: ' ',
  qquad: '  ',
  ',': ' ',
  ';': ' ',
  ':': ' ',
  '!': ''
}

const SUPERSCRIPTS: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ'
}

const SUBSCRIPTS: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎'
}

export function splitMath(text: string): MathSegment[] {
  const segments: MathSegment[] = []
  let cursor = 0

  for (const match of text.matchAll(MATH_PATTERN)) {
    const index = match.index ?? 0
    if (index > cursor) segments.push({ type: 'text', value: text.slice(cursor, index) })
    const display = match[1] !== undefined
    segments.push({ type: 'math', value: (display ? match[1] : match[2]).trim(), display })
    cursor = index + match[0].length
  }

  if (cursor < text.length) segments.push({ type: 'text', value: text.slice(cursor) })
  return segments
}

export function parseBlocks(text: string): RichBlock[] {
  const lines = text.split(/\r?\n/)
  const blocks: RichBlock[] = []
  let buffer: string[] = []

  const flush = (): void => {
    if (buffer.length > 0) {
      blocks.push({ kind: 'text', lines: buffer })
      buffer = []
    }
  }

  for (let index = 0; index < lines.length; index++) {
    const line = lines[index]
    const next = lines[index + 1]
    if (line.includes('|') && next !== undefined && isSeparatorRow(next)) {
      flush()
      const header = splitRow(line)
      const rows: string[][] = []
      index += 2
      while (index < lines.length && lines[index].includes('|') && lines[index].trim() !== '') {
        rows.push(splitRow(lines[index]))
        index++
      }
      index--
      blocks.push({ kind: 'table', header, rows })
      continue
    }
    buffer.push(line)
  }

  flush()
  return blocks
}

function splitRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim())
}

function isSeparatorRow(line: string): boolean {
  if (!line.includes('-')) return false
  const cells = splitRow(line)
  return cells.length > 0 && cells.every((cell) => /^:?-{2,}:?$/.test(cell))
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

function renderMath(tex: string, display: boolean, output: 'html' | 'mathml'): string {
  try {
    return katex.renderToString(tex, {
      displayMode: display,
      throwOnError: false,
      output,
      strict: 'ignore'
    })
  } catch {
    return `<code>${escapeHtml(tex)}</code>`
  }
}

export function renderInline(text: string, options: RichOptions = {}): string {
  return splitMath(text)
    .map((segment) =>
      segment.type === 'math'
        ? renderMath(segment.value, segment.display, options.mathOutput ?? 'html')
        : escapeHtml(segment.value).replace(/\n/g, '<br/>')
    )
    .join('')
}

export function renderRichText(text: string, options: RichOptions = {}): string {
  return parseBlocks(text)
    .map((block) => {
      if (block.kind === 'table') {
        const head = block.header.map((cell) => `<th>${renderInline(cell, options)}</th>`).join('')
        const body = block.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, options)}</td>`).join('')}</tr>`)
          .join('')
        return `<table class="rich-table"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`
      }

      const html = renderInline(block.lines.join('\n'), options)
      return html.trim() === '' ? '' : `<p>${html}</p>`
    })
    .join('')
}

function readGroup(tex: string, start: number): { content: string; end: number } | null {
  if (tex[start] !== '{') return null
  let depth = 0
  for (let index = start; index < tex.length; index++) {
    if (tex[index] === '{') depth++
    else if (tex[index] === '}') {
      depth--
      if (depth === 0) return { content: tex.slice(start + 1, index), end: index + 1 }
    }
  }
  return null
}

function expandStructures(tex: string): string {
  let output = ''
  let index = 0

  while (index < tex.length) {
    const rest = tex.slice(index)
    const fraction = /^\\frac\b/.exec(rest)
    if (fraction) {
      const numerator = readGroup(tex, index + fraction[0].length)
      const denominator = numerator ? readGroup(tex, numerator.end) : null
      if (numerator && denominator) {
        output += `(${expandStructures(numerator.content)})/(${expandStructures(denominator.content)})`
        index = denominator.end
        continue
      }
    }

    const root = /^\\sqrt\b/.exec(rest)
    if (root) {
      const radicand = readGroup(tex, index + root[0].length)
      if (radicand) {
        output += `√(${expandStructures(radicand.content)})`
        index = radicand.end
        continue
      }
    }

    const wrapper = /^\\(text|mathrm|mathbf|mathit|operatorname)\b/.exec(rest)
    if (wrapper) {
      const group = readGroup(tex, index + wrapper[0].length)
      if (group) {
        output += expandStructures(group.content)
        index = group.end
        continue
      }
    }

    output += tex[index]
    index++
  }

  return output
}

function convertScripts(tex: string, marker: '^' | '_', table: Record<string, string>): string {
  let output = ''
  let index = 0

  while (index < tex.length) {
    if (tex[index] !== marker) {
      output += tex[index]
      index++
      continue
    }

    const group = readGroup(tex, index + 1)
    const raw = group ? group.content : tex[index + 1] ?? ''
    const end = group ? group.end : index + 2
    if (raw === '') {
      output += marker
      index++
      continue
    }

    const mapped = [...raw].map((char) => table[char])
    output += mapped.every((char) => char !== undefined) ? mapped.join('') : `${marker}(${raw})`
    index = end
  }

  return output
}

export function latexToText(tex: string): string {
  let output = expandStructures(tex)
  output = output.replace(/\\left|\\right/g, '')
  output = output.replace(/\\[a-zA-Z]+|\\[,;:!]/g, (command) => {
    const name = command.slice(1)
    return SYMBOLS[name] ?? name
  })
  output = convertScripts(output, '^', SUPERSCRIPTS)
  output = convertScripts(output, '_', SUBSCRIPTS)
  output = output.replace(/[{}]/g, '')
  return output.replace(/\s+/g, ' ').trim()
}

export function toPlainText(text: string): string {
  return splitMath(text)
    .map((segment) => (segment.type === 'math' ? latexToText(segment.value) : segment.value))
    .join('')
}
