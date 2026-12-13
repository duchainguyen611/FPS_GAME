// Dò chỗ cắm cờ tường (world/wallFlags.ts) theo chính hình của map (ban công, mái hiên, biển, máy lạnh ở Hà Nội /
// Sài Gòn chỉ là hình, không có khối va chạm nên phải dò trên tam giác của mô hình).
//
//   node scripts/wall-flag-spots.mjs <map> --check        kiểm WALL_FLAGS[map]; chỗ nào hỏng thì in lý do, thoát 1
//   node scripts/wall-flag-spots.mjs <map> --find [--n=9]  dò mặt tường nhìn ra phố, in danh sách chỗ tốt nhất
//   thêm --why: in vật vướng (toạ độ trong khung lá cờ); --spot=x,y,z,yaw: kiểm một chỗ
//
// Một chỗ đạt khi (khung riêng của lá cờ: dọc tường, lên, ra phố):
//  - thân: khối bao cột + lá cờ khi bay (cộng biên độ gió), rộng thêm hai bên 0,5 m, trên 1,2 m (không có ban công / mái
//    ngay trên), dưới 0,9 m (không có mái hiên / ban công ngay dưới), từ 0,25 m trước mặt tường → không có hình nào;
//  - phố: trước lá cờ thoáng ít nhất `street` m (không cắm vào ngõ chật);
//  - chân cột nằm trên mặt tường thật (tia từ ngoài vào gặp tường sát chân cột).
import { createServer } from 'vite';
import { chromium } from 'playwright';

