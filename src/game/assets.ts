import * as THREE from 'three';
import { bombObject } from './bombModel';
import { glowGun, GUN_PAINT, GUN_PATTERN, paintGun, patternGun } from './gunPaint';
import { gunZFix } from './gunZFix';
import { isFunGun, rigOf } from './gunRigs';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { shareSkeletons } from './shadeMerge';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import type { Side } from './character';
import { mapInfo, type MapId } from '../world/mapData';
import { hasMuffle, SUPPRESSOR_NODE, tubeCenter } from './muffleSwap';
import { suppressorOf, WEAPONS, type WeaponId } from './weapons';
import { fitFingerHands } from './fpHand';
import { FP_GRIPS } from './fpGrips';
import { FpHands } from './fpHandRig';
import { FORMS, loadCreature } from './infection/creature';
import { ROSTER, rosterOf, type RosterEntry, type RosterId } from './roster';
import { FIT, backStraps, roundEdges, tuckWaist } from './bodyTouchup';
import { buildLook, lightenSkin, dressThiefArms, sampleArms, type ArmLook } from './rosterLooks';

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
 * - characters/: file gốc của 16 nhân vật (roster.ts), tp_animations.glb (hoạt ảnh dùng chung)
 * - weapons/: súng góc nhìn thứ ba (gốc = tay phải cầm, nòng +Z)
 * - fp/<police|thief>/: tay + súng góc nhìn thứ nhất kèm hoạt ảnh của từng vũ khí (camera ở gốc, nhìn −Z)
 * - fp/guns/: thân súng góc nhìn thứ nhất không có tay, mượn tay + hoạt ảnh của khẩu khác (gunRigs.ts)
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
/** Góc nhìn thứ nhất dùng bản GLB gốc (to như tuần trước), clip cũ, nhưng tay 5 ngón dựng bằng code (người dùng
 *  2026-12-24: Nhím Rừng — P90 — bản cũ, tay 5 ngón, nạp như súng trường); người thứ ba vẫn dùng bản v2. */
const FP_OLD = new Set<string>();   // trống: người dùng 2026-12-24 thử P90 / MP5 bản cũ rồi quay về bản mới nhất
const glbName = (f: string, tp = false) => (!tp && FP_OLD.has(f) ? f : useV2(f, tp) ? `${f}_${GUN_V3.has(f) || (!tp && FP_NADE_V3.has(f)) ? 'v3' : 'v2'}` : f);


/**
 * Nhân vật cũ đã bo tròn đầu vai (tools/character-rebuild/round_shoulders.mjs → <tên>_v2.glb, giữ nguyên file gốc).
 * Tên nhân vật trong game vẫn là tên gốc, chỉ đổi file nạp. Tắt: localStorage 'diem-nong-vai-tron' = 'off'.
 */
const ROUND_SHOULDERS = new Set([
  'thief_khan_ran', 'thief_ao_chong_nang', 'thief_xam_tro', 'thief_so_mi_hoa', 'thief_hoodie',
]);
const roundShoulderFile = (f: string) => {
  // Mặc định TẮT: người dùng muốn vai như cũ (2026-12-21). Bật lại: localStorage 'diem-nong-vai-tron' = 'on'.
  let on = false;
  try { on = globalThis.localStorage?.getItem('diem-nong-vai-tron') === 'on'; } catch { /* không có localStorage */ }
  return on && ROUND_SHOULDERS.has(f) ? `${f}_v2` : f;
};
/**
 * 16 nhân vật (roster.ts), dùng cho mọi chế độ: `charFiles` là file .glb gốc theo tên, `rosterModels` là mô hình của từng mục
 * (file gốc, hoặc bản sao đổi khuôn mặt / trang phục lúc nạp — rosterLooks.ts). File .glb không bị sửa.
 */
