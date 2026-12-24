// Lật lưỡi cò (gương theo trục dọc nòng) trong các file súng dựng lại: biên dạng cò cũ trong *_parts.py bị ngược —
// mặt lồi quay về phía nòng, mũi cò quặp về phía tay cầm. Cò thật: mặt trước LÕM (ngón trỏ nằm trong lòng cong), mũi cò hướng về nòng.
// Tìm khối cò trong primitive 'metal' của mesh thân (<súng>_body, <súng>_left): mảnh liền (gộp đỉnh trùng vị trí) nằm trọn trong
// hộp biên dạng cò (TRIG, lấy từ *_parts.py sau round_corners), rồi lật z quanh tâm của chính mảnh đó, đảo pháp tuyến z và chiều tam giác.
// Ghi dấu meshes[].extras.triggerFix nên chạy lại không lật lần nữa. Chỉ sửa file *_v2.glb / *_v3.glb (không đụng file gốc).
// Chạy: node tools/weapon-rebuild/fix_trigger.mjs [--dry] <file.glb>...
// *_parts.py đã sửa biên dạng cò cùng kiểu (lật quanh cùng tâm), nên dựng lại bằng rebuild.py cho ra cò giống file đã sửa.
import { readFileSync, writeFileSync } from 'node:fs';

/** Hộp biên dạng cò (hệ glTF của thân súng): [z0, z1, y0, y1, x0, x1]. */
const TRIG = {
  ak47: [0.02556, 0.03872, -0.02228, 0.00665, -0.003, 0.003], aug: [0.05561, 0.06872, -0.03528, -0.0065, -0.003, 0.003],
  awp: [0.0112, 0.02579, -0.02107, 0.02913, -0.003, 0.003], bizon: [0.02454, 0.03778, -0.0202, 0.01648, -0.003, 0.003],
  cz75: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003], deagle: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003],
  dual_berettas: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003], famas: [0.02056, 0.03372, -0.02528, 0.00365, -0.003, 0.003],
  five_seven: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003], g3sg1: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003],
  galil: [0.02556, 0.03875, -0.02228, 0.00865, -0.003, 0.003], glock18: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003],
  m249: [0.01959, 0.03276, -0.0222, 0.01148, -0.003, 0.003], m4a1s: [0.02156, 0.03472, -0.02628, 0.00265, -0.003, 0.003],
  m4a4: [0.02156, 0.03472, -0.02628, 0.00265, -0.003, 0.003], mac10: [0.01957, 0.03277, -0.0222, 0.01248, -0.003, 0.003],
  mag7: [0.03159, 0.04476, -0.0222, 0.01148, -0.003, 0.003], mp5sd: [0.00463, 0.01372, -0.02224, -0.00172, -0.0025, 0.0025],
  mp7: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003], mp9: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003],
  negev: [0.01959, 0.03276, -0.0222, 0.01148, -0.003, 0.003], nova: [0.01959, 0.03276, -0.0222, 0.01148, -0.003, 0.003],
  p2000: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003], p250: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003],
  p90: [0.00049, 0.00967, -0.03537, -0.01871, -0.003, 0.003], r8: [0.0184, 0.0328, -0.02105, 0.0252, -0.003, 0.003],
  sawedoff: [0.01959, 0.03276, -0.0222, 0.01148, -0.003, 0.003], scar20: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003],
  sg553: [0.02055, 0.03376, -0.02128, 0.01148, -0.003, 0.003], ssg08: [0.0112, 0.02579, -0.02107, 0.02913, -0.003, 0.003],
  tec9: [0.0184, 0.0328, -0.02105, 0.0252, -0.003, 0.003], ump45: [0.01954, 0.03278, -0.0202, 0.01648, -0.003, 0.003],
  usp_s: [0.01955, 0.03277, -0.0212, 0.01348, -0.003, 0.003], xm1014: [0.01959, 0.03276, -0.0222, 0.01148, -0.003, 0.003],
};
const TOL = 0.0012;   // bo cạnh / sai số xuất file

const args = process.argv.slice(2);
const dry = args.includes('--dry');
const files = args.filter((a) => a !== '--dry');
if (!files.length) { console.error('node tools/weapon-rebuild/fix_trigger.mjs [--dry] <file_v2|v3.glb>...'); process.exit(1); }

