/**
 * Đo băng đạn có nằm trong tay trái suốt lúc nạp không (góc nhìn thứ nhất): khoảng hở nhỏ nhất giữa mặt băng và mặt bàn tay (mm)
 * ở mỗi khung hình mà băng đang rời ổ, kèm khẩu cũ cùng kiểu tay để so. Hở lớn = băng trôi một mình.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-mag-grip.mjs <attack|defend> <mã súng…>   (máy chủ: scripts/shot-server.mjs)
 */
import { chromium } from 'playwright';
const [side, ...guns] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const PAGES = Math.min(2, guns.length);
await Promise.all(Array.from({ length: PAGES }, async (_, k) => {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
  await page.goto(base + 'play/', { timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(async (side) => { window.__game.startPractice('hue', 0, side); window.__newWeapon = (await import('/src/game/character.ts')).newWeapon; }, side);
  await page.waitForTimeout(800);
  for (const id of guns.filter((_, i) => i % PAGES === k)) {
    const out = await page.evaluate(async (id) => {
      const g = window.__game, me = g.player, w = window.__newWeapon(id); w.def = { ...w.def, drawTime: 0.05, reloadTime: 1.6 };
      me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
      const wait = (ms) => new Promise((r) => setTimeout(r, ms)), T = g.camera.position.constructor; await wait(700);
      const pts = (root, n) => { const a = [], v = [new T(), new T(), new T()]; root.updateWorldMatrix(true, true); const all = [];
        root.traverse((o) => { const p = o.geometry?.attributes.position; if (!o.isMesh || !p) return; for (let q = o; q; q = q.parent) if (!q.visible) return; const ix = o.geometry.index, c = ix ? ix.count : p.count; for (let i = 0; i < c; i += 3) all.push([o, p, [0, 1, 2].map((j) => ix ? ix.getX(i + j) : i + j)]); });
        const s = Math.max(1, Math.floor(all.length / n)); for (let i = 0; i < all.length; i += s) { const [o, , t] = all[i]; t.forEach((j, q) => o.getVertexPosition(j, v[q]).applyMatrix4(o.matrixWorld)); for (const [a0, b0] of [[0.33, 0.33], [0.05, 0.9], [0.9, 0.05], [0.05, 0.05], [0.5, 0.45]]) a.push([0, 1, 2].map((d) => v[0].getComponent(d) * (1 - a0 - b0) + v[1].getComponent(d) * a0 + v[2].getComponent(d) * b0)); } return a; };
      const V = g.viewmodel, gun = V.guns.get(id)?.glb?.gun, mag = gun?.getObjectByName('Magazine'); if (!mag) return 'không có nút Magazine';
      const seat = mag.position.clone(), hands = []; V.root.traverse((o) => { if (o.name === 'FingerHand_L') { for (let q = o; q; q = q.parent) if (!q.visible) return; hands.push(o); } });
      if (!hands.length) return 'không thấy tay trái';
      me.weapon.mag = 1; me.startReload(g.time); const rows = [];
      while (me.isReloading(g.time)) { await new Promise((r) => requestAnimationFrame(r)); if (!mag.visible || mag.position.distanceTo(seat) < 0.012) continue; const a = pts(mag, 160), b = hands.flatMap((h) => pts(h, 260)); let m = 9; for (const p of a) for (const q of b) { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 + (p[2] - q[2]) ** 2; if (d < m) m = d; } rows.push([1 - (me.reloadEnd - g.time) / w.def.reloadTime, Math.sqrt(m) * 1000]); await wait(20); }
      if (!rows.length) return 'băng không rời ổ'; const worst = rows.reduce((x, y) => (y[1] > x[1] ? y : x)), mid = rows.map((r) => r[1]).sort((x, y) => x - y)[rows.length >> 1];
      return `rời ổ ${rows[0][0].toFixed(2)}–${rows.at(-1)[0].toFixed(2)}, hở giữa ${mid.toFixed(0)} mm, hở nhất ${worst[1].toFixed(0)} mm ở ${worst[0].toFixed(2)} (${rows.length} mẫu)`;
    }, id);
    console.log(id.padEnd(12), out);
  }
}));
await browser.close();