// v15 = v13 + phù hiệu đủ 4 mặt bắp tay, gắn lại 100% UpperArm (Codex gắn Chest), tự sáng nhẹ (tools/character-rebuild/add_badge_faces.mjs). Bản v12–v14 đã xóa (2026-12-20), dựng lại bằng tools/character-rebuild nếu cần.
const SWAT = new Set(ROSTER.filter((r) => r.outfit === 'police').map((r) => r.file));
const charFiles = new Map<string, GLTF>();
const rosterModels = new Map<RosterId, THREE.Object3D>();
/** Tay góc nhìn thứ nhất của từng khủng bố, đọc từ mô hình người thứ ba. */
const thiefArms = new Map<RosterId, ArmLook>();
/** Dựng mô hình của mọi mục roster từ các file đã tải (một lần, cuối loadAssets, trước khi nhân vật nào được dựng). */
function buildRoster() {
  for (const [file, g] of charFiles) lightenSkin(g.scene, file === 'thief_xam_tro');
  for (const r of ROSTER) {
    const g = charFiles.get(r.file);
    if (!g || rosterModels.has(r.id)) continue;
    const scene = r.look ? buildLook(g.scene, r.look) : g.scene;
    rosterModels.set(r.id, scene);
    const arms = r.outfit === 'thief' ? sampleArms(scene) : null;
    if (arms) thiefArms.set(r.id, arms);
  }
  // Sau khi dựng đủ 16 mẫu (buildLook cần khối hộp gốc): khủng bố vát cạnh nhẹ, dáng khớp đặc nhiệm; đặc nhiệm thêm quai áo giáp sau
  // lưng; bụng cả hai phe không đâm thủng lưng áo khi vặn người
  for (const r of ROSTER) {
    const scene = rosterModels.get(r.id);
    if (!scene) continue;
    if (r.outfit === 'thief') roundEdges(scene); else backStraps(scene);
    tuckWaist(scene, r.outfit === 'thief' ? FIT.seam + 1e-4 : 0);
  }
}
/** Mục roster của nhân vật `variant`; file của mục đó lỗi tải thì lấy mục cùng phe đã tải được. */
function loadedEntry(outfit: Outfit, variant: number): RosterEntry | null {
  const r = rosterOf(outfit, variant);
  return rosterModels.has(r.id) ? r : ROSTER.find((x) => x.outfit === outfit && rosterModels.has(x.id)) ?? null;
}
/** Không còn tác dụng: roster dùng chung mọi chế độ, chỗ của người chơi do assignVariants (roster.ts) chia. */
export function setLocalPlayerCharacter(_variant: number | null) { /* giữ cho nơi gọi cũ */ }
/** Không còn tác dụng: Tử chiến dùng cùng 16 nhân vật. */
export function setDeathmatchCharacters(_on: boolean) { /* giữ cho nơi gọi cũ */ }
/** Tay góc nhìn thứ nhất của phe cảnh sát luôn là tay đặc nhiệm. */
export const swatArmsFor = (outfit: Outfit) => outfit === 'police' && ROSTER.some((r) => r.outfit === 'police' && rosterModels.has(r.id));

/** Bộ tay góc nhìn thứ nhất của nhân vật `variant`: id roster (khủng bố), '' = tay chung của phe. */
export function armSkinOf(outfit: Outfit, variant: number): string {
  const r = outfit === 'thief' ? loadedEntry(outfit, variant) : null;
  return r && thiefArms.has(r.id) ? r.id : '';
}
/** Mặc tay khủng bố theo {@link armSkinOf}; gọi lại với bộ khác khi đổi người đang xem. */
export function applyThiefArms(root: THREE.Object3D, skin: string) {
  const look = thiefArms.get(skin as RosterId);
  if (look) dressThiefArms(root, skin, look);
}

const weapons = new Map<string, GLTF>();               // theo tên file
const fp: Record<Outfit, Map<string, GLTF>> = { police: new Map(), thief: new Map() };
/** Thân súng góc nhìn thứ nhất của các khẩu mượn tay (gunRigs.ts): không có tay, dùng chung hai phe. */
const fpGuns = new Map<string, THREE.Object3D>();
let tpAnims: THREE.AnimationClip[] | null = null;
const maps = new Map<MapId, GLTF>();
const mapLoads = new Map<MapId, Promise<void>>();

export const hasCharacterModels = () => !!tpAnims && (['police', 'thief'] as Outfit[]).every((o) => ROSTER.some((r) => r.outfit === o && rosterModels.has(r.id)));
export const mapModel = (id: MapId = 'hue') => maps.get(id) ?? null;

