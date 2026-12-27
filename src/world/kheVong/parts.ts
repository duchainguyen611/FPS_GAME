import * as THREE from 'three';
import { surface, TILE, type Skin } from '../coLang/textures';
import type { Kit, Layer } from '../saPa/kit';
import { boardTexture, markTexture, signTexture } from './atlas';
import { drain, type Work } from './slice';
import { mineSkin, type Mine } from './textures';

/** Màu, lớp vật liệu và mảnh dựng dùng chung cho hình mỏ Khe Vọng (cliffs.ts, rooms.ts). */
export const COAL = 0xb4b6ba, ROCK = 0xa9b2bc, STEEL = 0x55616c, RUST = 0x9a6244, YELLOW = 0xe8b23a, CONC = 0xa9b0b2, LAMP = 0xffc27a, BRONZE = 0x8d7440;
export const O4 = [[0, 0], [0, 0], [0, 0], [0, 0]];

const own = (name: string) => name as unknown as Layer;
/** Lớp riêng của đồ trong sân: đất, đá dăm rải (mềm mép), vết trên mặt (mềm mép), bê tông, tôn, thép gỉ, thép sơn, gỗ, biển chữ (`SIGN`: biển tên tám sân thêm). Than, cao su (`LUMP`) nhám như sơn nên chung lớp với thép sơn cho bớt lệnh vẽ. */
export const SOIL = own('soil'), GRIT = own('grit'), MARK = own('mark'), CRETE = own('crete'), TIN = own('tin'), IRON = own('rust'), PAINT = own('paint'), WOOD = own('wood'), LUMP = PAINT, BOARD = own('board'), SIGN = own('sign'), GLASS = own('glass');
/** Lớp trong suốt có độ đậm từng đỉnh (Forge). */
export const SOFT: ReadonlySet<Layer> = new Set([GRIT, MARK]);

/** Tấm nằm, UV theo mét. */
export const slab = (k: Kit, l: Layer, x0: number, z0: number, x1: number, z1: number, y: number, hex: number) =>
  k.quad(l, [x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], [[x0, z1], [x1, z1], [x1, z0], [x0, z0]], hex);
/** Sọc vàng đen báo nguy hiểm dọc một mép. */
export function hazard(k: Kit, x0: number, z0: number, x1: number, z1: number, y0: number, y1: number, l: Layer = 'plain') {
  const X = x1 - x0 > z1 - z0, len = X ? x1 - x0 : z1 - z0, n = Math.max(1, Math.round(len / 0.5));
  for (let i = 0; i < n; i++) { const a = (i / n) * len, b = ((i + 1) / n) * len; if (X) k.box(l, x0 + a, y0, z0, x0 + b, y1, z1, i % 2 ? 0x23262a : YELLOW, { skip: 'bew' }); else k.box(l, x0, y0, z0 + a, x1, y1, z0 + b, i % 2 ? 0x23262a : YELLOW, { skip: 'bns' }); }
}

