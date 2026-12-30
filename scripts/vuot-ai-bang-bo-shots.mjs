/**
 * Ảnh động tác tự băng bó (phím G) của Vượt ải → production/qa/evidence/vuot-ai-bang-bo/ :
 *   node scripts/vuot-ai-bang-bo-shots.mjs [fp,ngoai,mau]
 * fp: 6 thời điểm góc nhìn thứ nhất cho hai bộ tay, một ảnh còn nguyên HUD, một lần bị ngắt giữa chừng; ngoai: đồng đội nhìn từ trước,
 * từ hai bên; mau: đọc điểm ảnh của băng (mặt được chiếu) ở sân đang đứng và sân tối nhất để chắc là trắng, không ngả vàng.
 * Dùng đúng trạng thái `heal` của luật, chỉ ghim đồng hồ để chụp từng thời điểm.
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const what = (process.argv[2] ?? 'fp,ngoai,mau').split(','), dir = 'production/qa/evidence/vuot-ai-bang-bo'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-bang-bo' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(240000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 500)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
const run = (f, a) => p.evaluate(f, a), pct = (f) => String(Math.round(f * 100)).padStart(2, '0'), shot = (n) => p.screenshot({ path: `${dir}/${n}.png` });
const FP = [0.2, 0.32, 0.44, 0.56, 0.76, 0.82], SIDES = [['canh_sat', 'defend'], ['khung_bo', 'attack']];
/** Sang sân của ải `n`, dừng ở lúc chuẩn bị. */
const yard = (n) => run(async (n) => { const g = window.__game; window.__pin = null; g.vuc.jump(n); g.vuc.setPhase('prep', 9999); await new Promise((r) => setTimeout(r, 1200)); }, n);
await run(async () => {
  const g = window.__game; g.paused = false; g.input.locked = true; window.__pin = null; window.__T = (await import('/src/game/vucDa/config.ts')).RULES.medkit.time;
  const loop = () => { try { window.__pin?.(g); } catch (e) { console.error(e); } requestAnimationFrame(loop); }; loop();
});
await yard(1);
const hud = (on) => run((on) => { document.getElementById('bb-css')?.remove(); if (on) return; const c = document.createElement('style'); c.id = 'bb-css'; c.textContent = 'body *:not(canvas):not(:has(canvas)), #radar, .radar { visibility: hidden !important }'; document.head.append(c); }, on);
/** Ghim người chơi ở tiến độ `f`. */
const me = async (f, side = 'defend') => { await run(([f, side]) => { const g = window.__game, q = g.player; q.side = side; q.pitch = 0; window.__pin = (g) => { const s = g.vuc.slot(q); s.kits = 2; q.health = 40; s.heal = { until: g.time + window.__T * (1 - f) }; g.viewmodel.bandageClock.end = -1; g.viewmodel.vt = g.time; }; }, [f, side]); await p.waitForTimeout(250); };
/** Ghim một đồng đội đứng trước mặt, xoay `turn` rad. */
const mate = async (f, turn, side = 'defend') => { await run(([f, turn, side]) => {
  const g = window.__game, P = g.player, c = window.__mate ??= g.chars.find((c) => c !== P); window.__at ??= [P.pos.x, P.pos.y, P.pos.z, P.yaw]; g.vuc.slot(P).heal = null; P.side = 'defend'; c.side = side; g.viewmodel.root.scale.setScalar(1e-4);
  window.__pin = (g) => { const [x, y, z, yaw] = window.__at; P.pos.set(x, y, z); P.vel.set(0, 0, 0); P.yaw = yaw; P.pitch = -0.3; c.pos.set(x - Math.sin(yaw) * 1.25, y, z - Math.cos(yaw) * 1.25); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.pitch = 0; c.yaw = yaw + Math.PI + turn;
    const s = g.vuc.slot(c); s.kits = 2; c.health = 60; s.heal = { until: g.time + window.__T * (1 - f) }; const m = g.models.get(c.id); if (m.bandageClock) m.bandageClock.end = -1; };
}, [f, turn, side]); await p.waitForTimeout(300); };

if (what.includes('fp')) {
  for (const [name, side] of SIDES) { await hud(false); for (const f of FP) { await me(f, side); await shot(`fp_${name}_${pct(f)}`); } }
  await hud(true); await me(0.5); await shot('fp_co_hud'); await hud(false);
  await run(() => { window.__pin = null; window.__game.vuc.slot(window.__game.player).heal = null; }); await p.waitForTimeout(90); await shot('fp_ngat_90ms'); await p.waitForTimeout(700); await shot('fp_ngat_xong');
}
if (what.includes('mau')) {
  // So hai ảnh có / không có băng ngay trong trang để lấy đúng các điểm ảnh của băng
  const read = async (get) => { const im = []; for (const on of [true, false]) { await run(([get, on]) => { const m = (0, eval)(get)(window.__game); m.visible = on; }, [get, on]); await p.waitForTimeout(150); im.push((await p.screenshot()).toString('base64')); } await run((get) => { (0, eval)(get)(window.__game).visible = true; }, get);
    return run(async (im) => { const px = await Promise.all(im.map(async (d) => { const i = new Image(); i.src = 'data:image/png;base64,' + d; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; const x = c.getContext('2d'); x.drawImage(i, 0, 0); return x.getImageData(0, 0, i.width, i.height).data; }));
      const l = []; for (let i = 0; i < px[0].length; i += 4) if (Math.abs(px[0][i] - px[1][i]) + Math.abs(px[0][i + 1] - px[1][i + 1]) + Math.abs(px[0][i + 2] - px[1][i + 2]) > 90) l.push([px[0][i], px[0][i + 1], px[0][i + 2]]);
      l.sort((a, b) => a[0] + a[1] + a[2] - b[0] - b[1] - b[2]); return { n: l.length, tối: l[Math.floor(l.length * 0.2)], giữa: l[Math.floor(l.length * 0.6)], sáng: l[Math.floor(l.length * 0.8)], 'sáng nhất': l[Math.floor(l.length * 0.98)] }; }, im); };
  await hud(false);
  for (const n of [1, 5, 11]) { await yard(n); for (const [name, side] of SIDES) { await me(0.76, side); console.log(`ải ${n} · tay mình ${name}`, JSON.stringify(await read('(g) => g.viewmodel.bandage.rig.wrap.material'))); } await me(0.76); await shot(`fp_ai_${n}`); }
  await yard(1);
}
if (what.includes('ngoai')) {
  await hud(false);
  for (const [name, side] of SIDES) for (const [v, turn] of [['truoc', 0], ['ben_phai', 1.2], ['ben_trai', -1.2]]) for (const f of name === 'canh_sat' ? [0.32, 0.45, 0.6, 0.8] : [0.32, 0.8]) { await mate(f, turn, side); await shot(`ngoai_${name}_${v}_${pct(f)}`); }
}
console.log(bad ? `HỎNG ${bad}` : 'XONG'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
