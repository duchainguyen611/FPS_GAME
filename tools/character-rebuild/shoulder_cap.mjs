// Bo tròn đầu vai (cơ delta) của đặc nhiệm + dán phù hiệu CẢNH SÁT ĐẶC NHIỆM ôm theo mặt cong.
// - Thêm "mũ vai" rằn ri: ống 12 cạnh bao bắp tay đoạn sát vai, nắp vòm 2 tầng; skin 100% UpperArm_L/R.
// - Thay miếng phù hiệu phẳng (Codex gắn nhầm xương Chest) bằng MỘT khiên cong mỗi tay, ôm 90° mặt ngoài mũ vai
//   (nhìn trước, bên, sau xiên đều thấy); vật liệu tự sáng nhẹ để không chìm trong bóng.
// Ghi ra file MỚI.  Chạy: node tools/character-rebuild/shoulder_cap.mjs <vào.glb (v13)> <ra.glb>
import { readFileSync, writeFileSync } from 'node:fs';
const [inp, out] = process.argv.slice(2);
if (!inp || !out || inp === out) throw new Error('cần <vào> <ra> khác nhau');
const b = readFileSync(inp);
const jl = b.readUInt32LE(12); const j = JSON.parse(b.slice(20, 20 + jl).toString());
const bin = b.slice(20 + jl + 8, 20 + jl + 8 + b.readUInt32LE(20 + jl));
const views = j.bufferViews.map((v) => Buffer.from(bin.slice(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength)));
const skinJ = j.skins[0].joints.map((n) => j.nodes[n].name);
const suit = j.meshes.find((m) => m.primitives.some((p) => j.materials[p.material].name === 'sleeve_badge'));
const badgePrim = suit.primitives.find((p) => j.materials[p.material].name === 'sleeve_badge');
const camoMat = j.materials.findIndex((m) => m.name === 'camo');
// Hộp bắp tay (rest, toạ độ glTF: X trái+, Y lên, Z trước)
const camoPrim = suit.primitives.find((p) => p.material === camoMat);
const acc = (i) => j.accessors[i];
const rawA = (i) => { const a = acc(i), v = j.bufferViews[a.bufferView]; return views[a.bufferView].slice(a.byteOffset ?? 0, (a.byteOffset ?? 0) + a.count * (v.byteStride ?? ({ VEC2: 8, VEC3: 12, VEC4: 4 }[a.type] * (a.componentType === 5126 ? (a.type === 'VEC4' ? 4 : 1) : 1)))); };
const P = rawA(camoPrim.attributes.POSITION), J = rawA(camoPrim.attributes.JOINTS_0);
const box = {};
for (let i = 0; i < acc(camoPrim.attributes.POSITION).count; i++) {
  const n = skinJ[J[i * 4]]; if (!/^UpperArm_[LR]$/.test(n)) continue;
  const x = P.readFloatLE(i * 12), y = P.readFloatLE(i * 12 + 4), z = P.readFloatLE(i * 12 + 8);
  const B = (box[n] ??= { x0: 9, x1: -9, y0: 9, y1: -9, z0: 9, z1: -9 });
  B.x0 = Math.min(B.x0, x); B.x1 = Math.max(B.x1, x); B.y0 = Math.min(B.y0, y); B.y1 = Math.max(B.y1, y); B.z0 = Math.min(B.z0, z); B.z1 = Math.max(B.z1, z);
}
const SEG = 12, Y0 = +(process.env.CAP_Y0 ?? 1.37);
const geo = { cap: { p: [], n: [], uv: [], j: [], i: [] }, badge: { p: [], n: [], uv: [], j: [], i: [] } };
const vert = (G, x, y, z, nx, ny, nz, u, v, jt) => { G.p.push(x, y, z); G.n.push(nx, ny, nz); G.uv.push(u, v); G.j.push(jt); return G.p.length / 3 - 1; };
for (const [name, B] of Object.entries(box)) {
  const jt = skinJ.indexOf(name), cx = (B.x0 + B.x1) / 2, cz = (B.z0 + B.z1) / 2;
  const half = Math.max(B.x1 - B.x0, B.z1 - B.z0) / 2;
  const R = half * Math.SQRT2 * 1.02;                   // bao trọn góc hộp bắp tay
  const top = B.y1, side = Math.sign(cx);
  // Ống 12 cạnh: Y0 → top, rồi vòm: (R*0.75, top+0.02) → (R*0.35, top+0.035) → tâm
  const rings = [[R, Y0], [R, top], [R * 0.78, top + 0.022], [R * 0.4, top + 0.036]];
  const G = geo.cap, base = G.p.length / 3;
  for (const [r, y] of rings) for (let s = 0; s <= SEG; s++) {
    const a = (s / SEG) * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    vert(G, cx + ca * r, y, cz + sa * r, ca, r < R ? 0.6 : 0, sa, (a * R) * 3, y * 3, jt);
  }
  const ci = vert(G, cx, top + 0.04, cz, 0, 1, 0, 0, top * 3, jt);
  const row = SEG + 1;
  for (let k = 0; k < rings.length - 1; k++) for (let s = 0; s < SEG; s++) {
    const a = base + k * row + s, c = a + row;
    G.i.push(a, c, a + 1, a + 1, c, c + 1);
  }
  for (let s = 0; s < SEG; s++) { const a = base + (rings.length - 1) * row + s; G.i.push(a, ci, a + 1); }
  // 4 miếng phù hiệu cong: tâm ở hướng ngoài (±X), trước (+Z), sau (−Z), trong; mỗi miếng 84°, 4 đoạn
  const RB = R + 0.0015, BY0 = Y0 + 0.012, BY1 = Math.min(top - 0.004, BY0 + 0.115), SPAN = (+(process.env.SPAN ?? 90) * Math.PI) / 180, K = 6;
  const outA = side > 0 ? 0 : Math.PI;
  // Hoạt ảnh tp_animations xoắn bắp tay ~nửa vòng so với tư thế gắn của mẫu này (đo trong game): mặt "trong" lúc gắn mới là
  // mặt quay ra ngoài khi cầm súng/chạy/ngồi → đặt khiên ở đó. BADGE_TURN (độ) để chỉnh nếu đổi hoạt ảnh.
  for (const center of [outA + (+(process.env.BADGE_TURN ?? 180) * Math.PI) / 180]) {   // MỘT khiên mỗi tay
    const D = geo.badge, b0 = D.p.length / 3;
    for (let s = 0; s <= K; s++) {
      const t = s / K, a = center - SPAN / 2 + SPAN * t, ca = Math.cos(a), sa = Math.sin(a);
      // u chạy theo chiều nhìn từ ngoài vào (để chữ không bị ngược): góc tăng = ngược chiều kim đồng hồ nhìn từ trên
      const u = 1 - t;
      vert(D, cx + ca * RB, BY0, cz + sa * RB, ca, 0, sa, u, 1, jt);
      vert(D, cx + ca * RB, BY1, cz + sa * RB, ca, 0, sa, u, 0, jt);
    }
    for (let s = 0; s < K; s++) { const a = b0 + s * 2; D.i.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  }
}
// Ghi accessor mới
const addView = (buf) => { views.push(buf); j.bufferViews.push({ buffer: 0, byteLength: buf.length }); return j.bufferViews.length - 1; };
const f32 = (arr, type) => { const B = Buffer.alloc(arr.length * 4); arr.forEach((v, i) => B.writeFloatLE(v, i * 4)); const n = { VEC2: 2, VEC3: 3 }[type]; const a = { bufferView: addView(B), componentType: 5126, count: arr.length / n, type }; if (type === 'VEC3') { a.min = [0, 1, 2].map((k) => Math.min(...arr.filter((_, i) => i % 3 === k))); a.max = [0, 1, 2].map((k) => Math.max(...arr.filter((_, i) => i % 3 === k))); } j.accessors.push(a); return j.accessors.length - 1; };
const prim = (G, material) => {
  const n = G.p.length / 3;
  const nn = []; for (let i = 0; i < G.n.length; i += 3) { const l = Math.hypot(G.n[i], G.n[i + 1], G.n[i + 2]) || 1; nn.push(G.n[i] / l, G.n[i + 1] / l, G.n[i + 2] / l); }
  const col = Buffer.alloc(n * 8); for (let i = 0; i < n * 4; i++) col.writeUInt16LE(65535, i * 2);
  const jb = Buffer.alloc(n * 4), wb = Buffer.alloc(n * 4); G.j.forEach((t, i) => { jb[i * 4] = t; wb[i * 4] = 255; });
  const ib = Buffer.alloc(G.i.length * 2); G.i.forEach((v, i) => ib.writeUInt16LE(v, i * 2));
  j.accessors.push({ bufferView: addView(col), componentType: 5123, normalized: true, count: n, type: 'VEC4' }); const C = j.accessors.length - 1;
  j.accessors.push({ bufferView: addView(jb), componentType: 5121, count: n, type: 'VEC4' }); const JJ = j.accessors.length - 1;
  j.accessors.push({ bufferView: addView(wb), componentType: 5121, normalized: true, count: n, type: 'VEC4' }); const W = j.accessors.length - 1;
  j.accessors.push({ bufferView: addView(ib), componentType: 5123, count: G.i.length, type: 'SCALAR' }); const I = j.accessors.length - 1;
  return { attributes: { POSITION: f32(G.p, 'VEC3'), NORMAL: f32(nn, 'VEC3'), TEXCOORD_0: f32(G.uv, 'VEC2'), COLOR_0: C, JOINTS_0: JJ, WEIGHTS_0: W }, indices: I, material, mode: 4 };
};
const capP = prim(geo.cap, camoMat);
const badgeP = prim(geo.badge, badgePrim.material);
suit.primitives[suit.primitives.indexOf(badgePrim)] = badgeP;
suit.primitives.splice(suit.primitives.indexOf(badgeP), 0, capP);   // vẽ mũ vai trước phù hiệu
const bm = j.materials[badgePrim.material]; bm.doubleSided = true;
const EM = +(process.env.EMISSIVE ?? 0.3);
if (EM > 0) { bm.emissiveTexture = { ...bm.pbrMetallicRoughness.baseColorTexture }; bm.emissiveFactor = [EM, EM, EM]; }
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
console.log(out, 'hộp', JSON.stringify(box), 'tam giác thêm', (geo.cap.i.length + geo.badge.i.length) / 3, 'byte', 28 + JS.length + BB.length);
