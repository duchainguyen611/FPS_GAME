/**
 * Gộp lưới nhìn thấy của nhân vật (2027-01-02, người dùng: "vẫn còn tụt fps ở đấu đội"): mỗi người gồm ~15 mảnh áo, tay, súng, mỗi
 * mảnh một lệnh vẽ, 16 người thì CPU gần hết giờ của một khung ở 240 Hz. Các mảnh này cùng một kiểu bề mặt (MeshStandardMaterial
 * trơn), chỉ khác màu, độ nhám, độ kim loại, mức đẩy lớp: ghi các số đó vào từng đỉnh thì vẽ được bằng một lệnh mà hình y như cũ.
 * Mảnh có ảnh riêng, trong suốt hay shader riêng (hoa văn súng, phù hiệu) giữ nguyên.
 */
import * as THREE from 'three';

const PLAIN = THREE.Material.prototype.onBeforeCompile.toString();
const MAPS = ['normalMap', 'bumpMap', 'roughnessMap', 'metalnessMap', 'aoMap', 'emissiveMap', 'lightMap', 'displacementMap', 'alphaMap', 'envMap'] as const;
/** Một "đơn vị" đẩy lớp (polygonOffsetUnits) theo toạ độ cắt: độ sâu 24 bit, trải từ −1 tới 1. */
const UNIT = 2 / 2 ** 24;

/** Bề mặt của mảnh này mô tả được trọn bằng vài số trên mỗi đỉnh. */
function plain(o: THREE.Mesh): boolean {
  const m = o.material as THREE.MeshStandardMaterial, a = o.geometry.attributes;
  if (Array.isArray(o.material) || m.type !== 'MeshStandardMaterial' || m.customProgramCacheKey() !== PLAIN) return false;
  if (!m.visible || m.transparent || m.opacity !== 1 || m.alphaTest > 0 || m.alphaHash || m.alphaToCoverage || m.side === THREE.BackSide) return false;
  if (!m.depthWrite || !m.depthTest || m.depthFunc !== THREE.LessEqualDepth || !m.colorWrite || m.blending !== THREE.NormalBlending || m.stencilWrite) return false;
  if (m.wireframe || m.flatShading || m.dithering || !m.fog || !m.toneMapped || m.clippingPlanes || (m.emissiveIntensity > 0 && m.emissive.getHex())) return false;
  if (MAPS.some((k) => m[k]) || !a.normal || (m.map && (m.map.channel !== 0 || !a.uv)) || (m.vertexColors && !a.color)) return false;
  return o.onAfterRender === THREE.Object3D.prototype.onAfterRender;
}
const std = (o: THREE.Mesh) => o.material as THREE.MeshStandardMaterial;
/** Đẩy lớp theo độ nghiêng (factor) chỉ card làm được nên phải giống nhau; đẩy đều (units) thì ghi vào đỉnh. */
const slope = (m: THREE.Material) => (m.polygonOffset && m.polygonOffsetFactor ? [m.polygonOffsetFactor, m.polygonOffsetUnits] : [0, 0]);
const push = (m: THREE.Material) => (m.polygonOffset && !m.polygonOffsetFactor ? m.polygonOffsetUnits : 0);

/** Chia các mảnh thành nhóm vẽ chung một lệnh (nhóm một mảnh thì bỏ: gộp cũng không bớt được lệnh nào). */
export function lookGroups(list: readonly THREE.Mesh[]): THREE.Mesh[][] {
  const sets = new Map<string, THREE.Mesh[]>();
  for (const o of list) {
    if (!plain(o)) continue;
    const m = std(o), k = `${slope(m)}|${m.envMapIntensity}|${o.receiveShadow}|${o.renderOrder}|${o.layers.mask}`, set = sets.get(k);
    if (set) set.push(o); else sets.set(k, [o]);
  }
  const out: THREE.Mesh[][] = [];
  for (const set of sets.values()) {
    // Mỗi lưới gộp mang được một ảnh: mảnh trơn đi cùng nhóm ảnh nhiều đỉnh nhất, ảnh khác thành nhóm riêng
    const size = new Map<THREE.Texture, number>();
    for (const o of set) { const t = std(o).map; if (t) size.set(t, (size.get(t) ?? 0) + o.geometry.attributes.position.count); }
    const main = [...size].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
    out.push(set.filter((o) => { const t = std(o).map; return !t || t === main; }));
    for (const t of size.keys()) if (t !== main) out.push(set.filter((o) => std(o).map === t));
  }
  return out.filter((g) => g.length > 1);
}

/** Ma trận này phóng đều mọi hướng (pháp tuyến của mảnh cứng xoay theo xương mới đúng). */
export function evenScale(w: THREE.Matrix4): boolean {
  const e = w.elements, n = [0, 4, 8].map((i) => Math.hypot(e[i], e[i + 1], e[i + 2]));
  return Math.max(...n) - Math.min(...n) < 1e-3 * Math.max(...n);
}

