import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Ba trang: / = trang tải về, /play/ = game chạy trên web (launcher tải bản này về máy),
// /app/ = ứng dụng cài được (PWA) có màn hình launcher, chạy game đã tải về máy
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
        app: resolve(import.meta.dirname, 'app/index.html'),
      },
    },
  },
});
