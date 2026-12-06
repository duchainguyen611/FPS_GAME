import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Side } from './character';
import { MAPS, type MapId } from '../world/mapData';
import { WEAPONS, type WeaponId } from './weapons';

/**
 * Mô hình .glb của bộ "Điểm Nóng – Phố Chợ" (public/assets/):
 * - characters/: 5 cảnh sát (phe Phòng thủ), 5 ăn trộm (phe Tấn công), tp_animations.glb (hoạt ảnh dùng chung)
 * - weapons/: súng góc nhìn thứ ba (gốc = tay phải cầm, nòng +Z)
 * - fp/<police|thief>/: tay + súng góc nhìn thứ nhất kèm hoạt ảnh của từng vũ khí (camera ở gốc, nhìn −Z)
 * - map/: map_pho_cho.glb, map_ha_noi.glb, map_sai_gon.glb (chỉ tải bản đồ sắp chơi, loadMapModel)
 * Tải hết trước khi vào game. Nếu không tải được (mất file, chạy test), mọi nơi dùng tự quay về
 * mô hình dựng bằng code như cũ.
 */

/** Trang phục theo phe: Phòng thủ là cảnh sát, Tấn công là ăn trộm (đổi phe giữa trận thì đổi theo). */
export type Outfit = 'police' | 'thief';
export const outfitOf = (side: Side): Outfit => (side === 'defend' ? 'police' : 'thief');

/** Tên file mô hình của vũ khí: súng, dao, bom trùng mã vũ khí; lựu đạn đổi luuNo → luu_no. */
const NADE_FILE: Partial<Record<WeaponId, string>> = { luuNo: 'luu_no', luuKhoi: 'luu_khoi', luuChop: 'luu_chop', luuChay: 'luu_chay' };
export const weaponFile = (id: WeaponId) => NADE_FILE[id] ?? id;

const CHARACTERS: Record<Outfit, string[]> = {
  police: ['police_canh_sat_khu_vuc', 'police_co_dong', 'police_dac_nhiem', 'police_hinh_su', 'police_tuan_tra'],
  thief: ['thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie'],
};

const weapons = new Map<string, GLTF>();               // theo tên file
const fp: Record<Outfit, Map<string, GLTF>> = { police: new Map(), thief: new Map() };
const chars: Record<Outfit, (GLTF | undefined)[]> = { police: [], thief: [] };
let tpAnims: THREE.AnimationClip[] | null = null;
const maps = new Map<MapId, GLTF>();
const mapLoads = new Map<MapId, Promise<void>>();

export const hasCharacterModels = () => !!tpAnims && chars.police.some(Boolean) && chars.thief.some(Boolean);
export const mapModel = (id: MapId = 'pho_cho') => maps.get(id) ?? null;

/** Tải mô hình bản đồ (một lần; gọi lại khi đã tải thì xong ngay). Lỗi chỉ ghi log: bản đồ dựng tạm bằng code. */
/** Hình .glb của bản đồ đã tải xong chưa. */
export const mapReady = (id: MapId) => maps.has(id);

export function loadMapModel(id: MapId, onProgress?: (frac: number) => void): Promise<void> {
  let p = mapLoads.get(id);
  if (!p) {
    const file = MAPS.find((m) => m.id === id)!.file;
    p = new GLTFLoader().loadAsync(new URL('../assets/', location.href).href + 'map/' + file,
      (e) => { if (e.total) onProgress?.(e.loaded / e.total); })
      .then((g) => { prep(g.scene); maps.set(id, g); })
      .catch((e) => { console.warn('Không tải được bản đồ', file, e); mapLoads.delete(id); });
    mapLoads.set(id, p);
  }
  return p;
}

/**
 * Thứ tự lớp của vật liệu khi hai mặt trùng nhau: lớp cao hơn luôn được vẽ đè lên.
 * Các mô hình có nhiều mặt nằm trùng hoặc gần như trùng nhau (toạ độ map được nén theo bước ~1,8 mm,
 * nên chữ trên bảng hiệu dính sát mặt bảng): găng tay / ống tay áo / da, quần áo / da, kim loại / nhựa,
 * chữ bảng hiệu / tường. Không phân lớp thì hai màu tranh nhau từng khung hình → nháy.
 */