const map = process.argv[2];
const mode = process.argv.includes('--find') ? 'find' : 'check';
const n = Number(process.argv.find((a) => a.startsWith('--n='))?.slice(4) ?? 9);
if (!map) { console.error('cần tên map: ha_noi | sai_gon | hue'); process.exit(2); }

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  await page.addInitScript((a) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map: a.map, quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), { map });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  const res = await page.evaluate(async ({ mode, n, whyOn, spot, dumpOn }) => {
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const WF = await import('/src/world/wallFlags.ts');
    const MF = await import('/src/world/meshFlags.ts');
    const { supportBelow } = await import('/src/world/collision.ts');
    const g = window.__game, md = g.map;
    const LIM = { side: 0.2, above: 0.6, below: 0.6, front: 0.25, wave: 0.4, street: 6, far: 20, spacing: 16 };

    // ── Tam giác của hình map trong khung của nhóm cờ (Huế: cả map quay quanh gốc) ──
    let flagsGroup = null;
    g.scene.traverse((o) => { if (o.name === 'wall-flags') flagsGroup = o; });
    let mapRoot = null;
    g.scene.traverse((o) => { if (o.name === 'map' && !mapRoot) mapRoot = o; });
    const frameInv = new THREE.Matrix4();
    if (flagsGroup) { flagsGroup.parent.updateWorldMatrix(true, false); frameInv.copy(flagsGroup.parent.matrixWorld).invert(); }
    const CELL = 2, grid = new Map(), tris = [];
    const key = (i, k) => i * 100003 + k;
    const skipName = /^(wall-flags|site-paint|site-letters|sky|mesh-flags)$/;
    const add = (a, b, c, glass) => {
      if (Math.max(a.y, b.y, c.y) < 2) return;   // sát đất: không chạm được lá cờ (chân cột cao ≥ 4 m)
      const t = tris.length; const tr = [a.clone(), b.clone(), c.clone()]; tr.glass = glass; tris.push(tr);
      const x0 = Math.floor(Math.min(a.x, b.x, c.x) / CELL), x1 = Math.floor(Math.max(a.x, b.x, c.x) / CELL);
      const z0 = Math.floor(Math.min(a.z, b.z, c.z) / CELL), z1 = Math.floor(Math.max(a.z, b.z, c.z) / CELL);
      if ((x1 - x0 + 1) * (z1 - z0 + 1) > 400) return;
      for (let i = x0; i <= x1; i++) for (let k = z0; k <= z1; k++) { const kk = key(i, k); let l = grid.get(kk); if (!l) grid.set(kk, l = []); l.push(t); }
    };
    const va = new THREE.Vector3(), vb = new THREE.Vector3(), vc = new THREE.Vector3(), M = new THREE.Matrix4(), IM = new THREE.Matrix4();
    const skipTree = (o) => { for (let p = o; p; p = p.parent) { if (skipName.test(p.name) || !p.visible) return true; } return false; };
    (mapRoot ?? g.scene).traverse((o) => {
      if (!o.isMesh || skipTree(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      if (mats.every((m) => !m || m.visible === false || (m.transparent && m.opacity < 0.2))) return;
      const geo = o.geometry, pos = geo.getAttribute('position'), idx = geo.index;
      if (!pos) return;
      o.updateWorldMatrix(true, false);
      const count = o.isInstancedMesh ? o.count : 1;
      for (let ins = 0; ins < count; ins++) {
        M.copy(o.matrixWorld);
        if (o.isInstancedMesh) { o.getMatrixAt(ins, IM); M.multiply(IM); }
        M.premultiply(frameInv);
        const nT = idx ? idx.count / 3 : pos.count / 3;
        const isGlass = (m) => !!m && /glass|window|kinh/i.test(m.name ?? '');
        const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : null;
        for (let t = 0; t < nT; t++) {
          let mat = Array.isArray(o.material) ? null : o.material;
          if (groups) { const gi = groups.find((gr) => t * 3 >= gr.start && t * 3 < gr.start + gr.count); mat = gi ? o.material[gi.materialIndex] : null; }
          const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          va.fromBufferAttribute(pos, i0).applyMatrix4(M); vb.fromBufferAttribute(pos, i1).applyMatrix4(M); vc.fromBufferAttribute(pos, i2).applyMatrix4(M);
          add(va, vb, vc, isGlass(mat));
        }
      }
    });

    // ── Tam giác cắt hộp có hướng (SAT 13 trục, Akenine-Möller) ──
    const triBox = (tri, c, ax, h) => {
      const v = tri.map((p) => { const d = p.clone().sub(c); return [d.dot(ax[0]), d.dot(ax[1]), d.dot(ax[2])]; });
      for (let k = 0; k < 3; k++) { const mn = Math.min(v[0][k], v[1][k], v[2][k]), mx = Math.max(v[0][k], v[1][k], v[2][k]); if (mn > h[k] || mx < -h[k]) return false; }
      const e = [0, 1, 2].map((i) => { const a = v[i], b = v[(i + 1) % 3]; return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; });
      const nrm = [e[0][1] * e[1][2] - e[0][2] * e[1][1], e[0][2] * e[1][0] - e[0][0] * e[1][2], e[0][0] * e[1][1] - e[0][1] * e[1][0]];
      const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
      const r0 = h[0] * Math.abs(nrm[0]) + h[1] * Math.abs(nrm[1]) + h[2] * Math.abs(nrm[2]);
      if (Math.abs(dot(nrm, v[0])) > r0) return false;
      for (const ed of e) for (let k = 0; k < 3; k++) {
        const u = [0, 0, 0]; u[k] = 1;
        const a = [u[1] * ed[2] - u[2] * ed[1], u[2] * ed[0] - u[0] * ed[2], u[0] * ed[1] - u[1] * ed[0]];
        const p = v.map((q) => dot(a, q)), r = h[0] * Math.abs(a[0]) + h[1] * Math.abs(a[1]) + h[2] * Math.abs(a[2]);
        if (Math.min(...p) > r || Math.max(...p) < -r) return false;
      }
      return true;
    };
    /** Hộp trong khung lá cờ (gốc o, trục ax) [lo, hi] có tam giác nào không. */
    const boxHit = (o, ax, lo, hi, keep = null) => {
      const c = o.clone(), h = [0, 1, 2].map((k) => (hi[k] - lo[k]) / 2);
      for (let k = 0; k < 3; k++) c.addScaledVector(ax[k], (lo[k] + hi[k]) / 2);
      const R = Math.hypot(...h);
      const seen = new Set();
      for (let i = Math.floor((c.x - R) / CELL); i <= Math.floor((c.x + R) / CELL); i++) for (let k = Math.floor((c.z - R) / CELL); k <= Math.floor((c.z + R) / CELL); k++) {
        for (const t of grid.get(key(i, k)) ?? []) {
          if (seen.has(t)) continue; seen.add(t);
          if ((!keep || keep(tris[t], o, ax)) && triBox(tris[t], c, ax, h)) {
            if (why) why.push(tris[t].map((p) => { const d = p.clone().sub(o); return [d.dot(ax[0]), d.dot(ax[1]), d.dot(ax[2])].map((v) => +v.toFixed(2)); }));
            if (!why || why.length > 6) return true;
          }
        }
      }
      return !!why?.length;
    };
    let why = null;
    const ray = new THREE.Ray(), hitP = new THREE.Vector3();
    /** Tia từ p theo d: khoảng cách tới tam giác gần nhất (≤ max) hoặc Infinity. */
    const rayHit = (p, d, max) => {
      let best = Infinity; const seen = new Set();
      ray.set(p, d);
      for (let s = 0; s <= max; s += CELL / 2) {
        const q = p.clone().addScaledVector(d, s);
        for (const t of grid.get(key(Math.floor(q.x / CELL), Math.floor(q.z / CELL))) ?? []) {
          if (seen.has(t)) continue; seen.add(t);
          const [a, b, c] = tris[t];
          if (ray.intersectTriangle(a, b, c, false, hitP)) best = Math.min(best, hitP.distanceTo(p));
        }
        if (best <= s) break;
      }
      return best <= max ? best : Infinity;
    };

    // ── Đánh giá một chỗ cắm cờ ──
    const judge = (f) => {
      const out = WF.wallOut(f), up = new THREE.Vector3(0, 1, 0), along = new THREE.Vector3(out.z, 0, -out.x);
      const ax = [along, up, out], o = new THREE.Vector3(f.x, f.y, f.z);
      const spec = WF.wallFlagSpecs([f])[0], fr = MF.flagFrame(spec);
      const pts = [o.clone(), new THREE.Vector3(...spec.top)];
      for (let u = 0; u <= 1; u += 0.25) for (let v = 0; v <= 1; v += 0.5) pts.push(fr.top.clone().addScaledVector(fr.fly, u * fr.w).addScaledVector(fr.down, v * fr.h));
      const loc = pts.map((p) => { const d = p.clone().sub(o); return [d.dot(along), d.dot(up), d.dot(out)]; });
      const lo = [0, 1, 2].map((k) => Math.min(...loc.map((p) => p[k]))), hi = [0, 1, 2].map((k) => Math.max(...loc.map((p) => p[k])));
      const bad = [];
      // chân cột trên mặt tường thật
      const wall = rayHit(o.clone().addScaledVector(out, 1), out.clone().negate(), 1.6);
      if (!(Math.abs(wall - 1) < 0.2)) bad.push(`không có tường sát chân cột (tia gặp ở ${Number.isFinite(wall) ? (1 - wall).toFixed(2) : '∞'} m)`);
      const wallUp = rayHit(o.clone().addScaledVector(out, 1).add(new THREE.Vector3(0, 0.8, 0)), out.clone().negate(), 1.6);
      const wallUp2 = rayHit(o.clone().addScaledVector(out, 1).add(new THREE.Vector3(0, 1.4, 0)), out.clone().negate(), 1.6);
      if (!(Math.abs(wallUp - 1) < 0.3) || !(Math.abs(wallUp2 - 1) < 0.3)) bad.push('tường không cao quá chân cột 1,4 m');
      if (whyOn) why = [];
      if (boxHit(o, ax, [lo[0] - LIM.side - LIM.wave, lo[1] - LIM.below, LIM.front], [hi[0] + LIM.side + LIM.wave, hi[1] + LIM.above, hi[2] + LIM.wave])) bad.push('vướng hình quanh lá cờ (ban công / mái hiên / biển / máy lạnh)' + (why ? ' ' + JSON.stringify(why.slice(0, 4)) + ` hộp ${JSON.stringify([lo, hi].map((a) => a.map((v) => +v.toFixed(2))))}` : ''));
      why = null;
      if (boxHit(o, ax, [lo[0], lo[1], hi[2] + LIM.wave], [hi[0], hi[1] + 0.5, LIM.street])) bad.push(`trước lá cờ không thoáng ${LIM.street} m (ngõ chật)`);
      // không cắm vào cửa sổ: sau cột và cả lá cờ (thêm 0,6 m mỗi bên: cửa chớp hai bên ô kính) không có ô cửa — mặt hướng ra phố lệch khỏi mặt tường (kính lõm vào,
      // cửa chớp / khung nhô ra) và cao ≥ 0,45 m. Gờ ngang giữa các tầng (mỏng) không tính.
      const windowish = (tri, o, ax) => {
        if (tri.glass) return true;   // kính cửa sổ (Hà Nội, Sài Gòn: phẳng đúng mặt tường, chỉ khác vật liệu)
        const d = tri.map((p) => p.clone().sub(o).dot(ax[2]));
        const nrm = new THREE.Vector3().crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0]));
        const len = nrm.length();
        if (len < 1e-9 || Math.abs(nrm.dot(ax[2])) / len < 0.9) return false;
        const off = (d[0] + d[1] + d[2]) / 3 + 0.02;   // so với mặt tường (chân cột đặt cách tường 2 cm)
        if (Math.abs(off) < 0.05 || Math.abs(off) > 0.45) return false;
        const ys = tri.map((p) => p.clone().sub(o).dot(ax[1])), xs = tri.map((p) => p.clone().sub(o).dot(ax[0]));
        const hgt = Math.max(...ys) - Math.min(...ys), wid = Math.max(...xs) - Math.min(...xs);
        return hgt >= 0.45 && hgt <= 2.6 && wid <= 2.5;   // mặt lớn hơn là chính mặt tường
      };
      // chân cột phải trên mặt tường chính: sau nó không còn mặt tường lớn (không thì chân cột đang ở khung cửa / ống nhô)
      const wallBehind = (tri, o, ax) => {
        const d = tri.map((p) => p.clone().sub(o).dot(ax[2])), off = (d[0] + d[1] + d[2]) / 3;
        const nrm = new THREE.Vector3().crossVectors(tri[1].clone().sub(tri[0]), tri[2].clone().sub(tri[0]));
        const len = nrm.length();
        if (len < 1e-9 || Math.abs(nrm.dot(ax[2])) / len < 0.9 || off > -0.14 || off < -0.45) return false;
        const ys = tri.map((p) => p.clone().sub(o).dot(ax[1]));
        return Math.max(...ys) - Math.min(...ys) > 2.6;
      };
      if (whyOn) why = [];
      if (boxHit(o, ax, [-0.1, -0.1, -0.45], [0.1, 0.1, -0.14], wallBehind)) bad.push('chân cột trên khung cửa / vật nhô, không trên tường' + (why ? ' ' + JSON.stringify(why.slice(0, 3)) : ''));
      why = null;
      if (whyOn) why = [];
      if (boxHit(o, ax, [Math.min(lo[0], 0) - 0.6, -0.5, -0.45], [Math.max(hi[0], 0) + 0.6, hi[1] + 0.3, 0.45], windowish)) bad.push('cắm vào chỗ có cửa sổ' + (why ? ' ' + JSON.stringify(why.slice(0, 4)) : ''));
      why = null;
      // độ thoáng ra phố (điểm xếp hạng)
      let open = LIM.street;
      while (open < LIM.far && !boxHit(o, ax, [lo[0], lo[1], open], [hi[0], hi[1] + 0.5, open + 2])) open += 2;
      return { bad, open };
    };

    if (dumpOn) {
      const f = spot[0], out = WF.wallOut(f), up = new THREE.Vector3(0, 1, 0), along = new THREE.Vector3(out.z, 0, -out.x);
      const ax = [along, up, out], o = new THREE.Vector3(f.x, f.y, f.z), rows = [];
      why = [];
      const all = () => true;
      boxHit(o, ax, [-2.5, -1.5, -0.5], [2.5, 2.5, 0.5], (tri) => { const d = tri.map((p) => { const q = p.clone().sub(o); return [q.dot(along), q.dot(up), q.dot(out)]; });
        const xs = d.map((v) => v[0]), ys = d.map((v) => v[1]), zs = d.map((v) => v[2]);
        rows.push([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys), Math.min(...zs), Math.max(...zs)].map((v) => +v.toFixed(2)).join(' '));
        return false; });
      why = null;
      return { mode: 'dump', rows: [...new Set(rows)].slice(0, 120) };
    }
    if (mode === 'check') {
      const list = spot ?? WF.WALL_FLAGS[md.id] ?? [];
      return { mode, tris: tris.length, rows: list.map((f) => ({ f, ...judge(f) })) };
    }

    // ── Dò mặt tường nhìn ra phố từ khối va chạm nhà ──
    const boxes = md.boxes, solid = (x, y, z) => boxes.some((b) => x > b.minX && x < b.maxX && y > b.minY && y < b.maxY && z > b.minZ && z < b.maxZ);
    const cands = [], reasons = {};
    const tall = boxes.filter((b) => b.maxY - b.minY > 6 && (b.maxX - b.minX) * (b.maxZ - b.minZ) > 6);
    for (const b of tall) {
      const faces = [
        [[1, 0], b.maxX, (t) => [b.maxX, t], b.minZ, b.maxZ],
        [[-1, 0], b.minX, (t) => [b.minX, t], b.minZ, b.maxZ],
        [[0, 1], b.maxZ, (t) => [t, b.maxZ], b.minX, b.maxX],
        [[0, -1], b.minZ, (t) => [t, b.minZ], b.minX, b.maxX],
      ];
      for (const [[nx, nz], , at, t0, t1] of faces) {
        for (let t = t0 + 1.6; t <= t1 - 1.6; t += 0.75) {
          const [x, z] = at(t);
          const gy = supportBelow(boxes, x + nx * 2.5, 3.2, z + nz * 2.5, 0.05, 6);
          if (!Number.isFinite(gy)) continue;
          for (const dy of [3.8, 4.1, 4.4, 4.7, 5.0, 5.3, 5.6, 5.9, 6.2]) {
            const y = gy + dy;
            if (y > b.maxY - 0.8) continue;
            if (!solid(x - nx * 0.3, y, z - nz * 0.3) || solid(x + nx * 0.3, y, z + nz * 0.3)) continue;
            // đặt chân cột đúng mặt tường của hình (khối va chạm có thể lệch mặt tiền vài phân)
            const p = new THREE.Vector3(x + nx * 1, y, z + nz * 1), d = rayHit(p, new THREE.Vector3(-nx, 0, -nz), 1.5);
            if (!Number.isFinite(d)) continue;
            const f = { x: +(x + nx * (1 - d + 0.02)).toFixed(2), y: +y.toFixed(2), z: +(z + nz * (1 - d + 0.02)).toFixed(2), yaw: Math.round(THREE.MathUtils.radToDeg(Math.atan2(nx, nz))) };
            if (!solid(f.x - nx * 0.3, f.y, f.z - nz * 0.3) || solid(f.x + nx * 0.3, f.y, f.z + nz * 0.3)) continue;
            // trước mặt là chỗ người chơi đi tới được (ô lưới đi lại không phải '#')
            const cs = md.size / md.grid.length, cx = Math.floor((x + nx * 3 - md.origin) / cs), cz = Math.floor((z + nz * 3 - md.origin) / cs);
            if ((md.grid[cz]?.[cx] ?? '#') === '#') continue;
            const j = judge(f);
            if (!j.bad.length) cands.push({ f, open: j.open, h: dy });
            for (const r of j.bad) { const k = r.slice(0, 40); reasons[k] = (reasons[k] ?? 0) + 1; }
          }
        }
      }
    }
    // rải khắp map: mỗi lá tiếp theo là chỗ xa các lá đã chọn nhất (trong số chỗ thoáng), phạt chân cột lệch tầm tầng 2
    const good = cands.filter((c) => c.open >= 14);
    const pool = good.length >= n ? good : cands;
    const pick = [];
    const cost = (c) => Math.abs(c.h - 4.7) * 6;
    while (pick.length < n && pool.length) {
      let best = null, bs = -Infinity;
      for (const c of pool) {
        const d = pick.length ? Math.min(...pick.map((p) => Math.hypot(p.f.x - c.f.x, p.f.z - c.f.z))) : 100 - Math.hypot(c.f.x, c.f.z) * 0.5;
        if (pick.length && d < LIM.spacing) continue;
        const sc = d - cost(c) + c.open * 0.3;
        if (sc > bs) { bs = sc; best = c; }
      }
      if (!best) break;
      pick.push(best);
    }
    return { mode, tris: tris.length, cands: cands.length, pick, reasons };
  }, { mode, n, dumpOn: process.argv.includes('--dump'), whyOn: process.argv.includes('--why'), spot: (() => { const a = process.argv.find((x) => x.startsWith('--spot='))?.slice(7); if (!a) return null; const [x, y, z, yaw] = a.split(',').map(Number); return [{ x, y, z, yaw }]; })() });
  console.log(`${map}: ${res.tris} tam giác`);
  if (res.mode === 'dump') { console.log('x0 x1 y0 y1 z0 z1 (dọc tường, lên, ra phố)'); for (const r of res.rows) console.log(r); }
  else if (res.mode === 'check') {
    for (const r of res.rows) {
      console.log(`${r.bad.length ? 'HỎNG' : 'đạt '} (${r.f.x}, ${r.f.y}, ${r.f.z}) yaw ${r.f.yaw}  thoáng ${r.open} m${r.bad.length ? '  — ' + r.bad.join('; ') : ''}`);
    }
    if (res.rows.some((r) => r.bad.length)) code = 1;
  } else {
    console.log('lý do loại:', res.reasons);
    console.log(`${res.cands} chỗ đạt; chọn ${res.pick.length}:`);
    for (const p of res.pick) console.log(`    { x: ${p.f.x}, y: ${p.f.y}, z: ${p.f.z}, yaw: ${p.f.yaw} },   // thoáng ${p.open} m`);
  }
} finally { await browser.close(); await server.close(); }
process.exit(code);
