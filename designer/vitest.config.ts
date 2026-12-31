import path from 'path';
import { defineConfig } from 'vitest/config';

// 单测只跑纯逻辑（store / 工具函数），不需要 vite.config.ts 里的 mock server 与 monaco 插件
export default defineConfig({
  resolve: {
    // 与构建一致：使用本地 SDK 源码，而不是 sdk/dist 的 CJS 产物
    alias: {
      '@jcyao/print-sdk': path.resolve(__dirname, '../sdk/src/index.ts'),
    },
  },
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
