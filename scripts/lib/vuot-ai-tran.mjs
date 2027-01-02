/**
 * Mở game thật, vào một trận Vượt ải và giữ được đồng hồ của trang, cho các công cụ soi phim (vuot-ai-quay-phim, vuot-ai-phim-vuong).
 * Trong trang: `__clock.hold()` giữ giờ, `__clock.step(ms)` cho game chạy đúng chừng đó, `__clock.free()` thả ra; `__ear.fake()` cho đồng hồ tiếng đi theo để miệng boss vẫn khớp; `__tape` là tiếng game khi `__on` bật.
 */
import { chromium } from 'playwright'; import { createServer } from 'vite';
/** Thứ tự ải. */ export const BOSSES = ['than', 'thiet_giac', 'ti_snake', 'dau', 'ty_rat', 'suu', 'dan', 'mao', 'ngo', 'mui', 'tuat', 'hac_long_dia_tam'];
/** `server`, `browser`: dùng chung cho nhiều trang (vuot-ai-xuong.mjs); bỏ trống thì tự mở. */
export async function openMatch({ tag, width = 1280, height = 720, step = () => {}, plugins = [], server, browser }) {
if (!server) { server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'silent', cacheDir: `node_modules/.vite-quay-${tag}`, plugins }); await server.listen(); }
browser ??= await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding'] });
const p = await browser.newPage({ viewport: { width, height } }); p.setDefaultTimeout(150000); const faults = []; p.on('pageerror', (e) => { if (faults.length > 40 || faults.includes(e.message)) return; /* lỗi lặp mỗi khung chỉ kể một lần */ faults.push(e.message); console.log('LỖI', e.stack?.slice(0, 300)); });
let stale = false; p.on('response', (r) => { if (r.status() === 504) stale = true; else if (r.status() >= 400) console.log('không tải được', r.status(), r.url().slice(-90)); });
await p.addInitScript(() => {
  localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'on', music: 'off', ambient: 'off' /* tiếng xe, còi, chim của map lẫn vào phim là tạp âm */, volume: 0.8, difficulty: 'normal' }));
  // Đồng hồ giữ được: lúc giữ, giờ của trang và các lần vẽ chỉ đi khi gọi step
  const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); let held = null, queue = [], seen = new Map();
  performance.now = () => held ?? now(); window.requestAnimationFrame = (f) => (held === null ? raf(f) : queue.push(f));
  // Hẹn giờ đặt trong lúc giữ cũng chờ theo giờ của trang: phụ đề tắt đúng lúc dù dựng phim chậm
  const later = window.setTimeout.bind(window), drop = window.clearTimeout.bind(window); let wait = [], no = -1;
  window.setTimeout = (f, ms = 0, ...a) => { if (held === null || typeof f !== 'function') return later(f, ms, ...a); wait.push({ no, at: held + ms, f: () => f(...a) }); return no--; };
  window.clearTimeout = (n) => { if (n < 0) wait = wait.filter((v) => v.no !== n); else drop(n); };
  window.__clock = { now: () => held ?? now(), /** Chờ theo giờ thật dù đang giữ. */ rest: (ms) => new Promise((d) => later(d, ms)), hold() { held = now(); seen = new Map(); }, free() { const t = held ?? now(); for (const v of wait) later(v.f, Math.max(0, v.at - t)); wait = []; held = null; const l = queue; queue = []; for (const f of l) raf(f); for (const a of seen.keys()) a.play(); },
    step(ms) { held += ms; const due = wait.filter((v) => v.at <= held); wait = wait.filter((v) => v.at > held); for (const v of due) v.f(); for (const a of document.getAnimations()) { if (!seen.has(a)) { a.pause(); seen.set(a, a.currentTime ?? 0); } else seen.set(a, seen.get(a) + ms); const end = a.effect?.getComputedTiming().endTime ?? Infinity, t = seen.get(a); if (t >= end) a.finish(); else a.currentTime = t; } const l = queue; queue = []; for (const f of l) f(held); } };
});
await p.goto(server.resolvedUrls.local[0] + 'play/'); for (const t = Date.now(); !(await p.evaluate(() => !!window.__game).catch(() => false));) { if (stale) { stale = false; await p.waitForTimeout(500); await p.reload(); } if (Date.now() - t > 120000) throw new Error('một phút mà chưa mở được trang'); await p.waitForTimeout(200); }   // gặp thư viện mới thì Vite gói lại, trả 504 và đòi tải lại trang
await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => { const g = window.__game, m = g.vuc; if (!g.running || !m || !(m.openT > 0.3)) return false; g.paused = false; m.openEnd = 0; return true; }, null, { polling: 50 }); step('vào trận');
await p.evaluate(async () => {
  const g = window.__game, a = g.audio, menu = document.getElementById('pause'); g.input.onLockChange = () => {}; setInterval(() => { g.paused = false; g.input.locked = true; menu.classList.add('hidden'); if (a.ctx.state !== 'running') void a.resume(); }, 50);
  g.load.step = () => null;   // máy bận thì game tự hạ độ nét: lúc dựng phim thì không
  window.__E = await import('/src/game/vucDa/entrance.ts');
  await a.ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([`registerProcessor('thu', class extends AudioWorkletProcessor { process([i]) { if (i.length) this.port.postMessage([currentTime, i[0].slice(), (i[1] ?? i[0]).slice()]); return true; } });`], { type: 'text/javascript' })));
  const ear = new AudioWorkletNode(a.ctx, 'thu', { numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' }); a.master.connect(ear); window.__tape = []; ear.port.onmessage = (e) => { if (window.__on) window.__tape.push(e.data); };
  const real = Object.getOwnPropertyDescriptor(BaseAudioContext.prototype, 'currentTime').get; let fake = null; window.__ear = { fake() { fake = [real.call(a.ctx), window.__clock.now()]; }, free() { fake = null; } };
  Object.defineProperty(a.ctx, 'currentTime', { get() { return fake ? fake[0] + (window.__clock.now() - fake[1]) / 1000 : real.call(this); } });
});
return { p, server, browser, faults };
}
/** Sang sân của boss `k` và chờ cả đội tới nơi: máy bận thì sân chưa đổi kịp, boss sẽ dựng nhầm chỗ. */
export async function goTo(p, k) {
  await p.evaluate(([k, n]) => window.__game.vuc.jump(n, k, 'prep'), [k, BOSSES.indexOf(k) + 1]); await p.waitForTimeout(600);
  await p.evaluate(async (k) => { const { YARDS } = await import('/src/game/vucDa/run.ts'), g = window.__game; for (let n = 0, t = Date.now(); n < 12 && Date.now() - t < 20000;) { await new Promise((d) => requestAnimationFrame(d)); n = g.vuc.stage === YARDS[k].boss ? n + 1 : 0; } }, k);
}
