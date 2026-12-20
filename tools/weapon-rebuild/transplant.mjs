// node transplant.mjs <target.glb> <source.glb> <out.glb> mesh1,mesh2
// Thay hình khối (và vật liệu cùng tên + texture) của các mesh có tên trong danh sách từ source vào target.
// Giữ nguyên node, khung xương, hoạt ảnh của target. Dồn lại buffer, bỏ dữ liệu không dùng.
import { readFileSync, writeFileSync } from 'node:fs';
const [tf, sf, of, names] = process.argv.slice(2);
const rd = (f) => { const b = readFileSync(f); const jl = b.readUInt32LE(12); return { j: JSON.parse(b.subarray(20, 20 + jl).toString()), bin: b.subarray(20 + jl + 8) }; };
const T = rd(tf), S = rd(sf);
const views = (g, i) => { const v = g.j.bufferViews[i]; return { v, data: g.bin.subarray(v.byteOffset ?? 0, (v.byteOffset ?? 0) + v.byteLength) }; };
// Mọi bufferView được đánh dấu theo nguồn: { src: 'T'|'S', idx }
T.j.bufferViews.forEach((v) => (v._src = ['T', v]));
const addView = (i) => { const v = { ...S.j.bufferViews[i] }; v._src = ['S', S.j.bufferViews[i]]; T.j.bufferViews.push(v); return T.j.bufferViews.length - 1; };
const viewMap = new Map(); const mapView = (i) => { if (!viewMap.has(i)) viewMap.set(i, addView(i)); return viewMap.get(i); };
const accMap = new Map(); const mapAcc = (i) => { if (!accMap.has(i)) { const a = { ...S.j.accessors[i], bufferView: mapView(S.j.accessors[i].bufferView) }; T.j.accessors.push(a); accMap.set(i, T.j.accessors.length - 1); } return accMap.get(i); };
T.j.images ??= []; T.j.textures ??= []; T.j.samplers ??= [];
const imgMap = new Map(); const mapImg = (i) => { if (!imgMap.has(i)) { const im = { ...S.j.images[i], bufferView: mapView(S.j.images[i].bufferView) }; T.j.images.push(im); imgMap.set(i, T.j.images.length - 1); } return imgMap.get(i); };
const smpMap = new Map(); const mapSmp = (i) => { if (i === undefined) return undefined; if (!smpMap.has(i)) { T.j.samplers.push({ ...S.j.samplers[i] }); smpMap.set(i, T.j.samplers.length - 1); } return smpMap.get(i); };
const texMap = new Map(); const mapTex = (i) => { if (!texMap.has(i)) { const t = S.j.textures[i]; T.j.textures.push({ source: mapImg(t.source), sampler: mapSmp(t.sampler) }); texMap.set(i, T.j.textures.length - 1); } return texMap.get(i); };
const remapTexInfo = (o) => (o ? { ...o, index: mapTex(o.index) } : undefined);
const matMap = new Map();
const mapMat = (i) => {
  if (matMap.has(i)) return matMap.get(i);
  const m = S.j.materials[i];
  const nm = { ...m, pbrMetallicRoughness: { ...m.pbrMetallicRoughness } };
  for (const k of ['baseColorTexture', 'metallicRoughnessTexture']) if (nm.pbrMetallicRoughness[k]) nm.pbrMetallicRoughness[k] = remapTexInfo(nm.pbrMetallicRoughness[k]);
  for (const k of ['normalTexture', 'occlusionTexture', 'emissiveTexture']) if (nm[k]) nm[k] = remapTexInfo(nm[k]);
  let ti = T.j.materials.findIndex((x) => x.name === m.name);
  if (ti < 0) { T.j.materials.push(nm); ti = T.j.materials.length - 1; } else T.j.materials[ti] = nm;
  matMap.set(i, ti); return ti;
};
for (const name of names.split(',')) {
  const sm = S.j.meshes.find((m) => m.name === name), tm = T.j.meshes.find((m) => m.name === name);
  if (!sm || !tm) throw new Error('thiếu mesh ' + name);
  tm.primitives = sm.primitives.map((p) => ({
    ...p,
    attributes: Object.fromEntries(Object.entries(p.attributes).map(([k, a]) => [k, mapAcc(a)])),
    indices: p.indices === undefined ? undefined : mapAcc(p.indices),
    material: p.material === undefined ? undefined : mapMat(p.material),
  }));
}
// Dồn: giữ accessor được dùng (mesh, skin, animation), bufferView được dùng (accessor, image)
const usedAcc = new Set();
for (const m of T.j.meshes) for (const p of m.primitives) { Object.values(p.attributes).forEach((a) => usedAcc.add(a)); if (p.indices !== undefined) usedAcc.add(p.indices); for (const t of p.targets ?? []) Object.values(t).forEach((a) => usedAcc.add(a)); }
for (const s of T.j.skins ?? []) if (s.inverseBindMatrices !== undefined) usedAcc.add(s.inverseBindMatrices);
for (const a of T.j.animations ?? []) for (const s of a.samplers) { usedAcc.add(s.input); usedAcc.add(s.output); }
const accNew = new Map(); const accessors = [];
T.j.accessors.forEach((a, i) => { if (usedAcc.has(i)) { accNew.set(i, accessors.length); accessors.push(a); } });
const usedView = new Set([...accessors.map((a) => a.bufferView), ...T.j.images.map((im) => im.bufferView)]);
const viewNew = new Map(); const bufferViews = []; const chunks = []; let off = 0;
T.j.bufferViews.forEach((v, i) => {
  if (!usedView.has(i)) return;
  const [src, orig] = v._src; const g = src === 'T' ? T : S;
  const data = g.bin.subarray(orig.byteOffset ?? 0, (orig.byteOffset ?? 0) + orig.byteLength);
  const pad = (4 - (off % 4)) % 4; if (pad) { chunks.push(Buffer.alloc(pad)); off += pad; }
  const nv = { ...v, buffer: 0, byteOffset: off }; delete nv._src; chunks.push(data); off += data.length;
  viewNew.set(i, bufferViews.length); bufferViews.push(nv);
});
accessors.forEach((a) => (a.bufferView = viewNew.get(a.bufferView)));
T.j.images.forEach((im) => (im.bufferView = viewNew.get(im.bufferView)));
const ra = (i) => accNew.get(i);
for (const m of T.j.meshes) for (const p of m.primitives) { for (const k in p.attributes) p.attributes[k] = ra(p.attributes[k]); if (p.indices !== undefined) p.indices = ra(p.indices); else delete p.indices; if (p.material === undefined) delete p.material; }
for (const s of T.j.skins ?? []) if (s.inverseBindMatrices !== undefined) s.inverseBindMatrices = ra(s.inverseBindMatrices);
for (const a of T.j.animations ?? []) for (const s of a.samplers) { s.input = ra(s.input); s.output = ra(s.output); }
T.j.accessors = accessors; T.j.bufferViews = bufferViews;
let bin = Buffer.concat(chunks); bin = Buffer.concat([bin, Buffer.alloc((4 - (bin.length % 4)) % 4)]);
T.j.buffers = [{ byteLength: bin.length }];
T.j.asset.generator = (T.j.asset.generator ?? '') + ' + ak47_v2 transplant';
let js = Buffer.from(JSON.stringify(T.j)); js = Buffer.concat([js, Buffer.alloc((4 - (js.length % 4)) % 4, 0x20)]);
const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + js.length + 8 + bin.length, 8);
const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
writeFileSync(of, Buffer.concat([head, ch(js.length, 0x4e4f534a), js, ch(bin.length, 0x004e4942), bin]));
console.log('wrote', of, 12 + 16 + js.length + bin.length);
