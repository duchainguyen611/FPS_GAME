/**
 * Soi hiệu ứng khói, lửa, nổ đúng như người chơi thấy (bộ vẽ thật của game, đồng hồ giả 1/60 giây mỗi bước), từng nấc thời gian.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/fx-look.mjs <tên> [low|medium|high|ultra] [khoi,lua,no,bom,trong,chop,suong] [map]
 * → production/qa/evidence/khoi-lua-no/<tên>_<mức>_<cảnh>.jpg (máy chủ: scripts/shot-server.mjs)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag = 'sau', quality = 'high', which = 'khoi,lua,no,bom', map = 'hue'] = process.argv.slice(2);
const SCENES = {   // d: cách mắt (m); t: các mốc giây sau lúc nổ
  khoi: { d: 9, t: [0.12, 0.4, 1.2, 5, 16.4, 17.4] }, trong: { d: 1.2, t: [0.5, 1.5, 3, 5, 8, 16.6] }, lua: { d: 6, t: [0.1, 0.35, 1.2, 3, 5, 6.7] },
  no: { d: 7, t: [0.017, 0.07, 0.15, 0.3, 0.6, 1.2] }, bom: { d: 20, t: [0.03, 0.12, 0.3, 0.7, 1.6, 4] }, chop: { d: 6, t: [0.017, 0.05, 0.1, 0.2, 0.4, 0.8] },
  suong: { d: 8, t: [0.12, 0.4, 1.2, 5, 11, 11.7] },   // sương của quái Đại Dịch (12 giây)
};
const base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/khoi-lua-no';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ } }
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('console', m.text().slice(0, 600)); });
await page.addInitScript(([quality, map]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', map, quality, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), [quality, map]);
await page.goto(base + 'play/', { timeout: 90000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 40000 });
await page.evaluate(async (map) => {
  const g = window.__game, C = await import('/src/world/collision.ts');
  g.startPractice(map, 0, 'defend'); for (let i = 0; i < 100 && !(g.map?.id === map && g.running); i++) await new Promise((r) => setTimeout(r, 300)); await new Promise((r) => setTimeout(r, 2500));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  window.__step = () => { now += 1000 / 60; g.frame(now); };
  // Chỗ trống: sàn phẳng quanh người chơi, trước mặt thoáng 22 m, hai bên thoáng 5 m
  const p = g.player.pos, ray = (o, d, m) => C.raycastWorld(g.boxes, o, d, m)?.t ?? m;
  let best = null;
  for (let i = 0; i < (map === 'hue' ? 900 : 60); i++) {   // map khác: ở gần điểm xuất phát, khỏi lạc ra ngoài rìa
    const a0 = i * 2.399, r0 = 1.6 * Math.sqrt(i), x = p.x + Math.cos(a0) * r0, z = p.z + Math.sin(a0) * r0, y = C.supportBelow(g.boxes, x, p.y + 1.2, z, 0.2, 5);
    if (!Number.isFinite(y) || Math.abs(y - p.y) > 1.5 || ray({ x, y: y + 0.3, z }, { x: 0, y: 1, z: 0 }, 12) < 12) continue;
    for (let k = 0; k < 16; k++) {
      const yaw = k * Math.PI / 8, d = { x: -Math.sin(yaw), y: 0, z: -Math.cos(yaw) }, s = { x: d.z, y: 0, z: -d.x }, e = { x, y: y + 1, z };
      const f = Math.min(ray(e, d, 26), ray({ x: x + s.x * 2.5, y: y + 1, z: z + s.z * 2.5 }, d, 26), ray({ x: x - s.x * 2.5, y: y + 1, z: z - s.z * 2.5 }, d, 26)), v = Math.min(f, 24) + Math.min(6, ray(e, s, 6)) * 0.3 - r0 * 0.05;
      if (!best || v > best.v) best = { v, x, y, z, yaw, f };
    }
  }
  window.__spot = best;
}, map);
for (const name of which.split(',')) {
  const d = await page.evaluate(async ([name, sc]) => {
    const g = window.__game, b = window.__spot, me = g.player, step = window.__step, V = me.pos.constructor, C = await import('/src/world/collision.ts');
    const hold = () => { me.pos.set(b.x, b.y, b.z); me.vel?.set?.(0, 0, 0); me.yaw = b.yaw; me.pitch = name === 'bom' ? 0.1 : name === 'khoi' ? 0.02 : name === 'trong' ? 0 : -0.1; me.health = 100; };
    g.grenades.clear(); g.effects.clearDecals?.();
    hold(); for (let i = 0; i < 40; i++) { hold(); step(); }
    const at = new V(b.x - Math.sin(b.yaw) * sc.d, b.y + 1, b.z - Math.cos(b.yaw) * sc.d); at.y = C.supportBelow(g.boxes, at.x, at.y, at.z, 0.1, 5); if (!Number.isFinite(at.y)) at.y = b.y;
    at.y += 0.06; const t0 = g.time;
    if (name === 'khoi' || name === 'trong') g.grenades.spawnSmoke(at, t0);
    if (name === 'suong') g.grenades.smokeAt(at, t0, 12, undefined, 3.5);
    if (name === 'lua') { g.grenades.spawnFire(at, me, t0); g.presentDetonate('luuChay', at, false); }
    if (name === 'no') g.presentDetonate('luuNo', at, false);
    if (name === 'chop') g.presentDetonate('luuChop', at, false);
    if (name === 'bom') g.presentExplode(at);
    const W = 960, H = 540, out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * 2; out.height = H * 3;
    sc.t.forEach((t, i) => {
      let n = 0; do { hold(); g.shake = 0; step(); } while (g.time - t0 < t - 1e-3 && n++ < 1500);
      const x = (i % 2) * W, y = Math.floor(i / 2) * H; cx.drawImage(g.renderer.domElement, x, y, W, H); cx.fillStyle = '#000a'; cx.fillRect(x, y, 76, 24); cx.fillStyle = '#fff'; cx.font = 'bold 16px sans-serif'; cx.fillText(t + ' s', x + 8, y + 18);
    });
    return out.toDataURL('image/jpeg', 0.88);
  }, [name, SCENES[name]]);
  writeFileSync(`${dir}/${tag}_${quality}_${name}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
}
console.log(JSON.stringify(await page.evaluate(() => window.__spot)));
await browser.close();
