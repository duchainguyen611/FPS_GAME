import * as THREE from 'three';
import { GUN_PAINT, GUN_PATTERN, paintGun, patternGun } from './gunPaint';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Side } from './character';
import { MAPS, type MapId } from '../world/mapData';
import { suppressorOf, WEAPONS, type WeaponId } from './weapons';
import { fitFingerHands } from './fpHand';
import { FP_GRIPS } from './fpGrips';
import { FpHands } from './fpHandRig';

/** Release per-instance bone textures. Outline meshes can share a skeleton. */
export function disposeSkeletons(root: THREE.Object3D) {
  const skeletons = new Set<THREE.Skeleton>();
  root.traverse((object) => {
    const mesh = object as THREE.SkinnedMesh;
    if (mesh.isSkinnedMesh) skeletons.add(mesh.skeleton);
  });
  for (const skeleton of skeletons) skeleton.dispose();
}

/**
 * Mô hình .glb của bộ "Điểm Nóng – Phố Chợ" (public/assets/):
 * - characters/: 5 cảnh sát (phe Phòng thủ), 5 khủng bố (phe Tấn công), tp_animations.glb (hoạt ảnh dùng chung)
 * - weapons/: súng góc nhìn thứ ba (gốc = tay phải cầm, nòng +Z)
 * - fp/<police|thief>/: tay + súng góc nhìn thứ nhất kèm hoạt ảnh của từng vũ khí (camera ở gốc, nhìn −Z)
 * - map/: map_hue.glb, map_ha_noi.glb, map_sai_gon.glb (chỉ tải bản đồ sắp chơi, loadMapModel)
 * Tải hết trước khi vào game. Nếu không tải được (mất file, chạy test), mọi nơi dùng tự quay về
 * mô hình dựng bằng code như cũ.
 */

/** Trang phục theo phe: Phòng thủ là cảnh sát, Tấn công là khủng bố (đổi phe giữa trận thì đổi theo). */
export type Outfit = 'police' | 'thief';
export const outfitOf = (side: Side): Outfit => (side === 'defend' ? 'police' : 'thief');

/** Tên file mô hình của vũ khí: súng, dao, bom trùng mã vũ khí; lựu đạn đổi luuNo → luu_no. */
const NADE_FILE: Partial<Record<WeaponId, string>> = { luuNo: 'luu_no', luuKhoi: 'luu_khoi', luuChop: 'luu_chop', luuChay: 'luu_chay', luuMoi: 'luu_moi' };
/** Mô hình không có file riêng: dựng từ file khác khi file gốc tải xong (lựu mồi = vỏ lựu chớp sơn lại). */
const DERIVED: Record<string, { from: string; make: (root: THREE.Object3D) => void }> = { luu_moi: { from: 'luu_chop', make: (r) => decoyLook(r) } };
export const weaponFile = (id: WeaponId) => NADE_FILE[id] ?? id;

/**
 * Súng có bản nâng cấp `<tên>_v2.glb` dựng lại hình khối (tools/weapon-rebuild; màu vẫn là COLOR_0 do gunPaint tô).
 * TP_V2: chỉ có bản người thứ ba thu gọn dung lượng (tools/weapon-rebuild/compact.mjs), bản góc nhìn thứ nhất giữ gốc.
 * Đang thử nghiệm: tắt hết bằng localStorage 'diem-nong-gun-v2' = 'off' để về bản gốc.
 */
const GUN_V2 = new Set<string>(['ak47', 'm4a4', 'm4a1s', 'galil', 'famas', 'sg553', 'aug',
  'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9',
  'ump45', 'mp7', 'bizon', 'p90', 'mp9', 'mac10', 'mp5sd',
  'ssg08', 'awp', 'g3sg1', 'scar20',
  'nova', 'xm1014', 'sawedoff', 'mag7', 'm249', 'negev',
  'dao', 'luu_no', 'luu_chop', 'luu_khoi', 'luu_chay']);
const TP_V2 = new Set<string>([]);
const GUN_V3 = new Set(['ak47', 'awp', 'g3sg1', 'galil', 'negev', 'sg553', 'ssg08',
  'glock18', 'usp_s', 'p250', 'cz75', 'p2000', 'five_seven', 'dual_berettas', 'deagle', 'r8', 'tec9']);
const useV2 = (f: string, tp = false) => {
  if (f === 'bom') {   // bom dựng lại hình khối (tools/prop-rebuild); tắt: localStorage 'diem-nong-bomb-v2' = 'off'
    try { return globalThis.localStorage?.getItem('diem-nong-bomb-v2') !== 'off'; } catch { return true; }
  }
  if (!GUN_V2.has(f) && !(tp && TP_V2.has(f))) return false;
  try { return globalThis.localStorage?.getItem('diem-nong-gun-v2') !== 'off'; } catch { return true; }
};
/** Đường dẫn file mô hình (bỏ đuôi .glb) theo cờ bản nâng cấp. */
/** Tay lựu đạn góc nhìn thứ nhất bản v3: bỏ 2 miếng 'gear' tối dính trên cẳng tay phe thief (chỉ fp/, không có bản người thứ ba). */
const FP_NADE_V3 = new Set(['luu_no', 'luu_chop', 'luu_khoi', 'luu_chay']);
const glbName = (f: string, tp = false) => (useV2(f, tp) ? `${f}_${GUN_V3.has(f) || (!tp && FP_NADE_V3.has(f)) ? 'v3' : 'v2'}` : f);


