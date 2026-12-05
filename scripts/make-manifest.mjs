// Chạy sau `vite build`:
// 1. dist/manifest.json — danh sách file của bản game + mã băm, để launcher biết đã có bản mới chưa
//    và chỉ tải lại những file thay đổi.
// 2. dist/play/sw.js — service worker cho bản cài như ứng dụng (PWA): lưu sẵn game để chơi khi mất mạng.
import { createHash } from 'node:crypto';
import { execSync } from 'node:child_process';
import { readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const DIST = 'dist';
const ENTRY = 'play/index.html';
const SW = 'play/sw.js';
const pkg = JSON.parse(readFileSync('package.json', 'utf8'));

function walk(dir) {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

const git = (cmd) => { try { return execSync(`git ${cmd}`, { encoding: 'utf8' }).trim(); } catch { return ''; } };

const files = walk(DIST)
  .map((p) => relative(DIST, p).split(sep).join('/'))
  // Chỉ những gì game cần: trang play/ và assets/ (bỏ trang tải về, ảnh của nó, manifest, service worker)
  .filter((p) => (p.startsWith('play/') || p.startsWith('assets/')) && p !== SW)
  .sort()
  .map((path) => {
    const buf = readFileSync(join(DIST, path));
    return { path, size: buf.length, sha256: createHash('sha256').update(buf).digest('hex') };
  });
if (!files.some((f) => f.path === ENTRY)) throw new Error(`Thiếu ${ENTRY} trong dist/`);

// Mã bản dựng: đổi mỗi khi nội dung game đổi (băm của toàn bộ danh sách file)
const build = createHash('sha256').update(files.map((f) => `${f.path}:${f.sha256}`).join('\n')).digest('hex').slice(0, 12);
const commit = (process.env.GITHUB_SHA || git('rev-parse HEAD')).slice(0, 7);
const notes = git('log -8 --format=%s').split('\n').filter(Boolean);

const manifest = { name: 'Điểm Nóng', version: pkg.version, build, commit, entry: ENTRY, date: new Date().toISOString(), notes, files };
writeFileSync(join(DIST, 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(`manifest.json: bản ${pkg.version} (${build}), ${files.length} file`);

// ───────── Service worker ─────────
// Lưu sẵn: trang game, các file assets mà trang game dùng, manifest ứng dụng và icon.
const html = readFileSync(join(DIST, ENTRY), 'utf8');
const assetRefs = [...html.matchAll(/(?:src|href)="\.\.\/assets\/([^"]+)"/g)].map((m) => `../assets/${m[1]}`);
const playFiles = files.filter((f) => f.path.startsWith('play/') && f.path !== ENTRY).map((f) => `./${f.path.slice('play/'.length)}`);
const precache = ['./index.html', ...new Set(assetRefs), ...playFiles];

const sw = `// Tự sinh bởi scripts/make-manifest.mjs — đừng sửa tay.
// Bản game ${build}: đổi nội dung game thì đổi tên bộ nhớ đệm, trình duyệt cài service worker mới và xoá bản cũ.
const CACHE = 'diem-nong-${build}';
const INDEX = './index.html';
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('diem-nong-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

/** Lấy từ mạng, quá thời gian thì coi như mất mạng. */
function fetchWithTimeout(req, ms) {
  return Promise.race([fetch(req), new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), ms))]);
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    // Trang game: lấy bản mới nhất từ mạng (để có cập nhật ngay), mất mạng thì dùng bản đã lưu
    e.respondWith(
      fetchWithTimeout(req, 4000)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(INDEX, copy)); }
          return res;
        })
        .catch(() => caches.match(INDEX).then((hit) => hit || Response.error())),
    );
    return;
  }
  // File assets có mã băm trong tên, không bao giờ đổi: dùng bản đã lưu, chưa có thì tải rồi lưu
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    })),
  );
});
`;
writeFileSync(join(DIST, SW), sw);
console.log(`${SW}: lưu sẵn ${precache.length} file`);
