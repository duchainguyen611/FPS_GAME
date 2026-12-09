// Cảnh xa của bản đồ Huế (khối "landmarks" trong public/assets/map/map_hue.glb): tìm mảnh LƠ LỬNG giữa trời.
// Cảnh xa trong file là bản xuất từ một phiên bản cũ của src/world/landmarks.ts rồi được chỉnh tay; vài đầu đao
// (thanh vểnh ở góc mái) bị lạc khỏi mái tới vài chục mét → thành thanh dài bay giữa trời.
// Cách dò (chỉ dựa trên hình trong file): tách thành mảnh rời (tam giác chung đỉnh); mảnh chạm đất là đã gắn; mảnh
// chạm / cắt mảnh đã gắn cũng thành đã gắn (lan dần). Mảnh không nối được về đất, đứng riêng (không chạm mảnh nào) và
// hở xa (> 0,6 m) là thanh lơ lửng → game ẩn đi lúc tải map.
// Chạy lại mỗi khi sửa map_hue.glb: node scripts/hue-landmark-fix.mjs → src/world/hue/hueLandmarkFix.json
import { readFileSync, writeFileSync } from 'node:fs';

const GLB = 'public/assets/map/map_hue.glb';
const OUT = 'src/world/hue/hueLandmarkFix.json';
const TOUCH = 0.05;   // m: đỉnh cách tam giác mảnh khác chừng này coi là chạm
const GROUND = 0.3;   // m: đỉnh thấp hơn chừng này coi là chạm đất / mặt nước

const b = readFileSync(GLB);
const jlen = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jlen).toString());
const bin = b.subarray(20 + jlen + 8);
const node = j.nodes.find((n) => n.name === 'landmarks');
const prim = j.meshes[node.mesh].primitives[0];
if (prim.indices !== undefined) throw new Error('landmarks trong .glb có chỉ số: cần sửa script');
const acc = j.accessors[prim.attributes.POSITION], bv = j.bufferViews[acc.bufferView];
const off = bin.byteOffset + (bv.byteOffset ?? 0) + (acc.byteOffset ?? 0);
const f = new Float32Array(bin.buffer.slice(off, off + acc.count * 12));
const nT = acc.count / 3;
const P = (i) => [f[i * 3], f[i * 3 + 1], f[i * 3 + 2]];
const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
const cross = (a, c) => [a[1] * c[2] - a[2] * c[1], a[2] * c[0] - a[0] * c[2], a[0] * c[1] - a[1] * c[0]];

// Mảnh rời: tam giác chung đỉnh (theo toạ độ)
const key = (i) => `${f[i * 3].toFixed(3)},${f[i * 3 + 1].toFixed(3)},${f[i * 3 + 2].toFixed(3)}`;
const par = Array.from({ length: nT }, (_, i) => i);
const find = (a) => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
const first = new Map();
for (let t = 0; t < nT; t++) for (let v = 0; v < 3; v++) { const k = key(t * 3 + v), o = first.get(k); if (o === undefined) first.set(k, t); else par[find(t)] = find(o); }
const islOf = new Int32Array(nT), islands = [];
{ const id = new Map(); for (let t = 0; t < nT; t++) { const r = find(t); if (!id.has(r)) { id.set(r, islands.length); islands.push([]); } islOf[t] = id.get(r); islands[id.get(r)].push(t); } }

// Lưới mặt bằng 4 m chứa tam giác
const CELL = 4, grid = new Map(), ck = (x, z) => Math.floor(x / CELL) * 100003 + Math.floor(z / CELL);
for (let t = 0; t < nT; t++) {
  const ps = [0, 1, 2].map((v) => P(t * 3 + v));
  const x0 = Math.min(...ps.map((p) => p[0])) - TOUCH, x1 = Math.max(...ps.map((p) => p[0])) + TOUCH;
  const z0 = Math.min(...ps.map((p) => p[2])) - TOUCH, z1 = Math.max(...ps.map((p) => p[2])) + TOUCH;
  for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++) {
    const kk = i * 100003 + k; let l = grid.get(kk); if (!l) grid.set(kk, l = []); l.push(t);
  }
}
// Điểm gần nhất trên tam giác (Ericson)
const closest = (p, a, b2, c) => {
  const ab = sub(b2, a), ac = sub(c, a), ap = sub(p, a); const d1 = dot(ab, ap), d2 = dot(ac, ap); if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b2), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return b2;
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [a[0] + ab[0] * v, a[1] + ab[1] * v, a[2] + ab[2] * v]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [a[0] + ac[0] * w, a[1] + ac[1] * w, a[2] + ac[2] * w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / (d4 - d3 + (d5 - d6)); return [b2[0] + (c[0] - b2[0]) * w, b2[1] + (c[1] - b2[1]) * w, b2[2] + (c[2] - b2[2]) * w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [a[0] + ab[0] * v + ac[0] * w, a[1] + ab[1] * v + ac[1] * w, a[2] + ab[2] * v + ac[2] * w];
};
// Đoạn thẳng cắt tam giác (Möller–Trumbore, t ∈ [0, 1])
const segHits = (o, e, a, b2, c) => {
  const d = sub(e, o), e1 = sub(b2, a), e2 = sub(c, a), h = cross(d, e2), det = dot(e1, h);
  if (Math.abs(det) < 1e-12) return false;
  const s = sub(o, a), u = dot(s, h) / det; if (u < 0 || u > 1) return false;
  const q = cross(s, e1), v = dot(d, q) / det; if (v < 0 || u + v > 1) return false;
  const t = dot(e2, q) / det; return t >= 0 && t <= 1;
};

// Đồ thị chạm giữa các mảnh (cạnh của tam giác này cắt tam giác kia, hoặc đỉnh sát mặt)
const nbr = islands.map(() => new Set()), grounded = islands.map(() => false);
islands.forEach((ts, ii) => {
  for (const t of ts) {
    const tri = [0, 1, 2].map((v) => P(t * 3 + v));
    for (const p of tri) if (p[1] <= GROUND) grounded[ii] = true;
    const cands = new Set();
    const x0 = Math.min(...tri.map((p) => p[0])), x1 = Math.max(...tri.map((p) => p[0])), z0 = Math.min(...tri.map((p) => p[2])), z1 = Math.max(...tri.map((p) => p[2]));
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let k = Math.floor(z0 / CELL); k <= Math.floor(z1 / CELL); k++)
      for (const o of grid.get(i * 100003 + k) ?? []) if (islOf[o] !== ii && !nbr[ii].has(islOf[o])) cands.add(o);
    for (const o of cands) {
      const jj = islOf[o]; if (nbr[ii].has(jj)) continue;
      const q = [0, 1, 2].map((v) => P(o * 3 + v));
      const touch = tri.some((p) => Math.hypot(...sub(closest(p, ...q), p)) <= TOUCH)
        || [[0, 1], [1, 2], [2, 0]].some(([x, y]) => segHits(tri[x], tri[y], ...q))
        || [[0, 1], [1, 2], [2, 0]].some(([x, y]) => segHits(q[x], q[y], ...tri));
      if (touch) { nbr[ii].add(jj); nbr[jj].add(ii); }
    }
  }
});
const ok = grounded.slice(), queue = [];
ok.forEach((g, i) => g && queue.push(i));
while (queue.length) { const i = queue.pop(); for (const k of nbr[i]) if (!ok[k]) { ok[k] = true; queue.push(k); } }

