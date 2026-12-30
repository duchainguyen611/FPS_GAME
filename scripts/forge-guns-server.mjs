// Máy chủ riêng cho các script soi súng lò rèn: cổng tự chọn, bộ nhớ đệm riêng (không đụng máy chủ khác đang chạy trong thư mục này).
// Script soi cũ nạp three từ /node_modules/.vite/deps/ nên đổi đường dẫn đó về bộ nhớ đệm riêng. In địa chỉ ra dòng đầu để đặt SHOT_URL.
import { createServer } from 'vite';
/** Mở máy chủ; trả { url, close }. */
export async function openServer(cache = 'node_modules/.vite-loren') {
  const s = await createServer({
    cacheDir: cache, logLevel: 'error', server: { port: 0, strictPort: false, hmr: false, watch: null },
    plugins: [{ name: 'loren-deps', configureServer(v) { v.middlewares.use((q, _, next) => { if (q.url) q.url = q.url.replace('/node_modules/.vite/deps/', `/${cache}/deps/`); next(); }); } }],
  });
  await s.listen();
  return { url: s.resolvedUrls.local[0], close: () => s.close() };
}
if (process.argv[1]?.endsWith('forge-guns-server.mjs')) console.log((await openServer()).url);
