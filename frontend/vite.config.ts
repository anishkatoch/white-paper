import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// In dev, the backend runs separately (uv run uvicorn ... --port 8000) and this
// proxy makes /api calls same-origin from the browser's point of view, so the
// session cookie just works with no CORS configuration needed. In production
// (Docker), FastAPI serves the built dist/ directly from the same origin, so
// this proxy isn't used at all.
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8099',
        changeOrigin: true,
      },
    },
  },
})
