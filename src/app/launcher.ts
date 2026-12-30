// Màn hình launcher của ứng dụng Điểm Nóng (PWA, /app/).
// Giống launcher .exe: đọc manifest.json của bản game trên máy chủ; chưa có game thì hiện CÀI ĐẶT,
// có bản mới thì hiện CẬP NHẬT — người chơi bấm mới tải (chỉ những file đã đổi, có kiểm tra mã băm).
// Game tải về được lưu trong bộ nhớ của ứng dụng; service worker (/app/sw.js) chạy game từ đó.
import { UiClick, type ClickKind } from '../audio/uiClick';
import { firstShow, playerNotes, SHOWS, Speed, timeLeft } from './showcase';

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
  ttf: 'font/ttf', webp: 'image/webp',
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

/** Bấm CHƠI lúc còn đang kiểm tra bản mới: nhớ lại, kiểm tra xong thì tự vào game. */
let wantPlay = false;
async function check() {
  if (busy) return;
  busy = true;
  wantPlay = false;
  render('checking');
  try {
    const m = await fetchManifest(local ? 6000 : 15000);
    remote = m;
    if (local && local.build === m.build && (await plan(m)).length === 0) render('ready');
    else { need = await plan(m); render('update-available'); }
  } catch (e) {
    render(local ? 'offline' : 'error', errText(e));
  } finally {
    busy = false;
  }
  if (wantPlay && (phase === 'ready' || phase === 'offline')) void play(true);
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

/** Vào game. `checked`: vừa hỏi máy chủ xong, khỏi hỏi lại. */
let entering = false;
async function play(checked = false) {
  if (busy || entering || !local) return;
  entering = true;
  const btn = $('btn-main') as HTMLButtonElement;
  btn.disabled = true;
  btn.classList.add('busy');
  $('status-text').textContent = 'Đang vào game…';
  try {
    if (!checked && await recheck(3000)) return;   // vừa có bản mới: để người chơi bấm CẬP NHẬT, không vào bản cũ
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
    document.body.classList.add('leaving');   // chữ mờ đi, ảnh tối dần về màu màn hình chờ của game
    await new Promise((r) => setTimeout(r, 320));
    // ?chon=: sảnh mở đúng bản đồ / chế độ đang xem ở launcher (main.ts). Thay trang, không thêm vào lịch sử: nút Thoát game mới đóng được cửa sổ
    location.replace(`${gameUrl(local.manifest.entry ?? 'play/index.html')}?chon=${SHOWS[shown].id}`);
  } finally {
    entering = false;
    btn.classList.remove('busy');
  }
}
// Trình duyệt giữ nguyên trang cũ rồi bấm Lùi: hiện lại giao diện
window.addEventListener('pageshow', (e) => { if (e.persisted) { document.body.classList.remove('leaving'); render(phase); } });

function errText(e: unknown) {
  const err = e as Error;
  if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return 'Hết thời gian chờ máy chủ';
  if (err instanceof TypeError) return 'Không kết nối được máy chủ cập nhật';
  if (err instanceof SyntaxError) return 'Máy chủ cập nhật trả lời sai';
  if (err?.name === 'QuotaExceededError') return 'Máy không còn đủ dung lượng';
  return err?.message || String(e);
}

// ───────── Giao diện ─────────

// Thanh tải chạy đều: số thật nhảy từng cục theo file, thanh đuổi theo số thật mỗi khung hình
let speed = new Speed(), goal = 0, at = 0, frame = 0, subAt = 0;
function setBar(v: number) { at = v; $('progress-fill').style.transform = `scaleX(${v})`; $('btn-main').style.setProperty('--done', String(v)); }
function glide() {
  frame = 0;
  setBar(goal - at < 0.0005 ? goal : at + (goal - at) * 0.14);
  if (at < goal) frame = requestAnimationFrame(glide);
}
function setProgress(done: number, total: number) {
  const now = performance.now() / 1000;
  if (!done) { speed = new Speed(); cancelAnimationFrame(frame); frame = 0; goal = subAt = 0; setBar(0); }
  goal = total ? done / total : 1;
  frame ||= requestAnimationFrame(glide);
  const v = speed.add(now, done), pct = `${Math.floor(goal * 100)}%`;
  if (done && done < total && now - subAt < 0.25) return;   // chữ đổi 4 lần mỗi giây cho kịp đọc
  subAt = now;
  $('status-text').textContent = `${local ? 'Đang cập nhật' : 'Đang cài game'}… ${pct}`;
  $('status-sub').textContent = [`${fmtSize(done)} / ${fmtSize(total)}`, v && `${fmtSize(v)}/giây`, v && done < total && timeLeft((total - done) / v)].filter(Boolean).join(' · ');
  document.title = `${pct} · Điểm Nóng`;   // thu cửa sổ xuống vẫn theo dõi được
}

/** Tiếng bấm giống hệt sảnh game, to nhỏ theo âm lượng đã đặt trong game. */
const clicks = new UiClick();
const saved = (() => { try { return JSON.parse(localStorage.getItem('diem-nong-settings') ?? '{}') as { volume?: number; map?: string }; } catch { return {}; } })();
const click = (k: ClickKind) => clicks.play(k, saved.volume ?? 0.7);

/** Bảng "Có gì mới": ghi chú của bản mới nhất biết được, bản trên máy chủ và bản trên máy này. */
function renderNews() {
  const el = (tag: string, text: string) => { const e = document.createElement(tag); e.textContent = text; return e; };
  const desc = (m: Manifest) => [m.version, fmtDate(m.date), m.build].filter(Boolean).join(' · ');
  const mine = local?.manifest, notes = playerNotes((remote ?? mine)?.notes);
  $('notes').replaceChildren(...(notes.length ? notes : ['Chưa có ghi chú cho bản này.']).map((n) => el('li', n)));
  $('versions').replaceChildren(el('dt', 'Mới nhất'), el('dd', remote ? desc(remote) : 'Chưa kiểm tra được'), el('dt', 'Máy này'), el('dd', mine ? desc(mine) : 'Chưa cài'));
}
const newsOpen = () => $('news').classList.contains('open');
function openNews(on: boolean) {
  $('news').classList.toggle('open', on);
  $('news').toggleAttribute('inert', !on);
  $('btn-news').setAttribute('aria-expanded', String(on));
}
/** Có bản cập nhật thì tự mở bảng một lần cho người chơi biết sắp có gì; đóng rồi thì thôi. */
let newsShown = '';

/** Địa chỉ ảnh nền: ảnh nhẹ của launcher (scripts/launcher-art.py, ~100 KB). Mất mạng mà chưa từng xem ảnh đó thì lấy ảnh sảnh nằm sẵn trong game đã cài. */
function artUrls(id: string) {
  const path = `assets/lobby/${id}.webp`, light = new URL(`art/${id}.webp`, APP).href;
  return navigator.serviceWorker?.controller && local?.manifest.files.some((f) => f.path === path) ? [light, gameUrl(path)] : [light];
}
/** Chỉ tải ảnh đang xem hoặc đang rê chuột tới, và chỉ giữ {@link KEEP} ảnh gần nhất trong bộ nhớ: launcher nhẹ máy, nhẹ mạng. */
const KEEP = 3, arts = new Map<string, Promise<HTMLImageElement>>();
function loadArt(id: string) {
  let p = arts.get(id);
  if (!p) {
    const img = new Image(), urls = artUrls(id);
    img.alt = '';
    const next = (): Promise<HTMLImageElement> => { img.src = urls.shift()!; return img.decode().then(() => img, (e) => { if (urls.length) return next(); throw e; }); };
    p = next();
    p.catch(() => arts.delete(id));   // lần bấm sau thử lại
  }
  arts.delete(id); arts.set(id, p);   // vừa dùng: đưa xuống cuối hàng
  for (const k of arts.keys()) { if (arts.size <= KEEP) break; arts.delete(k); }
  return p;
}

/** Đổi thẻ đang xem: chữ đổi ngay, ảnh cũ ở lại tới khi ảnh mới tải xong rồi hiện dần đè lên. */
let shown = -1;
const cards: HTMLButtonElement[] = [];
function fade(img: HTMLImageElement) {
  img.classList.remove('on');
  $('art').append(img);
  void img.offsetWidth;
  img.classList.add('on');
}
function show(i: number) {
  if (i === shown) return;
  const first = shown < 0;
  shown = i;
  const s = SHOWS[i], art = $('art'), title = $('show');
  document.documentElement.style.setProperty('--show', s.accent);
  $('show-kicker').textContent = s.kicker; $('show-name').textContent = s.name; $('show-blurb').textContent = s.blurb;
  if (!first) { title.classList.remove('in'); void title.offsetWidth; title.classList.add('in'); }
  cards.forEach((c, k) => { c.classList.toggle('on', k === i); c.setAttribute('aria-pressed', String(k === i)); });
  cards[i].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: first ? 'auto' : 'smooth' });
  if (!first) try { localStorage.setItem('diem-nong-launcher-the', s.id); } catch { /* chế độ riêng tư */ }
  loadArt(s.id).then((img) => {
    if (shown !== i) return;   // đã bấm sang thẻ khác trong lúc tải
    fade(img);
    setTimeout(() => { if (shown === i) for (const e of [...art.children]) if (e !== img) e.remove(); }, 450);
  }).catch(() => { /* mất mạng mà chưa cài: giữ ảnh cũ hoặc nền tối */ });
}

