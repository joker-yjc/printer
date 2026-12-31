import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import monaco from '@tomjs/vite-plugin-monaco-editor'
import path from 'path'
import { mockServerPlugin } from './mock/server'

// https://vitejs.dev/config/
export default defineConfig(({ mode }) => ({
  base: './',
  define: {
    // 通过 --mode demo 构建时，强制注入 VITE_USE_MOCK=true
    // 避免 Vercel 等平台的 shell 环境变量语法不生效问题
    'import.meta.env.VITE_USE_MOCK': mode === 'demo' ? '"true"' : '"false"',
  },
  plugins: [
    react(),
    monaco({ local: true }),
    mockServerPlugin(),  // Mock API 服务插件
  ],
  resolve: {
    // dev 与构建统一使用本地 SDK 源码（pnpm workspace 依赖 + 源码别名），避免构建静默使用已发布旧版本
    alias: {
      '@jcyao/print-sdk': path.resolve(__dirname, '../sdk/src/index.ts'),
    },
  },
}))