const LAYER: Record<string, number> = { sign: 2, decal: 2, gear: 3, cloth: 2, pattern: 2, poly: 1 };
/** Băng đạn nằm sát thân súng: cao hơn thân một lớp. */
const NODE_LAYER: Record<string, number> = { Magazine: 1 };

function layerMaterial(mt: THREE.Material, layer: number) {
  if (layer <= 0) return mt;
  mt.polygonOffset = true;
  mt.polygonOffsetFactor = -layer;
  mt.polygonOffsetUnits = -4 * layer;
  return mt;
}

function prep(root: THREE.Object3D, cast = true) {
  const layered = new Map<string, THREE.Material>();   // bản sao vật liệu đã nâng lớp theo node
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    m.castShadow = cast;
    m.receiveShadow = true;
    // Lớp theo node (băng đạn): cộng thêm vào lớp vật liệu, dùng bản sao để không ảnh hưởng thân súng
    let extra = 0;
    for (let p: THREE.Object3D | null = m; p && p !== root.parent; p = p.parent) extra += NODE_LAYER[p.name] ?? 0;
    const fix = (mt: THREE.Material) => {
      const base = LAYER[mt.name] ?? 0;
      if (!extra) return layerMaterial(mt, base);
      const key = mt.uuid + ':' + extra;
      let c = layered.get(key);
      if (!c) { c = layerMaterial(mt.clone(), base + extra); layered.set(key, c); }
      return c;
    };
    m.material = Array.isArray(m.material) ? m.material.map(fix) : fix(m.material);
  });
  return root;
}

/**
 * Đồng phục cảnh sát màu xanh nước biển cho dễ phân biệt với kẻ trộm (đồ gốc ô liu / kaki / xám, gần
 * màu đồ trộm). Đổi màu theo đỉnh của áo, quần, mũ, giáp nhựa sang xanh, giữ độ sáng tối để còn thấy
 * chi tiết; giữ nguyên viền đỏ, phù hiệu, áo phản quang vàng, vạch trắng. Hoa văn (rằn ri) phủ thêm sắc xanh.
 */
const POLICE_BLUE = { h: 212 / 360, s: 0.62 };
const RECOLOR = new Set(['cloth', 'plastic']);
const _c = new THREE.Color(), _hsl = { h: 0, s: 0, l: 0 };
function policeBlue(root: THREE.Object3D) {
  const done = new Set<THREE.BufferGeometry>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mt = m.material as THREE.MeshStandardMaterial;
    if (mt.name === 'pattern' && mt.map) mt.color.setRGB(0.55, 0.75, 1.15, THREE.SRGBColorSpace);
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!RECOLOR.has(mt.name) || !col || done.has(m.geometry)) return;
    done.add(m.geometry);
    for (let i = 0; i < col.count; i++) {
      _c.setRGB(col.getX(i), col.getY(i), col.getZ(i)).getHSL(_hsl, THREE.SRGBColorSpace);
      const { h, s, l } = _hsl, deg = h * 360;
      if (s > 0.3 && (deg < 25 || deg > 335)) continue;            // đỏ: viền mũ, phù hiệu
      if (s > 0.45 && deg >= 45 && deg <= 80 && l > 0.6) continue;  // vàng chanh phản quang
      if (l > 0.92) continue;                                       // trắng: vạch phản quang
      _c.setHSL(POLICE_BLUE.h, POLICE_BLUE.s, Math.min(0.6, Math.max(0.2, l * 0.85)), THREE.SRGBColorSpace);
      col.setXYZ(i, _c.r, _c.g, _c.b);
    }
    col.needsUpdate = true;
  });
}

