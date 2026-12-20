import { describe, expect, it } from 'vitest';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (p: string) => any };
const nodeBuf = 'node:buffer';
const { Buffer } = (await import(/* @vite-ignore */ nodeBuf)) as { Buffer: { from: (b: ArrayBufferLike) => any } };
await MeshoptDecoder.ready;

/** Bản nhẹ map_da_nang_v2.glb (scripts/optimize-danang.mjs) phải giữ nguyên hình: cùng toạ độ đỉnh, cùng tam giác, cùng UV. */
function load(path: string) {
  const b = readFileSync(path);
  const jl = b.readUInt32LE(12);
  const j = JSON.parse(b.subarray(20, 20 + jl).toString());
  const bin = b.subarray(20 + jl + 8);
  const bytes = (ai: number) => {
    const a = j.accessors[ai], v = j.bufferViews[a.bufferView];
    const mo = v.extensions?.EXT_meshopt_compression;
    if (mo) {
      // giải nén bằng chính bộ giải nén three dùng trong game
      const out = new Uint8Array(mo.count * mo.byteStride);
      MeshoptDecoder.decodeGltfBuffer(out, mo.count, mo.byteStride, new Uint8Array(bin.subarray(mo.byteOffset, mo.byteOffset + mo.byteLength)), mo.mode, mo.filter ?? 'NONE');
      const d = Buffer.from(out.buffer);
      return { a, d: d.subarray(a.byteOffset ?? 0) };
    }
    const o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return { a, d: bin.subarray(o, o + v.byteLength - (a.byteOffset ?? 0)) };
  };
  const idx = (ai: number) => {
    const { a, d } = bytes(ai);
    const T = a.componentType === 5125 ? Uint32Array : Uint16Array;
    return Array.from(new T(d.buffer.slice(d.byteOffset, d.byteOffset + a.count * T.BYTES_PER_ELEMENT)));
  };
  return { j, bytes, idx };
}

describe('Đà Nẵng bản nhẹ', () => {
  const A = load('public/assets/map/map_da_nang.glb');
  const B = load('public/assets/map/map_da_nang_v2.glb');

  it('cùng node, cùng lưới, cùng tên vật liệu', () => {
    expect(B.j.nodes.map((n: { name: string }) => n.name)).toEqual(A.j.nodes.map((n: { name: string }) => n.name));
    const names = (g: typeof A) => g.j.meshes.map((m: { primitives: { material: number }[] }) => g.j.materials[m.primitives[0].material].name);
    expect(names(B)).toEqual(names(A));
  });

  it('toạ độ đỉnh, UV và tam giác giữ nguyên từng byte / từng chỉ số', () => {
    A.j.meshes.forEach((m: { primitives: { attributes: Record<string, number>; indices: number }[] }, i: number) => {
      const pa = m.primitives[0], pb = B.j.meshes[i].primitives[0];
      for (const k of ['POSITION', 'TEXCOORD_0']) {
        if (pa.attributes[k] == null) continue;
        const x = A.bytes(pa.attributes[k]), y = B.bytes(pb.attributes[k]);
        const n = x.a.count * (k === 'POSITION' ? 12 : 8);
        expect(x.d.subarray(0, n).equals(y.d.subarray(0, n)), `${i} ${k}`).toBe(true);
      }
      expect(B.idx(pb.indices)).toEqual(A.idx(pa.indices));
    });
  });

  it('nhỏ hơn bản gốc ít nhất 30 % và dưới ngân sách 20 MB', () => {
    const a = readFileSync('public/assets/map/map_da_nang.glb').length, b = readFileSync('public/assets/map/map_da_nang_v2.glb').length;
    expect(b).toBeLessThan(a * 0.7);
    expect(b).toBeLessThan(20e6);
  });
});