/** Tải mô hình bản đồ (một lần; gọi lại khi đã tải thì xong ngay). Lỗi chỉ ghi log: bản đồ dựng tạm bằng code. */
/** Hình .glb của bản đồ đã tải xong chưa. */
export const mapReady = (id: MapId) => maps.has(id) || mapInfo(id).file === null;

export function loadMapModel(id: MapId, onProgress?: (frac: number) => void): Promise<void> {
  let p = mapLoads.get(id);
  if (!p) {
    const file = mapInfo(id).file;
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
  // Khẩu nhiều vật liệu: khối gộp cũ là các lưới con → bỏ hẳn, không thì vẽ chồng lên bản sao và băng đạn cũ dính luôn vào súng
  for (const o of [...L.children]) if ((o as THREE.Mesh).isMesh) L.remove(o);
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
  // Bom: cùng một hình với tay góc nhìn thứ nhất (bombModel.ts), không dùng .glb (người dùng 2026-12-24)
  if (id === 'bom') return bombObject();
  const g = weapons.get(weaponFile(id));
  return g ? g.scene.clone(true) : null;
}

const suppressedBodies = new WeakMap<THREE.Mesh, THREE.BufferGeometry>();
const suppressorStates = new WeakMap<THREE.Object3D, boolean>();

/** Thân kim loại tách làm hai phần: nòng trần và ống giảm thanh. */
interface BarrelSplit { bare: THREE.BufferGeometry; tube: THREE.BufferGeometry }
const barrelSplits = new WeakMap<THREE.BufferGeometry, BarrelSplit>();
/**
 * Hai mẫu .glb gộp ống giảm thanh vào thân kim loại: chia tam giác theo mặt cắt `cut` (z, hệ súng). Hai phần DÙNG CHUNG bộ đỉnh của
 * hình gốc, chỉ khác danh sách tam giác → không chép đỉnh, không đưa đỉnh mới lên card. Kết quả giữ lại cho mọi bản sao của khẩu.
 */
function splitBarrel(original: THREE.BufferGeometry, cut: number): BarrelSplit {
  const had = barrelSplits.get(original);
  if (had) return had;
  const p = original.getAttribute('position'), index = original.index, bare: number[] = [], tube: number[] = [];
  for (let i = 0; i < (index?.count ?? p.count); i += 3) {
    const a = index ? index.getX(i) : i, b = index ? index.getX(i + 1) : i + 1, c = index ? index.getX(i + 2) : i + 2;
    (Math.max(p.getZ(a), p.getZ(b), p.getZ(c)) <= cut ? bare : tube).push(a, b, c);
  }
  const part = (list: number[]) => {
    const g = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(original.attributes)) g.setAttribute(name, a);
    g.setIndex(list);
    return g;
  };
  const made = { bare: part(bare), tube: part(tube) };
  barrelSplits.set(original, made);
  return made;
}
const metalOf = (root: THREE.Object3D) => {
  const list: THREE.Mesh<THREE.BufferGeometry, THREE.Material>[] = [];
  root.getObjectByName('Body')?.traverse((o) => {
    const mesh = o as THREE.Mesh<THREE.BufferGeometry, THREE.Material>;
    if (mesh.isMesh && mesh.material.name === 'metal') list.push(mesh);
  });
  return list;
};
const cutOf = (spec: { bareMuzzle: number }) => spec.bareMuzzle + 0.003;
/** Lúc tải súng: chia sẵn nòng / ống, để lần tháo lắp đầu tiên giữa trận không khựng (đo: scripts/muffle-perf.mjs). */
function presplitBarrel(root: THREE.Object3D, file: string) {
  const spec = suppressorOf(file as WeaponId);
  if (spec) for (const mesh of metalOf(root)) splitBarrel(mesh.geometry, cutOf(spec));
}

/** Hiện / giấu ống giảm thanh liền nòng. */
export function showSuppressor(root: THREE.Object3D, id: WeaponId, off = false) {
  const spec = suppressorOf(id);
  if (!spec || (suppressorStates.get(root) ?? false) === off) return;
  suppressorStates.set(root, off);
  const muzzle = root.getObjectByName('Muzzle');
  if (muzzle) muzzle.position.z = off ? spec.bareMuzzle : spec.muzzle;
  for (const mesh of metalOf(root)) {
    const original = suppressedBodies.get(mesh) ?? mesh.geometry;
    if (off) suppressedBodies.set(mesh, original);
    mesh.geometry = off ? splitBarrel(original, cutOf(spec)).bare : original;
  }
}