const kept = new Map<string, THREE.BufferGeometry>();
const flipped = (o: THREE.Mesh) => !(o as THREE.SkinnedMesh).isSkinnedMesh && o.matrixWorld.determinant() < 0;
/** Mọi thứ của mảnh này ảnh hưởng tới các đỉnh đã tính sẵn. */
const traits = (o: THREE.Mesh) => { const m = std(o); return [flipped(o) ? 1 : 0, m.side, m.roughness, m.metalness, m.color.getHex(THREE.LinearSRGBColorSpace), m.vertexColors, push(m), m.map ? 1 : 0].join(); };
/** Khoá của lưới gộp: người mặc giống nhau, súng giống nhau dùng chung. `bone`: mảnh cứng bám xương số mấy. */
export function lookKey(list: readonly THREE.Mesh[], bone: (o: THREE.Mesh) => number): string {
  return list.map((o) => `${o.geometry.uuid},${(o as THREE.SkinnedMesh).isSkinnedMesh ? 's' : bone(o)},${traits(o)}`).join(';');
}
export const lookReady = (key: string) => kept.has(key);

interface Piece { n: number; pos: Float32Array; nor: Float32Array; col: Float32Array; look: Float32Array; uv: Float32Array | null; si: Uint16Array | null; sw: Float32Array | null; index: Uint32Array }
/** Đỉnh của từng mảnh, tính một lần: đổi súng giữa trận chỉ còn việc ghép các mảng lại, không khựng khung nào. */
const pieces = new WeakMap<THREE.BufferGeometry, Map<string, Piece>>();
function pieceOf(o: THREE.Mesh): Piece {
  const g = o.geometry, key = traits(o);
  let set = pieces.get(g);
  if (!set) pieces.set(g, set = new Map());
  const old = set.get(key);
  if (old) return old;
  const a = g.attributes, m = std(o), count = a.position.count, copies = m.side === THREE.DoubleSide ? 2 : 1, n = count * copies, c = m.vertexColors ? a.color : null, t = m.map ? a.uv : null;
  const s = (o as THREE.SkinnedMesh).isSkinnedMesh ? a.skinIndex : null, w = a.skinWeight, ix = g.index, all = ix?.count ?? count, corners = all - (all % 3);
  const p: Piece = {
    n, pos: new Float32Array(n * 3), nor: new Float32Array(n * 3), col: new Float32Array(n * 3), look: new Float32Array(n * 4), uv: t ? new Float32Array(n * 2) : null,
    si: s ? new Uint16Array(n * 4) : null, sw: s ? new Float32Array(n * 4) : null, index: new Uint32Array(corners * copies),
  };
  // Mảnh hai mặt: thêm một bản quay vào trong, pháp tuyến ngược lại (three làm đúng như vậy khi thấy mặt sau)
  for (let copy = 0; copy < copies; copy++) {
    const sign = copy ? -1 : 1, at = copy * count, from = copy * corners, back = flipped(o) !== (copy === 1);
    for (let i = 0; i < count; i++) {
      const k = at + i, k3 = k * 3, k4 = k * 4;
      p.pos[k3] = a.position.getX(i); p.pos[k3 + 1] = a.position.getY(i); p.pos[k3 + 2] = a.position.getZ(i);
      p.nor[k3] = sign * a.normal.getX(i); p.nor[k3 + 1] = sign * a.normal.getY(i); p.nor[k3 + 2] = sign * a.normal.getZ(i);
      p.col[k3] = m.color.r * (c ? c.getX(i) : 1); p.col[k3 + 1] = m.color.g * (c ? c.getY(i) : 1); p.col[k3 + 2] = m.color.b * (c ? c.getZ(i) : 1);
      p.look[k4] = m.roughness; p.look[k4 + 1] = m.metalness; p.look[k4 + 2] = push(m) * UNIT; p.look[k4 + 3] = t ? 1 : 0;
      if (t) { p.uv![k * 2] = t.getX(i); p.uv![k * 2 + 1] = t.getY(i); }
      if (s) { p.si!.set([s.getX(i), s.getY(i), s.getZ(i), s.getW(i)], k4); p.sw!.set([w.getX(i), w.getY(i), w.getZ(i), w.getW(i)], k4); }
    }
    for (let i = 0; i < corners; i += 3) {
      const q = at + (ix ? ix.getX(i + 1) : i + 1), z = at + (ix ? ix.getX(i + 2) : i + 2);
      p.index[from + i] = at + (ix ? ix.getX(i) : i); p.index[from + i + 1] = back ? z : q; p.index[from + i + 2] = back ? q : z;
    }
  }
  set.set(key, p);
  return p;
}

