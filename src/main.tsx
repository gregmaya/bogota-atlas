import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App.tsx'
import { siteRoot } from './map/siteRoot.ts'
import { watchForNewBuild } from './state/freshness.ts'
import './styles/global.css'

const root = document.getElementById('root')
if (!root) throw new Error('index.html has no #root element')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if (import.meta.env.PROD) watchForNewBuild(siteRoot())
