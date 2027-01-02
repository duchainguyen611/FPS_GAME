/**
 * Phim ra mắt boss Vượt ải chạy thật trong game có khựng khung nào không (không quay hình nên không bị máy quay làm chậm).
 * Đo thêm: tốc độ đầu boss từng khung lệch bao nhiêu phần so với trung bình quanh đó; cao là dáng đổi từng nấc chậm hơn màn hình. NAC=1: vẽ theo nhịp luật như trước 2027-01-01 để so.
 *   node scripts/vuot-ai-phim-muot.mjs [boss,…]     mỗi boss chiếu một lần đúng như người chơi gặp lần đầu: vào ải, đợi 3 giây, rồi phim
 */
import { chromium } from 'playwright'; import { createServer } from 'vite';
const ALL = ['than', 'thiet_giac', 'ti_snake', 'dau', 'ty_rat', 'suu', 'dan', 'mao', 'ngo', 'mui', 'tuat', 'hac_long_dia_tam'], list = process.argv[2]?.split(',') ?? ALL;
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-quay-${list[0]}` }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--window-position=40,40', '--window-size=1640,1000'] });
const p = await browser.newPage({ viewport: { width: 1600, height: 900 } }); p.setDefaultTimeout(60000); p.on('pageerror', (e) => console.log('LỖI', e.message)); let stale = false; p.on('response', (r) => { if (r.status() === 504) stale = true; });
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'on', music: 'off', ambient: 'on', volume: 0.5, difficulty: 'normal' })), process.env.MUC ?? 'high');
await p.goto(server.resolvedUrls.local[0] + 'play/'); while (!(await p.evaluate(() => !!window.__game).catch(() => false))) { if (stale) { stale = false; await p.waitForTimeout(500); await p.reload(); } await p.waitForTimeout(200); }
await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => { const g = window.__game, m = g.vuc; if (!g.running || !m || !(m.openT > 0.3)) return false; g.paused = false; m.openEnd = 0; return true; }, null, { polling: 50 });
await p.evaluate(() => { const g = window.__game, menu = document.getElementById('pause'); g.input.onLockChange = () => {}; setInterval(() => { g.paused = false; g.input.locked = true; menu.classList.add('hidden'); if (g.audio.ctx.state !== 'running') void g.audio.resume(); }, 50); });
if (process.env.NAC) await p.evaluate(() => { const b = window.__game.vucStage.between, show = b.show.bind(b); b.show = (m, _, d) => show(m, 1, d); });
await p.evaluate(async () => { window.__face = (await import('/src/game/vucDa/talkCam.ts')).faceOf; });
for (const k of list) {
  const n = ALL.indexOf(k) + 1; await p.evaluate(([k, n]) => window.__game.vuc.jump(n, k, 'prep'), [k, n]); await p.waitForTimeout(3000);
  const r = await p.evaluate(async ([k, n]) => {
    const g = window.__game, m = g.vuc, rows = []; m.jump(n, k, 'boss'); let last = performance.now(); const t0 = last;
    await new Promise((d) => { const f = () => { const t = performance.now(); if (m.boss?.state === 'intro') { const v = g.vucStage.visuals.boss, h = v && window.__face(v)?.head, e = h?.matrixWorld.elements; rows.push([t - last, g.vucStage.scene?.t ?? -1, e?.[12] ?? 0, e?.[13] ?? 0, e?.[14] ?? 0]); } last = t; if (t - t0 > 1500 && m.boss?.state !== 'intro' || t - t0 > 25000) d(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
    return rows; }, [k, n]);
  const gap = r.map((v) => v[0]).sort((a, b) => a - b), slow = r.filter((v) => v[0] > 20);
  const sp = r.slice(1).map((v, i) => Math.hypot(v[2] - r[i][2], v[3] - r[i][3], v[4] - r[i][4]) / Math.max(1, v[0]) * 1000), rip = []; sp.forEach((v, i) => { const w = sp.slice(Math.max(0, i - 6), i + 7), a = w.reduce((x, y) => x + y, 0) / w.length; if (a > 1 && a < 40) rip.push(Math.abs(v - a) / a); }); const jag = rip.reduce((x, y) => x + y, 0) / Math.max(1, rip.length);
  console.log(`${k}: ${r.length} khung, giữa ${gap[gap.length >> 1].toFixed(1)} ms, 1% chậm nhất ${gap[Math.floor(gap.length * 0.99)].toFixed(1)} ms, tệ nhất ${gap.at(-1).toFixed(0)} ms; tốc độ đầu boss rung ${(jag * 100).toFixed(0)} % (lúc đi trên 1 m/giây); khung trên 20 ms: ${slow.length} → ${slow.slice(0, 14).map((v) => `${v[1].toFixed(2)}s:${v[0].toFixed(0)}`).join(' ')}`);
}
await browser.close(); await server.close(); process.exit(0);
