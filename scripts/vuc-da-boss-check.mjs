/** Soát một boss trong game thật: phim ra mắt, từng pha, lộ điểm yếu, phim gục; đếm lỗi trang và đo nhịp khung: node scripts/vuc-da-boss-check.mjs [than] [ải] */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const kind = process.argv[2] ?? 'than', floor = +(process.argv[3] ?? 1), dir = `production/qa/evidence/boss-${kind}-check`; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda-boss' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 500)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console:', m.text().slice(0, 500)); } });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
const shot = (n) => p.screenshot({ path: `${dir}/${n}.png` }), wait = (f, a) => p.waitForFunction(f, a, { polling: 'raf', timeout: 20000 }).then(() => true, () => { bad++; console.log('HẾT GIỜ', String(f).slice(0, 90)); return false; });
await p.evaluate(([k, f]) => { const g = window.__game, m = g.vuc; g.paused = false; g.input.locked = true; m.jump(f, k, 'boss'); window.__f = []; let l = performance.now(); const go = (n) => { window.__f.push([n - l, g.vuc?.boss?.state ?? '', g.vuc?.boss?.phase ?? -1]); l = n; requestAnimationFrame(go); }; requestAnimationFrame(go);
  setInterval(() => { const m = g.vuc, b = m?.boss, me = g.player; if (!m) return; for (const c of g.chars) m.slot(c).guard = m.time + 9; if (window.__hold !== undefined && b && b.state !== 'dead') b.hp = Math.max(b.hp, b.max * window.__hold); if (b && !m.scene) { me.yaw = Math.atan2(-(b.x - me.pos.x), -(b.z - me.pos.z)); me.pitch = Math.atan2(2, Math.hypot(b.x - me.pos.x, b.z - me.pos.z)); } }, 5); window.__hold = 0.75; }, [kind, floor]);
for (const t of [0.6, 1.5, 2.6, 3.8, 4.8, 6.1]) { await wait((t) => window.__game.vuc.boss.introT >= t, t); await shot(`phim_${t}`); }
await wait(() => window.__game.vuc.boss.state !== 'intro');
for (const ph of [0, 1, 2]) {
  await p.evaluate((ph) => { window.__hold = [0.75, 0.4, 0.1][ph]; const b = window.__game.vuc.boss; if (ph) b.hp = b.max * [0, 0.69, 0.34][ph]; }, ph);
  if (ph) { await p.evaluate(() => { const b = window.__game.vuc.boss; b.hurt(1); }); await wait((ph) => { const b = window.__game.vuc.boss; if (b.phase < ph && b.vulnerable) b.hurt(1); return b.phase === ph; }, ph); await p.waitForTimeout(700); await shot(`doi_pha_${ph + 1}`); }
  await wait(() => ['warn', 'active'].includes(window.__game.vuc.boss.state)); await p.waitForTimeout(500); await shot(`danh_pha_${ph + 1}`);
  await p.evaluate(() => window.__game.vuc.boss.expose()); await p.waitForTimeout(900); await shot(`lo_yeu_pha_${ph + 1}`);
}
await p.evaluate(() => { window.__hold = undefined; window.__game.vuc.boss.hurt(1e9); }); await wait(() => window.__game.vuc.boss?.state === 'dead');
for (const t of [0.6, 1.3, 2.6, 4]) { await wait((t) => { const m = window.__game.vuc; return m.time - m.boss.at >= t; }, t); await shot(`guc_${t}`); }
console.log(JSON.stringify(await p.evaluate(() => { const o = {}; for (const [d, s, f] of window.__f.slice(5)) { const k = `${s}${f + 1}`; (o[k] ??= []).push(d); } return Object.fromEntries(Object.entries(o).filter(([, v]) => v.length > 9).map(([k, v]) => { v.sort((a, b) => a - b); return [k, `tb ${(v.reduce((a, b) => a + b) / v.length).toFixed(1)} max ${v.at(-1).toFixed(0)} ms`]; })); })));
console.log(bad ? `HỎNG ${bad}` : 'KHÔNG LỖI'); await b.close(); await server.close();
