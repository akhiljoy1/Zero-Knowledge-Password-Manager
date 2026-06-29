import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { resolve } from 'path'
import { fileURLToPath } from 'url'

const __dirname = fileURLToPath(new URL('.', import.meta.url))

// https://vite.dev/config/
// Configured to build into extension/dist and run on port 5173 to avoid backend collisions
export default defineConfig({
  plugins: [
    react()
  ],
  base: './', // Ensure relative paths for extension
  server: {
    port: 5173
  },
  build: {
    outDir: resolve(__dirname, '../extension/dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
      },
    },
  },
})
