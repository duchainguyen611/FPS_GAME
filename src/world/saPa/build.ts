import * as THREE from 'three';
import type { AABB } from '../collision';
import { buildFlames, fireLit, type Plume } from '../flame';
import { drifts, rimWall } from './drift';
import { foliageMap } from './foliage';
import { buildGround } from './ground';
import { hall, house, roof, sign, SIGN_H, type Hearths } from './houses';
import { hash, type Face, type Layer } from './kit';
import { HALLS, HOUSES, propBox, PROPS, STELE, TERRACE } from './layout';
import { Mold, Wall } from './mold';
import { bunting, prop } from './props';
import { buildSaPaScenery } from './scenery';
import { skin, type SkinId } from './skins';
import { buildSnowfall } from './snowfall';
import { ATLAS, atlas } from './textures';

/**
 * Hình map Bản Mây: bản vùng cao ngày đông tuyết mỏng. Khối nhà, tường, đồ vật lấy thẳng số đo ở layout.ts (cùng nguồn với
 * hộp va chạm); chi tiết thêm chỉ nhô tối đa ~7 cm khỏi hộp hoặc nằm trên 3 m. Nhà: houses.ts · đồ vật: props.ts · mặt đất:
 * ground.ts · tuyết chân tường, tường bao: drift.ts · cảnh xa: scenery.ts · ảnh bề mặt: skins.ts · lửa: ../flame.ts.
 */
/** Sáng bù (phần của màu ảnh) cho mặt khuất nắng ngoài trời / trong nhà. */
export const FILL = { outside: 0.09, inside: 0.17 };

const SIGNS_HALL: { hall: 'A' | 'B'; text: string }[] = [{ hall: 'A', text: 'NHÀ GỖ' }, { hall: 'B', text: 'NHÀ ĐÁ' }];

/** Bề mặt từng lớp: bộ ảnh, độ nhám, độ sâu gờ nổi. Lớp không có tên ở đây là màu phẳng. */
const LOOK: Partial<Record<Layer, { skin: SkinId; rough: number; bump: number; fire?: boolean; fill?: number }>> = {
  planks: { skin: 'planks', rough: 0.88, bump: 1 }, stone: { skin: 'stone', rough: 0.92, bump: 1 }, clay: { skin: 'clay', rough: 0.95, bump: 0.8 }, tiles: { skin: 'tiles', rough: 0.82, bump: 0.9 },
  straw: { skin: 'straw', rough: 0.95, bump: 1 }, moss: { skin: 'bark', rough: 0.95, bump: 1 }, plaster: { skin: 'burlap', rough: 0.96, bump: 0.8 }, brick: { skin: 'ceramic', rough: 1, bump: 0.8 }, snow: { skin: 'snow', rough: 0.72, bump: 0.55 },
  planksIn: { skin: 'planks', rough: 0.72, bump: 0.9, fire: true, fill: FILL.inside }, stoneIn: { skin: 'stone', rough: 0.86, bump: 1, fire: true, fill: FILL.inside },
  pavingIn: { skin: 'paving', rough: 0.66, bump: 0.9, fire: true, fill: FILL.inside }, granite: { skin: 'rock', rough: 0.85, bump: 0.9, fire: true, fill: 0.1 },
};
/** Độ sáng của tuyết: dưới trắng để mái đón nắng còn thấy khối, không cháy sáng. */
const SNOW_TONE = [0.70, 0.74, 0.80] as const;
/** Lớp đổ bóng: khối to; đồ nhỏ, tuyết, cỏ lá, mặt ngói (mặt dưới mái đã đổ bóng) thì không. */
const CASTS = new Set<Layer>(['planks', 'stone', 'clay', 'granite', 'straw', 'moss', 'plaster', 'brick', 'planksIn', 'stoneIn']);