/**
 * Nhân vật cũ đã bo tròn đầu vai (tools/character-rebuild/round_shoulders.mjs → <tên>_v2.glb, giữ nguyên file gốc).
 * Tên nhân vật trong game vẫn là tên gốc, chỉ đổi file nạp. Tắt: localStorage 'diem-nong-vai-tron' = 'off'.
 */
const ROUND_SHOULDERS = new Set([
  'thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie',
  'police_canh_sat_khu_vuc', 'police_co_dong', 'police_dac_nhiem', 'police_hinh_su', 'police_tuan_tra',
]);
const roundShoulderFile = (f: string) => {
  // Mặc định TẮT: người dùng muốn vai như cũ (2026-12-21). Bật lại: localStorage 'diem-nong-vai-tron' = 'on'.
  let on = false;
  try { on = globalThis.localStorage?.getItem('diem-nong-vai-tron') === 'on'; } catch { /* không có localStorage */ }
  return on && ROUND_SHOULDERS.has(f) ? `${f}_v2` : f;
};
const CHARACTERS: Record<Outfit, string[]> = {
  police: ['police_canh_sat_khu_vuc', 'police_co_dong', 'police_dac_nhiem', 'police_hinh_su', 'police_tuan_tra'],
  thief: ['thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie'],
};

/**
 * Cảnh sát đặc nhiệm low-poly (tools/character-rebuild/police_dn.py). Chế độ thường: thay 5 cảnh sát cũ.
 * Tử chiến: dùng cả cảnh sát cũ + đặc nhiệm. Tắt (quay về cảnh sát cũ): localStorage 'diem-nong-char-v2' = 'off'.
 */
// v15 = v13 + phù hiệu đủ 4 mặt bắp tay, gắn lại 100% UpperArm (Codex gắn Chest), tự sáng nhẹ (tools/character-rebuild/add_badge_faces.mjs). Bản v12–v14 đã xóa (2026-12-20), dựng lại bằng tools/character-rebuild nếu cần.
const SWAT = ['police_dn_1_v15', 'police_dn_2_v15', 'police_dn_3_v15', 'police_dn_4_v15', 'police_dn_5_v15'];
const swat: (GLTF | undefined)[] = [];
/**
 * Người chơi trên máy này, khi ở phe cảnh sát, luôn mặc mẫu cảnh sát cơ động mới bịt kín mặt (đặc nhiệm số 5,
 * không lộ da) — mọi chế độ: đấu thường, phòng tập, Tử chiến (người dùng 2026-12-20). Các cảnh sát khác mặc mẫu còn lại.
 */
const DM_POLICE = 'police_dn_5_v15';
let dmPlayerVariant: number | null = null;
/** `variant` (id) của người chơi trên máy này — người đó mặc DM_POLICE khi ở phe cảnh sát. null = không có. */
export function setLocalPlayerCharacter(variant: number | null) { dmPlayerVariant = variant; }
const dmPoliceModel = () => swat[SWAT.indexOf(DM_POLICE)];
let deathmatchPool = false;
/** Chọn bộ nhân vật theo chế độ: true = Tử chiến. Gọi khi bắt đầu trận. */
export function setDeathmatchCharacters(on: boolean) { deathmatchPool = on; }
const swatOn = () => { try { return globalThis.localStorage?.getItem('diem-nong-char-v2') !== 'off'; } catch { return true; } };
/** Tay góc nhìn thứ nhất của phe cảnh sát luôn là tay đặc nhiệm (cả ở Tử chiến khi mặc bộ cảnh sát cũ). */
export const swatArmsFor = (outfit: Outfit) => outfit === 'police' && swatOn() && swat.some(Boolean);
/**
 * Tử chiến: 5 mẫu cảnh sát cũ đổi thành 5 khủng bố mới, khác 5 khủng bố đang có (người dùng 2026-12-21).
 * Không sửa file .glb: lúc nạp, chép mô hình, tô lại màu đỉnh theo vùng (mũ / áo / quần / áo phản quang) và xóa chữ
 * "CẢNH SÁT" trên ảnh hoa văn. Giữ tên file gốc để hộp trúng đạn đo theo dáng cũ vẫn đúng.
 */
