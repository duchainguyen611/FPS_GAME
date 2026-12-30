/** Chụp số lá chắn trên màn hình ở Vượt ải và dò chỗ đè nhau: node scripts/vuc-da-shield-shot.mjs */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/vuc-da-suc-manh'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'vucda'}` }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2000); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
await p.evaluate(() => { const g = window.__game, m = g.vuc; m.jump(5); m.setPhase('prep', 1e6); m.slot(g.player).took = ['med_beacon', 'hunter', 'cat_bell', 'bull_horn']; setInterval(() => { g.paused = false; g.input.locked = true; }, 30); });
/** Đặt lại đúng `n` điểm lá chắn cho người chơi (và một đồng đội) rồi đợi giao diện vẽ lại. */
const guard = async (n) => { await p.evaluate((n) => { const g = window.__game, m = g.vuc, mate = m.up().find((c) => c !== g.player); for (const [c, v] of [[g.player, n], [mate, n ? 60 : 0]]) { const s = m.slot(c); s.shield = { hp: 0, until: 0 }; if (v) m.gifts.shield(s, 'ward', v, 1e5); } }, n); await p.waitForTimeout(450); };
for (const [W, H] of [[1280, 720], [1920, 1080]]) {
  await p.setViewportSize({ width: W, height: H }); await p.waitForTimeout(500);
  await guard(0); ok(await p.evaluate(() => !document.querySelector('.vital.sh') || getComputedStyle(document.querySelector('.vital.sh')).display === 'none' || getComputedStyle(document.querySelector('.vital.sh')).visibility === 'hidden'), `${W}: không có lá chắn thì không hiện ô`); await p.screenshot({ path: `${dir}/khong_la_chan_${W}x${H}.png` });
  await guard(285); await p.screenshot({ path: `${dir}/la_chan_${W}x${H}.png` });
  const r = await p.evaluate(() => { const R = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top, q.right, q.bottom]; }, s = document.querySelector('.vital.sh'), a = R(s), out = { a: a.map(Math.round), text: s.textContent.trim(), hit: [] };
    const vis = (e) => { const c = getComputedStyle(e), q = e.getBoundingClientRect(); return c.visibility !== 'hidden' && c.display !== 'none' && q.width > 1 && q.height > 1; };
    for (const sel of ['.vd-skills > div', '.vd-bag', '#vitals .vital:not(.sh)', '#emblem', '#ammo', '#weaponbox', '#hudbar .line', '.vd-team', '#radar', '#minimap']) for (const e of document.querySelectorAll(sel)) if (vis(e)) { const c = R(e); if (a[0] < c[2] - 0.5 && a[2] > c[0] + 0.5 && a[1] < c[3] - 0.5 && a[3] > c[1] + 0.5) out.hit.push(sel); } return out; });
  ok(/285/.test(r.text), `${W}: hiện đúng số 285 (${r.text})`); ok(!r.hit.length, `${W}: không đè lên thứ khác ${r.hit}`); console.log(r.a.join(' '));
}
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
