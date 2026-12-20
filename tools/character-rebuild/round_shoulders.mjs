// Bo tròn đầu vai (cơ delta) cho nhân vật cũ — cùng cách mũ vai của đặc nhiệm (shoulder_cap.mjs) nhưng KHÔNG có phù hiệu.
// Mũ vai 16 cạnh + nắp vòm 2 tầng bao đoạn bắp tay sát vai, skin 100% UpperArm_L/R. Màu/texture lấy đúng áo gốc:
// mỗi đỉnh mũ vai chiếu lên mặt bắp tay gốc gần nhất rồi nội suy UV + màu đỉnh của tam giác đó (áo hoa, rằn ri, áo khoác…),
// cùng vật liệu với tay áo gốc. Phần còn lại giữ nguyên. Ghi ra file MỚI.
// Chạy: node tools/character-rebuild/round_shoulders.mjs <vào.glb> <ra.glb>
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
if (!inp || !out || inp === out) throw new Error('cần <vào> <ra> khác nhau');
const b = readFileSync(inp);
const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString());
const bin = b.slice(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
const views = j.bufferViews.map((v) => Buffer.from(bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)));
const skinJ = j.skins[0].joints.map((n) => j.nodes[n].name);
const NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }, CS = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
// Đọc accessor ra mảng số (chuẩn hóa nếu normalized)
const read = (ai) => {
  const a = j.accessors[ai], v = j.bufferViews[a.bufferView], n = NC[a.type], cs = CS[a.componentType], st = v.byteStride ?? n * cs, src = views[a.bufferView], o = [];
  for (let i = 0; i < a.count; i++) for (let k = 0; k < n; k++) {
    const off = (a.byteOffset ?? 0) + i * st + k * cs;
    let x = a.componentType === 5126 ? src.readFloatLE(off) : cs === 1 ? src[off] : cs === 2 ? src.readUInt16LE(off) : src.readUInt32LE(off);
    if (a.normalized) x /= cs === 1 ? 255 : 65535;
    o.push(x);
  }
  return o;
};
// Tìm primitive chứa bắp tay
let best = null;
for (const m of j.meshes) for (const p of m.primitives) {
  if (!p.attributes.JOINTS_0) continue;
  const J = read(p.attributes.JOINTS_0), W = read(p.attributes.WEIGHTS_0);
  let n = 0; for (let i = 0; i < J.length; i += 4) if (/^UpperArm_[LR]$/.test(skinJ[J[i]]) && W[i] > 0.5) n++;
  if (n && (!best || n > best.n)) best = { m, p, n };
}
if (!best) throw new Error('không thấy bắp tay');
if (process.env.ARM_UV_BOX) { const U = read(best.p.attributes.TEXCOORD_0 ?? -1), Jx = read(best.p.attributes.JOINTS_0), Wx = read(best.p.attributes.WEIGHTS_0); const us = [], vs = []; for (let i = 0; i < Jx.length / 4; i++) if (/^UpperArm_[LR]$/.test(skinJ[Jx[i * 4]]) && Wx[i * 4] > 0.5) { us.push(U[i * 2]); vs.push(U[i * 2 + 1]); } console.log(Math.min(...us), Math.min(...vs), Math.max(...us), Math.max(...vs)); process.exit(0); }
const sp = best.p, P = read(sp.attributes.POSITION), J = read(sp.attributes.JOINTS_0), W = read(sp.attributes.WEIGHTS_0);
const UV = sp.attributes.TEXCOORD_0 !== undefined ? read(sp.attributes.TEXCOORD_0) : null;
const COL = sp.attributes.COLOR_0 !== undefined ? read(sp.attributes.COLOR_0) : null;
const cN = sp.attributes.COLOR_0 !== undefined ? NC[j.accessors[sp.attributes.COLOR_0].type] : 0;
const IDX = sp.indices !== undefined ? read(sp.indices) : [...Array(P.length / 3).keys()];
const arm = (i) => (W[i * 4] > 0.5 ? skinJ[J[i * 4]] : '');
const box = {}, tris = {};
for (let i = 0; i < P.length / 3; i++) {
  const n = arm(i); if (!/^UpperArm_[LR]$/.test(n)) continue;
  const B = (box[n] ??= { x0: 9, x1: -9, y0: 9, y1: -9, z0: 9, z1: -9 });
  const [x, y, z] = [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
  B.x0 = Math.min(B.x0, x); B.x1 = Math.max(B.x1, x); B.y0 = Math.min(B.y0, y); B.y1 = Math.max(B.y1, y); B.z0 = Math.min(B.z0, z); B.z1 = Math.max(B.z1, z);
}
for (let t = 0; t < IDX.length; t += 3) { const n = arm(IDX[t]); if (box[n] && arm(IDX[t + 1]) === n && arm(IDX[t + 2]) === n) (tris[n] ??= []).push([IDX[t], IDX[t + 1], IDX[t + 2]]); }
// Điểm gần nhất trên tam giác (Ericson) → toạ độ barycentric
const sub = (a, c) => [a[0] - c[0], a[1] - c[1], a[2] - c[2]], dot = (a, c) => a[0] * c[0] + a[1] * c[1] + a[2] * c[2];
const closest = (p, a, b2, c) => {
  const ab = sub(b2, a), ac = sub(c, a), ap = sub(p, a); const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return [1, 0, 0];
  const bp = sub(p, b2), d3 = dot(ab, bp), d4 = dot(ac, bp); if (d3 >= 0 && d4 <= d3) return [0, 1, 0];
  const vc = d1 * d4 - d3 * d2; if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); return [1 - v, v, 0]; }
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp); if (d6 >= 0 && d5 <= d6) return [0, 0, 1];
  const vb = d5 * d2 - d1 * d6; if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); return [1 - w, 0, w]; }
  const va = d3 * d6 - d5 * d4; if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); return [0, 1 - w, w]; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den; return [1 - v - w, v, w];
};
const pt = (i) => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]];
const sample = (n, q) => {
  let bestD = 1e9, res = null;
  for (const [a, b2, c] of tris[n]) {
    const bc = closest(q, pt(a), pt(b2), pt(c)); const r = [0, 1, 2].map((k) => bc[0] * P[a * 3 + k] + bc[1] * P[b2 * 3 + k] + bc[2] * P[c * 3 + k]);
    const d = Math.hypot(...sub(q, r)); if (d < bestD) { bestD = d; res = { a, b: b2, c, bc }; }
  }
  const mix = (arr, k, s) => res.bc[0] * arr[res.a * s + k] + res.bc[1] * arr[res.b * s + k] + res.bc[2] * arr[res.c * s + k];
  return { uv: UV ? [mix(UV, 0, 2), mix(UV, 1, 2)] : null, col: COL ? [...Array(cN).keys()].map((k) => mix(COL, k, cN)) : null };
};
// CHEST_TILE=1: mũ vai lấy mảng hoa văn mặt trước ngực (cùng mật độ texel, quấn quanh mũ vai theo cung, mỗi phần tư là một mảng)
// → hoa cùng cỡ với thân áo, không kéo vệt như khi chiếu lên mặt hẹp của tay áo.
let chestUV = null;
if (process.env.CHEST_TILE === '1' && UV) {
  let zMax = -9; for (let i = 0; i < P.length / 3; i++) if (skinJ[J[i * 4]] === 'Chest') zMax = Math.max(zMax, P[i * 3 + 2]);
  for (let t = 0; t < IDX.length && !chestUV; t += 3) {
    const v = [IDX[t], IDX[t + 1], IDX[t + 2]];
    if (!v.every((i) => skinJ[J[i * 4]] === 'Chest' && Math.abs(P[i * 3 + 2] - zMax) < 1e-4)) continue;
    const [a, b2, c] = v, x = (i) => P[i * 3], y = (i) => P[i * 3 + 1], u = (i) => UV[i * 2], w = (i) => UV[i * 2 + 1];
    const det = (x(b2) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b2) - y(a)); if (Math.abs(det) < 1e-8) continue;
    const solve = (f) => { const db = f(b2) - f(a), dc = f(c) - f(a); const kx = (db * (y(c) - y(a)) - dc * (y(b2) - y(a))) / det, ky = (dc * (x(b2) - x(a)) - db * (x(c) - x(a))) / det; return [kx, ky, f(a) - kx * x(a) - ky * y(a)]; };
    const fu = solve(u), fv = solve(w); let x0 = 9, x1 = -9, y0 = 9, y1 = -9;
    for (let i = 0; i < P.length / 3; i++) if (skinJ[J[i * 4]] === 'Chest' && Math.abs(P[i * 3 + 2] - zMax) < 1e-4) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); y0 = Math.min(y0, P[i * 3 + 1]); y1 = Math.max(y1, P[i * 3 + 1]); }
    chestUV = { at: (X, Y) => [fu[0] * X + fu[1] * Y + fu[2], fv[0] * X + fv[1] * Y + fv[2]], x0: x0 + 0.01, x1: x1 - 0.01, y0: y0 + 0.01, y1: y1 - 0.01 };
  }
  console.log('mảng ngực', chestUV ? [chestUV.x0, chestUV.x1, chestUV.y0, chestUV.y1].map((q) => q.toFixed(3)).join(' ') : 'không thấy');
}
const SEG = 16, DROP = +(process.env.CAP_DROP ?? 0.15);   // 16 cạnh: góc hộp rơi đúng đỉnh; mũ vai phủ 15 cm từ đỉnh bắp tay
let nCh = 0, nTp = 0;
const G = { p: [], n: [], uv: [], col: [], j: [], i: [] };
// UV/màu: chiếu đỉnh mũ vai theo tia từ trục bắp tay lên mặt hộp bắp tay gốc (không kẹp góc → không kéo vệt),
// mỗi đoạn lấy theo MỘT mặt hộp (đỉnh ở góc được nhân đôi cho từng mặt) để không nội suy ngang qua hai đảo UV của atlas.
for (const [name, B] of Object.entries(box)) {
  const jt = skinJ.indexOf(name), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2, hx = (B.x1 - B.x0) / 2, hz = (B.z1 - B.z0) / 2;
  // Thân áo vuông của mẫu cũ (khối vai gắn Chest) rộng tới ~0,25 m và cao hơn đỉnh bắp tay → mũ vai phải lồi RA NGOÀI
  // cạnh thân ≥ OUT (mặc định 2,5 cm) và cao hơn vai áo ≥ 1 cm, nếu không sẽ chìm vào khối áo như bản thử đầu.
  const OUT = +(process.env.CAP_OUT ?? 0.025);
  let edge = 0, shTop = B.y1;
  for (const m of j.meshes) for (const p2 of m.primitives) {
    if (!p2.attributes.JOINTS_0) continue;
    const P2 = read(p2.attributes.POSITION), J2 = read(p2.attributes.JOINTS_0);
    for (let i = 0; i < P2.length / 3; i++) {
      if (!/^(Chest|Spine)$/.test(skinJ[J2[i * 4]])) continue;
      const x = P2[i * 3] * Math.sign(cx), y = P2[i * 3 + 1];
      if (x > Math.abs(cx) - 0.06 && y > B.y1 - 0.2 && y < B.y1 + 0.1) { edge = Math.max(edge, x); shTop = Math.max(shTop, y); }
    }
  }
  // Gọt góc vai vuông của thân (mấu nhọn lộ ra khi tay giơ súng kéo mũ vai đi): vát góc trên-ngoài khối Chest/Spine
  // theo mặt phẳng 45° cách góc CH (mặc định 5 cm). Chỉ dời đỉnh, không thêm tam giác.
  const CH = +(process.env.TORSO_CHAMFER ?? 0.05);
  if (CH > 0) for (const m of j.meshes) for (const p2 of m.primitives) {
    if (!p2.attributes.JOINTS_0) continue;
    const ai = p2.attributes.POSITION, a = j.accessors[ai], v = j.bufferViews[a.bufferView], st = v.byteStride ?? 12, buf = views[a.bufferView];
    const J2 = read(p2.attributes.JOINTS_0);
    for (let i = 0; i < a.count; i++) {
      if (!/^(Chest|Spine)$/.test(skinJ[J2[i * 4]])) continue;
      const o = (a.byteOffset ?? 0) + i * st, x = buf.readFloatLE(o), y = buf.readFloatLE(o + 4), xs = x * Math.sign(cx);
      if (xs < Math.abs(cx) - 0.12 || y < shTop - 0.2) continue;
      const d = (xs - (edge - CH)) + (y - (shTop - CH)) - CH;
      if (d <= 0) continue;
      buf.writeFloatLE(x - Math.sign(cx) * d / 2, o); buf.writeFloatLE(y - d / 2, o + 4); nCh++;
    }
  }
  // Thu đầu trên mặt trong khối bắp tay (sát thân): khi cầm súng tay xoay vào, góc hộp này xuyên ra trước ngực thành mấu nhọn.
  const TP = +(process.env.ARM_TAPER ?? 0.6);
  if (TP > 0) for (const m of j.meshes) for (const p2 of m.primitives) {
    if (!p2.attributes.JOINTS_0) continue;
    const a = j.accessors[p2.attributes.POSITION], v = j.bufferViews[a.bufferView], st = v.byteStride ?? 12, buf = views[a.bufferView];
    const J2 = read(p2.attributes.JOINTS_0);
    for (let i = 0; i < a.count; i++) {
      if (skinJ[J2[i * 4]] !== name) continue;
      const o = (a.byteOffset ?? 0) + i * st, x = buf.readFloatLE(o), y = buf.readFloatLE(o + 4), z = buf.readFloatLE(o + 8);
      if (y < B.y1 - 0.09 || (x - cx) * Math.sign(cx) > -1e-4) continue;
      const f = TP * Math.min(1, (y - (B.y1 - 0.09)) / 0.06);
      buf.writeFloatLE(x + (cx - x) * f, o); buf.writeFloatLE(z + (cz - z) * f * 0.5, o + 8); nTp++;
    }
  }
  const R = Math.max(Math.hypot(hx, hz) * 1.02, edge - Math.abs(cx) + OUT), top = Math.max(B.y1, shTop + 0.01), Y0 = B.y1 - DROP;
  console.log(name, 'cạnh thân', edge.toFixed(3), 'vai áo', shTop.toFixed(3), '→ R', R.toFixed(3), 'đỉnh', top.toFixed(3));
  const rings = [[R, Y0], [R, top], [R * 0.78, top + 0.022], [R * 0.4, top + 0.036], [0, top + 0.04]];
  const onSide = (a, face, y) => {                // điểm trên mặt bên `face` (0:+x 1:+z 2:-x 3:-z) theo tia góc a
    const ca = Math.cos(a), sa = Math.sin(a);
    if (face % 2 === 0) { const sx = face === 0 ? 1 : -1, t = hx / Math.max(1e-6, Math.abs(ca)); return [cx + sx * hx, y, cz + Math.max(-hz, Math.min(hz, sa * t))]; }
    const sz = face === 1 ? 1 : -1, t = hz / Math.max(1e-6, Math.abs(sa)); return [cx + Math.max(-hx, Math.min(hx, ca * t)), y, cz + sz * hz];
  };
  const onTop = (a, k) => { const ca = Math.cos(a), sa = Math.sin(a), f = k / R, t = Math.min(hx / Math.max(1e-6, Math.abs(ca)), hz / Math.max(1e-6, Math.abs(sa))); return [cx + ca * t * f, top, cz + sa * t * f]; };
  // Toạ độ trên mảng ngực cho một đỉnh mũ vai: cung quanh trục tay (gập theo phần tư, phản chiếu để liền mép) + độ cao trải theo vòm
  const tileUV = chestUV && ((q) => {
    const ang = Math.atan2(q[2] - cz, q[0] - cx), rr = Math.hypot(q[0] - cx, q[2] - cz);
    const quarter = (Math.PI / 2) * R, s0 = (((ang % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2)) * R;
    const qi = Math.floor((((ang + Math.PI * 2) % (Math.PI * 2))) / (Math.PI / 2));
    const sArc = qi % 2 ? quarter - s0 : s0;                         // phản chiếu xen kẽ → hai mép phần tư cùng một cột texel
    const down = (q[1] < top - 1e-4 ? top - q[1] : 0) - (q[1] >= top - 1e-4 ? (R - rr) + (q[1] - top) : 0);
    const X = chestUV.x0 + Math.min(sArc, chestUV.x1 - chestUV.x0), Y = Math.max(chestUV.y0, Math.min(chestUV.y1, chestUV.y1 - 0.13 - down));
    return chestUV.at(X, Y);
  });
  const DOME = process.env.DOME_UV ? process.env.DOME_UV.split(',').map(Number) : null;   // UV màu nền áo (tìm bằng dome_uv.py)
  const V = (q, nrm, src, dome) => { const S = sample(name, src); if ((dome || process.env.SOLID === '1') && DOME && S.uv) S.uv = DOME;  /* SOLID=1: cả mũ vai một màu nền áo */ G.p.push(...q); const l = Math.hypot(...nrm) || 1; G.n.push(nrm[0] / l, nrm[1] / l, nrm[2] / l); G.uv.push(...(tileUV ? tileUV(q) : (S.uv ?? [0, 0]))); if (S.col) G.col.push(...S.col); G.j.push(jt); return G.p.length / 3 - 1; };
  for (let s = 0; s < SEG; s++) {
    const a0 = (s / SEG) * Math.PI * 2, a1 = ((s + 1) / SEG) * Math.PI * 2, am = (a0 + a1) / 2;
    const face = Math.abs(Math.cos(am)) * hz >= Math.abs(Math.sin(am)) * hx ? (Math.cos(am) > 0 ? 0 : 2) : (Math.sin(am) > 0 ? 1 : 3);
    for (let k = 0; k < rings.length - 1; k++) {
      const [r0, y0] = rings[k], [r1, y1] = rings[k + 1];
      const FZ = +(process.env.CAP_FRONT ?? 1); const pt3 = (a, r, y) => [cx + Math.cos(a) * r, y, cz + Math.sin(a) * r * (Math.sin(a) > 0 ? FZ : 1)];   // CAP_FRONT<1: ép mặt trước mũ vai để không che chữ ngực
      const nr = (a, r) => [Math.cos(a), r < R ? 0.6 + (1 - r / R) : 0, Math.sin(a)];
      // Nắp vòm: một màu trơn của áo (lấy UV tâm mặt trên bắp tay) → không co vệt hoa văn ở đỉnh vai
      const FOLD = process.env.DOME_FOLD === '1';   // nắp vòm lấy tiếp hoa văn mặt bên (gập xuống theo cung) → cùng mật độ texel, không vệt
      const arcY = (r, y) => top - ((R - r) + (y - top));
      const src = (a, r, y) => (k === 0 ? onSide(a, face, y) : FOLD ? onSide(a, face, arcY(r, y)) : onTop(a, 0));
      const dm = k > 0 && !FOLD;
      const v00 = V(pt3(a0, r0, y0), nr(a0, r0), k === 0 ? src(a0, r0, Math.min(top, y0)) : src(a0, r0, y0), dm), v01 = V(pt3(a1, r0, y0), nr(a1, r0), k === 0 ? src(a1, r0, Math.min(top, y0)) : src(a1, r0, y0), dm);
      const v10 = V(pt3(a0, r1, y1), r1 ? nr(a0, r1) : [0, 1, 0], k === 0 ? onSide(a0, face, top) : src(a0, r1, y1), dm);
      const v11 = V(pt3(a1, r1, y1), r1 ? nr(a1, r1) : [0, 1, 0], k === 0 ? onSide(a1, face, top) : src(a1, r1, y1), dm);
      G.i.push(v00, v10, v01, v01, v10, v11);
    }
  }
}
// Ghi primitive mới, cùng bộ thuộc tính/kiểu với primitive tay áo gốc
const addView = (buf) => { views.push(buf); j.bufferViews.push({ buffer: 0, byteLength: buf.length }); return j.bufferViews.length - 1; };
const nV = G.p.length / 3;
const write = (like, arr, n) => {
  const a0 = j.accessors[like], cs = CS[a0.componentType], B = Buffer.alloc(arr.length * cs);
  arr.forEach((x, i) => { if (a0.componentType === 5126) B.writeFloatLE(x, i * 4); else { const v = a0.normalized ? Math.round(Math.max(0, Math.min(1, x)) * (cs === 1 ? 255 : 65535)) : x; if (cs === 1) B[i] = v; else if (cs === 2) B.writeUInt16LE(v, i * 2); else B.writeUInt32LE(v, i * 4); } });
  const a = { bufferView: addView(B), componentType: a0.componentType, count: arr.length / n, type: a0.type }; if (a0.normalized) a.normalized = true;
  if (a0.type === 'VEC3' && a0.componentType === 5126) { a.min = [0, 1, 2].map((k) => Math.min(...arr.filter((_, i) => i % 3 === k))); a.max = [0, 1, 2].map((k) => Math.max(...arr.filter((_, i) => i % 3 === k))); }
  j.accessors.push(a); return j.accessors.length - 1;
};
const attrs = {};
for (const [k, ai] of Object.entries(sp.attributes)) {
  if (k === 'POSITION') attrs[k] = write(ai, G.p, 3);
  else if (k === 'NORMAL') attrs[k] = write(ai, G.n, 3);
  else if (k === 'TEXCOORD_0') attrs[k] = write(ai, G.uv, 2);
  else if (k === 'COLOR_0') attrs[k] = write(ai, G.col, cN);
  else if (k === 'JOINTS_0') attrs[k] = write(ai, G.j.flatMap((t) => [t, 0, 0, 0]), 4);
  else if (k === 'WEIGHTS_0') attrs[k] = write(ai, G.j.flatMap(() => [1, 0, 0, 0]), 4);
  else throw new Error('thuộc tính lạ ' + k);
}
const ib = Buffer.alloc(G.i.length * 2); G.i.forEach((v, i) => ib.writeUInt16LE(v, i * 2));
j.accessors.push({ bufferView: addView(ib), componentType: 5123, count: G.i.length, type: 'SCALAR' });
if (process.env.NO_CAP !== '1') best.m.primitives.push({ attributes: attrs, indices: j.accessors.length - 1, material: sp.material, mode: 4 });
// Gom lại BIN
const used = new Set(j.accessors.map((a) => a.bufferView)); (j.images ?? []).forEach((im) => used.add(im.bufferView));
const map = new Map(); const parts = []; let off = 0; const nv = [];
j.bufferViews.forEach((v, i) => { if (!used.has(i)) return; const pad = (4 - (off % 4)) % 4; if (pad) { parts.push(Buffer.alloc(pad)); off += pad; } map.set(i, nv.length); nv.push({ ...v, byteOffset: off }); parts.push(views[i]); off += views[i].length; });
j.bufferViews = nv; j.accessors.forEach((a) => { if (a.bufferView !== undefined) a.bufferView = map.get(a.bufferView); }); (j.images ?? []).forEach((im) => { im.bufferView = map.get(im.bufferView); });
let BB = Buffer.concat(parts); BB = Buffer.concat([BB, Buffer.alloc((4 - (BB.length % 4)) % 4)]); j.buffers = [{ byteLength: BB.length }];
let JS = Buffer.from(JSON.stringify(j)); JS = Buffer.concat([JS, Buffer.alloc((4 - (JS.length % 4)) % 4, 0x20)]);
const H = Buffer.alloc(12); H.writeUInt32LE(0x46546c67, 0); H.writeUInt32LE(2, 4); H.writeUInt32LE(28 + JS.length + BB.length, 8);
const c = (len, t) => { const x = Buffer.alloc(8); x.writeUInt32LE(len, 0); x.writeUInt32LE(t, 4); return x; };
writeFileSync(out, Buffer.concat([H, c(JS.length, 0x4e4f534a), JS, c(BB.length, 0x004e4942), BB]));
console.log('đỉnh thân được vát', nCh, 'đỉnh bắp tay thu', nTp);
console.log(out, 'vật liệu', j.materials[sp.material].name, 'tam giác thêm', G.i.length / 3, 'byte', 28 + JS.length + BB.length);
