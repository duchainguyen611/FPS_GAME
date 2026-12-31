/**
 * Tìm chỗ súng bị nhấp nháy sọc: hai mặt cùng hướng, khác màu, chồng lên nhau mà cách nhau chưa tới GAP mét (card không phân được mặt nào ở trước).
 * Đọc thẳng .glb, không cần trình duyệt; hình được sửa bằng đúng bảng GUN_Z_FIX của game (src/game/gunZFix.ts) trước khi dò.
 * Dùng: node scripts/gun-flicker.mjs [--goc] [--het] [file .glb …]   (không ghi file: quét mọi súng game đang dùng)
 *   --goc: dò hình gốc, chưa sửa.   --het: in cả chỗ khuất hẳn trong thân (bắn tia từ chỗ chồng ra mọi phía đều bị chặn).
 * In mỗi chỗ một dòng: hai vật liệu, hướng mặt, mặt phẳng (mm), diện tích chồng (mm²), khe nhỏ nhất (mm), khung chỗ chồng (hệ súng, mm).
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { GUN_Z_FIX, zFixPoint } from '../src/game/gunZFix.ts';
/**
 * Khe nhỏ tới đâu thì card không phân được mặt nào ở trước. Bước sâu ở khoảng cách d của camera có mặt cắt gần n: d² / (n · 2^24).
 * Súng cầm góc nhìn thứ nhất và Bộ sưu tập (n = 0,01 m, súng cách mắt dưới 1 m): 0,006 mm, lấy dư thành 0,05 mm.
 * Súng tay người khác (n = 0,05 m, tới khoảng 14 m, xa hơn thì chi tiết nhỏ hơn một điểm ảnh): 0,25 mm.
 */
