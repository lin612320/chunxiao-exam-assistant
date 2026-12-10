export type PaletteId = 'forest' | 'bee' | 'mint' | 'parchment'
export type ColorMode = 'system' | 'light' | 'dark'

export type Palette = {
  id: PaletteId
  name: string
  frame: string
  frameEnd: string
  surface: string
  accent: string
}

export const PALETTES: Palette[] = [
  { id: 'forest', name: '森林', frame: '#F6F6F6', frameEnd: '#F6F6F6', surface: '#FFFFFF', accent: '#4B6F5A' },
  { id: 'bee', name: '蜜蜂', frame: '#EBEBC6', frameEnd: '#DFE4D3', surface: '#FFFFFF', accent: '#866B17' },
  { id: 'mint', name: '薄荷', frame: '#C9E8DD', frameEnd: '#C9E8DD', surface: '#F9FBF9', accent: '#4FA98F' },
  { id: 'parchment', name: '羊皮纸', frame: '#FEFEFE', frameEnd: '#FEFEFE', surface: '#FBFBFA', accent: '#C96442' }
]

export const COLOR_MODES: { id: ColorMode; name: string }[] = [
  { id: 'system', name: '跟随系统' },
  { id: 'light', name: '浅色' },
  { id: 'dark', name: '深色' }
]

const PALETTE_KEY = 'ms-palette'
const MODE_KEY = 'ms-mode'

const query = window.matchMedia('(prefers-color-scheme: dark)')

export function loadTheme(): { palette: PaletteId; mode: ColorMode } {
  const palette = localStorage.getItem(PALETTE_KEY)
  const mode = localStorage.getItem(MODE_KEY)
  const legacy = localStorage.getItem('ms-theme')
  return {
    palette: PALETTES.some((item) => item.id === palette) ? (palette as PaletteId) : 'forest',
    mode:
      mode === 'light' || mode === 'dark' || mode === 'system'
        ? mode
        : legacy === 'light' || legacy === 'dark'
          ? legacy
          : 'system'
  }
}

export function resolveMode(mode: ColorMode): 'light' | 'dark' {
  if (mode === 'system') return query.matches ? 'dark' : 'light'
  return mode
}

export function applyTheme(palette: PaletteId, mode: ColorMode): void {
  const root = document.documentElement
  root.dataset.palette = palette
  root.dataset.theme = resolveMode(mode)
}

export function saveTheme(palette: PaletteId, mode: ColorMode): void {
  localStorage.setItem(PALETTE_KEY, palette)
  localStorage.setItem(MODE_KEY, mode)
  localStorage.removeItem('ms-theme')
}

export function watchSystemMode(onChange: () => void): () => void {
  query.addEventListener('change', onChange)
  return () => query.removeEventListener('change', onChange)
}