let bad = 0;
for (const file of files) {
  if (!/_v[23]\.glb$/.test(file)) { console.error('bỏ qua (chỉ sửa *_v2/_v3.glb):', file); bad++; continue; }
  const buf = readFileSync(file);
  const jsonLen = buf.readUInt32LE(12);
  const json = JSON.parse(buf.subarray(20, 20 + jsonLen).toString('utf8'));
  const binHead = 20 + jsonLen;
  const binLen = buf.readUInt32LE(binHead);
  const bin = Buffer.from(buf.subarray(binHead + 8, binHead + 8 + binLen));
  const acc = (i) => {
    const a = json.accessors[i], v = json.bufferViews[a.bufferView];
    const comps = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
    const size = { 5121: 1, 5123: 2, 5125: 4, 5126: 4 }[a.componentType];
    return { a, base: (v.byteOffset ?? 0) + (a.byteOffset ?? 0), stride: v.byteStride ?? comps * size, size };
  };
  const rd = (A, i, k) => (A.a.componentType === 5126 ? bin.readFloatLE(A.base + i * A.stride + k * 4)
    : A.a.componentType === 5125 ? bin.readUInt32LE(A.base + i * A.stride) : A.a.componentType === 5123 ? bin.readUInt16LE(A.base + i * A.stride) : bin.readUInt8(A.base + i * A.stride));
  const wrF = (A, i, k, x) => bin.writeFloatLE(x, A.base + i * A.stride + k * 4);
  const wrI = (A, i, x) => (A.a.componentType === 5125 ? bin.writeUInt32LE(x, A.base + i * A.stride) : A.a.componentType === 5123 ? bin.writeUInt16LE(x, A.base + i * A.stride) : bin.writeUInt8(x, A.base + i * A.stride));
  let changed = 0;
  for (const mesh of json.meshes) {
    const m = /^(.+)_(body|left)$/.exec(mesh.name ?? '');
    if (!m || !TRIG[m[1]]) continue;
    if (mesh.extras?.triggerFix) { console.log(file, mesh.name, 'đã lật trước đó → bỏ qua'); continue; }
    const [z0, z1, y0, y1, x0, x1] = TRIG[m[1]];
    let found = 0;
    for (const prim of mesh.primitives) {
      if (json.materials?.[prim.material]?.name !== 'metal' || prim.indices === undefined) continue;
      const P = acc(prim.attributes.POSITION), N = prim.attributes.NORMAL !== undefined ? acc(prim.attributes.NORMAL) : null, I = acc(prim.indices);
      const n = P.a.count, nt = I.a.count / 3;
      // Gộp đỉnh trùng vị trí (glTF tách đỉnh theo pháp tuyến / màu) rồi tìm các mảnh liền bằng union-find theo tam giác
      const key = new Map(), weld = new Int32Array(n);
      for (let i = 0; i < n; i++) {
        const k = [0, 1, 2].map((c) => Math.round(rd(P, i, c) * 1e5)).join();
        if (!key.has(k)) key.set(k, key.size);
        weld[i] = key.get(k);
      }
      const par = new Int32Array(key.size).map((_, i) => i);
      const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
      for (let t = 0; t < nt; t++) {
        const a = find(weld[rd(I, t * 3)]), b = find(weld[rd(I, t * 3 + 1)]), c = find(weld[rd(I, t * 3 + 2)]);
        par[b] = a; par[find(c)] = a;
      }
      const box = new Map();
      for (let i = 0; i < n; i++) {
        const r = find(weld[i]);
        const bb = box.get(r) ?? { lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity], verts: [] };
        for (let c = 0; c < 3; c++) { const v = rd(P, i, c); bb.lo[c] = Math.min(bb.lo[c], v); bb.hi[c] = Math.max(bb.hi[c], v); }
        bb.verts.push(i);
        box.set(r, bb);
      }
      const hits = [...box.entries()].filter(([, b]) => b.lo[0] >= x0 - TOL && b.hi[0] <= x1 + TOL && b.lo[1] >= y0 - TOL && b.hi[1] <= y1 + TOL
        && b.lo[2] >= z0 - TOL && b.hi[2] <= z1 + TOL && b.hi[2] - b.lo[2] > 0.6 * (z1 - z0) && b.hi[1] - b.lo[1] > 0.6 * (y1 - y0));
      for (const [r, b] of hits) {
        const zc = (b.lo[2] + b.hi[2]) / 2;
        console.log(file, mesh.name, `cò: ${b.verts.length} đỉnh, z ${b.lo[2].toFixed(4)}…${b.hi[2].toFixed(4)} y ${b.lo[1].toFixed(4)}…${b.hi[1].toFixed(4)} → lật quanh z=${zc.toFixed(5)}`);
        found++;
        if (dry) continue;
        for (const i of b.verts) {
          wrF(P, i, 2, 2 * zc - rd(P, i, 2));
          if (N) wrF(N, i, 2, -rd(N, i, 2));
        }
        for (let t = 0; t < nt; t++) {
          if (find(weld[rd(I, t * 3)]) !== r) continue;
          const i1 = rd(I, t * 3 + 1), i2 = rd(I, t * 3 + 2);
          wrI(I, t * 3 + 1, i2); wrI(I, t * 3 + 2, i1);
        }
      }
    }
    if (found !== 1) { console.error(file, mesh.name, `tìm thấy ${found} khối cò (cần đúng 1) → KHÔNG sửa mesh này`); bad++; continue; }
    if (!dry) { mesh.extras = { ...(mesh.extras ?? {}), triggerFix: 'mirror-z' }; changed++; }
  }
  if (dry || !changed) continue;
  let js = Buffer.from(JSON.stringify(json), 'utf8');
  const pad = (4 - (js.length % 4)) % 4;
  js = Buffer.concat([js, Buffer.alloc(pad, 0x20)]);
  const head = Buffer.alloc(12), jh = Buffer.alloc(8), bh = Buffer.alloc(8);
  head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
  jh.writeUInt32LE(js.length, 0); jh.writeUInt32LE(0x4e4f534a, 4);
  bh.writeUInt32LE(bin.length, 0); bh.writeUInt32LE(0x004e4942, 4);
  writeFileSync(file, Buffer.concat([head, jh, js, bh, bin]));
  console.log('ghi', file, changed, 'mesh');
}
process.exit(bad ? 1 : 0);
