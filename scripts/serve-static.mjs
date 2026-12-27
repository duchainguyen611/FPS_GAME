// Máy chủ dev không theo dõi file (không tự tải lại trang khi phiên khác đang sửa mã): node scripts/serve-static.mjs [cổng]
import { createServer } from 'vite';
const s = await createServer({ server: { port: Number(process.argv[2] ?? 5318), strictPort: true, watch: null, hmr: false }, logLevel: 'error' });
await s.listen();
console.log(s.resolvedUrls.local[0]);
