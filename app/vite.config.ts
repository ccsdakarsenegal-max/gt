import { fileURLToPath, URL } from 'node:url'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  build: { sourcemap: true }, // source maps pour Sentry
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Les tests tournent toujours en mode démo, même si .env.local pointe sur Neon.
    env: { VITE_NEON_AUTH_URL: '', VITE_NEON_DATA_API_URL: '' },
  },
})
