import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Note: API calls now go directly via apiFetch() which discovers the server port.
// The proxy here is kept as a fallback for any direct /api calls.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': { target: 'http://localhost:3001', changeOrigin: true },
    },
  },
})
