/**
 * Nhìn súng bằng mắt người chơi (góc nhìn thứ nhất), đồng hồ giả nên đúng từng nấc. Mỗi khẩu một hàng 7 ô: rút, cầm, bắn, vừa bắn xong, xem súng, nạp 30 %, nạp 70 %.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-fp-look.mjs <tên ảnh> <attack|defend> <mã súng…>   (máy chủ: scripts/shot-server.mjs)
 * → production/qa/evidence/new-guns/<tên ảnh>.jpg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag, side, ...guns] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/new-guns';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.evaluate(async ([side, n]) => {
  const g = window.__game; g.startPractice('hue', 0, side); const { newWeapon } = await import('/src/game/character.ts');
  await new Promise((r) => setTimeout(r, 800));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  const step = (k = 1) => { for (let i = 0; i < k; i++) { now += 1000 / 60; g.frame(now); } };
  const THREE = await import('/node_modules/.vite/deps/three.js'), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), W = 384, H = 216;
  r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0x747a84);
  const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * 7; out.height = H * n; window.__sheet = out; let row = 0;
  window.__look = (id) => {
    const me = g.player, w = newWeapon(id); let cell = 0;
    const shot = (name) => { g.vmCamera.updateMatrixWorld(true); const eye = g.vmCamera.clone(); eye.aspect = W / H; eye.updateProjectionMatrix(); r.render(g.vmScene, eye);
      const x = cell++ * W, y = row * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000a'; cx.fillRect(x, y, 150, 20); cx.fillStyle = '#fff'; cx.font = 'bold 14px sans-serif'; cx.fillText(`${id} ${name}`, x + 5, y + 15); };
    me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
    step(Math.round(w.def.drawTime * 60 * 0.45)); shot('rút'); step(Math.round(w.def.drawTime * 60) + 40); shot('cầm');
    g.viewmodel.onShot(); me.nextFire = g.time + 60 / w.def.rpm; step(3); shot('bắn'); step(9); shot('sau bắn'); step(100);
    g.viewmodel.inspect(); step(70); shot('xem'); step(260);
    me.weapon.mag = 1; me.startReload(g.time); for (const f of [0.3, 0.7]) { for (let i = 0; i < 900 && me.isReloading(g.time) && 1 - (me.reloadEnd - g.time) / w.def.reloadTime < f; i++) step(); shot(`nạp ${f * 100}%`); }
    row++;
  };
}, [side, guns.length]);
for (const id of guns) await page.evaluate((id) => window.__look(id), id);
writeFileSync(`${dir}/${tag}.jpg`, Buffer.from((await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88))).split(',')[1], 'base64')); console.log(`${dir}/${tag}.jpg`);
await browser.close();