const GAP_FP = 0.00005, GAP_TP = 0.00025, MIN = 3, DARK = 0.12;
const sizes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 }, comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
export function readTris(file, fixed = true) {
  const rules = fixed ? GUN_Z_FIX[basename(file, '.glb').replace(/_v\d$/, '')] : undefined;
  const b = readFileSync(file), jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl);
  if (j.extensionsUsed?.some((e) => /meshopt|draco/i.test(e))) throw new Error('file nén, chưa đọc được');
  const acc = (i) => {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = comps[a.type], z = sizes[a.componentType], st = v.byteStride || n * z, o = (v.byteOffset || 0) + (a.byteOffset || 0), out = new Float64Array(a.count * n);
    const get = { 5120: 'readInt8', 5121: 'readUInt8', 5122: 'readInt16LE', 5123: 'readUInt16LE', 5125: 'readUInt32LE', 5126: 'readFloatLE' }[a.componentType], div = a.normalized ? { 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[a.componentType] : 1;
    for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = bin[get](o + k * st + c * z) / div;
    return { out, n };
  };
  const tris = [], mul = (m, p) => [0, 1, 2].map((r) => m[r] * p[0] + m[4 + r] * p[1] + m[8 + r] * p[2] + m[12 + r]);
  const local = (n) => {
    if (n.matrix) return n.matrix;
    const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1], [a, b2, c] = n.scale ?? [1, 1, 1], t = n.translation ?? [0, 0, 0];
    return [(1 - 2 * (y * y + z * z)) * a, 2 * (x * y + z * w) * a, 2 * (x * z - y * w) * a, 0, 2 * (x * y - z * w) * b2, (1 - 2 * (x * x + z * z)) * b2, 2 * (y * z + x * w) * b2, 0, 2 * (x * z + y * w) * c, 2 * (y * z - x * w) * c, (1 - 2 * (x * x + y * y)) * c, 0, ...t, 1];
  };
  const mm = (a, b3) => { const o = []; for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o.push(a[r] * b3[c * 4] + a[4 + r] * b3[c * 4 + 1] + a[8 + r] * b3[c * 4 + 2] + a[12 + r] * b3[c * 4 + 3]); return o; };
  const kids = new Set(j.nodes.flatMap((n) => n.children ?? []));
  const walk = (i, m, gun) => {
    const n = j.nodes[i], w = mm(m, local(n)), on = gun || /^Weapon_/.test(n.name ?? '');
    const left = /^Weapon_.*_L$|^LeftGun$/.test(n.name ?? '');   // súng đôi: game thay khẩu trái bằng bản sao khẩu phải (matchDualLeft)
    // Hệ súng: bắt đầu tính từ node Weapon_*
    const at = !gun && on ? [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : w;
    if (on && n.mesh !== undefined && n.skin === undefined && !left) for (const p of j.meshes[n.mesh].primitives) {
      const P = acc(p.attributes.POSITION), C = p.attributes.COLOR_0 !== undefined ? acc(p.attributes.COLOR_0) : null, I = p.indices !== undefined ? acc(p.indices).out : null, count = I ? I.length : P.out.length / 3, mat = j.materials?.[p.material]?.name ?? '?';
      for (let k = 0; k < count; k += 3) {
        const id = [0, 1, 2].map((q) => (I ? I[k + q] : k + q)), v = id.map((q) => mul(at, [P.out[q * 3], P.out[q * 3 + 1], P.out[q * 3 + 2]]));
        if (rules) for (const p of v) zFixPoint(rules, mat, n.name, p);
        const u = v[1].map((x, q) => x - v[0][q]), s = v[2].map((x, q) => x - v[0][q]), nn = [u[1] * s[2] - u[2] * s[1], u[2] * s[0] - u[0] * s[2], u[0] * s[1] - u[1] * s[0]], len = Math.hypot(...nn);
        if (len < 2e-7) continue;
        const col = C ? [0, 1, 2].map((c) => (C.out[id[0] * C.n + c] + C.out[id[1] * C.n + c] + C.out[id[2] * C.n + c]) / 3) : [1, 1, 1];
        tris.push({ v, n: nn.map((x) => x / len), mat, col, part: n.name, d: 0 });
      }
    }
    for (const c of n.children ?? []) walk(c, at, on);
  };
  j.nodes.forEach((_, i) => { if (!kids.has(i)) walk(i, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], false); });
  return tris;
}
/** Phần chung của hai tam giác trên mặt phẳng (toạ độ 2 chiều): cắt dần bằng từng cạnh, rồi bằng các nửa mặt phẳng `sides` (≥ 0 thì giữ). */
function clip(a, b, sides) {
  let poly = a;
  const cut = (side) => { const out = []; poly.forEach((x, k) => { const y = poly[(k + 1) % poly.length], sx = side(x), sy = side(y); if (sx >= 0) out.push(x); if (sx * sy < 0) { const t = sx / (sx - sy); out.push([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t]); } }); poly = out; };
  const s = Math.sign((b[1][0] - b[0][0]) * (b[2][1] - b[0][1]) - (b[1][1] - b[0][1]) * (b[2][0] - b[0][0]));
  for (let i = 0; i < 3 && poly.length; i++) { const p = b[i], q = b[(i + 1) % 3]; cut((x) => s * ((q[0] - p[0]) * (x[1] - p[1]) - (q[1] - p[1]) * (x[0] - p[0]))); }
  for (const side of sides) if (poly.length) cut(side);
  let area = 0; poly.forEach((x, k) => { const y = poly[(k + 1) % poly.length]; area += x[0] * y[1] - x[1] * y[0]; });
  return { poly, area: Math.abs(area) / 2 };
}
/** Tia từ `o` theo `d` có chạm tam giác nào trong 0,6 m không (đo bằng Möller–Trumbore, chặn cả hai mặt). */
function blocked(tris, o, d) {
  for (const { v: [a, b, c] } of tris) {
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], f = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const px = d[1] * f[2] - d[2] * f[1], py = d[2] * f[0] - d[0] * f[2], pz = d[0] * f[1] - d[1] * f[0], det = e[0] * px + e[1] * py + e[2] * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = o[0] - a[0], ty = o[1] - a[1], tz = o[2] - a[2], u = (tx * px + ty * py + tz * pz) / det;
    if (u < 0 || u > 1) continue;
    const qx = ty * e[2] - tz * e[1], qy = tz * e[0] - tx * e[2], qz = tx * e[1] - ty * e[0], w = (d[0] * qx + d[1] * qy + d[2] * qz) / det;
    if (w < 0 || u + w > 1) continue;
    const t = (f[0] * qx + f[1] * qy + f[2] * qz) / det;
    if (t > 1e-6 && t < 0.6) return true;
  }
  return false;
}
/** 40 hướng rải đều trên mặt cầu (xoắn vàng). */
const DIRS = Array.from({ length: 40 }, (_, i) => { const y = 1 - (2 * i + 1) / 40, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });
/** Phần chồng nhìn thấy được từ ngoài (0–1): tỉ lệ điểm chồng có ít nhất một tia thoát ra khỏi súng. */
function seen(tris, pts, n) {
  const step = Math.max(1, Math.floor(pts.length / 24)), at = pts.filter((_, i) => i % step === 0);
  return at.filter((p) => { const o = p.map((x, c) => x + n[c] * 5e-4); return DIRS.some((d) => d[0] * n[0] + d[1] * n[1] + d[2] * n[2] > 0.12 && !blocked(tris, o, d)); }).length / at.length;
}
/** Các chỗ chồng của một file: gom theo cặp vật liệu + hướng + mặt phẳng (làm tròn 0,5 mm). `fixed`: áp bảng sửa của game trước. */
export function scan(file, fixed = true) {
  const GAP = /[\\/]fp[\\/]/.test(file) ? GAP_FP : GAP_TP;
  const tris = readTris(file, fixed), found = new Map(), grid = new Map();
  tris.forEach((t, i) => { const a = t.n.map(Math.abs), ax = a.indexOf(Math.max(...a)); t.ax = ax; t.uv = [0, 1, 2].filter((x) => x !== ax); t.lo = [0, 1, 2].map((c) => Math.min(...t.v.map((p) => p[c]))); t.hi = [0, 1, 2].map((c) => Math.max(...t.v.map((p) => p[c])));
    const key = ax + (t.n[ax] > 0 ? '+' : '-'); (grid.get(key) ?? grid.set(key, []).get(key)).push(i); });
  for (const list of grid.values()) {
    list.sort((x, y) => tris[x].lo[2] - tris[y].lo[2]);
    for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) {
      const a = tris[list[i]], b = tris[list[k]];
      if (b.lo[2] > a.hi[2] + GAP) break;
      if (a.lo[0] > b.hi[0] + GAP || b.lo[0] > a.hi[0] + GAP || a.lo[1] > b.hi[1] + GAP || b.lo[1] > a.hi[1] + GAP) continue;
      if (a.n[0] * b.n[0] + a.n[1] * b.n[1] + a.n[2] * b.n[2] < 0.999) continue;
      if (a.mat === b.mat && Math.max(...a.col.map((x, c) => Math.abs(x - b.col[c]) / Math.max(0.02, x, b.col[c]))) < DARK) continue;
      const f = a.uv, depth = (t, m) => { const p = t.v[0]; return p[t.ax] - (t.n[f[0]] * (m[0] - p[f[0]]) + t.n[f[1]] * (m[1] - p[f[1]])) / t.n[t.ax]; };
      // Khe đo dọc pháp tuyến (dương: a ở ngoài); chỉ giữ phần chồng mà khe nhỏ hơn GAP
      const slope = Math.abs(a.n[a.ax]), up = Math.sign(a.n[a.ax]), rise = (m) => (depth(a, m) - depth(b, m)) * slope * up;
      const c = clip(a.v.map((p) => [p[f[0]], p[f[1]]]), b.v.map((p) => [p[f[0]], p[f[1]]]), [(m) => rise(m) + GAP, (m) => GAP - rise(m)]), real = c.area / slope;
      if (real < 1e-8) continue;
      const m = c.poly.reduce((s, x) => [s[0] + x[0] / c.poly.length, s[1] + x[1] / c.poly.length], [0, 0]), gap = Math.abs(rise(m)), at = depth(a, m);
      const names = [a.mat + (a.part === 'Body' ? '' : `(${a.part})`), b.mat + (b.part === 'Body' ? '' : `(${b.part})`)].sort(), key = names.join(' / ') + ' ' + 'xyz'[a.ax] + (a.n[a.ax] > 0 ? '+' : '-') + (a.n[a.ax] ** 2 > 0.998 ? '' : ' nghiêng') + ' ' + (Math.round(at * 2e3) / 2).toFixed(1);
      const o = found.get(key) ?? found.set(key, { area: 0, gap: 1, pts: [], n: a.n, top: '', lo: [9, 9, 9], hi: [-9, -9, -9] }).get(key);
      o.area += real * 1e6; o.gap = Math.min(o.gap, gap * 1e3);
      if (gap > 2e-5) { o.top = (rise(m) > 0 ? a : b).mat; }
      const mid = at, q0 = []; q0[f[0]] = m[0]; q0[f[1]] = m[1]; q0[a.ax] = mid; o.pts.push(q0);
      c.poly.forEach((x) => { const p = []; p[f[0]] = x[0]; p[f[1]] = x[1]; p[a.ax] = mid; p.forEach((q, w) => { o.lo[w] = Math.min(o.lo[w], q); o.hi[w] = Math.max(o.hi[w], q); }); });
    }
  }
  const out = [...found].map(([key, o]) => ({ key, ...o })).filter((o) => o.area >= MIN).sort((a, b) => b.area - a.area);
  for (const o of out) o.seen = seen(tris, o.pts, o.n);
  return out;
}
const W = 'public/assets/weapons/', G = 'public/assets/fp/guns/', D = 'public/assets/fp/police/';
const newest = (dir) => readdirSync(dir).filter((f) => f.endsWith('.glb') && !/_v\d/.test(f)).map((f) => { const id = f.slice(0, -4); return dir + ([`${id}_v3.glb`, `${id}_v2.glb`, f].find((x) => existsSync(dir + x))); });
/** Mọi file súng game đang dùng (tay người thứ ba, góc nhìn thứ nhất, thân súng mượn tay); bom dựng bằng code nên bỏ. */
export const gunFiles = () => [...newest(W), ...newest(G), ...newest(D)].filter((f) => !/\/bom(_v\d)?\.glb$/.test(f));
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2), all = args.includes('--het'), named = args.filter((a) => !a.startsWith('--')), files = named.length ? named : gunFiles();
  let bad = 0;
  for (const f of files) {
    const r = scan(f, !args.includes('--goc')).filter((o) => all || o.seen > 0);
    if (!r.length) continue;
    bad++;
    console.log(f.replace('public/assets/', ''));
    for (const o of r) console.log(`   ${o.key}  ${o.area.toFixed(0)} mm²  khe ${o.gap.toFixed(3)}${o.top ? ' trên ' + o.top : ''}  thấy ${(o.seen * 100).toFixed(0)}%  ` + ['x', 'y', 'z'].map((c, i) => `${c} ${(o.lo[i] * 1e3).toFixed(1)}..${(o.hi[i] * 1e3).toFixed(1)}`).join('  '));
  }
  console.log(`${files.length} file, ${bad} file còn chỗ chồng${all ? '' : ' nhìn thấy được'}`);
}
