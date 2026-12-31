/**
 * Soi hoạt ảnh tháo / lắp ống giảm thanh từng nấc (muffleSwap.ts). Mỗi khẩu một hàng 10 ô theo đúng thứ tự thời gian.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/muffle-look.mjs <1|3> <thao|lap> <attack|defend> [mã súng…]   (máy chủ: scripts/shot-server.mjs)
 *   ZOOM=trái,trên,cỡ (0..1): chỉ xem một phần màn hình góc nhìn thứ nhất; AT=0.1,0.2,…: 10 thời điểm muốn xem
 *   1 = góc nhìn thứ nhất, 3 = góc nhìn thứ ba (hai hàng mỗi khẩu: chếch trước bên trái, nhìn từ phải)
 * → production/qa/evidence/muffle/<1|3>_<thao|lap>_<phe>.jpg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [eye = '1', way = 'thao', side = 'defend', ...list] = process.argv.slice(2), guns = list.length ? list : ['usp_s', 'm4a1s'];
const base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/muffle';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt tiếp theo */ } }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
const AT = process.env.AT ? process.env.AT.split(',').map(Number) : [0.08, 0.17, 0.24, 0.33, 0.44, 0.62, 0.71, 0.78, 0.84, 0.93];
if (eye === '1') {
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
  await page.goto(base + 'play/', { timeout: 170000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 170000 });
  await page.evaluate(async ([side, n, zoom]) => {
    const g = window.__game; g.startPractice('hue', 0, side); const { newWeapon } = await import('/src/game/character.ts');
    await new Promise((r) => setTimeout(r, 800));
    let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
    await new Promise((r) => setTimeout(r, 100));
    const step = () => { now += 1000 / 60; g.frame(now); };
    const THREE = await import('/node_modules/.vite/deps/three.js'), r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }), W = 384, H = 216, C = 5;
    r.setSize(W, H, false); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.6; r.setClearColor(0x9098a4);
    const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * C; out.height = H * 2 * n; window.__sheet = out; let cell = 0;
    window.__look = (id, on, at) => {
      const me = g.player, w = newWeapon(id); w.suppressorOff = on; me.slots[w.def.slot] = w; me.current = 'knife'; me.switchTo(w.def.slot, g.time);
      for (let i = 0; i < w.def.drawTime * 60 + 40; i++) step();
      if (!me.startMuffle(g.time)) throw new Error('không bắt đầu được');
      const m = me.muffle;
      for (const p of at) {
        while (me.muffle && (g.time - m.start) / (m.end - m.start) < p) step();
        g.vmCamera.updateMatrixWorld(true); const eye = g.vmCamera.clone(); eye.aspect = W / H; if (zoom) eye.setViewOffset(W, H, W * zoom[0], H * zoom[1], W * zoom[2], H * zoom[2]); eye.updateProjectionMatrix(); r.render(g.vmScene, eye);
        const x = (cell % C) * W, y = Math.floor(cell / C) * H; cell++; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000a'; cx.fillRect(x, y, 130, 20); cx.fillStyle = '#fff'; cx.font = 'bold 14px sans-serif'; cx.fillText(`${id} ${Math.round(p * 100)}%`, x + 5, y + 15);
      }
      for (let i = 0; i < 40; i++) step();
      return [me.muffle, !!w.suppressorOff, me.canFire(g.time)];
    };
  }, [side, guns.length, process.env.ZOOM ? process.env.ZOOM.split(',').map(Number) : null]);
} else {
  await page.route('**/play/tp.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
  await page.route('**/*.glb*', (r) => (/\/assets\/(weapons|characters)\//.test(r.request().url()) ? r.continue() : r.abort()));
  await page.goto(base + 'play/tp.html', { timeout: 60000 });
  await page.evaluate(async ([side, n]) => {
    const { loadAssets } = await import('/src/game/assets.ts'), { newWeapon, Character } = await import('/src/game/character.ts'), { GlbCharacterModel } = await import('/src/game/glbCharacter.ts');
    await Promise.race([loadAssets().catch((e) => console.log(e)), new Promise((r) => setTimeout(r, 40000))]);
    const THREE = await import('/node_modules/.vite/deps/three.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), W = 260, H = 340, C = 10;
    const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.setClearColor(0x9aa0a8);
    const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * C; out.height = H * 2 * n; window.__sheet = out; let row = 0;
    const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-2, 4, -3); scene.add(sun);
    const c = new Character('soi', 'A', false, 3); c.side = side; c.slots.knife = newWeapon('dao'); c.pos.set(0, 0, 0); c.prevPos.copy(c.pos); c.yaw = 0; c.onGround = true;
    const M = new GlbCharacterModel(c.id); scene.add(M.root);
    let now = 100; const cam = new THREE.PerspectiveCamera(26, W / H, 0.02, 20);
    const draw = (pos, at) => { cam.position.copy(pos); cam.lookAt(at); cam.updateMatrixWorld(); r.render(scene, cam); };
    // Nhân vật nhìn về −Z, bên trái người là −X
    const VIEW = [[V(-1.9, 1.75, -2.6), V(-0.05, 1.2, -0.15)], [V(2.9, 1.5, -1.1), V(0, 1.2, -0.2)]];
    const step = () => { now += 1 / 60; c.tickMuffle(now); M.update(c, 1, 1 / 60, now); draw(...VIEW[0]); };
    window.__look = (id, on, at) => {
      const w = newWeapon(id); w.suppressorOff = on; c.slots[w.def.slot] = w; c.current = w.def.slot; c.drawEnd = c.nextFire = 0;
      for (let i = 0; i < 40; i++) step();
      if (!c.startMuffle(now)) throw new Error('không bắt đầu được');
      const m = c.muffle;
      at.forEach((p, k) => {
        while (c.muffle && (now - m.start) / (m.end - m.start) < p) step();
        VIEW.forEach((v, j) => { draw(...v); const x = k * W, y = (row + j) * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000a'; cx.fillRect(x, y, 120, 20); cx.fillStyle = '#fff'; cx.font = 'bold 14px sans-serif'; cx.fillText(`${id} ${Math.round(p * 100)}%`, x + 5, y + 15); });
      });
      for (let i = 0; i < 40; i++) step();
      row += 2;
      return [c.muffle, !!w.suppressorOff, c.canFire(now)];
    };
  }, [side, guns.length]);
}
for (const id of guns) console.log(id, 'còn dở / đã tháo / bắn được:', JSON.stringify(await page.evaluate(([id, on, at]) => window.__look(id, on, at), [id, way === 'lap', AT])));
const file = `${dir}/${eye}_${way}_${side}${process.env.ZOOM ? '_gan' : ''}${process.env.TAG ?? ''}.jpg`;
writeFileSync(file, Buffer.from((await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88))).split(',')[1], 'base64')); console.log(file);
await browser.close();
