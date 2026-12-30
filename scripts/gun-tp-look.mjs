/**
 * Soi súng trên tay nhân vật ở góc nhìn thứ ba: tay phải ở báng, tay trái ở ốp, băng đạn, tì vai, lúc cầm / bắn / nạp đạn.
 * Mỗi khẩu một hàng 8 ô: cầm nhìn từ phải, từ trái, chếch trước, cận tay phải, cận tay trái, đang bắn, nạp đạn 35%, nạp đạn 65%.
 * Số đo (mm): khe = quãng gần nhất từ lòng bàn tay tới súng; lún = điểm bàn tay sâu nhất trong thân súng (số điểm); lòi = cuối
 * báng thò ra sau lưng (âm = còn nằm trong người); dời = súng dời ngang / đứng / dọc nòng để báng kẹp dưới nách (tpSeat.ts).
 * BACK=1: ô chếch trước đổi thành nhìn từ sau lưng. MOVE=1: cận ngón trỏ, ngồi, chạy, ngẩng, cúi thay cho 8 ô trên.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-tp-look.mjs <tên ảnh hoặc -> <attack|defend> <mã súng…>  (máy chủ: scripts/shot-server.mjs)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag, side, ...guns] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/new-guns';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt tiếp theo */ } }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
// Trang trống + chỉ tải súng và nhân vật người thứ ba (không map, không tay góc nhìn thứ nhất, không quái): nhẹ, mở nhanh
await page.route('**/play/tp.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
await page.route('**/*.glb*', (r) => (/\/assets\/(weapons|characters)\//.test(r.request().url()) ? r.continue() : r.abort()));
await page.goto(base + 'play/tp.html', { timeout: 60000 });
await page.evaluate(async ([side, n]) => {
  const { loadAssets } = await import('/src/game/assets.ts'), { newWeapon, Character } = await import('/src/game/character.ts'), { GlbCharacterModel } = await import('/src/game/glbCharacter.ts');
  await Promise.race([loadAssets().catch((e) => console.log(e)), new Promise((r) => setTimeout(r, 40000))]);
  const THREE = await import('/node_modules/.vite/deps/three.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), W = 380, H = 300;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x9aa0a8);
  const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * 8; out.height = H * n; window.__sheet = out; let cell = 0;
  const scene = new THREE.Scene(); scene.add(new THREE.HemisphereLight(0xffffff, 0x666666, 1.1)); const sun = new THREE.DirectionalLight(0xffffff, 1.1); sun.position.set(2, 4, -3); scene.add(sun);
  const c = new Character('soi', 'A', false, 3); c.side = side; c.slots.knife = newWeapon('dao'); c.pos.set(0, 0, 0); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = 0; c.pitch = 0; c.onGround = true; c.crouchAmt = 0;
  const M = new GlbCharacterModel(c.id); scene.add(M.root);
  let now = 100;
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.02, 20);
  const draw = (pos, at, fov) => { cam.fov = fov; cam.updateProjectionMatrix(); cam.position.copy(pos); cam.lookAt(at); r.render(scene, cam); };
  const label = (t) => { const x = (cell % 8) * W, y = Math.floor(cell / 8) * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000b'; cx.fillRect(x, y, 230, 22); cx.fillStyle = '#fff'; cx.font = 'bold 15px sans-serif'; cx.fillText(t, x + 5, y + 16); cell++; };
  // Mỗi khung phải vẽ một lần: IK tay chỉ chạy khi nhân vật vừa được vẽ
  const step = (n, view) => { for (let i = 0; i < n; i++) { now += 1 / 60; M.update(c, 1, 1 / 60, now); if (i % 6 === 0 || i === n - 1) draw(...view); } };
  /** Tam giác của `o` trong hệ `inv`. */
  const tris = (root, inv, skip) => { const t = [], m = new THREE.Matrix4(); root.traverse((o) => { const p = o.geometry?.attributes.position; if (!o.isMesh || !p || o.visible === false || skip?.(o)) return; m.multiplyMatrices(inv, o.matrixWorld); const ix = o.geometry.index, k = ix ? ix.count : p.count;
    for (let i = 0; i < k; i += 3) t.push(new THREE.Triangle(...[0, 1, 2].map((j) => V().fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m)))); }); return t; };
  const q = V(), near = (p, list) => { let b = 1; for (const t of list) { const s = (t.s ??= t.getMidpoint(V())), rr = (t.r ??= Math.max(s.distanceTo(t.a), s.distanceTo(t.b), s.distanceTo(t.c))); if (s.distanceTo(p) - rr >= b) continue; t.closestPointToPoint(p, q); b = Math.min(b, q.distanceTo(p)); } return b; };
  const dirs = [V(0.531, 0.713, 0.457).normalize(), V(-0.677, 0.299, 0.672).normalize(), V(0.183, -0.812, -0.554).normalize()], ray = new THREE.Ray(), hit = V();
  const inside = (p, list) => dirs.filter((d) => { ray.set(p, d); let k = 0; for (const t of list) if (ray.intersectTriangle(t.a, t.b, t.c, false, hit)) k++; return k % 2 === 1; }).length >= 2;
  const handStat = (sd, gun) => {
    const inv = gun.matrixWorld.clone().invert(), body = tris(gun, inv, (o) => /outline/i.test(o.name)), hand = M.body.getObjectByName('tp_hand_' + sd); hand.updateWorldMatrix(true, false);
    const m = new THREE.Matrix4().multiplyMatrices(inv, hand.matrixWorld), pts = [], p = hand.geometry.attributes.position, ix = hand.geometry.index;
    for (let i = 0; i < p.count; i++) pts.push(V().fromBufferAttribute(p, i).applyMatrix4(m));
    if (ix) for (let i = 0; i < ix.count; i += 3) pts.push(V().add(pts[ix.getX(i)]).add(pts[ix.getX(i + 1)]).add(pts[ix.getX(i + 2)]).divideScalar(3));
    let gap = 1, deep = 0, n = 0; for (const x of pts) { const d = near(x, body); gap = Math.min(gap, d); if (d > 0.002 && inside(x, body)) { n++; deep = Math.max(deep, d); } }
    return `khe ${(gap * 1000).toFixed(0)} lún ${(deep * 1000).toFixed(0)}/${n}`;
  };
  /** Cuối báng so với thân người (hệ nhân vật, +Z là sau lưng): lòi = báng thò ra sau lưng bao nhiêu mm (âm = còn nằm trong / trước lưng). */
  const stock = (gun) => {
    const t = tris(gun, new THREE.Matrix4()), v = V(); let z = -9; for (const x of t) z = Math.max(z, x.a.z, x.b.z, x.c.z);
    let y = 0, x0 = 0, k = 0; for (const x of t) for (const p of [x.a, x.b, x.c]) if (p.z > z - 0.02) { y += p.y; x0 += p.x; k++; } y /= k; x0 /= k;
    let back = -9; M.body.traverse((o) => { if (!o.isSkinnedMesh || !o.visible) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) { o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld); if (Math.abs(v.y - y) < 0.16 && Math.abs(v.x - x0) < 0.12) back = Math.max(back, v.z); } });
    return `báng z ${(z * 1000).toFixed(0)} lưng ${(back * 1000).toFixed(0)} lòi ${((z - back) * 1000).toFixed(0)}`;
  };
  window.__look = (id) => {
    const w = newWeapon(id); c.slots.primary = w; c.current = 'primary'; c.drawEnd = 0; c.reloadEnd = 0; c.lastShotTime = -9; c.spin = 0;
    // Nhân vật nhìn về −Z, bên phải người là +X
    const mid = V(0, 1.3, -0.48), R = [V(2.6, 1.42, -0.6), mid, 24], L = [V(-2.6, 1.42, -0.6), mid, 24], F = [V(-1.5, 1.6, -2.4), V(0, 1.25, -0.2), 28];
    if (window.__move) {   // cận ngón trỏ hai phía, rồi ngồi, chạy, ngẩng, cúi, nhảy — tay có còn bám súng không
      step(70, R); const h = M.body.getObjectByName('tp_hand_R').getWorldPosition(V()).add(V(0, 0.01, -0.09));
      draw(h.clone().add(V(0.3, -0.12, -0.1)), h, 26); label(`${id} trỏ phải`); draw(h.clone().add(V(-0.26, -0.16, -0.12)), h, 28); label('trỏ trái');
      c.crouchAmt = 1; step(40, R); draw(V(2.6, 1.0, -0.6), V(0, 0.9, -0.48), 26); label('ngồi'); c.crouchAmt = 0;
      c.vel.set(0, 0, -5); step(40, R); label('chạy'); const run = stock(M.guns.get(id).g); draw(...L); label('chạy trái'); c.vel.set(0, 0, 0); step(30, R);
      c.pitch = 0.7; step(30, R); label('ngẩng'); c.pitch = -0.7; step(30, R); label('cúi'); draw(...F); label('cúi trước'); c.pitch = 0; return `${id.padEnd(13)} lúc chạy: ${run}`;
    }
    step(70, R); label(`${id} phải`); draw(...L); label('trái'); draw(...(window.__back ? [V(-1.4, 1.75, 1.9), V(0, 1.25, -0.1), 26] : F)); label(window.__back ? 'sau lưng' : 'chếch trước');
    const gun = M.guns.get(id).g, left = M.guns.get(id).left; M.root.updateMatrixWorld(true);
    const at = (n) => M.body.getObjectByName(n).getWorldPosition(V());
    const hr = at('tp_hand_R').add(V(0, 0, -0.06)), hl = at('tp_hand_L').add(V(0, 0, -0.04));
    draw(hr.clone().add(V(0.55, -0.12, -0.26)), hr, 28); label('cận tay phải'); draw(hl.clone().add(V(-0.42, 0.05, -0.12)), hl, 32); label('cận tay trái');
    const info = `${id.padEnd(13)} phải: ${handStat('R', gun)} | trái: ${handStat('L', left ?? gun)} | ${stock(gun)} | dời ${M.tpHands?.seated ? gun.position.clone().sub(M.tpHands.seated.base).toArray().map((x) => (x * 1000).toFixed(0)).join('/') : 0}`;
    c.lastShotTime = now; c.nextFire = now + 0.1; step(4, R); draw(...F); label('đang bắn'); step(30, R);
    const T = w.def.reloadTime; c.reloadEnd = now + T; step(Math.round(T * 60 * 0.35), R); label('nạp 35%'); step(Math.round(T * 60 * 0.3), F); label('nạp 65%'); c.reloadEnd = 0; step(20, R);
    window.__M = M; return info;
  };
}, [side, guns.length]);
await page.evaluate((b) => { window.__back = b[0]; window.__move = b[1]; }, [!!process.env.BACK, !!process.env.MOVE]);
for (const id of guns) console.log(await page.evaluate((id) => window.__look(id), id));
if (tag !== '-') { const d = await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88)); writeFileSync(`${dir}/${tag}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(`${dir}/${tag}.jpg`); }
await browser.close();
