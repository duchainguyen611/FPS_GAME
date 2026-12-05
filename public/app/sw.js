// Service worker của ứng dụng Điểm Nóng (/app/).
//
// - /app/g/<đường dẫn>: game ĐÃ TẢI VỀ MÁY. Chỉ lấy từ bộ nhớ của bản đang cài (do màn hình launcher
//   tải và ghi vào), không bao giờ tự lấy bản mới từ mạng: muốn lên bản mới thì bấm CẬP NHẬT.
// - Còn lại (màn hình launcher, icon…): lấy từ mạng trước để launcher luôn mới, mất mạng thì dùng bản đã lưu.
// - Yêu cầu có cache: 'no-store' (launcher kiểm tra / tải bản game mới) đi thẳng ra mạng.

const GAME_PREFIX = new URL('./g/', self.location).href;
const LAUNCHER_URL = new URL('./', self.location).href;
const SHELL = 'diem-nong-shell';
const META = 'diem-nong-meta';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

/** Tên bộ nhớ chứa bản game đang cài (launcher ghi vào META khi cài xong). */
async function currentGameCache() {
  const res = await (await caches.open(META)).match('current');
  if (!res) return null;
  try { return (await res.json()).cache || null; } catch { return null; }
}

async function fromGame(req) {
  const url = new URL(req.url);
  const key = url.origin + url.pathname;
  const name = await currentGameCache();
  const hit = name ? await (await caches.open(name)).match(key) : null;
  if (hit) return hit;
  // Chưa cài game (hoặc file không thuộc bản game): quay về màn hình launcher
  if (req.mode === 'navigate') return Response.redirect(LAUNCHER_URL, 302);
  return new Response('Chưa cài game', { status: 404 });
}

function fetchWithTimeout(req, ms) {
  return Promise.race([fetch(req), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

async function shellNetworkFirst(req) {
  const cache = await caches.open(SHELL);
  try {
    const res = await fetchWithTimeout(req, 5000);
    if (res.ok) cache.put(req, res.clone());
    return res;
  } catch {
    const hit = await cache.match(req, { ignoreSearch: true });
    return hit || Response.error();
  }
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.cache === 'no-store') return;
  if (req.url.startsWith(GAME_PREFIX)) { e.respondWith(fromGame(req)); return; }
  e.respondWith(shellNetworkFirst(req));
});
