// Giảm tam giác cho da_giac.py: node giam_luoi.mjs <vào.bin> <ra.bin>. Biên mảng màu là đường nối của lưới nên không bị nhòe.
import { readFileSync, writeFileSync } from 'node:fs';
import { MeshoptSimplifier as M } from 'meshoptimizer';
await M.ready;
const b = readFileSync(process.argv[2]);
const buf = b.buffer.slice(b.byteOffset, b.byteOffset + b.length);
const u = new Uint32Array(buf), f = new Float32Array(buf), out = [];
let o = 1;
for (let k = u[0]; k--;) {
  const n = u[o], m = u[o + 1], err = f[o + 2], tint = f[o + 3];
  o += 4;
  const pos = f.slice(o, (o += n * 3)), col = f.slice(o, (o += n * 4)), idx = u.slice(o, (o += m));
  const scale = M.getScale(pos, 3);
  // Lệch màu 1,0 tính bằng lệch hình `tint` mét
  const [r] = M.simplifyWithAttributes(idx, pos, 3, col, 4, [1, 1, 1, 1].map((w) => (w * tint) / scale), null, 0, err, ['ErrorAbsolute']);
  out.push(Uint32Array.of(r.length), r);
}
writeFileSync(process.argv[3], Buffer.concat(out.map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength))));
