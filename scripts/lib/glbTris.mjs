// Đọc mọi tam giác của một file .glb ra toạ độ thế giới: [{ p: [9 số], mat, path, ds (vật liệu hai mặt) }].
// offset: cộng vào toạ độ (map Đà Nẵng: gốc mô hình dời [−80, +4, −68] khi nhập).
import { readFileSync } from 'node:fs';

const mul = (a, c) => { const o = new Array(16).fill(0); for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) for (let q = 0; q < 4; q++) o[k * 4 + r] += a[q * 4 + r] * c[k * 4 + q]; return o; };
const local = (n) => { if (n.matrix) return n.matrix; const [x, y, z, w] = n.rotation ?? [0, 0, 0, 1]; const [sx, sy, sz] = n.scale ?? [1, 1, 1]; const [tx, ty, tz] = n.translation ?? [0, 0, 0];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + z * w) * sx, 2 * (x * z - y * w) * sx, 0, 2 * (x * y - z * w) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + x * w) * sy, 0, 2 * (x * z + y * w) * sz, 2 * (y * z - x * w) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1]; };

export function glbTris(file, offset = [0, 0, 0]) {
  const b = readFileSync(file);
  const jl = b.readUInt32LE(12), j = JSON.parse(b.subarray(20, 20 + jl).toString()), bin = b.subarray(20 + jl + 8);
  const acc = (k) => {
    const a = j.accessors[k], bv = j.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5122: Int16Array, 5121: Uint8Array, 5120: Int8Array }[a.componentType];
    const off = bin.byteOffset + (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    // Bản nén (KHR_mesh_quantization): số nguyên có đệm giữa các đỉnh, có thể chuẩn hoá về −1…1
    const step = bv.byteStride ?? n * T.BYTES_PER_ELEMENT, max = a.normalized ? { 5123: 65535, 5122: 32767, 5121: 255, 5120: 127 }[a.componentType] : 0;
    if (step === n * T.BYTES_PER_ELEMENT && !max) return new T(bin.buffer.slice(off, off + a.count * n * T.BYTES_PER_ELEMENT));
    const o = new Float32Array(a.count * n);
    for (let i = 0; i < a.count; i++) { const v = new T(bin.buffer.slice(off + i * step, off + i * step + n * T.BYTES_PER_ELEMENT)); for (let c = 0; c < n; c++) o[i * n + c] = max ? Math.max(-1, v[c] / max) : v[c]; }
    return o;
  };
  const tris = [];
  const walk = (i, M, path) => {
    const n = j.nodes[i], m = mul(M, local(n)); path += '/' + n.name;
    if (n.mesh !== undefined) for (const pr of j.meshes[n.mesh].primitives) {
      if ((pr.mode ?? 4) !== 4) continue;
      const mat = j.materials[pr.material]?.name ?? '', ds = !!j.materials[pr.material]?.doubleSided;
      const P = acc(pr.attributes.POSITION), I = pr.indices !== undefined ? acc(pr.indices) : Uint32Array.from({ length: P.length / 3 }, (_, k) => k);
      const W = (v) => [m[0] * P[v * 3] + m[4] * P[v * 3 + 1] + m[8] * P[v * 3 + 2] + m[12] + offset[0], m[1] * P[v * 3] + m[5] * P[v * 3 + 1] + m[9] * P[v * 3 + 2] + m[13] + offset[1], m[2] * P[v * 3] + m[6] * P[v * 3 + 1] + m[10] * P[v * 3 + 2] + m[14] + offset[2]];
      for (let t = 0; t < I.length; t += 3) tris.push({ p: [...W(I[t]), ...W(I[t + 1]), ...W(I[t + 2])], mat, path, ds });
    }
    for (const c of n.children ?? []) walk(c, m, path);
  };
  for (const r of j.scenes[0].nodes) walk(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1], '');
  return tris;
}
