// Đo đầu nhân vật GLB so với hộp trúng đạn đầu (đứng + ngồi) và chụp ảnh có vẽ hitbox.
// Chạy: node scripts/head-hitbox-shots.mjs <nhãn>  → production/qa/evidence/head-hitbox/<nhãn>/
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'before';
const NOBOX = process.argv.includes('--noboxes');   // chỉ chụp hàng nhân vật, không vẽ hitbox
const SIDE = process.argv.includes('--defend') ? 'defend' : 'attack';   // người chơi phe Phòng thủ → cả 5 khủng bố là bot, đo được thief_xam_tro
const dir = `production/qa/evidence/head-hitbox/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
const FILES = {
  police: ['police_canh_sat_khu_vuc', 'police_co_dong', 'police_dac_nhiem', 'police_hinh_su', 'police_tuan_tra'],
  thief: ['thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie'],
};
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('spot')) console.warn('console:', m.text()); });
  await page.addInitScript((side) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side, quality: 'high', map: 'hue', difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, SIDE);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.evaluate((nb) => { window.__noBox = nb; }, NOBOX);
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  const report = {};
  for (const pose of ['dung', 'ngoi']) {
    await page.evaluate(async (pose) => {
      const THREE = await import('/node_modules/.vite/deps/three.js');
      const g = window.__game, p = g.player;
      const others = g.chars.filter((c) => c !== p);
      clearInterval(window.__hold);
      // Tìm khoảng sân trống (không hộp va chạm từ 0,1 m tới 3 m) đủ cho hàng 9 người + máy quay
      if (!window.__spot) {
        const free = (x0, x1, z0, z1) => !g.boxes.some((b) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1 && b.maxY > 0.1 && b.minY < 3);
        const floorOk = (x, z) => g.boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && Math.abs(b.maxY) < 0.06) || !g.boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.maxY > -0.5 && b.maxY < 0.1 && Math.abs(b.maxY) >= 0.06);
        outer: for (let r = 0; r < 80; r += 1) for (let a = 0; a < 32; a++) {
          const cx = Math.round(Math.cos(a / 32 * 6.283) * r), cz = Math.round(Math.sin(a / 32 * 6.283) * r);
          if (free(cx - 5.5, cx + 7.5, cz - 1, cz + 6.5) && floorOk(cx, cz)) { window.__spot = { x: cx, z: cz }; break outer; }
        }
      }
      const S = window.__spot;
      const place = () => {
        others.forEach((c, i) => {
          // một hàng ngang giữa công viên Huế, cảnh sát bên trái, khủng bố bên phải, mặt quay về +Z
          const order = [...others].sort((a, b) => (a.side === b.side ? a.id - b.id : a.side === 'defend' ? -1 : 1));
          const k = order.indexOf(c);
          c.alive = true; c.health = 100;
          c.pos.set(S.x - 4 + k * 1, 0, S.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0);
          c.yaw = Math.PI; c.wantCrouch = pose === 'ngoi'; c.crouchAmt = pose === 'ngoi' ? 1 : 0;
        });
        g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      };
      place();
      window.__hold = setInterval(place, 5);
      window.__THREE = THREE;
    }, pose);
    await page.waitForTimeout(1500);
    const data = await page.evaluate(() => {
      console.log('spot', JSON.stringify(window.__spot));
      const THREE = window.__THREE, g = window.__game, p = g.player;
      const out = [];
      for (const c of g.chars) {
        if (c === p) continue;
        const m = g.models.get(c.id);
        if (!m || !m.root) continue;
        m.root.updateMatrixWorld(true);
        const y0 = m.root.position.y;
        const by = (n) => { const b = m.root.getObjectByName(n); if (!b) return null; const v = new THREE.Vector3(); b.getWorldPosition(v); return +(v.y - y0).toFixed(3); };
        const neckY = by('Neck') ?? by('Head');
        const meshes = [];
        m.root.traverse((o) => {
          if (!o.isSkinnedMesh || o.material?.type === 'ShaderMaterial' || !o.visible) return;
          const pos = o.geometry.attributes.position, v = new THREE.Vector3();
          let max = -1e9, above = 0, minXZ = [1e9, -1e9, 1e9, -1e9];
          for (let i = 0; i < pos.count; i++) {
            o.getVertexPosition(i, v); v.applyMatrix4(o.matrixWorld);
            const y = v.y - y0;
            if (y > max) max = y;
            if (y > neckY) { above++; minXZ = [Math.min(minXZ[0], v.x - m.root.position.x), Math.max(minXZ[1], v.x - m.root.position.x), Math.min(minXZ[2], v.z - m.root.position.z), Math.max(minXZ[3], v.z - m.root.position.z)]; }
          }
          meshes.push({ name: o.name, mat: Array.isArray(o.material) ? o.material.map((x) => x.name).join('|') : o.material.name, maxY: +max.toFixed(3), vertsAboveNeck: above, xz: minXZ.map((x) => +x.toFixed(3)) });
        });
        const hb = c.hitboxes().find((h) => h.group === 'head').box;
        out.push({ id: c.id, side: c.side, height: +c.height().toFixed(3), head: by('Head'), neck: by('Neck'), chestB: by('Chest'), spine: by('Spine'), hips: by('Hips'), knee: by('LowerLeg_L'), headBox: [+(hb.minY - c.pos.y).toFixed(3), +(hb.maxY - c.pos.y).toFixed(3)], meshes });
      }
      // vẽ hitbox
      (window.__boxes ?? []).forEach((b) => b.removeFromParent());
      window.__boxes = [];
      const scene = g.scene ?? p.scene;
      const colors = { head: 0xff2020, chest: 0x20ff20, stomach: 0xffff20, legs: 0x20a0ff };
      for (const c of (window.__noBox ? [] : g.chars)) {
        if (c === p) continue;
        for (const h of c.hitboxes()) {
          const b = h.box;
          const box = new THREE.Box3(new THREE.Vector3(b.minX, b.minY, b.minZ), new THREE.Vector3(b.maxX, b.maxY, b.maxZ));
          const helper = new THREE.Box3Helper(box, colors[h.group]);
          helper.material.depthTest = false; helper.renderOrder = 999;
          scene.add(helper); window.__boxes.push(helper);
        }
      }
      return out;
    });
    report[pose] = data;
    for (const [view, cam] of [['truoc', { x: 0, z: 39.5, yaw: 0 }], ['cheo34', { x: 3.5, z: 37.5, yaw: Math.PI / 4 }], ['ben', { x: 6.5, z: 34, yaw: Math.PI / 2 }], ['gan_canhsat', { x: -2.5, z: 36.2, yaw: 0 }], ['gan_khungbo', { x: 2.5, z: 36.2, yaw: 0 }]]) {
      await page.evaluate(([cam, pose]) => {
        const g = window.__game, p = g.player;
        const S = window.__spot; p.pos.set(S.x + cam.x, 0, S.z + cam.z - 34); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
        p.yaw = cam.yaw; p.pitch = cam.yaw === 0 && cam.z < 37 ? (pose === 'ngoi' ? -0.25 : -0.05) : (pose === 'ngoi' ? -0.15 : -0.05);
      }, [cam, pose]);
      await page.waitForTimeout(400);
      await page.screenshot({ path: `${dir}/${pose}_${view}.png` });
    }
  }
  // Gắn tên file mô hình: variant = id → CHARACTERS[outfit][id % 5]
  for (const pose in report) for (const r of report[pose]) r.file = FILES[r.side === 'defend' ? 'police' : 'thief'][r.id % 5];
  writeFileSync(`${dir}/measure.json`, JSON.stringify(report, null, 1));
} finally {
  await browser.close();
  await server.close();
}
console.log('Đã chụp vào', dir);
