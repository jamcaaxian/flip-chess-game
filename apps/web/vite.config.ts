import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:8787',
        changeOrigin: true,
        ws: true,
      },
    },
  },
  build: {
    // 与后端静态托管共享根 dist（web 在根，admin 在 dist/admin）
    outDir: '../../dist',
    emptyOutDir: false,
    sourcemap: true,
  },
});