interface DmLook { head: number; top: number; bottom: number; vest: number; pattern: number }
const DM_THIEF_LOOKS: DmLook[] = [
  { head: 0x2a2a2c, top: 0x3a3a3e, bottom: 0x5a5846, vest: 0x303030, pattern: 0x6a6a64 },   // áo đen, quần ô liu, mũ đen
  { head: 0x7a6c52, top: 0xb09a6c, bottom: 0x8c7c5a, vest: 0x5e5442, pattern: 0xd8c08c },   // rằn ri sa mạc
  { head: 0x242424, top: 0x6e7176, bottom: 0x44474c, vest: 0x2a2a2a, pattern: 0x9a9da2 },   // xám thành phố
  { head: 0x202020, top: 0x7a5034, bottom: 0x3a4256, vest: 0x4e3422, pattern: 0x9a7050 },   // áo da nâu, quần bò
  { head: 0x4e4030, top: 0x8c2a2e, bottom: 0x2e2e32, vest: 0x222222, pattern: 0x8a4040 },   // áo đỏ sẫm, áo khoác đen
];
const dmThieves: (GLTF | undefined)[] = [];
const cleanPatterns = new Map<THREE.Texture, THREE.Texture>();
/** Ảnh hoa văn cũ, bỏ dải chữ "CẢNH SÁT" (1/8 phía trên ảnh) bằng màu tối. */
function patternWithoutText(map: THREE.Texture): THREE.Texture {
  const done = cleanPatterns.get(map);
  if (done) return done;
  const img = map.image as CanvasImageSource & { width: number; height: number };
  const cv = document.createElement('canvas');
  cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d')!;
  g.drawImage(img, 0, 0);
  // Chuyển xám (giữ độ sáng tối của hoa văn) để màu của từng bộ đồ (material.color) tô ra đúng màu, không bị lẫn xanh cảnh sát
  const px = g.getImageData(0, 0, cv.width, cv.height), d = px.data;
  for (let i = 0; i < d.length; i += 4) { const l = Math.min(255, (d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11) * 1.5); d[i] = d[i + 1] = d[i + 2] = l; }
  g.putImageData(px, 0, 0);
  g.fillStyle = '#2a2a2a';
  g.fillRect(0, 0, cv.width, Math.ceil(cv.height / 8));
  const t = new THREE.CanvasTexture(cv);
  t.flipY = map.flipY; t.colorSpace = map.colorSpace; t.wrapS = map.wrapS; t.wrapT = map.wrapT;
  t.magFilter = map.magFilter; t.minFilter = map.minFilter;
  cleanPatterns.set(map, t);
  return t;
}
function makeDmThief(src: GLTF, look: DmLook): GLTF {
  const scene = cloneSkinned(src.scene);
  const col = new THREE.Color(), hsl = { h: 0, s: 0, l: 0 }, tgt = new THREE.Color();
  let minY = Infinity, maxY = -Infinity;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const pos = m.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); if (y < minY) minY = y; if (y > maxY) maxY = y; }
  });
  const H = maxY - minY || 1;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = ([] as THREE.Material[]).concat(m.material).map((mt) => mt.clone());
    m.material = Array.isArray(m.material) ? mats : mats[0];
    for (const mt of mats as THREE.MeshStandardMaterial[]) {
      if (mt.name === 'pattern' && mt.map) { mt.map = patternWithoutText(mt.map); mt.color.setHex(look.pattern); }
    }
    const name = (mats[0] as THREE.Material).name;
    if (!['cloth', 'plastic', 'gear', 'pattern'].includes(name)) return;
    const g = m.geometry.clone();
    const pos = g.getAttribute('position'), c = g.getAttribute('color');
    if (!c) { m.geometry = g; return; }
    for (let i = 0; i < c.count; i++) {
      col.setRGB(c.getX(i), c.getY(i), c.getZ(i));
      col.getHSL(hsl);
      const f = (pos.getY(i) - minY) / H;
      const vest = hsl.s > 0.45 && hsl.l > 0.45;                  // áo phản quang / dải màu tươi
      const hex = vest ? look.vest : f > 0.86 ? look.head : f > 0.5 ? look.top : look.bottom;
      tgt.setHex(hex);
      const shade = Math.min(1.5, Math.max(0.85, hsl.l / 0.35));
      if (name === 'gear') tgt.multiplyScalar(0.55);              // dây đai, giày: tối như cũ
      c.setXYZ(i, Math.min(1, tgt.r * shade), Math.min(1, tgt.g * shade), Math.min(1, tgt.b * shade));
    }
    c.needsUpdate = true;
    m.geometry = g;
  });
  return { ...src, scene: scene as THREE.Group };
}
function dmThiefModels(): (GLTF | undefined)[] {
  CHARACTERS.police.forEach((_, i) => {
    const g = chars.police[i];
    if (g && !dmThieves[i]) dmThieves[i] = makeDmThief(g, DM_THIEF_LOOKS[i % DM_THIEF_LOOKS.length]);
  });
  return CHARACTERS.police.map((_, i) => dmThieves[i]);
}

