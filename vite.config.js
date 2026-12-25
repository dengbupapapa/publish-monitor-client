import { fileURLToPath, URL } from 'node:url'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'

// 后端服务默认监听 127.0.0.1:8001，且未配置 CORS；开发期统一经 /api 前缀代理过去，
// 前端只拼相对路径，生产环境假定同域反向代理承担同样的转义。
// 用假数据做形态验收时可把 BACKEND_ORIGIN 指向本地 stub，缺省行为不变。
const BACKEND_ORIGIN = process.env.BACKEND_ORIGIN || 'http://192.168.0.48:8001'

// https://vite.dev/config/
export default defineConfig({
  // Element Plus 采用全量引入（入口注册组件与样式），不需要按需解析插件。
  plugins: [vue(), vueDevTools()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': {
        target: BACKEND_ORIGIN,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api/, ''),
      },
    },
  },
})