function buildStrip() {
  for (const [group, label] of [['map', 'Đặt lõi'], ['fun', 'Đấu giải trí']] as const) {
    const box = document.createElement('section'), h = document.createElement('h2'), row = document.createElement('div');
    box.className = 'group'; row.className = 'cards'; h.textContent = label;
    SHOWS.forEach((s, i) => {
      if (s.group !== group) return;
      const card = document.createElement('button'), name = document.createElement('span');
      card.className = 'card'; card.style.setProperty('--card', s.accent); name.textContent = s.name;
      card.append(name); row.append(card); cards[i] = card;
      card.addEventListener('click', () => { if (i !== shown) click('tab'); show(i); });
      card.addEventListener('pointerenter', () => { if (phase !== 'downloading') void loadArt(s.id).catch(() => {}); });   // rê chuột tới là tải trước
    });
    box.append(h, row); $('strip').append(box);
  }
  // Dải thẻ dài hơn cửa sổ: lăn chuột để cuộn ngang
  $('strip').addEventListener('wheel', (e) => { $('strip').scrollLeft += e.deltaY + e.deltaX; }, { passive: true });
  let last: string | null = null;
  try { last = localStorage.getItem('diem-nong-launcher-the'); } catch { /* chế độ riêng tư */ }
  show(firstShow(last, saved.map));
}

