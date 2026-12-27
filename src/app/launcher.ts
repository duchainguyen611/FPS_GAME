// Màn hình launcher của ứng dụng Điểm Nóng (PWA, /app/).
// Giống launcher .exe: đọc manifest.json của bản game trên máy chủ; chưa có game thì hiện CÀI ĐẶT,
// có bản mới thì hiện CẬP NHẬT — người chơi bấm mới tải (chỉ những file đã đổi, có kiểm tra mã băm).
// Game tải về được lưu trong bộ nhớ của ứng dụng; service worker (/app/sw.js) chạy game từ đó.

interface GameFile { path: string; size: number; sha256: string }
interface Manifest { version: string; build: string; date?: string; notes?: string[]; entry?: string; files: GameFile[] }
interface Installed { build: string; cache: string; manifest: Manifest }
type Phase = 'checking' | 'update-available' | 'downloading' | 'ready' | 'offline' | 'error' | 'unsupported';

const APP = new URL('./', location.href); // …/app/
const ROOT = new URL('../', APP); // gốc trang: manifest.json, play/, assets/
const META = 'diem-nong-meta';
const GAME_CACHE = 'diem-nong-game-';
/** Số file tải cùng lúc, số lần thử mỗi file, và thời gian tối đa không nhận thêm dữ liệu (ms) trước khi coi là đứt mạng. */
const PARALLEL = 6, TRIES = 3, STALL_MS = 60000;

const $ = (id: string) => document.getElementById(id)!;
const fmtSize = (b: number) => (b < 1048576 ? `${Math.max(1, Math.round(b / 1024))} KB` : `${(b / 1048576).toFixed(1)} MB`);
const fmtDate = (iso?: string) => {
  const d = new Date(iso ?? '');
  return isNaN(+d) ? '' : d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
};
/** URL trong ứng dụng của một file game (service worker phục vụ từ bộ nhớ). */
const gameUrl = (path: string) => new URL(`g/${path}`, APP).href;

let phase: Phase = 'checking';
let local: Installed | null = null;
let remote: Manifest | null = null;
let need: GameFile[] = [];
let busy = false;

// ───────── Bộ nhớ ─────────

async function readInstalled(): Promise<Installed | null> {
  const res = await (await caches.open(META)).match('current');
  if (!res) return null;
  try { return (await res.json()) as Installed; } catch { return null; }
}

async function sha256(buf: ArrayBuffer) {
  const h = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function validManifest(m: Manifest) {
  const ok = (p: string) => /^[A-Za-z0-9._\-/]+$/.test(p) && !p.split('/').some((s) => s === '' || s === '.' || s === '..');
  return m && typeof m.build === 'string' && Array.isArray(m.files) && m.files.length > 0
    && m.files.every((f) => ok(f.path) && Number.isInteger(f.size) && /^[0-9a-f]{64}$/.test(f.sha256))
    && m.files.some((f) => f.path === (m.entry ?? 'play/index.html'));
}

/** Những file phải tải: khác mã băm với bản đang cài, hoặc bản đang cài thiếu file đó. Trừ file đã tải xong ở lần cài dở. */
async function plan(m: Manifest): Promise<GameFile[]> {
  const name = GAME_CACHE + m.build;
  const partial = (await caches.has(name)) ? await caches.open(name) : null;
  if (!local) {
    if (!partial) return m.files;
    const left: GameFile[] = [];
    for (const f of m.files) if (!(await partial.match(gameUrl(f.path)))) left.push(f);
    return left;
  }
  const old = new Map(local.manifest.files.map((f) => [f.path, f.sha256]));
  const cache = await caches.open(local.cache);
  const out: GameFile[] = [];
  for (const f of m.files) {
    if (partial && (await partial.match(gameUrl(f.path)))) continue;
    if (old.get(f.path) !== f.sha256 || !(await cache.match(gameUrl(f.path)))) out.push(f);
  }
  return out;
}

async function download(f: GameFile, onBytes: (n: number) => void, stop: AbortSignal): Promise<ArrayBuffer> {
  const ctl = new AbortController();
  const abort = () => ctl.abort();
  if (stop.aborted) abort();
  stop.addEventListener('abort', abort);
  let stall = setTimeout(abort, STALL_MS);
  try {
    return await receive(f, (n) => { clearTimeout(stall); stall = setTimeout(abort, STALL_MS); onBytes(n); }, ctl.signal);
  } finally {
    clearTimeout(stall);
    stop.removeEventListener('abort', abort);
  }
}

async function receive(f: GameFile, onBytes: (n: number) => void, signal: AbortSignal): Promise<ArrayBuffer> {
  const res = await fetch(new URL(f.path, ROOT), { cache: 'no-store', signal });
  if (!res.ok || !res.body) throw new Error(`Không tải được ${f.path} (lỗi ${res.status})`);
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let got = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    got += value.length;
    onBytes(Math.min(got, f.size));
  }
  const buf = new Uint8Array(got);
  let off = 0;
  for (const c of chunks) { buf.set(c, off); off += c.length; }
  if (got !== f.size || (await sha256(buf.buffer)) !== f.sha256) throw new Error(`File ${f.path} bị lỗi khi tải, hãy thử lại`);
  return buf.buffer;
}

const TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8', js: 'text/javascript; charset=utf-8', css: 'text/css; charset=utf-8',
  json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png', jpg: 'image/jpeg',
  svg: 'image/svg+xml', wasm: 'application/wasm', mp3: 'audio/mpeg', ogg: 'audio/ogg', wav: 'audio/wav', glb: 'model/gltf-binary',
};
const typeOf = (path: string) => TYPES[path.split('.').pop()!.toLowerCase()] ?? 'application/octet-stream';

/**
 * Cài bản mới vào bộ nhớ riêng; xong hết mới chuyển sang dùng, rồi xoá bản cũ. Lỗi giữa chừng: bản cũ còn nguyên, các file
 * đã tải (đã đúng mã băm) giữ lại → lần sau chỉ tải phần còn thiếu. Tải {@link PARALLEL} file cùng lúc.
 */
async function install(m: Manifest, files: GameFile[]) {
  const name = GAME_CACHE + m.build;
  const cache = await caches.open(name);
  const fresh = new Set(files.map((f) => f.path));
  const oldCache = local ? await caches.open(local.cache) : null;
  for (const f of m.files) {
    if (fresh.has(f.path) || (await cache.match(gameUrl(f.path)))) continue;
    const hit = await oldCache?.match(gameUrl(f.path));
    if (!hit) throw new Error(`Thiếu file ${f.path}, hãy bấm Thử lại`);
    await cache.put(gameUrl(f.path), hit);
  }
  const total = files.reduce((s, f) => s + f.size, 0);
  let done = 0;
  setProgress(0, total);
  const partial = new Map<string, number>();   // số byte đã nhận của các file đang tải
  const show = () => setProgress(done + [...partial.values()].reduce((s, n) => s + n, 0), total);
  const queue = [...files], stop = new AbortController();
  let failed: unknown = null;
  const worker = async () => {
    for (let f = queue.shift(); f && !failed; f = queue.shift()) {
      const file = f;
      for (let t = 1; ; t++) {
        try {
          const buf = await download(file, (n) => { partial.set(file.path, n); show(); }, stop.signal);
          await cache.put(gameUrl(file.path), new Response(buf, { headers: { 'Content-Type': typeOf(file.path) } }));
          partial.delete(file.path);
          done += file.size;
          show();
          break;
        } catch (e) {
          partial.delete(file.path);
          if (failed) return;
          if (t >= TRIES || (e as Error)?.name === 'QuotaExceededError') { failed = e; stop.abort(); return; }
          await new Promise((r) => setTimeout(r, 1000 * t));
        }
      }
    }
  };
  // Chờ mọi luồng dừng hẳn rồi mới báo lỗi → bấm thử lại không bị hai lượt tải chồng nhau
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  if (failed) throw failed;
  const installed: Installed = { build: m.build, cache: name, manifest: m };
  await (await caches.open(META)).put('current', new Response(JSON.stringify(installed), { headers: { 'Content-Type': 'application/json' } }));
  for (const k of await caches.keys()) if (k.startsWith(GAME_CACHE) && k !== name) await caches.delete(k);
  local = installed;
}

// ───────── Luồng chính ─────────

async function fetchManifest(ms: number): Promise<Manifest> {
  const res = await fetch(new URL('manifest.json', ROOT), { cache: 'no-store', signal: AbortSignal.timeout(ms) });
  if (!res.ok) throw new Error(`Máy chủ trả về lỗi ${res.status}`);
  const m = (await res.json()) as Manifest;
  if (!validManifest(m)) throw new Error('Thông tin bản cập nhật không hợp lệ');
  return m;
}

