// Soát lỗ va chạm của bản đồ: so HÌNH (mesh nhìn thấy) với HỘP VA CHẠM, rồi (tuỳ chọn) sinh hộp bù sát hình.
// - BẮN XUYÊN: bắn nhiều tia (thẳng và xiên, nhiều độ cao) vào từng vật; tia chạm hình vật mà đạn (hộp chặn đạn)
//   đi qua hết bề dày vật rồi bay tiếp → vật có kẽ hở cho đạn (thường là bắn xiên qua góc vật / vật thiếu hộp).
// - ĐI XUYÊN: chỗ người (hình trụ bán kính 0,4 m, cao 1,2 m khi ngồi) đứng lọt được mà thân lại nằm trong hình vật
//   (vật thiếu hộp, hay hộp chỉ là lớp vỏ mỏng như bồn cây rỗng ruột).
// Vật lỗi được chia khối nhỏ (điểm nằm trong hình vật mà ngoài hộp chặn), gộp lại thành hộp → src/world/maps/holePatch.json.
// Bỏ qua: vật cao hơn 4,5 m (mái, ngọn cây trên đầu), mái vải che sạp, kính, đèn lồng (đạn xuyên qua là đúng), vật rất nhỏ,
// biển hiệu mỏng treo cao hơn đầu.
// Chạy: node scripts/map-holes.mjs [--map=hue,ha_noi,sai_gon] [--write]
//   --near=x0,z0,x1,z1: chỉ soát vật có tâm trong vùng này (sửa một chỗ thì soát một chỗ, vài giây); không dùng chung với --write
//   → production/qa/map-holes-<map>.json (danh sách lỗi); --write: ghi lại hộp bù cho các bản đồ đã soát.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const maps = (process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue,ha_noi,sai_gon').split(',');
const write = process.argv.includes('--write'), add = process.argv.includes('--add');   // --add: giữ hộp bù cũ, chỉ thêm hộp cho chỗ còn hở (cành cây xiên)
const zone = process.argv.find((a) => a.startsWith('--near='))?.slice(7).split(',').map(Number) ?? null;
if (zone && write) throw new Error('--near chỉ để soát: ghi lại hộp bù thì phải soát cả bản đồ');
const PATCH = 'src/world/maps/holePatch.json';
const patch = JSON.parse(readFileSync(PATCH, 'utf8'));
// SHOT_URL: dùng máy chủ đang chạy sẵn (không tự tải lại trang khi có người lưu tệp giữa lúc soát)
const server = process.env.SHOT_URL ? null : await createServer({ server: { port: 0, strictPort: false, hmr: false }, logLevel: 'error' });
await server?.listen();
const url = (process.env.SHOT_URL ?? server.resolvedUrls.local[0]) + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--mute-audio'] }); break; } catch {} }
mkdirSync('production/qa', { recursive: true });
try {
  for (const map of maps) {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
    page.on('pageerror', (e) => console.log('pageerror', e.message));
    await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: 'medium', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
    await page.goto(url, { waitUntil: 'load', timeout: 180000 });
    // Sảnh chỉ dựng map lúc vào trận: bấm chơi rồi mới có hình để soát
    await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
    await page.click('#play', { timeout: 120000 });
    await page.waitForFunction((m) => !!window.__game && window.__game.map.id === m && window.__game.mapRoot?.children.length > 0, map, { timeout: 180000 });
    await page.waitForTimeout(3000);
    const t0 = Date.now();
    const res = await page.evaluate(async ({ old, rebuild, zone }) => {
      const col = await import('/src/world/collision.ts');
      const g = window.__game, root = g.mapRoot;
      // Soát lại từ đầu khi ghi: bỏ các hộp bù cũ khỏi danh sách hộp
      const same = (b, p) => b.kind === p[0] && Math.abs(b.minX - p[1]) < 1e-6 && Math.abs(b.minY - p[2]) < 1e-6 && Math.abs(b.minZ - p[3]) < 1e-6
        && Math.abs(b.maxX - p[4]) < 1e-6 && Math.abs(b.maxY - p[5]) < 1e-6 && Math.abs(b.maxZ - p[6]) < 1e-6;
      const all = rebuild ? g.boxes.filter((b) => !old.some((p) => same(b, p))) : g.boxes;
      const shotBoxes = all.filter((b) => !b.noShot && b.kind !== 'boundary');
      const moveBoxes = all.filter((b) => !b.shotOnly && b.kind !== 'boundary');
      const fullBoxes = all.filter((b) => !b.shotOnly && !b.noShot && b.kind !== 'boundary');
      // Lưới 2 m cho tra hộp nhanh
      const G = 2, grid = new Map();
      const cellsOf = (x0, x1, z0, z1) => { const r = []; for (let i = Math.floor(x0 / G); i <= Math.floor(x1 / G); i++) for (let k = Math.floor(z0 / G); k <= Math.floor(z1 / G); k++) r.push(i * 10007 + k); return r; };
      for (const b of all) if (b.kind !== 'boundary') for (const k of cellsOf(b.minX, b.maxX, b.minZ, b.maxZ)) { let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(b); }
      const near = (x0, x1, z0, z1) => { const s = new Set(); for (const k of cellsOf(x0, x1, z0, z1)) for (const b of grid.get(k) ?? []) s.add(b); return [...s]; };
      const inside = (b, x, y, z) => col.insideSolid(b, x, y, z);
      const shapes = g.map.shapes ?? [];
      const penShapes = shapes.filter((b) => col.PENETRABLE[b.kind]);
      root.updateMatrixWorld(true);
      const comps = [];
      const r2 = (v) => Math.round(v * 100) / 100;
      // ── Tách vật rời (tam giác dính nhau qua đỉnh chung) ──
      const addMesh = (o, mw, label, mat) => {
        const geo = o.geometry, pos = geo.getAttribute('position'), idx = geo.index;
        if (!pos) return;
        const n = idx ? idx.count : pos.count, e = mw.elements;
        const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; };
        const key = (p) => `${Math.round(p[0]*200)},${Math.round(p[1]*200)},${Math.round(p[2]*200)}`;
        const id = new Map(), par = [];
        const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
        const vid = (p) => { const k = key(p); let v = id.get(k); if (v === undefined) { v = par.length; par.push(v); id.set(k, v); } return v; };
        const tri = [];
        for (let t = 0; t + 2 < n; t += 3) {
          const ps = [0, 1, 2].map((k) => W(idx ? idx.getX(t + k) : t + k));
          if (zone && (ps[0][0] < zone[0] - 8 || ps[0][2] < zone[1] - 8 || ps[0][0] > zone[2] + 8 || ps[0][2] > zone[3] + 8)) continue;
          const vs = ps.map(vid);
          if (vs[0] === vs[1] || vs[1] === vs[2] || vs[0] === vs[2]) continue;
          par[find(vs[1])] = find(vs[0]); par[find(vs[2])] = find(vs[0]);
          tri.push([vs[0], ps]);
        }
        const by = new Map();
        for (const [v, ps] of tri) {
          const r = find(v); let c = by.get(r);
          if (!c) { c = { mesh: label, mat, min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9], t: [] }; by.set(r, c); }
          for (const p of ps) { for (let k = 0; k < 3; k++) { c.min[k] = Math.min(c.min[k], p[k]); c.max[k] = Math.max(c.max[k], p[k]); } c.t.push(p[0], p[1], p[2]); }
        }
        comps.push(...by.values());
      };
      root.traverse((o) => {
        if (!o.isMesh) return;
        let hid = false;
        for (let q = o; q; q = q.parent) if (!q.visible || /^(Collision|Markers|decals|sky|backdrop|col_)/i.test(q.name ?? '')) hid = true;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        if (hid || mats.some((mt) => /water|decal|lake|sky|cloud/i.test(mt?.name ?? '') || (mt?.transparent && mt.opacity < 0.6))) return;
        const mat = mats.map((m) => m?.name ?? '').join(',');
        const label = `${o.name || o.parent?.name || '?'} [${mat}]`;
        if (o.isInstancedMesh) {
          const im = new o.matrixWorld.constructor();
          for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); im.premultiply(o.matrixWorld); addMesh(o, im, `${label}#${i}`, mat); }
        } else addMesh(o, o.matrixWorld, label, mat);
      });
      // ── Tia vs tam giác của một vật ──
      const hitsOf = (c, o, d) => {
        const T = c.t, out = [];
        for (let i = 0; i < T.length; i += 9) {
          const e1x = T[i+3]-T[i], e1y = T[i+4]-T[i+1], e1z = T[i+5]-T[i+2];
          const e2x = T[i+6]-T[i], e2y = T[i+7]-T[i+1], e2z = T[i+8]-T[i+2];
          const px = d.y*e2z - d.z*e2y, py = d.z*e2x - d.x*e2z, pz = d.x*e2y - d.y*e2x;
          const det = e1x*px + e1y*py + e1z*pz;
          if (Math.abs(det) < 1e-12) continue;
          const inv = 1 / det, sx = o.x-T[i], sy = o.y-T[i+1], sz = o.z-T[i+2];
          const u = (sx*px + sy*py + sz*pz) * inv; if (u < 0 || u > 1) continue;
          const qx = sy*e1z - sz*e1y, qy = sz*e1x - sx*e1z, qz = sx*e1y - sy*e1x;
          const v = (d.x*qx + d.y*qy + d.z*qz) * inv; if (v < 0 || u + v > 1) continue;
          const t = (e2x*qx + e2y*qy + e2z*qz) * inv; if (t > 1e-4) out.push(t);
        }
        return out;
      };
      // Điểm nằm trong hình vật: tia bốn hướng ngang và tia thẳng lên đều cắt hình vật một số lẻ lần
      const DIRS = [[1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1], [0, 1, 0]].map(([x, y, z]) => ({ x, y, z }));
      const UP = { x: 0, y: 1, z: 0 }, DOWN = { x: 0, y: -1, z: 0 };
      const enclosed = (c, x, y, z) => DIRS.every((d) => hitsOf(c, { x, y, z }, d).length % 2 === 1);
      const PR = 0.4, CROUCH = 1.2, EDGE = 0.16;
      const shots = [], walks = [], fixes = [];
      const M0 = g.map.origin, M1 = g.map.origin + g.map.size;
      for (const c of comps) {
        const [x0, y0, z0] = c.min, [x1, y1, z1] = c.max;
        const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
        if (zone && (cx < zone[0] || cz < zone[1] || cx > zone[2] || cz > zone[3])) continue;
        if (cx < M0 || cx > M1 || cz < M0 || cz > M1) continue;   // ngoài bản đồ (cảnh nền)
        if (sx > 14 || sz > 14 || y0 > 4.5) continue;               // vỏ nhà lớn / mái, vật trên cao
        if (Math.max(sx, sz) < 0.3 || sy < 0.15 || Math.min(sx, sz) < 0.06) continue;   // vật nhỏ, tấm mỏng, dây
        if (/cloth|awning|glass|lamp|lantern|hue-leaf|tree-leaf|dua-pho-la/i.test(c.mat + ' ' + c.mesh)) continue;   // mái vải, kính, đèn lồng, tán cây cảnh Huế: đạn xuyên qua là đúng
        const boxesN = near(x0 - 0.5, x1 + 0.5, z0 - 0.5, z1 + 0.5);
        const shotN = boxesN.filter((b) => !b.noShot), moveN = boxesN.filter((b) => !b.shotOnly);
        const info = { mesh: c.mesh, min: c.min.map(r2), max: c.max.map(r2), tris: c.t.length / 9 };
        // Bắn xuyên: 16 hướng × 3 độ cao × 3 điểm ngắm lệch ngang (extra: hộp bù đang thử, tính như hộp thật)
        const D = Math.max(sx, sz) / 2 + 3;
        const shotStats = (extra) => {
          let valid = 0, through = 0, straight = 0;
          for (let a = 0; a < 16; a++) {
            const ang = a * Math.PI / 8, dx = Math.cos(ang), dz = Math.sin(ang);
            for (const fy of [0.2, 0.5, 0.8]) for (const off of [-0.35, 0, 0.35]) {
              const h = y0 + sy * fy, px = cx - dz * off * sx, pz = cz + dx * off * sz;
              const o = { x: px - dx * D, y: h, z: pz - dz * D }, d = { x: dx, y: 0, z: dz };
              if (o.y < 0.05 || shotBoxes.some((b) => inside(b, o.x, o.y, o.z))) continue;
              const hs = hitsOf(c, o, d);
              if (hs.length < 2) continue;
              const tIn = Math.min(...hs), tOut = Math.max(...hs);
              const hit = col.raycastWorld(all, o, d, tOut + 0.5);
              let tb = hit ? hit.t : Infinity;
              for (const e of extra) { const sp = col.rayAABBSpan(o, d, e, tOut + 0.5); if (sp && sp[0] < tb) tb = sp[0]; }
              if (tb < tIn - 0.05) continue;                          // vật khác chặn trước
              valid++;
              if (tb > tOut + 0.3) { through++; if (a % 4 === 0) straight++; }   // đạn đi qua hết vật và bay tiếp
            }
          }
          return { valid, through, straight };
        };
        const { valid, through, straight } = shotStats([]);
        // Biển hiệu / khung mỏng (< 20 cm) treo cao hơn đầu (> 2,2 m): đạn lọt qua mép không đáng kể → chỉ sửa nếu đi xuyên
        const thinHigh = y0 > 2.2 && Math.min(sx, sz) < 0.2;
        const shotBad = !thinHigh && valid >= 6 && through / valid >= 0.1;
        // Đi xuyên: chỗ đứng (mặt đất / đỉnh hộp) mà người ngồi lọt được, thân nằm trong hình vật
        const st = Math.max(0.15, Math.max(sx, sz) / 12);
        let stand = 0; const pts = [];
        for (let x = x0 + st / 2; x < x1; x += st) for (let z = z0 + st / 2; z < z1; z += st) {
          const feet = [col.floorAt(x, z), ...moveN.filter((b) => !b.ramp && x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ).map((b) => b.maxY)];
          for (const f of feet) {
            if (f + CROUCH < y0 || f > y1 - 0.1) continue;
            const ty = Math.min(f + CROUCH - 0.05, Math.max(f + 0.3, (y0 + y1) / 2));
            if (ty < y0 || ty > y1) continue;
            if (moveN.some((b) => b.minX < x + PR && b.maxX > x - PR && b.minZ < z + PR && b.maxZ > z - PR && b.minY < f + CROUCH && b.maxY > f + 0.02)) continue;
            if (!enclosed(c, x, ty, z)) continue;
            stand++; if (pts.length < 3) pts.push([r2(x), r2(f), r2(z)]);
          }
        }
        if (!shotBad && !stand) continue;
        // ── Hộp bù: chia khối nhỏ điểm trong hình vật mà ngoài hộp chặn cả người lẫn đạn, rồi gộp ──
        // Ô ≤ 0,3 m, mỗi trục ít nhất 4 ô (ô không nhỏ hơn 6 cm) để bắt được gờ mỏng (trụ góc tường nhô 12 cm)
        const cells = (len) => Math.max(1, Math.ceil(len / 0.3), Math.min(4, Math.floor(len / 0.06)));
        const nx = cells(sx), ny = cells(sy), nz = cells(sz);
        const vx = sx / nx, vy = sy / ny, vz = sz / nz;
        const fullN = boxesN.filter((b) => !b.shotOnly && !b.noShot);
        // Loại hộp: theo vật bao ngoài (hộp bọc của file bản đồ) nếu có, không thì theo vật liệu
        const sh = shapes.find((s) => cx > s.minX && cx < s.maxX && cz > s.minZ && cz < s.maxZ && (y0 + y1) / 2 > s.minY && (y0 + y1) / 2 < s.maxY && s.kind !== 'boundary');
        const kind = sh && sh.kind !== 'wall' ? sh.kind : /wood|go_|timber/i.test(c.mat) ? 'wood' : /leaf|tree|petal|bonsai|foliage/i.test(c.mat) ? 'planter' : /glass|cloth|fabric/i.test(c.mat) ? 'stall' : 'wall';
        // box: lấp cả hộp bao (vật hình hộp, hay hình không kín mà chia khối không bắt được)
        const fill = (box) => {
          const vox = new Uint8Array(nx * ny * nz), out = [];
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
            const x = x0 + (i + 0.5) * vx, y = y0 + (j + 0.5) * vy, z = z0 + (k + 0.5) * vz;
            // Sát hộp có sẵn (≤ 16 cm, cùng độ cao): gờ trang trí ốp tường, trụ ốp góc… người (bán kính 0,4 m) không chạm
            // tới, đạn lọt mép vài cm không đáng kể → bỏ, để không thu hẹp lối đi / chạm mái hiên
            if (fullN.some((b) => inside(b, x, y, z) || (!b.ramp && y > b.minY && y < b.maxY && x > b.minX - EDGE && x < b.maxX + EDGE && z > b.minZ - EDGE && z < b.maxZ + EDGE))) continue;
            // Ruột vật đạn xuyên được (thùng gỗ, sạp, xe máy; hộp là lớp vỏ có hộp nắp phía trên): giữ nguyên để vẫn
            // bắn xuyên được như trước. Phần hình cao hơn mọi hộp của cột đó (đứng trên chồng thùng bị lún) thì vẫn lấp.
            const inPen = penShapes.some((b) => inside(b, x, y, z));
            if (inPen && fullN.some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ && b.minY >= y)) continue;
            if ((!box || inPen) && !enclosed(c, x, y, z)) continue;
            // Lấp theo hộp bao: vẫn phải có hình vật ở cả phía trên lẫn phía dưới điểm (không lấp khoảng trống trên vật thấp hơn)
            if (box && !(hitsOf(c, { x, y, z }, UP).length && hitsOf(c, { x, y, z }, DOWN).length)) continue;
            vox[(i * ny + j) * nz + k] = 1;
          }
          const at = (i, j, k) => vox[(i * ny + j) * nz + k] === 1;
          const fl = (a) => Math.floor(a * 100) / 100, ce = (a) => Math.ceil(a * 100) / 100;
          for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) {
            if (!at(i, j, k)) continue;
            let k1 = k; while (k1 + 1 < nz && at(i, j, k1 + 1)) k1++;
            let i1 = i; const rowOk = (ii) => { for (let kk = k; kk <= k1; kk++) if (!at(ii, j, kk)) return false; return true; };
            while (i1 + 1 < nx && rowOk(i1 + 1)) i1++;
            let j1 = j; const layOk = (jj) => { for (let ii = i; ii <= i1; ii++) for (let kk = k; kk <= k1; kk++) if (!at(ii, jj, kk)) return false; return true; };
            while (j1 + 1 < ny && layOk(j1 + 1)) j1++;
            for (let ii = i; ii <= i1; ii++) for (let jj = j; jj <= j1; jj++) for (let kk = k; kk <= k1; kk++) vox[(ii * ny + jj) * nz + kk] = 2;
            out.push([kind, fl(x0 + i * vx), fl(Math.max(0, y0 + j * vy)), fl(z0 + k * vz), ce(x0 + (i1 + 1) * vx), ce(y0 + (j1 + 1) * vy), ce(z0 + (k1 + 1) * vz)]);
          }
          return out;
        };
        const tris = c.t.length / 9;
        let mine = fill(tris <= 12);
        if (shotBad && (tris <= 60 || (tris <= 120 && Math.max(sx, sz) <= 1.5))) {   // vật nhỏ: hộp bao không chắn lối đi nào
          const asBox = (l) => l.map(([k, a, b2, c2, d, e, f]) => ({ kind: k, minX: a, minY: b2, minZ: c2, maxX: d, maxY: e, maxZ: f }));
          const st2 = shotStats(asBox(mine));
          if (st2.valid >= 6 && st2.through / st2.valid >= 0.1) mine = fill(true);
        }
        // Chỉ báo vật còn chỗ cần lấp (gờ ốp sát tường bị bỏ qua thì không tính là lỗi)
        if (!mine.length) continue;
        if (shotBad) shots.push({ ...info, valid, through, frac: r2(through / valid), straight });
        if (stand > 0) walks.push({ ...info, stand, pts });
        fixes.push(...mine);
      }
      return { comps: comps.length, shots, walks, fixes };
    }, { old: patch[map] ?? [], rebuild: write, zone });
    writeFileSync(`production/qa/map-holes-${map}.json`, JSON.stringify({ comps: res.comps, shots: res.shots, walks: res.walks }, null, 1));
    console.log(map, '| vật:', res.comps, '| bắn xuyên:', res.shots.length, '| đi xuyên:', res.walks.length, '| hộp bù:', res.fixes.length, `| ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (write) patch[map] = res.fixes; else if (add) patch[map] = [...(patch[map] ?? []), ...res.fixes];
    await page.close();
  }
  if (write || add) writeFileSync(PATCH, '{\n' + Object.entries(patch).map(([k, l]) => ` "${k}": [\n${l.map((b) => '  ' + JSON.stringify(b)).join(',\n')}\n ]`).join(',\n') + '\n}\n');
} finally { await browser.close(); await server?.close(); }
