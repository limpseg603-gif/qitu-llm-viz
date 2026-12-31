import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { llmProxyHandler } from './llmProxy.mjs'

/**
 * 开发/预览服务器内挂一个 /api/llm 代理。
 * 作用：把浏览器的请求转发到 DeepSeek，避免浏览器直连的 CORS 问题，
 * 并允许服务端从 .env 读取 Key（前端无需暴露 Key）。
 */
export default defineConfig({
  base: './',
  plugins: [
    react(),
    {
      name: 'qitu-llm-proxy',
      configureServer(server) {
        server.middlewares.use('/api/llm', llmProxyHandler)
      },
      configurePreviewServer(server) {
        server.middlewares.use('/api/llm', llmProxyHandler)
      }
    }
  ],
  server: { port: 5273, strictPort: false },
  preview: { port: 5274, strictPort: false }
})
