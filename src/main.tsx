import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/noto-naskh-arabic/500.css'
import '@fontsource/reem-kufi/700.css'
import '@fontsource/noto-naskh-arabic/700.css'
import '@fontsource/amiri/400.css'
import '@fontsource/amiri/700.css'
import '@fontsource/scheherazade-new/400.css'
import '@fontsource/scheherazade-new/700.css'
import '@fontsource/atkinson-hyperlegible-next/400.css'
import '@fontsource/atkinson-hyperlegible-next/700.css'
import './styles.css'
import App from './App'
import { SettingsProvider } from './lib/settings'
import { startSeed } from './lib/seed'
import { startSync } from './lib/sync'

// Load the word lists into the database (fast after the first time: skipped when the CSVs haven't changed)
startSeed()
// Share progress with your other devices (only where the sync server is set up)
startSync()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <SettingsProvider>
      <App />
    </SettingsProvider>
  </StrictMode>,
)
