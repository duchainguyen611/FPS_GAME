import { defineConfig } from 'vitest/config';

export default defineConfig({
  // 20 giây: nhiều test dựng cả bản đồ, chạy song song trên máy đang bận thì quá mức mặc định 5 giây dù kết quả đúng
  test: { include: ['tests/**/*.test.ts'], testTimeout: 20000 },
});