/** Bình phong đá giữa chợ: bệ, khung đá đẽo, bia khắc hai mặt, mái ngói nhỏ. */
function stele(k: Mold) {
  const { x0, z0, x1, z1, h } = STELE, shade = (y: number) => 0.62 + 0.38 * Math.min(1, y / 0.8), HEX = [0xc4bdb2, 0xb0aaa2, 0xd0c7b8];
  for (const [f, p, a0, a1] of [['n', z0, x0, x1], ['s', z1, x0, x1], ['w', x0, z0, z1], ['e', x1, z0, z1]] as [Face, number, number, number][]) {
    const w = new Wall(k, f, p); w.course('stone', a0, a1, 0, h, 0xf4ecde, shade, [0.4, 1, 2.3]);
    for (let a = a0 - 0.04, i = 0; a < a1; i++) { const l = Math.min(0.62 + hash(i, p) * 0.3, a1 + 0.04 - a); if (l > 0.08) w.brick('granite', a + l / 2, 0.2, l - 0.012, 0.4, 0.055, HEX[i % 3], p); a += l; }
    for (const e of [a0 + 0.17, a1 - 0.17]) for (let y = 0.41, i = 0; y < h - 0.3; i++) { const q = 0.34 + hash(i, e) * 0.1; w.brick('granite', e, y + q / 2, 0.36, q - 0.014, 0.045, HEX[(i + 1) % 3], p); y += q; }
    if (f === 'n' || f === 's') {
      w.image('atlas', -2.3, 2.3, 0.62, 2.42, 0.02, ATLAS.stele);
      for (const [a, b, c, d] of [[-2.46, 2.46, 0.48, 0.62], [-2.46, 2.46, 2.42, 2.56], [-2.46, -2.3, 0.62, 2.42], [2.3, 2.46, 0.62, 2.42]]) w.bar('granite', a, b, c, d, 0, 0.055, 0xb4ada2);
    }
  }
  for (const [a, b, c, d] of [[x0 - 0.02, z0 - 0.05, x0 + 0.9, z0 - 0.002], [x1 - 1.6, z1 + 0.002, x1, z1 + 0.05]]) k.snowCap(a, b, c, d, 0.4, 0.05, { over: 0 });
  roof(k, { ...STELE, ridge: 'x' }, 0xffffff, 0xd8c4ae, { snow: 0.9 });
}

/** Thềm đá trước nhà đá: phiến đá to nhỏ, viền bậc đẽo, tuyết mỏng còn sót ở góc. */
function terrace(k: Mold) {
  const { x0, z0, x1, z1, h } = TERRACE, HEX = [0xd4ccc0, 0xc0bab0, 0xdcd2c2, 0xb4afa8];
  k.box('stone', x0, 0, z0, x1, h - 0.012, z1, 0x8c857a, { skip: 'be' });
  for (let z = z0, r = 0; z < z1 - 0.05; r++) { const d = Math.min(0.72 + hash(r, 3) * 0.36, z1 - z); for (let x = x0, i = 0; x < x1 - 0.05; i++) { const w = Math.min(0.62 + hash(r, i, 4) * 0.7, x1 - x), v = 0.86 + hash(r, i, 5) * 0.26, u = hash(r, i, 6), y = h - 0.004 + hash(r, i, 7) * 0.006, g = 0.01; k.quad('granite', [x + g, y, z + d - g], [x + w - g, y, z + d - g], [x + w - g, y, z + g], [x + g, y, z + g], [[u, 0], [u + w, 0], [u + w, d], [u, d]], HEX[(r + i) % 4], [v, v, v, v]); x += w; } z += d; }
  for (const [f, p, a0, a1] of [['w', x0, z0, z1], ['n', z0, x0, x1], ['s', z1, x0, x1]] as [Face, number, number, number][]) { const w = new Wall(k, f, p); for (let a = a0, i = 0; a < a1 - 0.02; i++) { const l = Math.min(0.55 + hash(i, p) * 0.4, a1 - a); w.brick('granite', a + l / 2, h - 0.09, l - 0.01, 0.17, 0.05, HEX[i % 4], p); w.brick('granite', a + l / 2, 0.085, l - 0.02, 0.17, 0.025, HEX[(i + 2) % 4], p + 1); a += l; } }
  k.snowCap(x1 - 1.1, z0 + 0.03, x1 - 0.06, z0 + 1.2, h - 0.004, 0.06, { over: 0 }); k.snowCap(x1 - 0.8, z1 - 1.4, x1 - 0.06, z1 - 0.03, h - 0.004, 0.06, { over: 0 });
}

