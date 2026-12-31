/**
 * Soi và đo hoạt ảnh tháo / lắp ống giảm thanh ở góc nhìn thứ ba (tpMuffle.ts).
 * Dùng: SHOT_URL=http://localhost:5213/ node scripts/muffle-tp-look.mjs [thao,lap] [defend,attack] [dung,ngoi,chay,len,xuong] [mã súng,…]
 *   AT=0.1,0.2,…: các thời điểm chụp; GAN=1: chụp gần nửa người trên; NHANH=1: chỉ đo, không ghi ảnh
 * Mỗi khẩu hai hàng: chếch trước bên trái, nhìn từ phải (GAN=1: từ trái). Bảng số: bước nhảy lớn nhất giữa hai khung 1/60 giây của cổ tay trái và ống (cm),
 * chỗ hở ống – tay, tay phải – báng, góc gập khuỷu / cổ tay trái, khoảng hở súng – đầu, và độ lệch so với một nhân vật không tháo lắp sau khi xong / đổi súng giữa chừng.
 * → production/qa/evidence/muffle/tp_<thao|lap>_<phe>_<dáng>.jpg
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const arg = (i, d) => (process.argv[i] ?? d).split(','), ways = arg(2, 'thao,lap'), sides = arg(3, 'defend,attack'), stances = arg(4, 'dung,ngoi,chay'), guns = arg(5, 'usp_s,m4a1s');
const base = process.env.SHOT_URL ?? 'http://localhost:5213/', dir = 'production/qa/evidence/muffle', near = !!process.env.GAN;
const AT = process.env.AT ? process.env.AT.split(',').map(Number) : [0.08, 0.17, 0.24, 0.33, 0.44, 0.62, 0.71, 0.78, 0.84, 0.93];
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử trình duyệt tiếp theo */ } }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.route('**/play/tp.html', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><body></body>' }));
await page.route('**/*.glb*', (r) => (/\/assets\/(weapons|characters)\//.test(r.request().url()) ? r.continue() : r.abort()));
await page.goto(base + 'play/tp.html', { timeout: 60000 });
await page.evaluate(async ([near, gunCount]) => {
  const { loadAssets } = await import('/src/game/assets.ts'), { newWeapon, Character } = await import('/src/game/character.ts'), { GlbCharacterModel } = await import('/src/game/glbCharacter.ts');
  const { muffleAt, tubeInHand } = await import('/src/game/muffleSwap.ts'), { TP_SEAT } = await import('/src/game/tpSeat.ts');
  await Promise.race([loadAssets().catch((e) => console.log(e)), new Promise((r) => setTimeout(r, 40000))]);
  const THREE = await import('/node_modules/.vite/deps/three.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), W = 260, H = 340;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.setClearColor(0x9aa0a8);
  const mk = () => { const s = new THREE.Scene(); s.add(new THREE.HemisphereLight(0xffffff, 0x777777, 2.2)); const sun = new THREE.DirectionalLight(0xffffff, 1.6); sun.position.set(-2, 4, -3); s.add(sun); return s; };
  const cam = new THREE.PerspectiveCamera(near ? 17 : 26, W / H, 0.02, 20);
  const pos = (o) => o.getWorldPosition(V(0, 0, 0)), dist = (a, b) => a.distanceTo(b), cm = (x) => +(x * 100).toFixed(2), deg = (x) => Math.round(x * 180 / Math.PI);
  /** Một người có tháo lắp và một người y hệt không tháo lắp (để so dáng). */
  const people = (side) => [0, 1].map(() => {
    const c = new Character('soi', 'A', false, 3); c.side = side; c.slots.knife = newWeapon('dao'); c.pos.set(0, 0, 0); c.prevPos.copy(c.pos); c.yaw = 0; c.onGround = true;
    const M = new GlbCharacterModel(c.id), scene = mk(); scene.add(M.root); return { c, M, scene };
  });
  window.__run = (way, side, stance, guns, AT) => {
    const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * AT.length; out.height = H * 2 * guns.length; window.__sheet = out;
    const [A, B] = people(side), dy = stance === 'ngoi' ? -0.42 : 0, both = [A, B], log = []; let now = 100;
    for (const { c } of both) { if (stance === 'ngoi') { c.crouchAmt = 1; c.wantCrouch = true; } if (stance === 'chay') c.vel.set(0, 0, -5); if (stance === 'len') c.pitch = 0.9; if (stance === 'xuong') c.pitch = -0.9; }
    const VIEW = near ? [[V(-1.4, 1.75 + dy, -2.7), V(-0.05, 1.2 + dy, -0.3)], [V(-2.8, 1.8 + dy, -1.1), V(-0.05, 1.2 + dy, -0.3)]] : [[V(-1.9, 1.75, -2.6), V(-0.05, 1.2 + dy / 2, -0.15)], [V(2.9, 1.5, -1.1), V(0, 1.2 + dy / 2, -0.2)]];
    const draw = (s, [p, at]) => { cam.position.copy(p); cam.lookAt(at); cam.updateMatrixWorld(); r.render(s, cam); };
    const step = () => { now += 1 / 60; for (const { c, M, scene } of both) { c.tickMuffle(now); M.update(c, 1, 1 / 60, now); draw(scene, VIEW[0]); } };
    const bone = (P, n) => P.M.root.getObjectByName(n), gunOf = (P) => P.M.guns.get(P.c.weapon.def.id)?.g;
    const off = () => { const g = [gunOf(A), gunOf(B)]; return cm(Math.max(...['Hand_L', 'Hand_R', 'LowerArm_L', 'LowerArm_R'].filter((n) => bone(A, n)).map((n) => dist(pos(bone(A, n)), pos(bone(B, n)))), g[0] && g[1] ? dist(g[0].localToWorld(V(0, 0, 0.3)), g[1].localToWorld(V(0, 0, 0.3))) : 0)); };
    guns.forEach((id, row) => {
      const on = way === 'lap', give = (P, isOff) => { const w = newWeapon(id); w.suppressorOff = isOff; P.c.slots[w.def.slot] = w; P.c.current = w.def.slot; P.c.drawEnd = P.c.nextFire = 0; return w; };
      const w = give(A, on); give(B, on);
      for (let i = 0; i < 50; i++) step();
      const same0 = off(); if (!A.c.startMuffle(now)) throw new Error('không bắt đầu được');
      const m = A.c.muffle, S = { tay: 0, taygoc: 0, ong: 0, ongxoay: 0, giatTay: 0, giatOng: 0, ho: 0, bang: 0, khuyuMin: 180, coTay: 0, dau: 999, tayTraiSung: 999, ongSung: 999, lunNguoi: 0 }; let last = null, lastV = null, mid = 0, at = {}, k = 0;
      const head = bone(A, 'Head'), hl = bone(A, 'Hand_L'), ll = bone(A, 'LowerArm_L'), ul = bone(A, 'UpperArm_L'), hr = bone(A, 'Hand_R');
      const verts = []; gunOf(A).traverse((o) => { if (o.isMesh && o.parent.name !== 'Suppressor') { const p = o.geometry.getAttribute('position'); for (let i = 0; i < p.count; i += 7) verts.push([o, V(0, 0, 0).fromBufferAttribute(p, i)]); } });
      const grip0 = gunOf(A).worldToLocal(pos(hr));
      const look = () => {
        const u = A.c.muffleU(now); if (u === undefined) return;
        const f = muffleAt(u), tube = gunOf(A).getObjectByName('Suppressor'), W0 = pos(hl), T = tube?.visible ? pos(tube) : null, q = hl.getWorldQuaternion(new THREE.Quaternion()), tq = T ? tube.getWorldQuaternion(new THREE.Quaternion()) : null, p = +((now - m.start) / (m.end - m.start)).toFixed(3);
        const up = (key, v, min) => { if (min ? v < S[key] : v > S[key]) { S[key] = v; at[key] = p; } };
        if (last) {
          up('tay', cm(dist(W0, last.W0))); up('taygoc', deg(q.angleTo(last.q)));
          if (T && last.T) { up('ong', cm(dist(T, last.T))); up('ongxoay', deg(tq.angleTo(last.tq))); }
          const v = W0.clone().sub(last.W0), tv = T && last.T ? T.clone().sub(last.T) : null;
          if (lastV) { up('giatTay', cm(dist(v, lastV.v))); if (tv && lastV.tv) up('giatOng', cm(dist(tv, lastV.tv))); }
          lastV = { v, tv };
        }
        last = { W0, T, q, tq };
        // Ống lệch khỏi lòng tay đang nắm (chỉ khi ngón đã khép)
        if (T && f.handW > 0.98) { const inH = V(0, 0, 0).setFromMatrixPosition(A.M.tpHands.handWorld('L', new THREE.Matrix4()).multiply(tubeInHand(id, f))); up('ho', cm(dist(inH, T))); }
        up('bang', cm(dist(gunOf(A).worldToLocal(pos(hr)), grip0)));
        const E = pos(ll), S0 = pos(ul); up('khuyuMin', deg(S0.clone().sub(E).angleTo(W0.clone().sub(E))), true);
        const fore = W0.clone().sub(E).normalize(), fing = V(0, -1, 0).transformDirection(hl.matrixWorld); up('coTay', deg(fore.angleTo(fing)));
        const inv = head.matrixWorld.clone().invert(); let d = 9; for (const [o, v] of verts) { const h = v.clone().applyMatrix4(o.matrixWorld).applyMatrix4(inv); h.y -= 0.12; d = Math.min(d, Math.max(Math.abs(h.x), Math.abs(h.y), Math.abs(h.z))); } up('dau', cm(d), true);
        // Súng chạm cẳng tay trái (tính tới trục cẳng tay), chạm ống đang mang đi, lún vào thân áo
        const ci = bone(A, 'Chest').matrixWorld.clone().invert(), box = TP_SEAT.torso[side === 'attack' ? 'thief' : 'police'], seg = new THREE.Line3(E, W0.clone().lerp(E, 0.1)), near = V(0, 0, 0), ax = T ? V(0, 0, 1).transformDirection(tube.matrixWorld) : null, tl = T ? new THREE.Line3(T.clone().addScaledVector(ax, -0.07), T.clone().addScaledVector(ax, 0.07)) : null;
        let a = 9, b = 9, z = 0; for (const [o, v] of verts) { const h = v.clone().applyMatrix4(o.matrixWorld); if (f.handW > 0.9) a = Math.min(a, dist(h, seg.closestPointToPoint(h, true, near))); if (tl && f.carry > 0.08) b = Math.min(b, dist(h, tl.closestPointToPoint(h, true, near))); h.applyMatrix4(ci); if (h.y > -0.25 && h.y < 0.16) z = Math.max(z, Math.min(box.x - Math.abs(h.x), box.z - Math.abs(h.z))); }
        up('tayTraiSung', cm(a), true); up('ongSung', cm(b), true); up('lunNguoi', cm(z));
      };
      step();
      while (A.c.muffle) {
        look(); mid = Math.max(mid, off());
        while (k < AT.length && (now - m.start) / (m.end - m.start) >= AT[k]) {
          VIEW.forEach((v, j) => { draw(A.scene, v); const x = k * W, y = (row * 2 + j) * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000a'; cx.fillRect(x, y, 120, 20); cx.fillStyle = '#fff'; cx.font = 'bold 14px sans-serif'; cx.fillText(`${id} ${Math.round(AT[k] * 100)}%`, x + 5, y + 15); }); k++;
        }
        step();
      }
      B.c.weapon.suppressorOff = w.suppressorOff;
      const same1 = off(); for (let i = 0; i < 40; i++) step(); const same2 = off(), done = [!!w.suppressorOff, A.c.canFire(now)];
      // Đổi sang dao giữa chừng rồi đổi về: súng và tay phải y như người không tháo lắp
      const cut = [0.12, 0.4, 0.7, 0.8, 0.92].map((p) => {
        give(A, on); give(B, on); for (let i = 0; i < 30; i++) step();
        A.c.startMuffle(now); const n = A.c.muffle; while ((now - n.start) / (n.end - n.start) < p) step();
        for (const { c } of both) c.switchTo('knife', now); step(); step(); const stray = !!gunOf(A)?.getObjectByName?.('Suppressor')?.visible || !!A.M.guns.get(id).g.getObjectByName('Suppressor')?.visible;
        for (let i = 0; i < 20; i++) step(); const a = off(); for (const { c } of both) c.switchTo(w.def.slot, now); for (let i = 0; i < 90; i++) step();
        return [a, off(), A.c.weapon.suppressorOff === on && !stray];
      });
      const S1 = {}; for (const key in S) S1[key] = S[key] + (at[key] !== undefined ? `@${at[key]}` : ''); log.push({ id, S: S1, lech: { truoc: same0, lonNhat: mid, ngayXong: same1, sau: same2 }, done, cut });
    });
    return log;
  };
}, [near, guns.length]);
for (const way of ways) for (const side of sides) for (const stance of stances) {
  const log = await page.evaluate((a) => window.__run(...a), [way, side, stance, guns, AT]);
  for (const l of log) console.log(`${way} ${side} ${stance} ${l.id}`, Object.entries(l.S).map(([k, v]) => `${k} ${v}`).join(' | '), '| lệch', JSON.stringify(l.lech), '| tháo/bắn', JSON.stringify(l.done), '| cắt', JSON.stringify(l.cut));
  if (process.env.NHANH) continue;
  const file = `${dir}/tp_${way}_${side}_${stance}${near ? '_gan' : ''}.jpg`;
  writeFileSync(file, Buffer.from((await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88))).split(',')[1], 'base64')); console.log(file);
}
await browser.close();