/**
 * Ống giảm thanh rời (node Suppressor trong súng, gốc ở giữa ống trên trục nòng), dựng từ chính các tam giác mà showSuppressor bỏ đi.
 * Mặc định ẩn; hoạt ảnh tháo / lắp (muffleSwap.ts) đặt chỗ và cho hiện. Trả null nếu khẩu không có ống tháo được.
 */
export function looseSuppressor(root: THREE.Object3D, id: WeaponId): THREE.Object3D | null {
  const spec = suppressorOf(id), body = root.getObjectByName('Body');
  if (!spec || !hasMuffle(id) || !body?.parent) return null;
  const made = root.getObjectByName(SUPPRESSOR_NODE);
  if (made) return made;
  const node = new THREE.Group(), center = tubeCenter(id, new THREE.Vector3());
  node.name = SUPPRESSOR_NODE;
  node.visible = false;
  for (const mesh of metalOf(root)) {
    const m = new THREE.Mesh(splitBarrel(suppressedBodies.get(mesh) ?? mesh.geometry, cutOf(spec)).tube, mesh.material);
    m.position.copy(center).negate();   // đỉnh còn ở hệ súng: dời để gốc nút nằm giữa ống
    m.receiveShadow = mesh.receiveShadow; m.frustumCulled = false;
    node.add(m);
  }
  body.parent.add(node);
  return node;
}