/** Thông số một lớp: ảnh, lớp ảnh bề mặt thật ở mức Cao (`surface`, SURFACE_LAYERS), độ nhám, độ kim loại. */
interface Look { skin?: Mine; surface?: number; rough: number; metal?: number; normal?: number }
const LOOK: Record<string, Look> = {
  stone: { skin: 'stone', rough: 0.9 }, dirt: { skin: 'dirt', rough: 0.95, normal: 0.9 }, granite: { skin: 'granite', rough: 0.9, surface: 1 },
  soil: { skin: 'dirt', rough: 1, normal: 1, surface: -1 }, grit: { skin: 'gravel', rough: 0.9, normal: 0.8 }, crete: { skin: 'granite', rough: 0.88, surface: 1 },
  tin: { skin: 'tin', rough: 0.62, metal: 0.05 }, rust: { skin: 'rust', rough: 0.82, metal: 0.05, surface: 5 }, wood: { skin: 'wood', rough: 0.92 },
  paint: { rough: 0.55, metal: 0.05, surface: 5 }, plain: { rough: 0.9, surface: -1 }, iron: { rough: 0.5, metal: 0.5, surface: -1 }, bronze: { rough: 0.6, metal: 0.3, surface: 5 },
};
const mats = new Map<Layer, THREE.Material>();
/** Vật liệu của một lớp; ảnh pháp tuyến, độ nhám chỉ dùng ở mức đồ họa Cao trở lên (toPBR). */
export function material(l: Layer): THREE.Material {
  const old = mats.get(l); if (old) return old;
  const keep = <T extends THREE.Material>(m: T, name: string) => { m.name = name; mats.set(l, m); return m; };
  if (l === 'glow') return keep(new THREE.MeshBasicMaterial({ vertexColors: true, color: new THREE.Color(1.7, 1.7, 1.7) }), 'light');
  if (l === GLASS) return keep(new THREE.MeshBasicMaterial({ vertexColors: true, map: boardTexture() }), 'glass');
  if (l === BOARD || l === SIGN) { const map = l === SIGN ? signTexture() : boardTexture(); return keep(new THREE.MeshLambertMaterial({ map, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 }), l === SIGN ? 'khevong-sign-2' : 'khevong-sign'); }
  if (l === MARK) { const m = keep(new THREE.MeshLambertMaterial({ map: markTexture(), vertexColors: true, transparent: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), 'khevong-decal'); m.userData.roughness = 0.75; return m; }
  const o = LOOK[l], skin = o?.skin ? mineSkin(o.skin) : null, map = skin?.map ?? (l in TILE ? surface(l as Skin) : null), m = keep(new THREE.MeshLambertMaterial({ map, vertexColors: true }), `khevong-${l}`);
  if (map) { m.emissive.setHex(0xffffff); m.emissiveMap = map; m.emissiveIntensity = 0.03; }
  if (l === GRIT) { m.transparent = true; m.polygonOffset = true; m.polygonOffsetFactor = m.polygonOffsetUnits = -1; }
  m.userData.roughness = o?.rough ?? 0.9; if (o?.metal) m.userData.metalness = o.metal; if (o?.surface !== undefined) m.userData.surface = o.surface; else if (!map) m.userData.surface = -1;
  if (skin?.normalMap) { m.userData.normalMap = skin.normalMap; m.userData.normalScale = o.normal ?? 1; } if (skin?.roughnessMap) m.userData.roughnessMap = skin.roughnessMap;
  return m;
}
/** Lưới chỉ để đổ bóng: không ghi màu, không ghi độ sâu nên lượt vẽ chính không thấy; `xyz`: toạ độ từng đỉnh. */
export function shadowMesh(xyz: number[], name: string): THREE.Mesh {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(xyz, 3));
  const m = new THREE.Mesh(g, veil ??= new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, name: 'khevong-bong' }));
  m.name = name; m.castShadow = true; m.userData.noBulletHoles = true; return m;
}
let veil: THREE.MeshBasicMaterial | null = null;
/** Lớp không đổ bóng: mặt đất, vết, đá rải, đèn, kính, biển mỏng. */
const FLAT = new Set<Layer>(['dirt', 'glow', SOIL, GRIT, MARK, GLASS]);
/** Xuất mỗi lớp của bộ gom thành một lưới; `cast`: các lớp có đổ bóng không. */
export const kitMeshes = (k: Kit, name: string, cast = true) => drain(kitWork(k, name, cast));
/** Như {@link kitMeshes} (mặc định không đổ bóng) nhưng nghỉ được sau mỗi lớp. */
export function* kitWork(k: Kit, name: string, cast = false): Work<THREE.Group> {
  const group = new THREE.Group(); group.name = name;
  for (const l of k.layers) {
    const mesh = new THREE.Mesh(k.geometry(l)!, material(l)), lit = l !== 'glow' && l !== GLASS;
    mesh.name = `${name}-${l}`; mesh.receiveShadow = lit; mesh.castShadow = cast && !FLAT.has(l);
    if (!lit || SOFT.has(l)) mesh.userData.noBulletHoles = true;
    if (SOFT.has(l)) mesh.renderOrder = l === GRIT ? -3 : -2;   // lớp mềm chồng đúng thứ tự: đá rải, vết, rồi vũng nước
    group.add(mesh); yield 'xuất lớp';
  }
  return group;
}
