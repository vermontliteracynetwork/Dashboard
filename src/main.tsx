import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { installFreshBuildWatch } from './lib/freshBuild'
// 969: Vercel Speed Insights (page speed numbers in the Vercel dashboard)
import { SpeedInsights } from '@vercel/speed-insights/react'

installFreshBuildWatch()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
    <SpeedInsights />
  </StrictMode>,
)
