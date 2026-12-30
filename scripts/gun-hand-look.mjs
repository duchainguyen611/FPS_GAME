/**
 * Soi tay và súng lúc nạp ở góc nhìn thứ nhất, đồng hồ giả nên đúng từng nấc: mỗi nấc 3 ô = mắt người chơi, bên trái súng, dưới lên.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-hand-look.mjs <tên> <attack|defend> <các nấc, vd 0.05,0.1,0.3> <mã súng…>
 * Thêm --ban: nấc là số giây sau phát bắn (súng kéo khóa từng phát), ô giữa nhìn từ bên phải súng.
 * → production/qa/evidence/new-guns/<tên>_<mã súng>.jpg. Máy chủ: scripts/shot-server.mjs
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const fire = process.argv.includes('--ban'), [tag, side, marks, ...guns] = process.argv.slice(2).filter((a) => a !== '--ban'), base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/new-guns';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.evaluate(async (side) => {
  const g = window.__game; g.startPractice('hue', 0, side); window.__newWeapon = (await import('/src/game/character.ts')).newWeapon;
  await new Promise((r) => setTimeout(r, 800));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  const step = () => { now += 1000 / 60; g.frame(now); };
  const THREE = await import('/node_modules/.vite/deps/three.js'), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), W = 420, H = 300;
  r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.toneMapping = THREE.ACESFilmicToneMapping; r.setClearColor(0x747a84);
  const cam = new THREE.PerspectiveCamera(42, W / H, 0.01, 20), out = document.createElement('canvas'), cx = out.getContext('2d');
  window.__look = (id, marks, fire) => {
    const me = g.player, w = window.__newWeapon(id); me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
    for (let i = 0; i < w.def.drawTime * 60 + 46; i++) step();
    out.width = W * 6; out.height = H * Math.ceil(marks.length / 2); let cell = 0;
    const shot = (name) => { const gun = g.viewmodel.guns.get(id).glb.gun; gun.updateWorldMatrix(true, true); g.vmCamera.updateMatrixWorld(true);
      const at = (x, y, z) => gun.localToWorld(new THREE.Vector3(x, y, z)), up = new THREE.Vector3(0, 1, 0).transformDirection(gun.matrixWorld);
      const vc = g.vmCamera, eye = vc.clone(); eye.aspect = W / H; eye.updateProjectionMatrix();
      const cams = [eye, ...[[fire ? -0.62 : 0.62, 0.06, 0.2], fire ? [-0.3, 0.55, -0.1] : [0.3, -0.5, 0.36]].map((p) => { const c = cam.clone(); c.position.copy(at(...p)); c.up.copy(up); c.lookAt(at(0, 0, 0.14)); c.updateMatrixWorld(); return c; })];
      cams.forEach((c, i) => { r.render(g.vmScene, c); cx.drawImage(r.domElement, (cell % 2) * W * 3 + i * W, Math.floor(cell / 2) * H); });
      cx.fillStyle = '#000a'; cx.fillRect((cell % 2) * W * 3, Math.floor(cell / 2) * H, 170, 24); cx.fillStyle = '#fff'; cx.font = 'bold 16px sans-serif'; cx.fillText(name, (cell % 2) * W * 3 + 6, Math.floor(cell / 2) * H + 17); cell++; };
    if (marks[0] === 0) { shot(`${id} cầm`); marks = marks.slice(1); }
    if (fire) { g.viewmodel.onShot(); me.nextFire = g.time + 60 / w.def.rpm; const t0 = g.time; for (const f of marks) { while (g.time - t0 < f) step(); shot(`${id} bắn ${f}s`); } return out.toDataURL('image/jpeg', 0.86); }
    me.weapon.mag = 1; me.startReload(g.time);
    for (const f of marks) { while (me.isReloading(g.time) && 1 - (me.reloadEnd - g.time) / w.def.reloadTime < f) step(); shot(`${id} nạp ${f}`); }
    for (let i = 0; i < 600 && me.isReloading(g.time); i++) step(); for (let i = 0; i < 20; i++) step();
    return out.toDataURL('image/jpeg', 0.86);
  };
}, side);
for (const id of guns) { const d = await page.evaluate(([id, m, f]) => window.__look(id, m, f), [id, marks.split(',').map(Number), fire]); writeFileSync(`${dir}/${tag}_${id}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(`${dir}/${tag}_${id}.jpg`); }
await browser.close();
