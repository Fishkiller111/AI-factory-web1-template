import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'
import { loadEnv } from 'vite'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  
  return {
    server: {
      port: parseInt(env.PORT) || 5173,
      host: env.HOST || 'localhost',
      open: env.OPEN === 'true',
    },
    preview: {
      port: parseInt(env.PORT) || 4173,
      host: env.HOST || 'localhost',
      open: env.OPEN === 'true',
    },
    plugins: [vue()],
    resolve: {
      alias: {
        '@': resolve(__dirname, 'src')
      }
    }
  }
})