/** Danh sách (tên file, GLTF) của một phe theo chế độ hiện tại. */
function pool(outfit: Outfit, deathmatch = deathmatchPool): { files: string[]; gltfs: (GLTF | undefined)[] } {
  const old = { files: CHARACTERS[outfit], gltfs: chars[outfit] };
  if (deathmatch && outfit === 'police' && swatOn()) {
    const rest = SWAT.filter((f) => f !== DM_POLICE);
    return { files: [...CHARACTERS.police, ...rest], gltfs: [...dmThiefModels(), ...rest.map((f) => swat[SWAT.indexOf(f)])] };
  }
  if (outfit !== 'police' || !swatOn() || !swat.some(Boolean)) return old;
  // Bot cảnh sát: 4 mẫu đặc nhiệm còn lại (mẫu bịt kín mặt dành cho người chơi)
  const rest = SWAT.filter((f) => f !== DM_POLICE);
  return { files: rest, gltfs: rest.map((f) => swat[SWAT.indexOf(f)]) };
}


const weapons = new Map<string, GLTF>();               // theo tên file
const fp: Record<Outfit, Map<string, GLTF>> = { police: new Map(), thief: new Map() };
const chars: Record<Outfit, (GLTF | undefined)[]> = { police: [], thief: [] };
let tpAnims: THREE.AnimationClip[] | null = null;
const maps = new Map<MapId, GLTF>();
const mapLoads = new Map<MapId, Promise<void>>();

export const hasCharacterModels = () => !!tpAnims && chars.police.some(Boolean) && chars.thief.some(Boolean);
export const mapModel = (id: MapId = 'hue') => maps.get(id) ?? null;

/** Tải mô hình bản đồ (một lần; gọi lại khi đã tải thì xong ngay). Lỗi chỉ ghi log: bản đồ dựng tạm bằng code. */
/** Hình .glb của bản đồ đã tải xong chưa. */
export const mapReady = (id: MapId) => maps.has(id);

export function loadMapModel(id: MapId, onProgress?: (frac: number) => void): Promise<void> {
  let p = mapLoads.get(id);
  if (!p) {
    const file = MAPS.find((m) => m.id === id)!.file;
    if (!file) return Promise.resolve();   // bản đồ dựng bằng code
    // Map nén meshopt (map_da_nang_v2.glb, scripts/optimize-danang.mjs): cần bộ giải nén của three
    p = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(new URL('../assets/', location.href).href + 'map/' + file,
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
 * Đồng phục cảnh sát màu xanh nước biển cho dễ phân biệt với khủng bố (đồ gốc ô liu / kaki / xám, gần
 * màu đồ khủng bố). Đổi màu theo đỉnh của áo, quần, mũ, giáp nhựa sang xanh, giữ độ sáng tối để còn thấy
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

/**
 * Tay góc nhìn thứ nhất: ống tay (áo / da) và cổ găng kết thúc ở cùng một mặt phẳng nơi cổ tay, ống tay nhỏ hơn
 * cổ găng 3 mm → hai mặt đáy tranh nhau, viền đáy ống tay lấp ló thành vệt đứt quãng trên găng (áo xanh cảnh sát
 * nhìn rõ nhất). Rút đầu ống tay lùi vào trong găng vài mm (hình hộp: mỗi 24 đỉnh là một khối).
 */
function tuckSleeves(root: THREE.Object3D) {
  const arms: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.name.startsWith('fp_arms')) arms.push(m); });
  const gear = arms.filter((m) => (m.material as THREE.Material).name === 'gear');
  const boxes: THREE.Box3[] = [];
  for (const m of gear) {
    const p = m.geometry.getAttribute('position');
    for (let s = 0; s + 24 <= p.count; s += 24) {
      const b = new THREE.Box3();
      for (let i = s; i < s + 24; i++) b.expandByPoint(new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)));
      boxes.push(b);
    }
  }
  const E = 1e-4, TUCK = 0.005;
  for (const m of arms) {
    if (gear.includes(m)) continue;
    // Áo / da là lớp dưới cùng của tay: không đẩy lớp. Phần đẩy theo độ nghiêng (factor) làm mặt áo gần như
    // đứng cạnh trước mắt bị kéo lên rất xa, xuyên qua cổ găng thành vệt mảnh.
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) mt.polygonOffset = false;
    const p = m.geometry.getAttribute('position');
    let moved = false;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      // Đỉnh nằm trên mặt đáy của một khối găng, gọn trong lòng khối đó → đẩy lên trong ống găng
      const b = boxes.find((b) => Math.abs(y - b.min.y) < E && x > b.min.x + E && x < b.max.x - E && z > b.min.z + E && z < b.max.z - E && b.max.y - b.min.y > TUCK * 2);
      if (b) { p.setY(i, y + TUCK); moved = true; }
    }
    if (moved) p.needsUpdate = true;
  }
}

/**
 * Lựu mồi: cùng vỏ với lựu chớp nhưng thân màu cát, hai đầu đen, vạch đỏ và ba hàng lỗ tròn đen quanh thân
 * (icon menu mua chụp từ chính mô hình này). Sửa trên bản sao hình khối nên không đụng lựu chớp.
 */
