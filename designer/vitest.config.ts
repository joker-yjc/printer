import { defineConfig } from 'vitest/config';

// 单测只跑纯逻辑（store / 工具函数），不需要 vite.config.ts 里的 mock server 与 monaco 插件
export default defineConfig({
  test: {
    include: ['test/**/*.test.ts'],
    environment: 'node',
  },
});
