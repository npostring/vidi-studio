import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: '/vidi-studio/',
  plugins: [react()],
  // Restrict default bind address to loopback and enforce strict fs access
  // to mitigate dev-server exposure and path traversal (e.g. CVE-2026-39364 / CVE-2026-53571)
  server: {
    host: '127.0.0.1',
    fs: {
      strict: true,
    },
  },
  preview: {
    host: '127.0.0.1',
  },
})