const DECOY_TAN = new THREE.Color(0.62, 0.45, 0.25), DECOY_DARK = new THREE.Color(0.035, 0.03, 0.028), DECOY_RED = new THREE.Color(0.55, 0.06, 0.045);
function decoyLook(root: THREE.Object3D) {
  const body = root.getObjectByName('Body');
  if (!body) return;
  const meshes: THREE.Mesh[] = [];
  body.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  let host: THREE.Mesh | null = null;
  for (const m of meshes) {
    m.geometry = m.geometry.clone();
    const col = m.geometry.getAttribute('color') as THREE.BufferAttribute | undefined;
    if (!col) continue;
    for (let i = 0; i < col.count; i++) {
      _c.setRGB(col.getX(i), col.getY(i), col.getZ(i));
      const blue = _c.b > _c.r * 2;          // vạch xanh của lựu chớp → đỏ
      const light = _c.r > 0.6;              // thân xám sáng → cát
      const c = blue ? DECOY_RED : light ? DECOY_TAN : DECOY_DARK;
      col.setXYZ(i, c.r, c.g, c.b);
    }
    col.needsUpdate = true;
    if (!host && (m.material as THREE.Material).name === 'metal') host = m;
  }
  if (!host) return;
  // Hai đầu đen + ba hàng lỗ tròn (đĩa tối nằm sát mặt thân), gộp thành một khối hình cùng vật liệu tô theo đỉnh
  host.geometry.computeBoundingBox();
  const bb = host.geometry.boundingBox!;
  const r = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z) / 2, y0 = bb.min.y, h = 0.11 * (bb.max.y - bb.min.y);
  const parts: THREE.BufferGeometry[] = [];
  const paint = (g: THREE.BufferGeometry, c: THREE.Color) => {
    const n = g.getAttribute('position').count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
    g.setAttribute('color', new THREE.BufferAttribute(a, 3));
    return g.toNonIndexed();
  };
  parts.push(paint(new THREE.CylinderGeometry(r * 1.06, r * 1.06, h, 16).translate(0, y0 + h / 2, 0), DECOY_DARK));
  const top = 0.6 * (bb.max.y - bb.min.y) + y0;
  parts.push(paint(new THREE.CylinderGeometry(r * 1.06, r * 1.06, h, 16).translate(0, top - h / 2, 0), DECOY_DARK));
  const span = top - h - (y0 + h);
  for (const k of [0.18, 0.5, 0.82]) {
    const y = y0 + h + span * k;
    for (let j = 0; j < 6; j++) {
      const a = (j / 6) * Math.PI * 2 + (k === 0.5 ? Math.PI / 6 : 0);
      const d = new THREE.CylinderGeometry(r * 0.28, r * 0.28, r * 0.08, 10).rotateZ(Math.PI / 2).rotateY(-a)
        .translate(Math.cos(a) * r * 1.01, y, Math.sin(a) * r * 1.01);
      parts.push(paint(d, DECOY_DARK));
    }
  }
  const merged = mergeGeometries(parts.map((g) => { g.deleteAttribute('uv'); return g; }));
  if (!merged) return;
  const extra = new THREE.Mesh(merged, host.material);
  extra.name = 'decoy_detail';
  extra.castShadow = host.castShadow; extra.receiveShadow = true; extra.frustumCulled = host.frustumCulled;
  host.add(extra);
}

/**
 * Súng đôi (Bọ Ngựa): khẩu tay trái trong file là một khối gộp riêng nên khác khẩu phải (thiếu rãnh trượt, hoa văn,
 * băng đạn riêng). Thay bằng bản sao đúng thân + băng đạn của khẩu phải (đã sơn) — người dùng 2026-12-20.
 * Không sửa file gốc: chỉ đổi trên mô hình đã tải. Khẩu trái: node `Weapon_*_L` (góc nhìn thứ nhất) hoặc `LeftGun` (người thứ ba).
 */
function matchDualLeft(root: THREE.Object3D) {
  let left: THREE.Mesh | null = null;
  let right: THREE.Object3D | null = null;
  root.traverse((o) => {
    if ((o.name.startsWith('Weapon_') && o.name.endsWith('_L')) || o.name === 'LeftGun') left = o as THREE.Mesh;
    else if (o.name.startsWith('Weapon_') && o.getObjectByName('Body')) right = o;
  });
  const L = left as THREE.Mesh | null, R = right as THREE.Object3D | null;
  if (!L || !R || L.userData.dualMatched) return;
  const body = R.getObjectByName('Body'), mag = R.getObjectByName('Magazine');
  if (!body) return;
  L.userData.dualMatched = true;
  if ((L as THREE.Mesh).isMesh) L.geometry = new THREE.BufferGeometry();   // bỏ khối gộp cũ, giữ node (vị trí, hoạt ảnh)
  for (const part of [body, mag]) {
    if (!part) continue;
    const c = part.clone(true);
    c.name = part.name + '_L';
    L.add(c);
  }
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

const bareBarrels = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();
const suppressedBodies = new WeakMap<THREE.Mesh, THREE.BufferGeometry>();
const suppressorStates = new WeakMap<THREE.Object3D, boolean>();

/** Hai mẫu .glb gộp ống giảm thanh vào thân kim loại. Mỗi khẩu dùng chung một hình học đã bỏ các tam giác của ống. */
export function showSuppressor(root: THREE.Object3D, id: WeaponId, off = false) {
  const spec = suppressorOf(id);
  if (!spec || (suppressorStates.get(root) ?? false) === off) return;
  suppressorStates.set(root, off);
  const muzzle = root.getObjectByName('Muzzle');
  if (muzzle) muzzle.position.z = off ? spec.bareMuzzle : spec.muzzle;
  root.getObjectByName('Body')?.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (!mesh.isMesh || mesh.material.name !== 'metal') return;
    const original = suppressedBodies.get(mesh) ?? mesh.geometry;
    if (!off) { mesh.geometry = original; return; }
    let bare = bareBarrels.get(original);
    if (!bare) {
      const p = original.getAttribute('position'), index = original.index;
      const indices: number[] = [];
      for (let i = 0; i < (index?.count ?? p.count); i += 3) {
        const a = index ? index.getX(i) : i;
        const b = index ? index.getX(i + 1) : i + 1;
        const c = index ? index.getX(i + 2) : i + 2;
        if (Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) <= spec.bareMuzzle + 0.003) indices.push(a, b, c);
      }
      bare = original.clone();
      bare.setIndex(indices);
      bareBarrels.set(original, bare);
    }
    suppressedBodies.set(mesh, original);
    mesh.geometry = bare;
  });
}

