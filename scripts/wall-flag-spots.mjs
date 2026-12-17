// Dò chỗ treo cờ theo hình mặt tiền, kể cả khi biển và cửa kính phẳng với tường.
// node scripts/wall-flag-spots.mjs <map> --check
// node scripts/wall-flag-spots.mjs <map> --find --n=12
// Dùng --why để xem phần gây vướng hoặc --spot=x,y,z,yaw để kiểm riêng một vị trí.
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
  const res = await page.evaluate(async ({ mode, n, whyOn, spot }) => {
    const THREE = await import((await (await fetch('/src/game/meshes.ts')).text()).match(/from ["']([^"']*three\.js[^"']*)["']/)[1]);
    const WF = await import('/src/world/wallFlags.ts');
    const { flagFrame } = await import('/src/world/meshFlags.ts');
    const { supportBelow } = await import('/src/world/collision.ts');
    const g = window.__game, md = g.map;
    const LIM = { far: 20, spacing: 12 };
    const fromSpawn = [md.spawns.attack[0], md.spawns.defend[0]].map((p) => g.nav.distanceField(p.x, p.z, p.y));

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
    const add = (a, b, c, fixture) => {
      if (Math.max(a.y, b.y, c.y) < 2) return;
      const t = tris.length; const tr = [a.clone(), b.clone(), c.clone()]; tr.fixture = fixture; tris.push(tr);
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
        const isFixture = (m) => !!m && /glass|window|kinh|sign|billboard/i.test(m.name ?? '');
        const groups = Array.isArray(o.material) && geo.groups.length ? geo.groups : null;
        for (let t = 0; t < nT; t++) {
          let mat = Array.isArray(o.material) ? null : o.material;
          if (groups) { const gi = groups.find((gr) => t * 3 >= gr.start && t * 3 < gr.start + gr.count); mat = gi ? o.material[gi.materialIndex] : null; }
          const i0 = idx ? idx.getX(t * 3) : t * 3, i1 = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, i2 = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          va.fromBufferAttribute(pos, i0).applyMatrix4(M); vb.fromBufferAttribute(pos, i1).applyMatrix4(M); vc.fromBufferAttribute(pos, i2).applyMatrix4(M);
          add(va, vb, vc, isFixture(mat));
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
      const { offset } = WF.WALL_FLAG;
      const mount = 0.24;
      const bad = [];
      const back = out.clone().negate();
      for (const u of [-mount, 0, mount]) for (const v of [-mount, 0, mount]) {
        const point = o.clone().addScaledVector(along, u).addScaledVector(up, v).addScaledVector(out, 1);
        if (Math.abs(rayHit(point, back, 1.45) - 1 - offset) > 0.035 && !bad.length) bad.push('uneven or missing wall');
      }
      const frame = flagFrame(WF.wallFlagSpecs([f])[0]);
      const hull = [o];
      for (const u of [0, 1]) for (const v of [0, 1]) {
        hull.push(frame.top.clone().addScaledVector(frame.fly, u * frame.w).addScaledVector(frame.down, v * frame.h));
      }
      const local = hull.map((p) => ax.map((axis) => p.clone().sub(o).dot(axis)));
      const lo = ax.map((_, i) => Math.min(...local.map((p) => p[i])));
      const hi = ax.map((_, i) => Math.max(...local.map((p) => p[i])));
      const nearbyLo = [Math.min(lo[0], -mount) - 0.18, -mount - 0.10, -0.22];
      const nearbyHi = [Math.max(hi[0], mount) + 0.18, hi[1] + 0.12, 0.35];
      if (whyOn) why = [];
      if (boxHit(o, ax, nearbyLo, nearbyHi, (tri) => tri.fixture)) bad.push('window or sign by flag' + (why?.length ? ' ' + JSON.stringify(why) : ''));
      why = null;
      if (boxHit(o, ax, [-mount, -mount, 0.01], [mount, mount, 0.24])) bad.push('obstruction at bracket');
      if (boxHit(o, ax, [lo[0] - 0.42, lo[1] - 0.3, 0.24], [hi[0] + 0.42, hi[1] + 0.45, hi[2] + 0.42])) bad.push('obstruction in waving cloth');
      const visibleFromPlay = [3, 5, 7].some((distance) => {
        const p = o.clone().addScaledVector(out, distance);
        p.y = supportBelow(md.boxes, p.x, Math.min(6, f.y - 0.7), p.z, 0.05, 8);
        if (!Number.isFinite(p.y) || !g.nav.isFree(p.x, p.z, p.y)) return false;
        if (!fromSpawn.every((field) => Number.isFinite(g.nav.distanceAt(field, p.x, p.z, p.y)))) return false;
        p.y += 1.65;
        const sight = frame.top.clone().addScaledVector(frame.fly, 0.55).sub(p);
        return !Number.isFinite(rayHit(p, sight.clone().normalize(), sight.length() - 0.06));
      });
      if (!visibleFromPlay) bad.push('not visible from playable space connected to both spawns');
      let open = hi[2] + 0.42;
      while (open < LIM.far && !boxHit(o, ax, [lo[0], lo[1], open], [hi[0], hi[1], open + 2])) open += 2;
      return { bad, open };
    };

    if (mode === 'check') {
      const list = spot ?? WF.WALL_FLAGS[md.id] ?? [];
      return { mode, tris: tris.length, rows: list.map((f) => ({ f, ...judge(f) })) };
    }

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
          for (let step = 0; step <= 27; step++) {
            const dy = 3.5 + step * 0.3, y = gy + dy;
            if (y > b.maxY - 0.8) continue;
            if (!solid(x - nx * 0.3, y, z - nz * 0.3) || solid(x + nx * 0.3, y, z + nz * 0.3)) continue;
            // đặt chân cột đúng mặt tường của hình (khối va chạm có thể lệch mặt tiền vài phân)
            const p = new THREE.Vector3(x + nx * 1, y, z + nz * 1), d = rayHit(p, new THREE.Vector3(-nx, 0, -nz), 1.5);
            if (!Number.isFinite(d)) continue;
            const f = { x: +(x + nx * (1 - d + WF.WALL_FLAG.offset)).toFixed(2), y: +y.toFixed(2), z: +(z + nz * (1 - d + WF.WALL_FLAG.offset)).toFixed(2), yaw: Math.round(THREE.MathUtils.radToDeg(Math.atan2(nx, nz))) };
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
    const pool = cands;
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
  }, { mode, n, whyOn: process.argv.includes('--why'), spot: (() => { const a = process.argv.find((x) => x.startsWith('--spot='))?.slice(7); if (!a) return null; const [x, y, z, yaw] = a.split(',').map(Number); return [{ x, y, z, yaw }]; })() });
  console.log(`${map}: ${res.tris} tam giác`);
  if (res.mode === 'check') {
    for (const r of res.rows) {
      console.log(`${r.bad.length ? 'HỎNG' : 'đạt '} (${r.f.x}, ${r.f.y}, ${r.f.z}) yaw ${r.f.yaw}  thoáng ${r.open.toFixed(1)} m${r.bad.length ? '  — ' + r.bad.join('; ') : ''}`);
    }
    if (res.rows.some((r) => r.bad.length)) code = 1;
  } else {
    console.log('lý do loại:', res.reasons);
    console.log(`${res.cands} chỗ đạt; chọn ${res.pick.length}:`);
    for (const p of res.pick) console.log(`    { x: ${p.f.x}, y: ${p.f.y}, z: ${p.f.z}, yaw: ${p.f.yaw} },   // thoáng ${p.open.toFixed(1)} m`);
  }
} finally { await browser.close(); await server.close(); }
process.exit(code);