/** Màn hình tải: tính sẵn đỉnh của mọi mảnh gộp được trong `root` (súng chưa ai cầm). */
export function lookPrepare(root: THREE.Object3D) { root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && plain(m)) pieceOf(m); }); }

/** Hình khối gộp của một nhóm, kèm màu và chất bề mặt ở từng đỉnh. */
export function lookShape(list: readonly THREE.Mesh[], bone: (o: THREE.Mesh) => number): THREE.BufferGeometry {
  const key = lookKey(list, bone), old = kept.get(key);
  if (old) return old;
  const all = list.map(pieceOf), n = all.reduce((t, p) => t + p.n, 0), ends = all.reduce((t, p) => t + p.index.length, 0);
  const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), col = new Float32Array(n * 3), look = new Float32Array(n * 4), uv = all.some((p) => p.uv) ? new Float32Array(n * 2) : null;
  const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), index = n > 65535 ? new Uint32Array(ends) : new Uint16Array(ends);
  let at = 0, end = 0;
  all.forEach((p, part) => {
    pos.set(p.pos, at * 3); nor.set(p.nor, at * 3); col.set(p.col, at * 3); look.set(p.look, at * 4);
    if (p.uv) uv!.set(p.uv, at * 2);
    if (p.si) { si.set(p.si, at * 4); sw.set(p.sw!, at * 4); }
    else { const b = bone(list[part]); for (let k = at * 4; k < (at + p.n) * 4; k += 4) { si[k] = b; sw[k] = 1; } }
    for (let i = 0; i < p.index.length; i++) index[end + i] = at + p.index[i];
    at += p.n; end += p.index.length;
  });
  const g = new THREE.BufferGeometry(), set = (name: string, l: THREE.TypedArray, size: number) => g.setAttribute(name, new THREE.BufferAttribute(l, size));
  set('position', pos, 3); set('normal', nor, 3); set('color', col, 3); set('aLook', look, 4); set('skinIndex', si, 4); set('skinWeight', sw, 4);
  if (uv) set('uv', uv, 2);
  g.setIndex(new THREE.BufferAttribute(index, 1));
  kept.set(key, g);
  return g;
}

const mats = new WeakMap<object, Map<string, THREE.MeshStandardMaterial>>(), NO_MAP = {};
/** Vật liệu chung của mọi lưới gộp cùng ảnh, cùng kiểu đẩy lớp. */
function lookMat(map: THREE.Texture | null, factor: number, units: number, env: number): THREE.MeshStandardMaterial {
  let set = mats.get(map ?? NO_MAP);
  if (!set) mats.set(map ?? NO_MAP, set = new Map());
  const key = `${factor}|${units}|${env}`, old = set.get(key);
  if (old) return old;
  const m = new THREE.MeshStandardMaterial({ name: 'nguoi-gop', vertexColors: true, roughness: 1, metalness: 1, map });
  m.envMapIntensity = env;
  if (factor) { m.polygonOffset = true; m.polygonOffsetFactor = factor; m.polygonOffsetUnits = units; }
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec4 aLook;\nvarying vec3 vLook;')
      .replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.z += aLook.z * gl_Position.w; vLook = aLook.xyw;');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vLook;')
      .replace('#include <map_fragment>', '#ifdef USE_MAP\n  diffuseColor *= mix(vec4(1.0), texture2D(map, vMapUv), vLook.z);\n#endif')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vLook.x;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y;');
  };
  m.customProgramCacheKey = () => 'nguoi-gop';
  set.set(key, m);
  return m;
}
export const lookMaterial = (list: readonly THREE.Mesh[]) => {
  const m = std(list[0]), [factor, units] = slope(m);
  return lookMat(list.map((o) => std(o).map).find((t) => t) ?? null, factor, units, m.envMapIntensity);
};

/** Mẫu để dịch sẵn shader đầu trận: không có thì lần gộp đầu tiên giữa trận khựng một nhịp. */
let samples: THREE.Group | null = null;
export function lookSamples(): THREE.Group {
  if (samples) return samples;
  const out = new THREE.Group(), map = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); map.needsUpdate = true;
  for (const t of [null, map]) {
    const part = () => {
      const g = new THREE.PlaneGeometry(0.01, 0.01), n = g.attributes.position.count;
      g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Array(n * 4).fill(0), 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Array(n * 4).fill(0.25), 4));
      return new THREE.SkinnedMesh(g, new THREE.MeshStandardMaterial({ map: t }));
    };
    const l = [part(), part()], o = new THREE.SkinnedMesh(lookShape(l, () => 0), lookMaterial(l));
    o.receiveShadow = true; o.frustumCulled = false; o.bind(new THREE.Skeleton([new THREE.Bone()]), new THREE.Matrix4()); out.add(o);
  }
  return samples = out;
}