function material(l: Layer, signs: { text: string; ratio: number }[], H: Hearths): THREE.Material {
  if (l === 'glow') { const m = new THREE.MeshBasicMaterial({ map: atlas(signs), vertexColors: true }); m.name = 'light'; return m; }
  const q = LOOK[l];
  if (q?.fire) {   // vật liệu trong nhà: nhận ánh lửa bập bùng
    const s = skin(q.skin), m = new THREE.MeshStandardMaterial({ map: s.map, normalMap: s.normalMap, roughness: q.rough, metalness: 0, vertexColors: true, emissive: l === 'granite' ? 0xffffff : 0xffe2c4, emissiveMap: s.map, emissiveIntensity: q.fill });
    m.normalScale.set(q.bump, q.bump); m.name = `sapa-${l}`; m.userData.surface = -1; fireLit(m, H.glowing); return m;
  }
  if (l === 'grass') { const t = foliageMap(), m = new THREE.MeshStandardMaterial({ map: t, vertexColors: true, alphaTest: 0.42, transparent: true, side: THREE.DoubleSide, forceSinglePass: true, roughness: 0.85, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.12 }); m.name = 'sapa-la'; m.userData.surface = -1; return m; }
  const s = q && skin(q.skin), map = s ? s.map : l === 'plain' ? null : atlas(signs), m = new THREE.MeshLambertMaterial({ map, vertexColors: true });
  // Ánh tuyết hắt lên mặt khuất nắng: tự sáng nhẹ theo chính ảnh bề mặt
  if (map) { m.emissive.setHex(0xffffff); m.emissiveMap = map; m.emissiveIntensity = l === 'snow' ? 0.04 : FILL.outside; }
  if (l === 'snow') m.color.set(...SNOW_TONE);
  m.name = l === 'atlas' ? 'sign' : l === 'lacquer' ? 'glass' : l === 'snow' ? 'sapa-snow-decal' : `sapa-${l}`;   // tên có 'decal', 'glass': graphics.ts không gắn vân đường lên đó
  if (!q || l === 'snow' || l === 'plaster' || l === 'brick') m.userData.surface = -1;
  m.userData.roughness = q ? q.rough : l === 'lacquer' ? 0.12 : l === 'atlas' ? 0.8 : 0.66;
  if (s) { m.userData.normalMap = s.normalMap; m.userData.normalScale = q!.bump; if (s.roughnessMap) m.userData.roughnessMap = s.roughnessMap; }
  return m;
}

/** Dựng toàn bộ hình map Bản Mây (vùng chơi + cảnh ngoài), mỗi lớp vật liệu một lưới. */
export function buildSaPaMeshes(): THREE.Group {
  const k = new Mold(), group = new THREE.Group(), H: Hearths = { coals: [], fires: [], plumes: [], halos: [], glowing: [] };
  group.name = 'sa-pa';
  const signs = [...HOUSES.flatMap((h) => h.signs ?? []).map((s) => ({ text: s.text, ratio: s.w / SIGN_H })), ...SIGNS_HALL.map((s) => ({ text: s.text, ratio: 2.4 / SIGN_H }))];
  const signAt = (t: string) => signs.findIndex((s) => s.text === t);
  for (const h of HOUSES) house(k, h, signAt, H);
  for (const key of ['A', 'B'] as const) hall(k, HALLS[key], key, H);
  for (const s of SIGNS_HALL) { const h = HALLS[s.hall]; for (const f of ['n', 's'] as Face[]) sign(new Wall(k, f, f === 'n' ? h.z0 : h.z1), (h.x0 + h.x1) / 2, 2.4, 2.69, 0.37, signAt(s.text)); }
  stele(k); terrace(k); rimWall(k); drifts(k);
  for (const p of PROPS) prop(k, p, H);
  bunting(k, H.halos);
  const smoke: Plume[] = [], far = new THREE.Group();   // khói bếp của nhà ngoài làng đi cùng cảnh ngoài, không thì mức Thấp còn khói lơ lửng
  far.name = 'sapa-ngoai'; far.userData.far = true; far.add(...buildSaPaScenery(smoke), buildFlames({ plumes: smoke }));
  group.add(buildGround(), far);
  for (const l of k.layers) {
    const mesh = new THREE.Mesh(k.geometry(l)!, material(l, signs, H));
    mesh.name = `sapa-${l}`;
    mesh.receiveShadow = l !== 'glow';
    mesh.castShadow = CASTS.has(l);
    if (LOOK[l]?.fire || l === 'grass') mesh.userData.keepMaterial = true;
    if (l === 'glow' || l === 'grass') mesh.userData.noBulletHoles = true;
    group.add(mesh);
  }
  group.add(buildFlames(H), buildSnowfall());
  return group;
}

/** Dùng cho kiểm thử: mọi hộp đồ vật (khớp với data.ts). */
export const propBoxes = (): AABB[] => PROPS.map(propBox);