const isDmPlayer = (outfit: Outfit, variant: number, _deathmatch?: boolean) =>
  outfit === 'police' && variant === dmPlayerVariant && swatOn() && !!dmPoliceModel();

/** Tên file bộ đồ mà nhân vật `variant` mặc (cùng cách chọn với characterModel, không dựng mô hình). */
export function characterFileOf(outfit: Outfit, variant: number, deathmatch?: boolean): string | null {
  if (isDmPlayer(outfit, variant, deathmatch)) return DM_POLICE;
  const { files, gltfs } = pool(outfit, deathmatch);
  const idx = gltfs.map((g, k) => (g ? k : -1)).filter((k) => k >= 0);
  if (!idx.length) return null;
  return files[idx[((variant % idx.length) + idx.length) % idx.length]];
}

/** Bộ đồ đặc nhiệm (tay góc nhìn thứ nhất đổi sang rằn ri + găng đen). */
/**
 * Mảnh dán mỏng của đặc nhiệm (logo ngực, cấp hiệu cổ, kính, khiên vai) nằm cách tấm giáp/mũ (vật liệu "gear", lớp 3) chỉ 1–2 mm.
 * Lớp polygonOffset của "decal" (2) thấp hơn "gear" (3) nên từ ~5 m trở ra giáp đè lên và mảnh dán biến mất. Nâng các mảnh
 * này lên lớp 5 (cao hơn mọi lớp của thân) để luôn vẽ trên giáp ở mọi khoảng cách.
 */
const SWAT_THIN = new Set(['decal', 'glass', 'sleeve_badge']);
function liftSwatDecals(root: THREE.Object3D) {
  try { if (globalThis.localStorage?.getItem('diem-nong-decal-lift') === 'off') return; } catch { /* không có localStorage */ }   // để chụp so sánh trước/sau
  const done = new Set<THREE.Material>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of ([] as THREE.Material[]).concat(m.material)) if (SWAT_THIN.has(mt.name) && !done.has(mt)) { done.add(mt); layerMaterial(mt, 5); }
  });
}
/**
 * Bỏ logo ngực, cấp hiệu cổ (vật liệu "decal") và phù hiệu vai ("sleeve_badge") của cảnh sát đặc nhiệm mới
 * (người dùng 2026-12-21): ẩn vật liệu lúc nạp, không sửa file .glb gốc. Bật lại: localStorage 'diem-nong-swat-logo' = 'on'.
 */
const SWAT_INSIGNIA = new Set(['decal', 'sleeve_badge']);
/**
 * Trong khối "decal", mắt kính lấy ô ảnh (384..512, 320..416) px của atlas 512 (police_dn.py: goggle_lens) — ô duy nhất có u > 0,75;
 * logo ngực (u 0..1, tâm 0,5) và cấp hiệu cổ (u 224..384) đều nằm bên trái. Bỏ mọi tam giác khác, giữ tam giác mắt kính.
 * Trả false nếu khối không có mắt kính (để ẩn cả vật liệu như cũ).
 */
