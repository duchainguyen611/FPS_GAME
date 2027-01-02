/**
 * Soi động tác nạp của súng đôi (fpReloadDual.ts) đúng như mắt người chơi thấy, từng nấc theo thứ tự thời gian, đồng hồ giả.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/dual-reload-look.mjs <tên> <attack|defend> [các nấc 0..1] [mã súng…]
 * → production/qa/evidence/dual-reload/<tên>_<phe>_<mã súng>.jpg (máy chủ: scripts/shot-server.mjs). XEM=1: soi động tác xem súng thay cho nạp
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag = 'sau', side = 'defend', marks = '', ...list] = process.argv.slice(2), guns = list.length ? list : ['dual_berettas', 'kriss_dual'];
const at = marks.includes(',') ? marks.split(',').map(Number) : [0, 0.05, 0.1, 0.14, 0.24, 0.31, 0.36, 0.41, 0.435, 0.46, 0.52, 0.6, 0.69, 0.73, 0.77, 0.81, 0.85, 0.92, 0.96, 1];
const base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/dual-reload';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ } }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 90000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 90000 });
for (const id of guns) {
  const d = await page.evaluate(async ([id, side, at, look]) => {
    const g = window.__game, { newWeapon } = await import('/src/game/character.ts'), THREE = await import('/node_modules/.vite/deps/three.js');
    if (!window.__step) {
      g.startPractice('hue', 0, side); await new Promise((r) => setTimeout(r, 800));
      let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
      await new Promise((r) => setTimeout(r, 100));
      window.__step = () => { now += 1000 / 60; g.frame(now); };
      window.__r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
    }
    const step = window.__step, W = 480, H = 270, C = 4, r = window.__r; r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.7; r.setClearColor(0x8f98a5);
    const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * C; out.height = H * Math.ceil(at.length / C);
    const me = g.player, w = newWeapon(id); me.slots[w.def.slot] = w; me.current = 'knife'; me.switchTo(w.def.slot, g.time);
    for (let i = 0; i < w.def.drawTime * 60 + 50; i++) step();
    let t0 = g.time; if (look) g.viewmodel.inspect(); else { me.weapon.mag = 1; me.startReload(g.time); }
    at.forEach((u, i) => {
      if (look) while (g.time - t0 < u * 2.6 - 1e-3) step();   // INSPECT_TIME
      while (me.isReloading(g.time) && 1 - (me.reloadEnd - g.time) / w.def.reloadTime < u) step();
      if (u >= 1) for (let k = 0; k < 12; k++) step();
      g.vmCamera.updateMatrixWorld(true); const eye = g.vmCamera.clone(); eye.aspect = W / H; eye.updateProjectionMatrix(); r.render(g.vmScene, eye);
      const x = (i % C) * W, y = Math.floor(i / C) * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000a'; cx.fillRect(x, y, 60, 20); cx.fillStyle = '#fff'; cx.font = 'bold 14px sans-serif'; cx.fillText(u, x + 6, y + 15);
    });
    for (let i = 0; i < 60; i++) step();
    return out.toDataURL('image/jpeg', 0.85);
  }, [id, side, at, !!process.env.XEM]);
  writeFileSync(`${dir}/${tag}${process.env.XEM ? '_xem' : ''}_${side}_${id}.jpg`, Buffer.from(d.split(',')[1], 'base64'));
}
await browser.close();
