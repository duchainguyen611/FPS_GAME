/**
 * Ảnh trực thăng của Vượt ải trong trận thật → production/qa/evidence/vuot-ai/thang-day/ :
 *   node scripts/vuot-ai-truc-thang-shot.mjs phim          phim mở màn, dừng ở từng mốc (GIAY=0.6,2.2,… để chọn mốc)
 *   node scripts/vuot-ai-truc-thang-shot.mjs 1,7,11        thang dây lưu game ở các ải: `_toi` (đang bay tới), `_xa`, `_gan`; ải đầu chụp thêm lúc F2 xong đã về sảnh rồi vào lại; SOI=1: chỉ phóng gần người kéo tời
 */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const what = process.argv[2] ?? 'phim', film = what === 'phim', floors = film ? [] : what.split(',').map(Number), dir = 'production/qa/evidence/vuot-ai/thang-day'; mkdirSync(dir, { recursive: true });
const [W, H] = (process.env.CO ?? '1280x720').split('x').map(Number);
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-truc-thang${film ? (process.env.NGUOI ? '-' + process.env.NGUOI : '') : floors[0]}` }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: W, height: H } }); p.setDefaultTimeout(100000); let bad = 0;
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 500)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('LỖI console', m.text().slice(0, 300)); } });
await p.addInitScript((q) => { if (!localStorage.getItem('diem-nong-settings')) localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })); }, process.env.MUC ?? 'high');
await p.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500);
await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc?.phase === 'prep' && !window.__game.hold && !window.__game.rehearsing);
await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; });
const shot = (n) => p.screenshot({ path: `${dir}/${n}.png` });
if (film) {
  const N = +(process.env.NGUOI ?? 0), tag = N ? `phim${N}nguoi` : 'phim';   // NGUOI=1: chơi một mình, không bot
  if (N) await p.evaluate((n) => { const g = window.__game; for (const c of g.chars.splice(n)) g.models.get(c.id).root.visible = false; g.vuc.openEnd = -1; }, N);
  if (N) { await p.waitForFunction(() => !window.__game.vucStage.scene); await p.evaluate(() => window.__game.vuc.begin(true)); }
  const marks = (process.env.GIAY ?? '0.9,2.3,3.4,4.6,5.5,6.6,7.2,8.6').split(',').map(Number);
  await p.evaluate(() => { const g = window.__game; window.__stop = null; const tick = () => { if (window.__stop !== null) g.vuc.openEnd = g.vuc.time + (window.__secs ??= g.vuc.openEnd - g.vuc.time + g.vuc.openT) - window.__stop; requestAnimationFrame(tick); }; tick(); });
  for (const t of marks) { await p.evaluate((t) => { window.__stop = t; }, t); await p.waitForTimeout(700); await shot(`${tag}_${t}`); }
  console.log('người trong trận:', await p.evaluate(() => window.__game.chars.length), 'giây phim', await p.evaluate(() => window.__game.vuc.openT.toFixed(2)));
  await p.evaluate(() => { window.__stop = null; }); await p.waitForFunction(() => !window.__game.vuc.scene); await p.waitForTimeout(500); await shot(`${tag}_xong`);
} else {
  await p.evaluate(() => { window.__at = null; const loop = () => { const g = window.__game, l = g.vuc?.ladder, a = window.__at, me = g.player; if (l && a) { const s = Math.sign(l.x - a.cx) || 1, x = l.x - s * a.r * 0.5, z = l.z + a.r * 0.86; me.pos.set(x, g.vuc.floorAt(x, z), z); me.vel.set(0, 0, 0); me.yaw = Math.atan2(-(l.x - x), -(l.z - z)); me.pitch = a.pitch; } requestAnimationFrame(loop); }; loop(); });
  for (const [i, f] of floors.entries()) {
    await p.evaluate(async (f) => { const g = window.__game, m = g.vuc, K = await import('/src/world/kheVong/layout.ts'); m.jump(f); m.run.seals = f; m.reward(); window.__at = { r: 17, pitch: 0.16, cx: K.room(m.stage).cx }; for (const c of g.chars) if (c !== g.player) { const w = K.toWorld(m.stage, 4 + c.id % 5, 6); c.pos.set(w.x, 0, w.z); c.prevPos.copy(c.pos); } }, f);
    await p.waitForFunction(() => window.__game.vuc.ladder?.t > 3); await shot(`ai${f}_toi`); await p.waitForFunction(() => window.__game.vuc.ladder?.t >= 4.7); await p.evaluate(() => { window.__game.vuc.until += 30; window.__game.vuc.phase = 'hint'; window.__game.vuc.until = window.__game.vuc.time + 0.29; });
    await p.waitForFunction(() => window.__game.vuc.phase === 'gift'); await p.evaluate(() => { const m = window.__game.vuc; for (const s of m.slots.values()) s.pick = 0; }); await p.waitForFunction(() => window.__game.vuc.phase === 'march'); await p.evaluate(() => { window.__game.vucHud?.close?.(); }); await p.waitForTimeout(1200); await shot(`ai${f}_xa`);
    await p.evaluate(() => { window.__at.r = 2.3; window.__at.pitch = 0.1; }); await p.waitForTimeout(700); await shot(`ai${f}_gan`); await p.evaluate(() => { window.__at.pitch = 0.95; }); await p.waitForTimeout(400); await shot(`ai${f}_nhin-len`);
    if (process.env.SOI) {   // SOI=1: phóng gần người kéo tời từ ba chỗ đứng quanh thang rồi thôi (không thử F2)
      await p.evaluate(() => { const g = window.__game, c = g.camera; Object.defineProperty(c, 'fov', { get: () => window.__fov, set() { /* giữ góc phóng gần */ } }); window.__at.r = 0; const v = c.position.clone(), look = () => { const o = g.scene.getObjectByName('vucda-nguoi-keo-toi'), l = g.vuc.ladder, a = window.__at, me = g.player; if (o && l) { o.getWorldPosition(v); const s = Math.sign(l.x - a.cx) || 1, x = l.x - s * a.dx, z = l.z + a.dz; me.pos.set(x, g.vuc.floorAt(x, z), z); const w = o.localToWorld(v.set(1.05, 0.35, -0.5)), dx = w.x - x, dz = w.z - z; me.yaw = Math.atan2(-dx, -dz); me.pitch = Math.atan2(w.y - me.pos.y - 1.65, Math.hypot(dx, dz)); c.updateProjectionMatrix(); } requestAnimationFrame(look); }; window.__fov = 12; window.__at.dx = 9; window.__at.dz = 5; look(); });
      for (const [n, dx, dz, fov] of [['cheo', 9, 5, 12], ['thang', 12, 0, 12], ['gan', 4, 3, 14]]) { await p.evaluate(([dx, dz, fov]) => { Object.assign(window.__at, { dx, dz }); window.__fov = fov; }, [dx, dz, fov]); await p.waitForTimeout(500); await shot(`ai${f}_nguoi_${n}`); }
      break;
    }
    if (!i) {
      await p.keyboard.press('F2'); await p.waitForFunction(() => !window.__game.running); await p.waitForTimeout(1500); await shot('ve-sanh');
      console.log('bản lưu:', await p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes('vuot-ai')).length), 'ô tiếp tục hiện:', await p.evaluate(() => !document.getElementById('vd-saves').classList.contains('hidden')), 'bảng kết quả ẩn:', await p.evaluate(() => document.getElementById('end').classList.contains('hidden')));
      await p.click('#vd-continue'); await p.waitForFunction(() => window.__game.running && window.__game.vuc?.floor >= 1 && !window.__game.hold && !window.__game.rehearsing); await p.evaluate(() => { const g = window.__game; g.paused = false; g.input.locked = true; }); await p.waitForTimeout(1500); await shot('vao-lai');
      console.log('vào lại:', await p.evaluate(() => { const m = window.__game.vuc; return JSON.stringify({ ai: m.floor, pha: m.phase, phim: m.openT }); }));
      await p.waitForFunction(() => window.__game.vuc.thaw <= 0);
    }
  }
}
console.log('XONG, lỗi', bad); await b.close(); await server.close(); process.exit(0);