/** Vừa bấm Thoát game mà trình duyệt không cho tự đóng cửa sổ (main.ts): nhắc người chơi tự đóng. */
const leftGame = location.hash === '#da-thoat';
if (leftGame) history.replaceState(null, '', location.pathname + location.search);

function render(p: Phase, error = '') {
  const was = phase;
  phase = p;
  renderNews();
  const text = $('status-text'), sub = $('status-sub'), bar = $('progress'), fill = $('progress-fill');
  const btn = $('btn-main') as HTMLButtonElement;
  text.classList.remove('err');
  bar.classList.remove('indeterminate');
  bar.classList.toggle('off', p !== 'checking' && p !== 'downloading');
  document.title = 'Điểm Nóng';
  btn.disabled = true;
  btn.textContent = 'CHƠI';
  if (p === 'checking') fill.style.transform = '';
  btn.classList.toggle('loading', p === 'downloading');
  if (was === 'downloading' && p === 'ready') { btn.classList.remove('done'); void btn.offsetWidth; btn.classList.add('done'); click('go'); }   // cài xong: nút sáng lên một lần, kêu một tiếng
  const total = need.reduce((s, f) => s + f.size, 0), fresh = p === 'update-available' && !!local;
  $('btn-news').classList.toggle('dot', fresh);
  if (fresh && !error && newsShown !== remote?.build) { newsShown = remote?.build ?? ''; openNews(true); }
  if (p === 'downloading' || p === 'ready') openNews(false);

  switch (p) {
    case 'checking':
      text.textContent = 'Đang kiểm tra bản mới…';
      sub.textContent = ' ';
      bar.classList.add('indeterminate');
      btn.disabled = !local;
      break;
    case 'update-available':
      if (error) { text.textContent = `Cập nhật bị lỗi: ${error}`; text.classList.add('err'); }
      else text.textContent = local ? 'Có bản mới' : 'Chưa cài game';
      sub.textContent = `Cần tải ${fmtSize(total)}${error ? ', phần đã tải được giữ lại' : local ? '' : '. Cài xong thì mất mạng vẫn chơi được'}.`;
      btn.textContent = local ? 'CẬP NHẬT' : 'CÀI ĐẶT';
      btn.disabled = false;
      break;
    case 'downloading':
      btn.textContent = local ? 'CẬP NHẬT' : 'CÀI ĐẶT';
      setProgress(0, total);
      break;
    case 'ready':
      text.textContent = 'Sẵn sàng';
      sub.textContent = `Đang có bản mới nhất, ngày ${fmtDate(local?.manifest.date) || 'không rõ'}.`;
      btn.disabled = false;
      break;
    case 'offline':
      // Không kiểm tra được bản mới nhưng đã có game trên máy: cứ cho chơi, không báo lỗi
      text.textContent = 'Sẵn sàng';
      sub.textContent = 'Đang mất mạng, chơi bản có sẵn trên máy.';
      btn.disabled = false;
      break;
    case 'error':
      text.textContent = 'Chưa tải được game';
      text.classList.add('err');
      sub.textContent = `${error}. Kiểm tra mạng rồi bấm Thử lại.`;
      btn.textContent = 'THỬ LẠI';
      btn.disabled = false;
      break;
    case 'unsupported':
      text.textContent = 'Trình duyệt này không chạy được launcher';
      text.classList.add('err');
      sub.textContent = 'Hãy mở bằng Chrome hoặc Edge bản mới.';
      break;
  }
  if (leftGame && (p === 'ready' || p === 'offline')) {
    text.textContent = 'Đã thoát game';
    sub.textContent = 'Bấm dấu X ở góc trên để đóng cửa sổ';
  }
}

