import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5174,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
      },
    },
  },
  build: {
    // 与后端静态托管共享根 dist（admin 在 dist/admin）
    outDir: '../../dist/admin',
    emptyOutDir: true,
    sourcemap: true,
  },
});
