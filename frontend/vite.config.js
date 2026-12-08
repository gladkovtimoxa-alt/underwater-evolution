import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      // В dev-режиме манифест берём с бэкенда (origin-aware динамический роут),
      // а не статическую заглушку из public/
      '/tonconnect-manifest.json': 'http://localhost:8080',
    },
  },
  build: {
    chunkSizeWarningLimit: 1000,
  },
})