/** Cửa sổ mở sẵn từ trước: hỏi lại máy chủ, có bản mới thì đổi nút sang CẬP NHẬT. Trả về true nếu có bản mới. Mất mạng thì để yên. */
let looked = 0;
async function recheck(ms = 15000): Promise<boolean> {
  if (busy || (phase !== 'ready' && phase !== 'offline')) return false;
  looked = performance.now();
  try {
    const m = await fetchManifest(ms);
    if (busy || m.build === local?.build) return false;
    const files = await plan(m);
    if (busy) return false;
    remote = m; need = files;
    render('update-available');
    return true;
  } catch { return false; }
}

async function check() {
  if (busy) return;
  busy = true;
  render('checking');
  try {
    const m = await fetchManifest(15000);
    remote = m;
    if (local && local.build === m.build && (await plan(m)).length === 0) render('ready');
    else { need = await plan(m); render('update-available'); }
  } catch (e) {
    render(local ? 'offline' : 'error', errText(e));
  } finally {
    busy = false;
  }
}

async function update() {
  if (busy || !remote) return;
  busy = true;
  render('downloading');
  try {
    // Xin trình duyệt giữ bộ nhớ của game, không tự xoá khi ổ đầy
    await navigator.storage?.persist?.().catch(() => false);
    await install(remote, need);
    need = [];
    render('ready');
  } catch (e) {
    need = await plan(remote).catch(() => need);   // phần đã tải xong được giữ lại
    render('update-available', errText(e));
  } finally {
    busy = false;
  }
}

async function play() {
  if (busy || !local) return;
  if (await recheck(3000)) return;   // vừa có bản mới: để người chơi bấm CẬP NHẬT, không vào bản cũ
  // Trang game chỉ chạy được khi service worker đã điều khiển trang (để lấy game từ bộ nhớ)
  if (!navigator.serviceWorker.controller) {
    await navigator.serviceWorker.ready;
    const ok = await new Promise<boolean>((r) => {
      if (navigator.serviceWorker.controller) return r(true);
      navigator.serviceWorker.addEventListener('controllerchange', () => r(true), { once: true });
      setTimeout(() => r(false), 5000);
    });
    if (!ok) { location.reload(); return; } // mở lại trang để service worker nhận điều khiển
  }
  location.href = gameUrl(local.manifest.entry ?? 'play/index.html');
}

function errText(e: unknown) {
  const err = e as Error;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return 'Hết thời gian chờ máy chủ';
  if (err instanceof TypeError) return 'Không kết nối được máy chủ cập nhật';
  if (err?.name === 'QuotaExceededError') return 'Máy không còn đủ dung lượng';
  return err?.message || String(e);
}

// ───────── Giao diện ─────────

function setProgress(done: number, total: number) {
  const pct = total ? Math.floor((done / total) * 100) : 100;
  $('status-text').textContent = `${local ? 'Đang cập nhật game' : 'Đang cài game'}… ${pct}%`;
  $('status-sub').textContent = `${fmtSize(done)} / ${fmtSize(total)}`;
  $('progress-fill').style.width = `${pct}%`;
}

/** Mục "Phiên bản": bản mới nhất trên máy chủ và bản đang cài trên máy này. */
function renderVersions() {
  const desc = (m: Manifest) => `${m.version} · ${m.build}${m.date ? ` · ${fmtDate(m.date)}` : ''}`;
  const row = (label: string, value: string, muted = false) => {
    const li = document.createElement('li');
    const b = document.createElement('b'), s = document.createElement('span');
    b.textContent = label; s.textContent = value;
    li.append(b, s);
    if (muted) s.className = 'muted';
    return li;
  };
  const mine = local?.manifest;
  const latest = remote ?? null;
  const upToDate = !!(mine && latest && mine.build === latest.build);
  $('versions').replaceChildren(
    row('Mới nhất', latest ? desc(latest) : 'Chưa kiểm tra được (mất mạng?)', !latest),
    row('Trên máy này', mine ? `${desc(mine)}${upToDate ? ' · đã mới nhất' : latest ? ' · có bản mới' : ''}` : 'Chưa cài', !mine),
  );
}

