import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // While developing, send /api to the local sync server if it runs (npx wrangler dev)
  server: { proxy: { '/api': { target: 'http://127.0.0.1:8787', changeOrigin: true } } },
})