/** Thông tin `extras` của vũ khí (tp_hold, action, reload…) — GLTFLoader đặt vào userData của node gốc. */
export interface WeaponInfo { tp_hold?: string; action?: string; reload?: string; dual?: boolean }
function infoOf(root: THREE.Object3D): WeaponInfo {
  let out: WeaponInfo = {};
  root.traverse((o) => { if (o.name.startsWith('Weapon_') && !o.name.endsWith('_L') && o.userData.tp_hold) out = o.userData as WeaponInfo; });
  return out;
}
export function weaponInfo(id: WeaponId): WeaponInfo {
  const g = weapons.get(weaponFile(id));
  return g ? infoOf(g.scene) : {};
}

/** Bản sao mô hình súng (dùng chung hình khối, vật liệu), null nếu chưa có. Gốc = chỗ tay phải cầm, nòng +Z. */
export function weaponModel(id: WeaponId): THREE.Object3D | null {
  const g = weapons.get(weaponFile(id));
  return g ? g.scene.clone(true) : null;
}

/** Bản sao nhân vật (khung xương riêng) + hoạt ảnh góc nhìn thứ ba dùng chung. `variant` chọn 1 trong 5 bộ đồ. */
export function characterModel(outfit: Outfit, variant: number): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; file: string } | null {
  const list = chars[outfit].filter((g): g is GLTF => !!g);
  if (!list.length || !tpAnims) return null;
  const g = list[((variant % list.length) + list.length) % list.length];
  return { scene: cloneSkinned(g.scene), animations: tpAnims, file: CHARACTERS[outfit][chars[outfit].indexOf(g)] };
}

/** Tay + vũ khí góc nhìn thứ nhất (không gian camera: camera ở gốc, nhìn −Z) và extras của file (hit_time, release_time…). */
export function fpModel(outfit: Outfit, id: WeaponId): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; extras: Record<string, unknown> } | null {
  const g = fp[outfit].get(weaponFile(id));
  if (!g) return null;
  let extras: Record<string, unknown> = {};
  g.scene.traverse((o) => { if (o.name.startsWith('FP_')) extras = o.userData; });
  return { scene: cloneSkinned(g.scene), animations: g.animations, extras };
}
export const hasFp = (outfit: Outfit, id: WeaponId) => fp[outfit].has(weaponFile(id));

/** Tải toàn bộ mô hình. onProgress(đã xong, tổng). Lỗi từng file chỉ ghi log, không chặn game. */
export async function loadAssets(onProgress?: (done: number, total: number) => void, mapId: MapId = 'pho_cho') {
  const base = new URL('../assets/', location.href).href;
  const loader = new GLTFLoader();
  const jobs: [string, (g: GLTF) => void][] = [];
  const files = new Set(Object.keys(WEAPONS).map((id) => weaponFile(id as WeaponId)));
  for (const f of files) {
    jobs.push([`weapons/${f}.glb`, (g) => { prep(g.scene); weapons.set(f, g); }]);
    if (f === 'bom') continue;   // bom không có bản góc nhìn thứ nhất (dựng bằng code)
    for (const o of ['police', 'thief'] as Outfit[]) {
      jobs.push([`fp/${o}/${f}.glb`, (g) => {
        prep(g.scene, false);
        if (o === 'police') policeBlue(g.scene);
        // Mesh có khung xương: hộp bao lúc đứng yên không theo hoạt ảnh → tắt cắt theo khung nhìn
        g.scene.traverse((m) => { m.frustumCulled = false; });
        fp[o].set(f, g);
      }]);
    }
  }
  for (const o of ['police', 'thief'] as Outfit[]) {
    CHARACTERS[o].forEach((f, i) => jobs.push([`characters/${f}.glb`, (g) => { prep(g.scene); if (o === 'police') policeBlue(g.scene); chars[o][i] = g; }]));
  }
  jobs.push(['characters/tp_animations.glb', (g) => { tpAnims = g.animations; }]);
  let done = 0;
  const total = jobs.length + 1;
  await Promise.all([
    ...jobs.map(async ([path, use]) => {
      try { use(await loader.loadAsync(base + path)); }
      catch (e) { console.warn('Không tải được mô hình', path, e); }
      onProgress?.(++done, total);
    }),
    loadMapModel(mapId).then(() => onProgress?.(++done, total)),
  ]);
}
