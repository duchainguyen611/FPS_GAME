/** Máy chủ Vite dùng chung cho các script chụp / đo chạy nối nhau (đỡ khởi động lại mỗi lần). node scripts/shot-server.mjs [cổng=5199] */
import { createServer } from 'vite';
const s = await createServer({ server: { port: +(process.argv[2] ?? 5199), strictPort: true, hmr: false }, logLevel: 'error' });
await s.listen();
console.log('sẵn sàng', s.resolvedUrls.local[0]);