// Khoảng hở tới phần đã gắn gần nhất (tìm trong bán kính ~8 m); hở ít (ô cửa sát tường…) thì để nguyên
const SPAN = 4.5; // m: mảnh xoè ngang hơn chừng này là thanh, không phải ô cửa
const FAR = 0.6;   // m: ô cửa sổ tháp hở ~0,3 m khỏi tường (để nguyên); thanh lạc hở xa hơn
const gapOf = (ts) => {
  let best = Infinity;
  for (const t of ts) for (let v = 0; v < 3; v++) {
    const p = P(t * 3 + v), ix = Math.floor(p[0] / CELL), iz = Math.floor(p[2] / CELL);
    for (let i = ix - 2; i <= ix + 2; i++) for (let k = iz - 2; k <= iz + 2; k++) for (const o of grid.get(i * 100003 + k) ?? []) {
      if (!ok[islOf[o]]) continue;
      const q = [0, 1, 2].map((w) => P(o * 3 + w));
      best = Math.min(best, Math.hypot(...sub(closest(p, ...q), p)));
    }
    best = Math.min(best, p[1]);   // mặt đất
  }
  return best;
};
const hide = [];
islands.forEach((ts, ii) => {
  if (ok[ii]) return;
  // Chỉ mảnh đứng riêng (không chạm mảnh nào): thanh đầu đao lạc. Cụm nhiều mảnh dính nhau (cả một toà lầu
  // chân hơi hở đất, chân bị nhà gần che) vẫn là công trình nhìn được → giữ nguyên.
  if (nbr[ii].size) return;
  const gap = gapOf(ts);
  const ps = ts.flatMap((t) => [0, 1, 2].map((v) => P(t * 3 + v)));
  const mn = [0, 1, 2].map((a) => Math.min(...ps.map((p) => p[a]))), mx = [0, 1, 2].map((a) => Math.max(...ps.map((p) => p[a])));
  // Ô cửa tháp: tấm đứng, ngang ≤ ~3,6 m, hở 0,1–0,35 m → giữ. Thanh đầu đao xoè ngang xa (> 4,5 m) thì dù hở ít
  // (cạnh thân tháp) vẫn là thanh lạc → ẩn.
  const span = Math.max(mx[0] - mn[0], mx[2] - mn[2]);
  if (gap < FAR && !(span > SPAN && gap >= 0.1)) return;
  // Tam giác của mảnh, gộp thành các đoạn liền [đầu, cuối]; first: đỉnh đầu (để game kiểm tra đúng file trước khi ẩn)
  const runs = [];
  for (const t of [...ts].sort((a, c) => a - c)) { const last = runs.at(-1); if (last && last[1] === t - 1) last[1] = t; else runs.push([t, t]); }
  hide.push({ gap: gap === Infinity ? 99 : Math.round(gap * 10) / 10, tris: runs, first: P(runs[0][0] * 3).map((x) => Math.round(x * 1000) / 1000), min: mn.map((x) => Math.round(x * 100) / 100), max: mx.map((x) => Math.round(x * 100) / 100) });
  console.log(`lơ lửng (hở ${gap === Infinity ? '> 8' : gap.toFixed(1)} m): ${ts.length} tam giác, cao ${mn[1].toFixed(1)}–${mx[1].toFixed(1)} m, x ${mn[0].toFixed(0)}…${mx[0].toFixed(0)}, z ${mn[2].toFixed(0)}…${mx[2].toFixed(0)}`);
});
writeFileSync(OUT, JSON.stringify({ source: GLB, mesh: 'landmarks', hide }));
console.log(`${islands.length} mảnh, lơ lửng ${hide.length} → ${OUT}`);