function keepGoggleLens(geo: THREE.BufferGeometry): boolean {
  const uv = geo.getAttribute('uv');
  if (!uv) return false;
  const src = geo.index ? Array.from(geo.index.array) : Array.from({ length: uv.count }, (_, i) => i);
  const keep: number[] = [];
  for (let i = 0; i + 2 < src.length; i += 3) {
    const u = (uv.getX(src[i]) + uv.getX(src[i + 1]) + uv.getX(src[i + 2])) / 3;
    if (u > 0.75) keep.push(src[i], src[i + 1], src[i + 2]);
  }
  if (!keep.length) return false;
  geo.setIndex(keep);
  return true;
}
function hideSwatInsignia(root: THREE.Object3D) {
  try { if (globalThis.localStorage?.getItem('diem-nong-swat-logo') === 'on') return; } catch { /* không có localStorage */ }
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    const mats = ([] as THREE.Material[]).concat(m.material);
    // Mắt kính xanh (goggle_lens) cũng dùng vật liệu "decal" và bị gộp chung khối với logo: giữ lại mắt kính thay vì ẩn cả vật liệu
    if (mats.length === 1 && mats[0].name === 'decal' && keepGoggleLens(m.geometry)) return;
    for (const mt of mats) if (SWAT_INSIGNIA.has(mt.name)) mt.visible = false;
  });
  hideSwatShoulderCaps(root);
}

/**
 * Bỏ "mũ vai" bo tròn của đặc nhiệm (shoulder_cap.mjs thêm một mảnh rằn ri riêng chồng lên vai, thân gốc bên dưới còn
 * nguyên): ẩn mảnh rằn ri nằm hẳn ở độ cao vai (đáy > 1,3 m). Người dùng muốn vai như cũ (2026-12-21).
 * Bật lại: localStorage 'diem-nong-vai-tron' = 'on'.
 */
function hideSwatShoulderCaps(root: THREE.Object3D) {
  try { if (globalThis.localStorage?.getItem('diem-nong-vai-tron') === 'on') return; } catch { /* không có localStorage */ }
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material) || m.material.name !== 'camo') return;
    m.geometry.computeBoundingBox();
    if (m.geometry.boundingBox!.min.y > 1.3) m.visible = false;
  });
}
export const isSwatFile = (f: string | null) => !!f && SWAT.includes(f);

let swatSleeve: THREE.MeshStandardMaterial | null = null;
const SWAT_GLOVE = new THREE.MeshStandardMaterial({ color: 0x050505, roughness: 0.9, metalness: 0 });
/**
 * Tay góc nhìn thứ nhất của đặc nhiệm: phần áo (vật liệu "cloth" của mesh fp_arms_*) dùng rằn ri lấy từ
 * mẫu đặc nhiệm (SWAT), phần găng ("gear") đen nhám. Mesh tay không có UV → sinh UV chiếu theo pháp tuyến (khối hộp).
 * Không sửa file fp gốc: chỉ đổi trên bản sao lúc dựng viewmodel.
 */
export function applySwatArms(root: THREE.Object3D) {
  if (!swatSleeve) {
    let map: THREE.Texture | null = null;
    swat.find(Boolean)?.scene.traverse((o) => {
      const mt = (o as THREE.Mesh).material as THREE.MeshStandardMaterial | undefined;
      if (mt && !Array.isArray(mt) && mt.name === 'camo' && mt.map) map = mt.map;
    });
    if (!map) return;
    swatSleeve = new THREE.MeshStandardMaterial({ map, color: new THREE.Color(0.72, 0.78, 0.88), roughness: 0.9, metalness: 0 });   // ánh sáng tay FP gắt hơn → hạ sáng cho hợp thân người thứ ba
  }
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.name.startsWith('fp_arms')) return;
    const g = m.geometry.clone();
    const pos = g.getAttribute('position'), nor = g.getAttribute('normal');
    const uv = new Float32Array(pos.count * 2), K = 6;   // 1 ô rằn ri ≈ 17 cm
    for (let i = 0; i < pos.count; i++) {
      const ax = [Math.abs(nor.getX(i)), Math.abs(nor.getY(i)), Math.abs(nor.getZ(i))];
      const a = ax[0] >= ax[1] && ax[0] >= ax[2] ? 0 : ax[1] >= ax[2] ? 1 : 2;
      const p = [pos.getX(i), pos.getY(i), pos.getZ(i)];
      const [u, v] = a === 0 ? [p[1], p[2]] : a === 1 ? [p[0], p[2]] : [p[0], p[1]];
      uv[i * 2] = u * K; uv[i * 2 + 1] = v * K;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    m.geometry = g;
    const swap = (mt: THREE.Material) => (mt.name === 'cloth' ? swatSleeve! : mt.name === 'gear' ? SWAT_GLOVE : mt);
    m.material = Array.isArray(m.material) ? m.material.map(swap) : swap(m.material);
  });
}

/** Bản sao nhân vật (khung xương riêng) + hoạt ảnh góc nhìn thứ ba dùng chung. `variant` chọn 1 trong 5 bộ đồ. */
export function characterModel(outfit: Outfit, variant: number, deathmatch?: boolean): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; file: string } | null {
  const own = isDmPlayer(outfit, variant, deathmatch) ? dmPoliceModel() : undefined;
  if (own && tpAnims) return { scene: cloneSkinned(own.scene), animations: tpAnims, file: DM_POLICE };
  const { files, gltfs } = pool(outfit, deathmatch);
  const list = gltfs.filter((g): g is GLTF => !!g);
  if (!list.length || !tpAnims) return null;
  const g = list[((variant % list.length) + list.length) % list.length];
  return { scene: cloneSkinned(g.scene), animations: tpAnims, file: files[gltfs.indexOf(g)] };
}

