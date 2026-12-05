import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// Hai trang: / = trang tải launcher, /play/ = game chạy trên web (launcher cũng tải bản này về máy)
export default defineConfig({
  base: './',
  build: {
    chunkSizeWarningLimit: 1000,
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        play: resolve(import.meta.dirname, 'play/index.html'),
      },
    },
  },
});