function mainAction() {
  if (($('btn-main') as HTMLButtonElement).disabled) return;
  click('go');
  if (phase === 'update-available') update();
  else if (phase === 'error') void check();
  else if (phase === 'checking') { wantPlay = true; ($('btn-main') as HTMLButtonElement).disabled = true; $('status-text').textContent = 'Đang vào game…'; }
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
$('btn-news').addEventListener('click', () => { click(newsOpen() ? 'back' : 'pick'); openNews(!newsOpen()); });
// Enter = nút chính, kể cả khi vừa bấm chọn một thẻ; đang đứng ở nút khác thì nút đó tự nhận Enter. Mũi tên trái, phải = đổi thẻ. Esc hoặc bấm ra ngoài = đóng bảng
document.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') {
    if (e.repeat || (e.target instanceof HTMLButtonElement && e.target !== cards[shown])) return;
    e.preventDefault();
    mainAction();
  }
  else if (e.key === 'Escape') openNews(false);
  else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && cards.length) {
    e.preventDefault();
    const i = (shown + (e.key === 'ArrowRight' ? 1 : -1) + SHOWS.length) % SHOWS.length;
    click('tab'); show(i);
    if (cards.includes(document.activeElement as HTMLButtonElement)) cards[i].focus({ preventScroll: true });
  }
});
document.addEventListener('pointerdown', (e) => { if (!(e.target as Element).closest('#news, #btn-news')) openNews(false); });
const back = () => { if (!document.hidden && performance.now() - looked > 30000) void recheck(); };
document.addEventListener('visibilitychange', back);
window.addEventListener('focus', back);
setInterval(back, 300000);

(async () => {
  if (!('serviceWorker' in navigator) || !('caches' in window) || !crypto?.subtle) { buildStrip(); render('unsupported'); return; }
  navigator.serviceWorker.register(new URL('sw.js', APP), { scope: APP.pathname }).catch(() => {});
  local = await readInstalled();
  buildStrip();
  await check();
})();
