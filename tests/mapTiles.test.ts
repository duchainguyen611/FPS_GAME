import { describe, expect, it } from 'vitest';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
const { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (p: string) => any };

const SIZE: Record<number, number> = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const NC: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };

/** Mọi tam giác phần hình (con của node Visual) thành chuỗi khoá: vật liệu + byte thô của 3 đỉnh (mọi thuộc tính). */
function triangles(path: string) {
  const b = readFileSync(path);
  const j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString());
  const bin = b.subarray(20 + b.readUInt32LE(12) + 8);
  const vis = j.nodes.find((n: { name: string }) => n.name === 'Visual');
  const meshIds: number[] = vis.mesh != null ? [vis.mesh] : vis.children.map((c: number) => j.nodes[c].mesh).filter((m: number | undefined) => m != null);
  const at = (ai: number) => {
    const a = j.accessors[ai], v = j.bufferViews[a.bufferView];
    const el = SIZE[a.componentType] * NC[a.type], st = v.byteStride ?? el, o = (v.byteOffset ?? 0) + (a.byteOffset ?? 0);
    return (i: number) => bin.subarray(o + i * st, o + i * st + el).toString('hex');
  };
  const out: string[] = [];
  for (const mi of meshIds) for (const p of j.meshes[mi].primitives) {
    const names = Object.keys(p.attributes).sort(), get = names.map((n) => at(p.attributes[n])), idx = at(p.indices);
    const w = SIZE[j.accessors[p.indices].componentType];
    const ix = (t: number) => parseInt((idx(t).match(/../g) ?? []).reverse().join(''), 16) >>> 0;
    void w;
    const name = j.materials[p.material].name;
    for (let t = 0; t < j.accessors[p.indices].count; t += 3) {
      const vs = [ix(t), ix(t + 1), ix(t + 2)].map((v) => get.map((g) => g(v)).join(':'));
      // xoay vòng về đỉnh nhỏ nhất (giữ chiều quấn)
      const r = vs.indexOf([...vs].sort()[0]);
      out.push(name + '|' + [vs[r], vs[(r + 1) % 3], vs[(r + 2) % 3]].join('/'));
    }
  }
  return { j, tris: out.sort() };
}

describe('Hà Nội / Sài Gòn bản tách ô giữ nguyên hình', () => {
  for (const m of ['ha_noi', 'sai_gon']) {
    it(`${m}: cùng tập tam giác (từng byte đỉnh), cùng node va chạm`, () => {
      const a = triangles(`public/assets/map/map_${m}.glb`), b = triangles(`public/assets/map/map_${m}_v2.glb`);
      expect(b.tris.length).toBe(a.tris.length);
      expect(b.tris).toEqual(a.tris);
      const names = (x: typeof a) => x.j.nodes.map((n: { name: string }) => n.name).filter((n: string) => !n.startsWith('Visual_'));
      expect(names(b)).toEqual(names(a));
    }, 120000);
  }
});
