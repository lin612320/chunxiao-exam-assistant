import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { applyTheme, loadTheme } from './theme'
import 'katex/dist/katex.css'
import './index.css'

const initial = loadTheme()
applyTheme(initial.palette, initial.mode)

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