function render(p: Phase, error = '') {
  phase = p;
  renderVersions();
  const text = $('status-text'), sub = $('status-sub'), bar = $('progress'), fill = $('progress-fill');
  const btn = $('btn-main') as HTMLButtonElement, retry = $('btn-retry');
  text.classList.remove('err');
  bar.classList.remove('indeterminate', 'hidden');
  retry.classList.add('hidden');
  btn.disabled = true;
  btn.classList.remove('update');
  btn.textContent = 'CHƠI';
  fill.style.width = '0';
  const total = need.reduce((s, f) => s + f.size, 0);

  switch (p) {
    case 'checking':
      text.textContent = 'Đang kiểm tra bản cập nhật game…';
      sub.textContent = local ? `Bản trên máy: ${local.build}` : ' ';
      bar.classList.add('indeterminate');
      break;
    case 'update-available':
      if (error) { text.textContent = `Cập nhật bị lỗi: ${error}`; text.classList.add('err'); }
      else text.textContent = local ? 'Có bản cập nhật game mới' : 'Chưa cài game';
      sub.textContent = `${local ? `Bản ${remote?.build ?? ''} · cần tải` : 'Cần tải'} ${fmtSize(total)}${error ? ' · bấm để thử lại' : ''}`;
      bar.classList.add('hidden');
      btn.textContent = local ? 'CẬP NHẬT' : 'CÀI ĐẶT';
      btn.classList.add('update');
      btn.disabled = false;
      break;
    case 'downloading':
      btn.textContent = local ? 'CẬP NHẬT' : 'CÀI ĐẶT';
      btn.classList.add('update');
      setProgress(0, total);
      break;
    case 'ready':
      text.textContent = 'Sẵn sàng';
      sub.textContent = `Đã có bản mới nhất (${local?.build ?? ''})`;
      fill.style.width = '100%';
      btn.disabled = false;
      break;
    case 'offline':
      // Không kiểm tra được bản mới nhưng đã có game trên máy: cứ cho chơi, không báo lỗi
      text.textContent = 'Sẵn sàng';
      sub.textContent = `Bản trên máy (${local?.build ?? ''})`;
      fill.style.width = '100%';
      btn.disabled = false;
      break;
    case 'error':
      text.textContent = 'Chưa tải được game';
      text.classList.add('err');
      sub.textContent = `${error} · Kiểm tra kết nối mạng rồi bấm Thử lại`;
      bar.classList.add('hidden');
      retry.classList.remove('hidden');
      break;
    case 'unsupported':
      text.textContent = 'Trình duyệt này không chạy được launcher';
      text.classList.add('err');
      sub.textContent = 'Hãy mở bằng Chrome hoặc Edge bản mới.';
      bar.classList.add('hidden');
      break;
  }
}

function mainAction() {
  if (($('btn-main') as HTMLButtonElement).disabled) return;
  if (phase === 'update-available') update();
  else play();
}

// ───────── Cài ứng dụng (khi đang mở trong tab trình duyệt) ─────────

let installPrompt: (Event & { prompt(): Promise<unknown> }) | null = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e as typeof installPrompt;
  $('install-cta').classList.remove('hidden');
});
$('btn-install').addEventListener('click', async () => {
  if (!installPrompt) return;
  await installPrompt.prompt();
  installPrompt = null;
  $('install-cta').classList.add('hidden');
});
window.addEventListener('appinstalled', () => $('install-cta').classList.add('hidden'));

// ───────── Khởi động ─────────

$('btn-main').addEventListener('click', mainAction);
$('btn-retry').addEventListener('click', () => check());
document.addEventListener('keydown', (e) => { if (e.key === 'Enter') mainAction(); });
const back = () => { if (!document.hidden && performance.now() - looked > 30000) void recheck(); };
document.addEventListener('visibilitychange', back);
window.addEventListener('focus', back);
setInterval(back, 300000);

(async () => {
  if (!('serviceWorker' in navigator) || !('caches' in window) || !crypto?.subtle) { render('unsupported'); return; }
  navigator.serviceWorker.register(new URL('sw.js', APP), { scope: APP.pathname }).catch(() => {});
  local = await readInstalled();
  await check();
})();

export {}; // tệp module riêng (tránh trùng tên biến với các trang khác)
