// Dò vật LƠ LỬNG trên bản đồ Huế ở mức tam giác: tách các khối hình hue2_* thành vật rời; vật "chạm" khi có đỉnh
// cách mặt đất / hộp va chạm / tam giác của vật khác ≤ TOUCH m. Vật gắn: chạm đất, hộp va chạm hoặc hình gốc của
// game (không phải hue2_*), rồi lan sang vật chạm nó. Vật không được lan tới là lơ lửng: tính khoảng rơi (thả thẳng
// xuống tới mặt đỡ gần nhất bên dưới) để gắn lại.
// Ra: production/qa/hue-float.json (báo cáo) và src/world/hue/hueFloatFix.json (game dời các vật đó khi tải bản đồ).
// Chạy lại mỗi khi sửa map_hue.glb: node scripts/hue-float.mjs
// Kiểm tra sau khi sửa (đo trên hình game đã gắn lại, không ghi file sửa): node scripts/hue-float.mjs --check
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import { createServer } from 'vite';
import { chromium } from 'playwright';
const check = process.argv.includes('--check');
// --pass: thêm một lượt, đo trên hình đã gắn các lượt trước (vật tựa lên vật vừa dời) rồi ghi thêm vào hueFloatFix.json
const pass2 = process.argv.includes('--pass');
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--mute-audio'] }); break; } catch {} }
try {
  const page = await browser.newPage({ viewport: { width: 800, height: 450 } });
  await page.addInitScript((check) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'hue', quality: 'high', volume: 0 }));
    if (!check) globalThis.__hueRawFloat = true;
  }, check || pass2);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game && !!window.__game.mapRoot.getObjectByName('hue_glb'), null, { timeout: 180000 });
  const res = await page.evaluate(() => {
    const TOUCH = 0.03, C = 1;   // ô lưới 1 m (theo x, z)
    const g = window.__game, root = g.mapRoot.getObjectByName('hue_glb');
    const boxes = g.boxes.filter((b) => b.kind !== 'boundary' && !b.noShot);
    root.updateMatrixWorld(true);
    // Tam giác: [ax,ay,az,bx,by,bz,cx,cy,cz], chủ (vật rời) — vật gốc của game: owner = -1 (luôn gắn)
    const T = [], owner = [];
    const comps = [];
    const hidden = (o) => { for (let q = o; q; q = q.parent) if (!q.visible || /^(Collision|Markers)$/.test(q.name)) return true; return false; };
    root.traverse((o) => {
      if (!o.isMesh || hidden(o) || /^(col_|koi)/.test(o.name)) return;
      const pos = o.geometry.getAttribute('position'), idx = o.geometry.index;
      if (!pos) return;
      const n = idx ? idx.count : pos.count, e = o.matrixWorld.elements;
      const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0]*x+e[4]*y+e[8]*z+e[12], e[1]*x+e[5]*y+e[9]*z+e[13], e[2]*x+e[6]*y+e[10]*z+e[14]]; };
      const own = o.name.startsWith('hue2_');
      if (!own) { for (let t = 0; t < n; t += 3) { const p = [0,1,2].flatMap((k) => W(idx ? idx.getX(t+k) : t+k)); T.push(p); owner.push(-1); } return; }
      const key = (p) => `${Math.round(p[0]*200)},${Math.round(p[1]*200)},${Math.round(p[2]*200)}`;
      const id = new Map(), par = [];
      const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
      const vid = (p) => { const k = key(p); let v = id.get(k); if (v === undefined) { v = par.length; par.push(v); id.set(k, v); } return v; };
      const local = [];
      for (let t = 0; t < n; t += 3) {
        const ps = [0,1,2].map((k) => W(idx ? idx.getX(t+k) : t+k));
        const vs = ps.map(vid);
        if (vs[0] === vs[1] && vs[1] === vs[2]) continue;
        par[find(vs[1])] = find(vs[0]); par[find(vs[2])] = find(vs[0]);
        local.push([vs[0], ps.flat(), t / 3]);
      }
      const map = new Map();
      for (const [v, p, lt] of local) {
        const r = find(v);
        let ci = map.get(r);
        if (ci === undefined) { ci = comps.length; map.set(r, ci); comps.push({ mesh: o.name, tris: [], local: [], min: [1e9,1e9,1e9], max: [-1e9,-1e9,-1e9] }); }
        const c = comps[ci];
        c.tris.push(T.length); c.local.push(lt); T.push(p); owner.push(ci);
        for (let k = 0; k < 9; k++) { const a = k % 3; c.min[a] = Math.min(c.min[a], p[k]); c.max[a] = Math.max(c.max[a], p[k]); }
      }
    });
    // Lưới 2D (x, z) chứa tam giác
    const grid = new Map(), cell = (x, z) => Math.floor(x / C) * 100003 + Math.floor(z / C);
    T.forEach((p, ti) => {
      const x0 = Math.min(p[0], p[3], p[6]) - TOUCH, x1 = Math.max(p[0], p[3], p[6]) + TOUCH, z0 = Math.min(p[2], p[5], p[8]) - TOUCH, z1 = Math.max(p[2], p[5], p[8]) + TOUCH;
      if (x1 - x0 > 200 || z1 - z0 > 200) return;
      for (let i = Math.floor(x0 / C); i <= Math.floor(x1 / C); i++) for (let k = Math.floor(z0 / C); k <= Math.floor(z1 / C); k++) { const key = i * 100003 + k; let l = grid.get(key); if (!l) grid.set(key, l = []); l.push(ti); }
    });
    // Khoảng cách điểm–tam giác (Ericson)
    const sub = (a, b) => [a[0]-b[0], a[1]-b[1], a[2]-b[2]], dot = (a, b) => a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const closest = (p, a, b, c) => {
      const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
      const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
      const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b;
      const vc = d1*d4 - d3*d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0]+ab[0]*v, a[1]+ab[1]*v, a[2]+ab[2]*v]; }
      const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
      const vb = d5*d2 - d1*d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0]+ac[0]*w, a[1]+ac[1]*w, a[2]+ac[2]*w]; }
      const va = d3*d6 - d5*d4; if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [b[0]+(c[0]-b[0])*w, b[1]+(c[1]-b[1])*w, b[2]+(c[2]-b[2])*w]; }
      const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
      return [a[0]+ab[0]*v+ac[0]*w, a[1]+ab[1]*v+ac[1]*w, a[2]+ab[2]*v+ac[2]*w];
    };
    const nearBox = (p) => boxes.some((b) => p[0] > b.minX - TOUCH && p[0] < b.maxX + TOUCH && p[1] > b.minY - TOUCH && p[1] < b.maxY + TOUCH && p[2] > b.minZ - TOUCH && p[2] < b.maxZ + TOUCH);
    // Hộp theo lưới cho nhanh
    const bgrid = new Map();
    for (const b of boxes) for (let i = Math.floor((b.minX - TOUCH) / C); i <= Math.floor((b.maxX + TOUCH) / C); i++) for (let k = Math.floor((b.minZ - TOUCH) / C); k <= Math.floor((b.maxZ + TOUCH) / C); k++) { const key = i * 100003 + k; let l = bgrid.get(key); if (!l) bgrid.set(key, l = []); l.push(b); }
    const anchored = new Array(comps.length).fill(false), nbr = comps.map(() => new Set());
    comps.forEach((c, ci) => {
      const seen = new Set();
      for (const ti of c.tris) for (let k = 0; k < 9; k += 3) {
        const p = [T[ti][k], T[ti][k+1], T[ti][k+2]], kk = p.join(',');
        if (seen.has(kk)) continue; seen.add(kk);
        if (p[1] <= TOUCH) { anchored[ci] = true; continue; }
        const key = cell(p[0], p[2]);
        if (!anchored[ci] && (bgrid.get(key) ?? []).some((b) => p[0] > b.minX - TOUCH && p[0] < b.maxX + TOUCH && p[1] > b.minY - TOUCH && p[1] < b.maxY + TOUCH && p[2] > b.minZ - TOUCH && p[2] < b.maxZ + TOUCH)) anchored[ci] = true;
        for (const tj of grid.get(key) ?? []) {
          const o = owner[tj];
          if (o === ci || (o >= 0 && nbr[ci].has(o)) || (o < 0 && anchored[ci])) continue;
          const q = T[tj];
          if (Math.min(q[1], q[4], q[7]) > p[1] + TOUCH || Math.max(q[1], q[4], q[7]) < p[1] - TOUCH) continue;
          const cp = closest(p, [q[0],q[1],q[2]], [q[3],q[4],q[5]], [q[6],q[7],q[8]]);
          const d = Math.hypot(cp[0]-p[0], cp[1]-p[1], cp[2]-p[2]);
          if (d <= TOUCH) { if (o < 0) anchored[ci] = true; else { nbr[ci].add(o); nbr[o].add(ci); } }
        }
      }
    });
    // Mái ngói (vật liệu hue-roof → khối hue2_static_5) dựng cố ý cao hơn cột (kèo ẩn bên trong): luôn coi là đã gắn,
    // không bao giờ dời; xà, kèo dính vào mái cũng thành đã gắn theo (người dùng yêu cầu giữ mái đúng chỗ, 2026-12-09)
    const ROOF_MESH = 'hue2_static_5';
    const roofBox = [];
    comps.forEach((c, ci) => { if (c.mesh === ROOF_MESH) { anchored[ci] = true; roofBox.push({ min: c.min, max: c.max }); } });
    const ok = anchored.slice(), q = [];
    ok.forEach((a, i) => a && q.push(i));
    while (q.length) { const i = q.pop(); for (const j of nbr[i]) if (!ok[j]) { ok[j] = true; q.push(j); } }
    // Nhóm vật lơ lửng dính nhau thành một cụm (rơi cùng nhau)
    const grp = new Array(comps.length).fill(-1), groups = [];
    comps.forEach((c, i) => {
      if (ok[i] || grp[i] >= 0) return;
      const gi = groups.length, list = [i]; grp[i] = gi;
      for (let s = 0; s < list.length; s++) for (const j of nbr[list[s]]) if (grp[j] < 0) { grp[j] = gi; list.push(j); }
      groups.push(list);
    });
    // Khoảng rơi: mỗi đỉnh thả thẳng xuống tới mặt đỡ gần nhất (mặt đất, nóc hộp, tam giác vật không thuộc cụm)
    const r2 = (v) => Math.round(v * 1000) / 1000;
    const below = (p, members, onlyOk = false) => {
      let best = 0;
      for (const b of bgrid.get(cell(p[0], p[2])) ?? []) if (p[0] >= b.minX && p[0] <= b.maxX && p[2] >= b.minZ && p[2] <= b.maxZ && b.maxY <= p[1] + 1e-3) best = Math.max(best, b.maxY);
      for (const tj of grid.get(cell(p[0], p[2])) ?? []) {
        if (members.has(owner[tj]) || (onlyOk && owner[tj] >= 0 && !ok[owner[tj]])) continue;
        const q = T[tj];
        // Giao đường thẳng đứng qua (x, z) với mặt phẳng tam giác (toạ độ trọng tâm theo x, z)
        const x = p[0], z = p[2];
        const d = (q[3]-q[0])*(q[8]-q[2]) - (q[6]-q[0])*(q[5]-q[2]);
        if (Math.abs(d) < 1e-9) continue;
        const u = ((x-q[0])*(q[8]-q[2]) - (q[6]-q[0])*(z-q[2])) / d, v = ((q[3]-q[0])*(z-q[2]) - (x-q[0])*(q[5]-q[2])) / d;
        if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) continue;
        const y = q[1] + u*(q[4]-q[1]) + v*(q[7]-q[1]);
        if (y <= p[1] + 1e-3) best = Math.max(best, y);
      }
      return best;
    };
    // Khoảng nâng: mỗi đỉnh đẩy thẳng lên tới mặt gần nhất bên trên (trần, mái) — cho vật treo (đèn lồng…)
    const above = (p, members, onlyOk = false) => {
      let best = Infinity;
      for (const b of bgrid.get(cell(p[0], p[2])) ?? []) if (p[0] >= b.minX && p[0] <= b.maxX && p[2] >= b.minZ && p[2] <= b.maxZ && b.minY >= p[1] - 1e-3) best = Math.min(best, b.minY);
      for (const tj of grid.get(cell(p[0], p[2])) ?? []) {
        if (members.has(owner[tj]) || (onlyOk && owner[tj] >= 0 && !ok[owner[tj]])) continue;
        const q = T[tj], x = p[0], z = p[2];
        const d = (q[3]-q[0])*(q[8]-q[2]) - (q[6]-q[0])*(q[5]-q[2]);
        if (Math.abs(d) < 1e-9) continue;
        const u = ((x-q[0])*(q[8]-q[2]) - (q[6]-q[0])*(z-q[2])) / d, v = ((q[3]-q[0])*(z-q[2]) - (x-q[0])*(q[5]-q[2])) / d;
        if (u < -1e-4 || v < -1e-4 || u + v > 1 + 1e-4) continue;
        const y = q[1] + u*(q[4]-q[1]) + v*(q[7]-q[1]);
        if (y >= p[1] - 1e-3) best = Math.min(best, y);
      }
      return best;
    };
    const out = groups.map((list) => {
      const members = new Set(list);
      const min = [1e9,1e9,1e9], max = [-1e9,-1e9,-1e9];
      let drop = Infinity, rise = Infinity, tris = 0;
      for (const ci of list) {
        const c = comps[ci]; tris += c.tris.length;
        for (let a = 0; a < 3; a++) { min[a] = Math.min(min[a], c.min[a]); max[a] = Math.max(max[a], c.max[a]); }
        for (const ti of c.tris) for (let k = 0; k < 9; k += 3) { const p = [T[ti][k], T[ti][k+1], T[ti][k+2]]; drop = Math.min(drop, p[1] - below(p, members)); rise = Math.min(rise, above(p, members) - p[1]); }
      }
      return { mesh: comps[list[0]].mesh, parts: list.length, tris, min: min.map(r2), max: max.map(r2), drop: r2(drop), rise: rise === Infinity ? null : r2(rise) };
    });
    // Cách gắn: dời cả cụm theo vectơ ngắn nhất tới hình đã gắn gần nhất (tam giác vật gắn / hình gốc, mặt hộp
    // va chạm, mặt đất) trong bán kính REACH; không có gì gần thì thả thẳng xuống mặt đỡ bên dưới.
    const REACH = 2.5;
    const WATER = [[-12, -16, 12, -4], [-64, -16, -57, 36]];
    const fixes = [];
    // Xếp chồng: gắn cụm thấp trước; cụm đã gắn (hình đã dời) thành chỗ tựa cho cụm phía trên
    const order = groups.map((_, gi) => gi).sort((a, b) => out[a].min[1] - out[b].min[1]);
    order.forEach((gi) => {
      const list = groups[gi], o = out[gi];
      const settle = (mv) => {
        for (const ci of list) {
          for (const ti of comps[ci].tris) for (let k = 0; k < 9; k++) T[ti][k] += mv[k % 3];
          ok[ci] = true;
        }
      };
      const onWater = WATER.some((w) => o.min[0] >= w[0] - 0.6 && o.max[0] <= w[2] + 0.6 && o.min[2] >= w[1] - 0.6 && o.max[2] <= w[3] + 0.6 && o.min[1] < 1.2);
      const inMap = o.max[0] > -80 && o.min[0] < 80 && o.max[2] > -80 && o.min[2] < 80 && o.min[1] < 40;
      if (onWater || !inMap) { settle([0, 0, 0]); return; }
      const members = new Set(list);
      // Khoảng rơi / nâng tính lại theo hình hiện tại (cụm thấp hơn có thể vừa được dời)
      let fd = Infinity, fr = Infinity;
      for (const ci of list) for (const ti of comps[ci].tris) for (let k = 0; k < 9; k += 3) {
        const p = [T[ti][k], T[ti][k+1], T[ti][k+2]];
        fd = Math.min(fd, p[1] - below(p, members, true)); fr = Math.min(fr, above(p, members, true) - p[1]);
      }
      o.drop = r2(fd); o.rise = fr === Infinity ? null : r2(fr);
      let best = Infinity, vec = null;
      const R = Math.ceil(REACH / C);
      for (const ci of list) for (const ti of comps[ci].tris) for (let k = 0; k < 9; k += 3) {
        const p = [T[ti][k], T[ti][k+1], T[ti][k+2]];
        if (p[1] < best) { best = p[1]; vec = [0, -p[1], 0]; }   // mặt đất
        const ix = Math.floor(p[0] / C), iz = Math.floor(p[2] / C);
        for (let i = ix - R; i <= ix + R; i++) for (let j = iz - R; j <= iz + R; j++) {
          const key = i * 100003 + j;
          for (const b of bgrid.get(key) ?? []) {
            const cx = Math.max(b.minX, Math.min(p[0], b.maxX)), cy = Math.max(b.minY, Math.min(p[1], b.maxY)), cz = Math.max(b.minZ, Math.min(p[2], b.maxZ));
            const d = Math.hypot(cx - p[0], cy - p[1], cz - p[2]);
            if (d < best) { best = d; vec = [cx - p[0], cy - p[1], cz - p[2]]; }
          }
          for (const tj of grid.get(key) ?? []) {
            const ow = owner[tj];
            if (members.has(ow) || (ow >= 0 && !ok[ow])) continue;
            const q = T[tj];
            if (Math.min(q[1], q[4], q[7]) > p[1] + best || Math.max(q[1], q[4], q[7]) < p[1] - best) continue;
            const cp = closest(p, [q[0],q[1],q[2]], [q[3],q[4],q[5]], [q[6],q[7],q[8]]);
            const d = Math.hypot(cp[0]-p[0], cp[1]-p[1], cp[2]-p[2]);
            if (d < best) { best = d; vec = [cp[0]-p[0], cp[1]-p[1], cp[2]-p[2]]; }
          }
        }
      }
      // Sừng mái / đầu đao nằm sát mép mái: kéo theo hướng ngắn nhất vào mái (thả thẳng xuống sẽ rơi khỏi mái)
      const c3 = [0, 1, 2].map((k) => (o.min[k] + o.max[k]) / 2);
      const nearRoof = roofBox.some((r) => c3[0] > r.min[0] - REACH && c3[0] < r.max[0] + REACH && c3[2] > r.min[2] - REACH && c3[2] < r.max[2] + REACH && c3[1] > r.min[1] - 1.5 && c3[1] < r.max[1] + 1.5);
      // Ưu tiên thẳng đứng: thả xuống (đồ đặt), rồi nâng lên (đồ treo), cuối cùng mới tới hướng ngắn nhất (tán cây…)
      if (nearRoof && best <= REACH) { /* giữ vec hướng ngắn nhất */ }
      else if (Number.isFinite(o.drop) && o.drop <= REACH && (o.rise == null || o.drop <= o.rise)) vec = [0, -o.drop, 0], best = o.drop;
      else if (o.rise != null && o.rise <= REACH) vec = [0, o.rise, 0], best = o.rise;
      else if (best > REACH && Number.isFinite(o.drop)) vec = [0, -o.drop, 0], best = o.drop;
      // Khe dưới 6 cm: mắt không thấy, và có vật cố ý xếp hở (chồng nón lá từng lớp cách 5 cm)
      if (!vec || best < 0.06) { settle([0, 0, 0]); return; }
      o.move = vec.map(r2);
      settle(o.move);
      // Tam giác của vật theo chỉ số trong khối hình, gộp thành các đoạn liền [đầu, cuối]
      for (const ci of list) {
        const ts = [...comps[ci].local].sort((a, b) => a - b), runs = [];
        for (const t of ts) { const last = runs.at(-1); if (last && last[1] === t - 1) last[1] = t; else runs.push([t, t]); }
        fixes.push({ mesh: comps[ci].mesh, tris: runs, min: comps[ci].min.map(r2), max: comps[ci].max.map(r2), move: o.move });
      }
    });
    return { comps: comps.length, floating: out.sort((a, b) => b.tris - a.tris), fixes };
  });
  mkdirSync('production/qa', { recursive: true });
  writeFileSync(`production/qa/hue-float${check ? '-check' : ''}.json`, JSON.stringify({ ...res, fixes: undefined }, null, 1));
  const FIX = 'src/world/hue/hueFloatFix.json';
  if (pass2) {
    const cur = JSON.parse(readFileSync(FIX, 'utf8'));
    if (res.fixes.length) writeFileSync(FIX, JSON.stringify({ ...cur, passes: [...cur.passes, res.fixes] }));
  } else if (!check) writeFileSync(FIX, JSON.stringify({ source: 'public/assets/map/map_hue.glb', passes: [res.fixes] }));
  console.log(check ? 'còn lơ lửng cần gắn (trong bản đồ, ngoài mặt nước):' : pass2 ? 'lượt này gắn thêm:' : 'vật được gắn lại:', res.fixes.length);
  for (const f of res.floating.slice(0, 0)) console.log(f.mesh, 'parts', f.parts, 'tris', f.tris, 'drop', f.drop, f.min.join(','), '→', f.max.join(','));
} finally { await browser.close(); await server.close(); }
