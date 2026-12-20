// Giữ màu sơn sau khi dựng lại: gunPaint.ts tô mỗi phần (theo vật liệu / băng đạn) bằng màu đích + độ lệch sáng của từng
// đỉnh so với TRUNG BÌNH phần đó. Hình khối mới có tỉ lệ đỉnh khác nên trung bình lệch → cả phần sáng / tối hơn bản gốc.
// Bản trước dịch độ sáng COLOR_0 — vô ích vì gunPaint chỉ dùng độ lệch so với trung bình. Nay ghi trung bình gốc vào extras.
// Chỉ đụng phần mà gunPaint có tô (bảng GUN_PAINT); phần không tô giữ màu lấy mẫu từ gốc.
// node tools/weapon-rebuild/matchpaint.mjs <súng> <gốc.glb> <v2.glb>   (ghi đè <v2.glb>)
import { readFileSync, writeFileSync } from 'node:fs';
const [gun, origF, newF] = process.argv.slice(2);
const src = readFileSync(new URL('../../src/game/gunPaint.ts', import.meta.url), 'utf8');
const line = src.match(new RegExp(`^\\s*${gun}: \\{([^}]*)\\}`, 'm'));
const paint = line ? Object.fromEntries([...line[1].matchAll(/(\w+): '#/g)].map((m) => [m[1], true])) : {};
const KEEP_SAT = 0.3;
const rd = (f) => { const b = readFileSync(f); const jl = b.readUInt32LE(12); return { b, j: JSON.parse(b.subarray(20, 20 + jl).toString()), off: 20 + jl + 8 }; };
const lin2s = (c) => (c <= 0.0031308 ? c * 12.92 : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
const s2lin = (c) => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
const hsl = (r, g, b) => { const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; if (mx === mn) return [0, 0, l];
  const d = mx - mn, s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return [h / 6, s, l]; };
const rgb = (h, s, l) => { if (!s) return [l, l, l]; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; }; return [f(h + 1 / 3), f(h), f(h - 1 / 3)]; };
const NC = { VEC3: 3, VEC4: 4 }, MAXV = { 5126: 1, 5123: 65535, 5121: 255 };
function colors(g, acc) {
  const a = g.j.accessors[acc], v = g.j.bufferViews[a.bufferView], n = NC[a.type], T = { 5126: 4, 5123: 2, 5121: 1 }[a.componentType];
  const st = v.byteStride ?? n * T, base = g.off + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), mx = MAXV[a.componentType];
  const rdc = (k, c) => { const o = base + k * st + c * T; return (T === 4 ? g.b.readFloatLE(o) : T === 2 ? g.b.readUInt16LE(o) : g.b[o]) / mx; };
  const wrc = (k, c, x) => { const o = base + k * st + c * T; x = Math.min(1, Math.max(0, x)); if (T === 4) g.b.writeFloatLE(x, o); else if (T === 2) g.b.writeUInt16LE(Math.round(x * mx), o); else g.b[o] = Math.round(x * mx); };
  return { count: a.count, get: (k) => [rdc(k, 0), rdc(k, 1), rdc(k, 2)], set: (k, c) => c.forEach((x, i) => wrc(k, i, x)) };
}
// Mỗi primitive (mesh + vật liệu) của v2 được ghi extras.paintMean = trung bình sáng của primitive tương ứng ở bản gốc
// (cách tính giống gunPaint: sRGB HSL, kim loại/kính bỏ đỉnh có độ bão hoà > 0.3). gunPaint dùng số này thay trung bình
// của chính v2 → mặt lấy màu mẫu từ gốc được tô y như gốc. KHÔNG đổi màu đỉnh.
const meanOf = (c, keep) => { let s = 0, n = 0; for (let k = 0; k < c.count; k++) { const [, sa, l] = hsl(...c.get(k).map(lin2s)); if (keep && sa > KEEP_SAT) continue; s += l; n++; } return n ? s / n : null; };
const O = rd(origF), N = rd(newF);
const ref = new Map();
for (const m of O.j.meshes) for (const p of m.primitives) {
  if (p.attributes.COLOR_0 === undefined) continue;
  const mat = O.j.materials[p.material]?.name ?? '';
  const v = meanOf(colors(O, p.attributes.COLOR_0), mat === 'metal' || mat === 'glass');
  if (v !== null) ref.set(m.name + '|' + mat, v);
}
for (const m of N.j.meshes) for (const p of m.primitives) {
  if (p.attributes.COLOR_0 === undefined) continue;
  const mat = N.j.materials[p.material]?.name ?? '';
  const mo = ref.get(m.name + '|' + mat);
  const mn = meanOf(colors(N, p.attributes.COLOR_0), mat === 'metal' || mat === 'glass');
  if (mo === undefined) { if (p.extras) delete p.extras.paintMean; console.log(gun, m.name, mat, 'không có ở gốc → giữ trung bình riêng'); continue; }
  p.extras = { ...(p.extras ?? {}), paintMean: +mo.toFixed(5) };
  console.log(gun, m.name, mat, 'paintMean gốc', mo.toFixed(4), '(v2 tự tính', mn?.toFixed(4) + ')');
}
// ghi lại JSON (độ dài có thể đổi) giữ nguyên BIN
const jsb = Buffer.from(JSON.stringify(N.j)); const js = Buffer.concat([jsb, Buffer.alloc((4 - (jsb.length % 4)) % 4, 0x20)]);
const jl0 = N.b.readUInt32LE(12); const binChunk = N.b.subarray(20 + jl0);
const h = Buffer.alloc(12); h.writeUInt32LE(0x46546c67, 0); h.writeUInt32LE(2, 4); h.writeUInt32LE(12 + 8 + js.length + binChunk.length, 8);
const ch = Buffer.alloc(8); ch.writeUInt32LE(js.length, 0); ch.writeUInt32LE(0x4e4f534a, 4);
writeFileSync(newF, Buffer.concat([h, ch, js, binChunk]));
