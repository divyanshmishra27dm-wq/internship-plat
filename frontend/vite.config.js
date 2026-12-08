import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vitejs.dev/config/
export default defineConfig({
  base: '/vc/',
  plugins: [react()],
  server: {
    port: 5004,
    proxy: {
      '/vt': {
        target: 'http://localhost:5003',
        changeOrigin: true
      },
      '/api': {
        target: 'http://localhost:5003',
        changeOrigin: true
      }
    }
  }
})
