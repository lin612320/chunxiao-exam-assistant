import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import 'katex/dist/katex.css'
import './index.css'

const stored = localStorage.getItem('ms-theme')
document.documentElement.dataset.theme = stored === 'dark' || stored === 'light' ? stored : 'light'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
)