/** Tay + vũ khí góc nhìn thứ nhất (không gian camera: camera ở gốc, nhìn −Z) và extras của file (hit_time, release_time…). */
export function fpModel(outfit: Outfit, id: WeaponId): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; extras: Record<string, unknown> } | null {
  const g = fp[outfit].get(weaponFile(id));
  if (!g) return null;
  let extras: Record<string, unknown> = {};
  g.scene.traverse((o) => { if (o.name.startsWith('FP_')) extras = o.userData; });
  return { scene: cloneSkinned(g.scene), animations: g.animations, extras };
}

/** Bàn tay 5 ngón góc nhìn thứ nhất (fpHand.ts); tắt để so với tay khối cũ: localStorage 'diem-nong-fp-hands' = 'off'. */
const fpHandsOn = () => { try { return localStorage.getItem('diem-nong-fp-hands') !== 'off'; } catch { return true; } };
/**
 * Thay tay khối bằng bàn tay 5 ngón và giải sẵn tư thế nắm của khẩu này lúc đang tải (đặt cảnh ở khung đầu của Idle),
 * để lần đầu cầm súng giữa trận không phải giải (~20 ms).
 */
function prepFingerHands(g: GLTF, file: string) {
  if (!fitFingerHands(g.scene)) return;
  const idle = g.animations.find((c) => c.name === 'Idle');
  if (!idle) return;
  const mx = new THREE.AnimationMixer(g.scene);
  mx.clipAction(idle).play();
  mx.update(0);
  g.scene.updateMatrixWorld(true);
  new FpHands(g.scene, file);
  mx.stopAllAction();
  mx.uncacheRoot(g.scene);
}

/** Tải toàn bộ mô hình. onProgress(đã xong, tổng). Lỗi từng file chỉ ghi log, không chặn game. */
export async function loadAssets(onProgress?: (done: number, total: number) => void, mapId: MapId = 'hue') {
  const base = new URL('../assets/', location.href).href;
  const loader = new GLTFLoader();
  const jobs: [string, (g: GLTF) => void][] = [];
  const files = new Set(Object.keys(WEAPONS).map((id) => weaponFile(id as WeaponId)).filter((f) => !DERIVED[f]));
  /** Dựng các mô hình phái sinh từ file vừa tải (bản sao riêng, không chia hình khối với gốc). */
  /** Sơn màu + hoa văn theo bảng gunPaint.ts (súng bán trong cửa hàng, lựu). */
  const paint = (root: THREE.Object3D, file: string) => { paintGun(root, GUN_PAINT[file]); patternGun(root, file, GUN_PATTERN[file]); matchDualLeft(root); };
  const derive = (f: string, g: GLTF, set: (name: string, d: GLTF) => void) => {
    for (const [name, d] of Object.entries(DERIVED)) {
      if (d.from !== f) continue;
      const scene = cloneSkinned(g.scene);
      d.make(scene);
      scene.traverse((o) => { if (o.name.endsWith(f)) o.name = o.name.slice(0, -f.length) + name; });
      set(name, { ...g, scene: scene as THREE.Group });
    }
  };
  for (const f of files) {
    jobs.push([`weapons/${glbName(f, true)}.glb`, (g) => { prep(g.scene); weapons.set(f, g); derive(f, g, (n, d) => { weapons.set(n, d); paint(d.scene, n); }); paint(g.scene, f); }]);
    if (f === 'bom') continue;   // bom không có bản góc nhìn thứ nhất (dựng bằng code)
    for (const o of ['police', 'thief'] as Outfit[]) {
      jobs.push([`fp/${o}/${glbName(f)}.glb`, (g) => {
        prep(g.scene, false);
        if (o === 'police') policeBlue(g.scene);
        // Mesh có khung xương: hộp bao lúc đứng yên không theo hoạt ảnh → tắt cắt theo khung nhìn
        g.scene.traverse((m) => { m.frustumCulled = false; });
        tuckSleeves(g.scene);
        if (fpHandsOn() && FP_GRIPS[f]) prepFingerHands(g, f);
        fp[o].set(f, g);
        derive(f, g, (n, d) => { fp[o].set(n, d); paint(d.scene, n); });
        paint(g.scene, f);
      }]);
    }
  }
  for (const o of ['police', 'thief'] as Outfit[]) {
    // 5 cảnh sát cũ (giờ chỉ còn ở Tử chiến) giữ màu gốc của GLB, không tô policeBlue (người dùng 2026-12-20)
    CHARACTERS[o].forEach((f, i) => jobs.push([`characters/${roundShoulderFile(f)}.glb`, (g) => { prep(g.scene); chars[o][i] = g; }]));
  }
  // Đặc nhiệm: màu nằm sẵn trong texture rằn ri → không tô policeBlue
  SWAT.forEach((f, i) => jobs.push([`characters/${f}.glb`, (g) => { prep(g.scene); liftSwatDecals(g.scene); hideSwatInsignia(g.scene); swat[i] = g; }]));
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