/** Tên file gốc của bộ đồ mà nhân vật `variant` mặc (cùng cách chọn với characterModel, không dựng mô hình). */
export const characterFileOf = (outfit: Outfit, variant: number): string | null => loadedEntry(outfit, variant)?.file ?? null;
/** Khoá riêng của ngoại hình (id roster): hai mục cùng file gốc nhưng khác khuôn mặt có khoá khác nhau. */
export const characterKeyOf = (outfit: Outfit, variant: number): string | null => loadedEntry(outfit, variant)?.id ?? null;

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
export const isSwatFile = (f: string | null) => !!f && SWAT.has(f);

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
    [...SWAT].map((f) => charFiles.get(f)).find(Boolean)?.scene.traverse((o) => {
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

/** Bản sao nhân vật (khung xương riêng) + hoạt ảnh góc nhìn thứ ba dùng chung. `variant` (id nhân vật) → mục roster. */
export function characterModel(outfit: Outfit, variant: number): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; file: string } | null {
  const r = loadedEntry(outfit, variant);
  if (!r || !tpAnims) return null;
  const scene = cloneSkinned(rosterModels.get(r.id)!);
  shareSkeletons(scene);
  return { scene, animations: tpAnims, file: r.file };
}

/**
 * Lắp thân súng `id` vào bộ tay + hoạt ảnh của khẩu cho mượn (gunRigs.ts): thay toàn bộ phần con của node `Weapon_<khẩu mượn>`.
 * Băng đạn, khoá nòng cùng tên và cùng chỗ với khẩu cho mượn nên clip nạp / bắn chạy đúng. Dựng một lần cho mỗi phe.
 */
function borrowRig(outfit: Outfit, id: WeaponId): GLTF | null {
  const from = rigOf(id), g = fp[outfit].get(from), body = fpGuns.get(id);
  if (!g || !body) return null;
  const scene = cloneSkinned(g.scene);
  const gun = scene.getObjectByName('Weapon_' + from), src = body.getObjectByName('Weapon_' + id);
  if (!gun || !src) return null;
  gun.clear();
  for (const part of src.children) gun.add(part.clone(true));
  gun.name = 'Weapon_' + id;
  gun.userData = { ...src.userData };
  const left = scene.getObjectByName(`Weapon_${from}_L`);
  if (left) {
    left.clear();
    left.name = `Weapon_${id}_L`;
    left.userData = {};
    matchDualLeft(scene);
  }
  const made: GLTF = { ...g, scene: scene as THREE.Group };
  fp[outfit].set(id, made);
  return made;
}

/** Tay + vũ khí góc nhìn thứ nhất (không gian camera: camera ở gốc, nhìn −Z) và extras của file (hit_time, release_time…). */
export function fpModel(outfit: Outfit, id: WeaponId): { scene: THREE.Object3D; animations: THREE.AnimationClip[]; extras: Record<string, unknown> } | null {
  const g = fp[outfit].get(weaponFile(id)) ?? (isFunGun(id) ? borrowRig(outfit, id) : null);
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

type AssetJob = [path: string, use: (g: GLTF) => void];
/** Số lần thử một file .glb: mạng chập chờn thì lần sau thường được. */
const TRIES = 3;

/**
 * Tải nhiều file cùng lúc. `onProgress(phần đã xong 0–1)`. Trả về tên các file không tải được sau {@link TRIES} lần;
 * không ném lỗi, nơi gọi tự quyết (sảnh: vẫn mở; màn hình tải trận: mời thử lại).
 */
async function loadJobs(jobs: AssetJob[], onProgress?: (k: number) => void): Promise<string[]> {
  const base = new URL('../assets/', location.href).href, loader = new GLTFLoader(), failed: string[] = [];
  let done = 0;
  await Promise.all(jobs.map(async ([path, use]) => {
    for (let t = 1; ; t++) {
      try { use(await loader.loadAsync(base + path)); break; } catch (e) {
        if (t < TRIES) { await new Promise((r) => setTimeout(r, 600 * t)); continue; }
        console.warn('Không tải được mô hình', path, e);
        failed.push(path);
        break;
      }
    }
    onProgress?.(++done / jobs.length);
  }));
  return failed;
}

/** Sơn màu + hoa văn theo bảng gunPaint.ts (súng bán trong cửa hàng, lựu). */
const paintAll = (root: THREE.Object3D, file: string) => { paintGun(root, GUN_PAINT[file]); patternGun(root, file, GUN_PATTERN[file]); glowGun(root, file); gunZFix(root, file); presplitBarrel(root, file); matchDualLeft(root); };
/** Dựng các mô hình phái sinh từ file vừa tải (bản sao riêng, không chia hình khối với gốc). */
function derive(f: string, g: GLTF, set: (name: string, d: GLTF) => void) {
  for (const [name, d] of Object.entries(DERIVED)) {
    if (d.from !== f) continue;
    const scene = cloneSkinned(g.scene);
    d.make(scene);
    scene.traverse((o) => { if (o.name.endsWith(f)) o.name = o.name.slice(0, -f.length) + name; });
    set(name, { ...g, scene: scene as THREE.Group });
  }
}
const weaponFiles = () => [...new Set(Object.keys(WEAPONS).map((id) => weaponFile(id as WeaponId)).filter((f) => !DERIVED[f]))];
/** Bộ tay + súng góc nhìn thứ nhất của một phe (bom dựng bằng code; súng giải trí mượn tay, xem borrowRig). */
const fpJobs = (o: Outfit): AssetJob[] => weaponFiles().filter((f) => f !== 'bom' && !isFunGun(f)).map((f): AssetJob => [`fp/${o}/${glbName(f)}.glb`, (g) => {
  prep(g.scene, false);
  if (o === 'police') policeBlue(g.scene);
  // Mesh có khung xương: hộp bao lúc đứng yên không theo hoạt ảnh → tắt cắt theo khung nhìn
  g.scene.traverse((m) => { m.frustumCulled = false; });
  tuckSleeves(g.scene);
  if (fpHandsOn() && FP_GRIPS[f]) prepFingerHands(g, f);
  fp[o].set(f, g);
  derive(f, g, (n, d) => { fp[o].set(n, d); paintAll(d.scene, n); });
  paintAll(g.scene, f);
}]);

/**
 * Mọi mô hình của sảnh: 16 nhân vật (ảnh chân dung, khung xem trước ở Cài đặt), súng (ảnh súng, Bộ sưu tập). Phần còn lại
 * của trận tải sau, ở màn hình tải trận: {@link loadMatchAssets}, {@link loadMapModel}.
 */
export async function loadLobbyAssets(onProgress?: (k: number) => void) {
  const jobs: AssetJob[] = [];
  for (const f of weaponFiles()) {
    jobs.push([`weapons/${glbName(f, true)}.glb`, (g) => { prep(g.scene); weapons.set(f, g); derive(f, g, (n, d) => { weapons.set(n, d); paintAll(d.scene, n); }); paintAll(g.scene, f); }]);
    if (f !== 'bom' && isFunGun(f)) jobs.push([`fp/guns/${f}.glb`, (g) => {   // chỉ có thân súng, tay mượn của khẩu khác (borrowRig)
      prep(g.scene, false);
      g.scene.traverse((m) => { m.frustumCulled = false; });
      paintAll(g.scene, f);
      fpGuns.set(f, g.scene);
    }]);
  }
  jobs.push(...fpJobs('police'));   // Bộ sưu tập bày súng lấy từ bộ này
  for (const f of new Set(ROSTER.map((r) => r.file))) {
    jobs.push([`characters/${roundShoulderFile(f)}.glb`, (g) => {
      prep(g.scene);
      if (SWAT.has(f)) { liftSwatDecals(g.scene); hideSwatInsignia(g.scene); }   // màu nằm sẵn trong texture rằn ri
      charFiles.set(f, g);
    }]);
  }
  jobs.push(['characters/tp_animations.glb', (g) => { tpAnims = g.animations; }]);
  await loadJobs(jobs, onProgress);
  buildRoster();
}

/** Từng nhóm mô hình của trận đang tải hoặc đã tải xong: chơi lại thì không tải lại. */
const matchLoads = new Map<string, Promise<void>>();
function loadGroup(key: string, load: () => Promise<string[]>): Promise<void> {
  let p = matchLoads.get(key);
  if (!p) {
    p = load().then((failed) => { if (failed.length) throw new Error(`Không tải được ${failed.length} file`); });
    p.catch(() => matchLoads.delete(key));   // lần sau thử lại
    matchLoads.set(key, p);
  }
  return p;
}
/** Tay phe khủng bố góc nhìn thứ nhất (chế độ nào cũng cần). Thiếu file thì báo lỗi, gọi lại thì tải lại. */
export const loadMatchAssets = (onProgress?: (k: number) => void) => loadGroup('fp', () => loadJobs(fpJobs('thief'), onProgress)).then(() => onProgress?.(1));
let heavyRest: () => Promise<void> = () => new Promise((r) => setTimeout(r, 0));
/** Cách nghỉ giữa các việc nặng lúc tải mô hình. Ở sảnh: chờ người chơi ngơi tay (matchLoad.ts); bỏ trống: chỉ nhường một nhịp. */
export const setHeavyRest = (f?: () => Promise<void>) => { heavyRest = f ?? (() => new Promise((r) => setTimeout(r, 0))); };
/** Quái vật và Chiến Giáp của Đại Dịch (ảnh bề mặt giảm nửa cỡ ở mức Thấp). */
export const loadCreatures = (onProgress?: (k: number) => void) => loadGroup('quai', async () => {
  const base = new URL('../assets/', location.href).href, loader = new GLTFLoader(), failed: string[] = [];
  let done = 0, line = Promise.resolve();
  const turn = () => (line = line.then(() => heavyRest()));   // mỗi lúc một phần, không dồn cục
  await Promise.all(FORMS.map(async (f) => {
    try { await loadCreature(f, base, loader, turn); } catch (e) { console.warn('Không tải được mô hình', f, e); failed.push(f); }
    onProgress?.(++done / FORMS.length);
  }));
  return failed;
}).then(() => onProgress?.(1));

/** Tải toàn bộ mô hình một lần: chỉ công cụ trong scripts/ dùng. Game tải sảnh trước, trận nào tải trận đó. */
export async function loadAssets(onProgress?: (done: number, total: number) => void, mapId: MapId = 'hue') {
  let done = 0;
  const step = () => onProgress?.(++done, 4);
  const soft = (p: Promise<void>) => p.catch((e) => console.warn(e)).then(step);
  await Promise.all([loadLobbyAssets().then(step), soft(loadMatchAssets()), soft(loadCreatures()), soft(loadMapModel(mapId))]);
}
