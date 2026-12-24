// Ảnh bàn tay 5 ngón góc nhìn thứ ba (tpHands.ts): cận tay, trước / bên / 3/4, súng trường / súng lục / dao / lựu, chết.
// Chạy: node scripts/tp-hands-shots.mjs <nhãn> [--map=hue] [--off]  → production/qa/evidence/tp-hands-5finger/<nhãn>/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'proto';
const map = process.argv.find((x) => x.startsWith('--map='))?.slice(6) ?? 'hue';
const off = process.argv.includes('--off');
const all = process.argv.includes('--all');
const thief = process.argv.includes('--thief');
const dir = `production/qa/evidence/tp-hands-5finger/${label}`;
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.warn('pageerror:', e.message));
  page.on('console', (m) => { if (m.type() === 'error') console.warn('console:', m.text()); });
  await page.addInitScript(([map, off, all]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', quality: 'high', map, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    if (off) localStorage.setItem('diem-nong-tp-hands', 'off'); else if (all) localStorage.setItem('diem-nong-tp-hands', 'all'); else localStorage.removeItem('diem-nong-tp-hands');
  }, [map, off, all]);
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 300000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 400000 });
  await page.screenshot({ path: `${dir}/sanh.png` });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, .hud, #minimap { visibility: hidden !important; }' });
  await page.waitForTimeout(2500);
  await page.evaluate(async (thief) => {
    window.__ch = await import('/src/game/character.ts');
    const g = window.__game;
    const free = (x0, x1, z0, z1) => !g.boxes.some((b) => b.maxX > x0 && b.minX < x1 && b.maxZ > z0 && b.minZ < z1 && b.maxY > 0.1 && b.minY < 3);
    let best = null;
    for (let r = 0; r < 90 && !best; r++) for (let a = 0; a < 32 && !best; a++) {
      const cx = Math.round(Math.cos(a / 32 * 6.283) * r), cz = Math.round(Math.sin(a / 32 * 6.283) * r);
      if (free(cx - 3, cx + 3, cz - 3, cz + 6)) best = { x: cx, z: cz };
    }
    window.__spot = best;
    // Nhân vật có bàn tay 5 ngón (thiếu → lấy cảnh sát đầu tiên để chụp so sánh)
    let id = null;
    for (const [k, m] of g.models) if (m.root?.getObjectByName?.('tp_hand_R') && (!thief || g.chars.find((c) => c.id === k)?.side === 'attack') && k !== g.player.id) { id = k; break; }
    if (id === null) id = g.chars.find((c) => c !== g.player && c.side === 'defense')?.id;
    window.__copId = id;
    try { Object.defineProperty(g.viewmodel.root, 'visible', { get: () => false, set() {} }); } catch { /* không có viewmodel */ }
    const cm = g.models.get(id);
    console.error('tp_hand ' + !!cm?.root?.getObjectByName?.('tp_hand_R'));
    console.error('cop ' + id + ' spot ' + JSON.stringify(best));
  }, thief);
  const set = (o) => page.evaluate((o) => {
    const g = window.__game, p = g.player, S = window.__spot;
    const cop = g.chars.find((c) => c.id === window.__copId);
    clearInterval(window.__hold);
    if (o.w) {
      const slot = o.slot ?? 'primary';
      cop.slots[slot] = window.__ch.newWeapon(o.w);
      cop.current = slot; cop.drawEnd = 0; cop.reloadEnd = 0;
    }
    const hold = () => {
      for (const c of g.chars) {
        if (c === p) continue;
        c.alive = true; c.health = 100;
        const isCop = c === cop;
        c.pos.set(S.x + (isCop ? 0 : 40 + c.id), isCop ? 0 : -50, S.z + (isCop ? 2 : 40)); c.prevPos.copy(c.pos);
        c.yaw = isCop ? o.yaw : 0; c.pitch = o.pitch ?? 0; c.vel.set(0, 0, 0);
        const cr = isCop && o.crouch; c.wantCrouch = !!cr; c.crouchAmt = cr ? 1 : 0; c.action = null;
        if (isCop && o.run) c.vel.set(-Math.sin(c.yaw) * o.run, 0, -Math.cos(c.yaw) * o.run);
      }
      for (const m of g.models.values()) if (m.setOutline && !m.__noOl) { m.setOutline(false); m.setOutline = () => {}; m.__noOl = true; }
      g.match.timeLeft = Math.max(g.match.timeLeft, 30);
      if (o.far) {
        // Tìm hướng có tầm nhìn trống tới nhân vật (không bị nhà che), đặt máy quay cách `far` m
        if (!window.__farDir) {
          const cx = S.x, cz = S.z + 2;
          const clear = (dx, dz) => { for (let t = 1.5; t <= o.far; t += 0.5) { const x = cx + dx * t, z = cz + dz * t; if (g.boxes.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.maxY > 0.8 && b.minY < 1.8)) return false; } return true; };
          for (let a = 0; a < 64 && !window.__farDir; a++) { const dx = Math.sin(a / 64 * 6.283), dz = Math.cos(a / 64 * 6.283); if (clear(dx, dz)) window.__farDir = [dx, dz]; }
          console.error('farDir ' + JSON.stringify(window.__farDir));
        }
        const [dx, dz] = window.__farDir ?? [0, 1];
        p.pos.set(S.x + dx * o.far, 0, S.z + 2 + dz * o.far); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
        p.yaw = Math.atan2(dx, dz); p.pitch = o.cam.pitch ?? 0;
        cop.yaw = p.yaw + Math.PI * 0.75;
      } else {
      p.pos.set(S.x + o.cam.u, o.cam.y ?? 0, S.z + 2 + o.cam.v); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0);
      p.yaw = o.cam.yaw; p.pitch = o.cam.pitch ?? 0;
      }
      g.settings.fov = o.fov ?? 90;
    };
    hold();
    window.__hold = setInterval(hold, 5);
  }, o);
  // yaw π: nhân vật nhìn về +Z (về máy quay ở v dương). Máy quay nhìn −Z khi yaw 0.
  const C = { u: 0, v: 2.2, yaw: 0, pitch: -0.2 };
  const shots = [
    ['truong_truoc', { w: 'ak47', yaw: Math.PI, cam: C, fov: 30 }],
    ['truong_34', { w: 'ak47', yaw: Math.PI * 0.75, cam: C, fov: 30 }],
    ['truong_ben_phai', { w: 'ak47', yaw: Math.PI * 0.5, cam: C, fov: 30 }],
    ['truong_ben_trai', { w: 'ak47', yaw: Math.PI * 1.5, cam: C, fov: 30 }],
    ['truong_sau34', { w: 'ak47', yaw: Math.PI * 0.25, cam: C, fov: 30 }],
    ['truong_toan_than', { w: 'ak47', yaw: Math.PI * 0.75, cam: { u: 0, v: 3.2, yaw: 0, pitch: -0.15 }, fov: 70 }],
    ['truong_ngoi', { w: 'ak47', yaw: Math.PI * 0.7, crouch: true, cam: { u: 0, v: 2.2, yaw: 0, pitch: -0.35 }, fov: 34 }],
    ['truong_chay', { w: 'ak47', yaw: Math.PI * 0.5, run: 5, cam: C, fov: 34 }],
    ['truong_ngam_xuong', { w: 'ak47', yaw: Math.PI * 0.75, pitch: -0.5, cam: C, fov: 34 }],
    ['smg_34', { w: 'mp9', yaw: Math.PI * 0.75, cam: C, fov: 30 }],
    ['smg_ben', { w: 'mp9', yaw: Math.PI * 0.5, cam: C, fov: 30 }],
    ['ngam_awp_34', { w: 'awp', yaw: Math.PI * 0.75, cam: C, fov: 30 }],
    ['ngam_awp_ben', { w: 'awp', yaw: Math.PI * 0.5, cam: C, fov: 30 }],
    ['luc_truoc', { w: 'usp_s', slot: 'secondary', yaw: Math.PI, cam: C, fov: 26 }],
    ['luc_34', { w: 'glock18', slot: 'secondary', yaw: Math.PI * 0.75, cam: C, fov: 26 }],
    ['luc_ben', { w: 'glock18', slot: 'secondary', yaw: Math.PI * 0.5, cam: C, fov: 26 }],
    ['m4_34', { w: 'm4a4', yaw: Math.PI * 0.75, cam: C, fov: 30 }],
    ['nova_34', { w: 'nova', yaw: Math.PI * 0.75, cam: C, fov: 30 }],
    ['negev_34', { w: 'negev', yaw: Math.PI * 0.75, cam: C, fov: 32 }],
    ['deagle_34', { w: 'deagle', slot: 'secondary', yaw: Math.PI * 0.75, cam: C, fov: 26 }],
    ['doi_truoc', { w: 'dual_berettas', slot: 'secondary', yaw: Math.PI, cam: C, fov: 28 }],
    ['xa_42m_awp', { w: 'awp', yaw: Math.PI * 0.75, far: 42, cam: { pitch: -0.012 }, fov: 5 }],
    ['dao_34', { w: 'dao', slot: 'knife', yaw: Math.PI * 0.7, cam: C, fov: 34 }],
    ['luu_34', { w: 'luuNo', slot: 'grenade', yaw: Math.PI * 0.7, cam: C, fov: 34 }],
  ];
  if (process.argv.includes('--probe')) {
    await set(shots[1][1]);
    await page.waitForTimeout(1200);
    const r = await page.evaluate(() => {
      const g = window.__game, m = g.models.get(window.__copId), root = m.root;
      const P = (n) => { const o = root.getObjectByName(n); if (!o) return null; const v = o.getWorldPosition(o.position.clone()); return v.toArray().map((x) => +x.toFixed(3)); };
      const th = m.tpHands, hr = root.getObjectByName('tp_hand_R');
      const gun = m.guns.get(m.shownGun).g; gun.updateMatrixWorld(true);
      const inv = gun.matrixWorld.clone().invert();
      const L = (n) => { const o = root.getObjectByName(n); const v = o.getWorldPosition(o.position.clone()).applyMatrix4(inv); return v.toArray().map((x) => +x.toFixed(3)); };
      const ax = (n, x, y, z) => { const o = root.getObjectByName(n); const q = o.getWorldQuaternion(o.quaternion.clone()); const gq = gun.getWorldQuaternion(gun.quaternion.clone()).invert(); return o.position.clone().set(x, y, z).applyQuaternion(q).applyQuaternion(gq).toArray().map((v) => +v.toFixed(2)); };
      const s = gun.getWorldScale(gun.position.clone());
      return { gunScale: s.toArray(), shown: m.shownGun, handR: L('Hand_R'), handL: L('Hand_L'), elR: L('LowerArm_R'), shR: L('UpperArm_R'), lg: gun.getObjectByName('LeftHandGrip')?.position.toArray(),
        meshR_fingers: ax('tp_hand_R', 0, -1, 0), meshR_palm: ax('tp_hand_R', 0, 0, -1), meshR_thumb: ax('tp_hand_R', 1, 0, 0), w: th.arms.map((a) => +a.w.toFixed(2)), seen: th.seenDist, vis: hr.visible, parentVis: hr.parent.visible };
    });
    console.log(JSON.stringify(r));
  }
  if (process.argv.includes('--probe')) shots.length = 1;
  const only = process.argv.find((x) => x.startsWith('--only='))?.slice(7).split(',');
  if (only) for (let i = shots.length - 1; i >= 0; i--) if (!only.includes(shots[i][0])) shots.splice(i, 1);
  for (const [name, o] of shots) {
    await set(o);
    await page.waitForTimeout(900);
    await page.screenshot({ path: `${dir}/${name}.png` });
  }
  await set({ w: 'ak47', yaw: Math.PI * 0.75, cam: { u: 0, v: 2.6, yaw: 0, pitch: -0.45 }, fov: 50 });
  await page.waitForTimeout(500);
  await page.evaluate(() => {
    clearInterval(window.__hold);
    const g = window.__game, cop = g.chars.find((c) => c.id === window.__copId);
    g.applyDamage(g.player, cop, g.player.weapon.def, 999, 1, 'chest', 3);
  });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: `${dir}/chet.png` });
} finally {
  await browser.close();
  await server.close();
}
console.log('Đã chụp vào', dir);
