import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { HAND, POSES, buildHand, hideBlockHands, setPose, type HandPose, type Side } from './fpHand';
import type { HandGrip } from './fpGrips';
import { gripFrame } from './fpHandRig';
import { TUBE_HOLD } from './muffleSwap';
import { TP_SEAT, measureRear, seatOffset, type GunRear, type Torso } from './tpSeat';

/**
 * Bàn tay 5 ngón cho nhân vật góc nhìn thứ ba (bot, người chơi khác, nhân vật ở sảnh).
 *
 * 1. Hình khối: dùng chung bàn tay của góc nhìn thứ nhất (fpHand.ts: lòng, gò cái, 3 đốt mỗi ngón). Mỗi kiểu cầm là một
 *    tư thế ngón tĩnh, "nướng" thành MỘT hình khối gộp (cache theo tay / tư thế / màu, dùng chung mọi nhân vật), gắn vào
 *    xương Hand_R / Hand_L. Khối tay cũ trong mesh (đỉnh gắn Hand_*) được dồn về một điểm lúc chạy — không sửa .glb.
 * 2. Cầm súng như góc nhìn thứ nhất: sau AnimationMixer, IK hai đoạn (giải tích) kéo cổ tay phải vào báng súng (khung cầm
 *    gripFrame của FP: lòng áp mặt phải báng, khớp ngón trỏ ngay trước báng, ngón trỏ vào vòng cò) và cổ tay trái vào ốp
 *    lót tay (lòng ngửa đỡ dưới ốp, ngón vòng lên mặt kia, ngón cái mặt gần) hoặc ôm tay phải (súng lục hai tay).
 *    Chỗ cầm đo một lần từ hình khối súng TP (cache theo khẩu). Chỉ chạy khi nhân vật vừa được vẽ và cách máy quay < IK_FAR.
 *
 * Hệ xương tay TP (tư thế gắn): ngón duỗi −Y, ngón cái +Z, lòng tay phải +X. Hệ bàn tay FP: ngón −Y, cái +X, lòng −Z
 * → mesh tay xoay quanh Y (phải −90°, trái +90°).
 */

/** Bật bàn tay 5 ngón TP; tắt để so: localStorage 'diem-nong-tp-hands' = 'off'. */
export const tpHandsOn = () => { try { return globalThis.localStorage?.getItem('diem-nong-tp-hands') !== 'off'; } catch { return true; } };

/** Màu găng / da TP sáng hơn khối tay cũ (găng đen của đặc nhiệm chìm trong bóng, không đọc được ngón). */
export const TP_HAND_LOOK = { bright: 1.5, roughness: 0.85, floor: 0x8a8680, floorMix: 0.75 };
/** IK: xa hơn `far` (m) thì để tay theo clip, mờ dần trong `fade` m cuối (không giật ở ngưỡng); tốc độ trộn vào / ra (1/s). */
/**
 * `hold` (s): còn coi là "vừa thấy" bao lâu sau lần vẽ cuối — tay ra mép khung / bị che một khung không làm IK tắt-bật
 * (trước đây: tay ra khỏi khung → IK tắt → tay theo clip quay vào khung → IK bật → lại ra: tay nhấp nháy, đổi dáng).
 * `lodHys`: độ trễ LOD (phần khoảng cách) để không đổi qua lại tay 5 ngón / khối găng quanh ngưỡng `lod`.
 */
export const TP_IK = { far: 30, fade: 6, rate: 10, lod: 40, hold: 0.4, lodHys: 0.1 };
/** Ống nhòm: góc nhìn hẹp hơn `below` độ thì khoảng cách tính theo cỡ hình trên màn (so với góc nhìn thường `base` độ). */
const SCOPED = { below: 55, base: 74 };
/**
 * Khoảng cách nhìn thấy (m): ngắm ống nhòm thì nhân vật ở xa vẫn hiện to, nên tay phải bám súng như đứng gần
 * (2026-12-29: súng dài được dời ra trước theo TP_FIT, không bám thì bàn tay lệch khỏi báng tới 11,5 cm).
 */
export const seenDistance = (dist: number, fov: number) => fov < SCOPED.below ? dist * Math.tan(fov * Math.PI / 360) / Math.tan(SCOPED.base * Math.PI / 360) : dist;
/**
 * Tay trái đỡ ốp súng dài: xoay hàng khớp ngón về phía trước `yaw` (rad), đẩy lòng ra mặt gần `out` (m),
 * lùi dọc nòng tối đa `slideMax` (m) khi với không tới chỗ cầm của file súng (vai → cổ tay ≤ reach·`reachK`), nhưng không lùi
 * quá trước hộp tiếp đạn `magGap` (m). Vẫn thiếu thì kéo cả khẩu lùi về người dọc trục súng, tối đa `pullMax` (m) — báng nằm
 * dưới nách (tpSeat.ts) nên lùi thêm vẫn không đâm vào thân.
 * `pumpLift` (m): súng săn bơm — nâng tay trái ôm hẳn ống bơm (đáy ống bơm thấp hơn chỗ cầm). `roll`: nghiêng lòng tay về mặt gần súng để nhìn ngang vẫn thấy ngón cái và gốc ngón.
 */
export const TP_LEFT = { pullMax: 0.14, noNode: 0.5, yaw: 0.55, roll: 0.7, out: 0.006, slideMax: 0.3, reachK: 0.97, magGap: 0.07, pumpLift: 0.018 };
/** Tay xa (> TP_IK.lod m): một khối "găng" (rộng, dài, dày m) cùng màu, không đổ bóng — vẫn thấy tay ở tầm bắn tỉa. */
export const TP_MITTEN = { w: 0.08, l: 0.13, t: 0.04 };
/** Súng lục hai tay: tay trái ôm ngoài tay phải — lệch ra (m), hạ xuống (m), ra trước (m) trong hệ súng. */
export const TP_PISTOL_L = { out: 0.016, down: 0.03, fwd: 0.012 };

/** Tay phải trên báng: ngón trỏ vào vòng cò (gập vừa), ba ngón dưới quấn quanh báng, ngón cái vòng mặt kia. */
const TRIGGER: HandPose = { t: [0.55, 0.9, 0.2, 0.35, 0.45], f: [[0.02, 0.75, 0.9, 0.35], [0, 1.4, 1.45, 0.7], [-0.02, 1.45, 1.45, 0.7], [-0.05, 1.5, 1.45, 0.7]] };
/** Tay trái ngửa đỡ ốp: bốn ngón vòng lên mặt xa, ngón cái dọc mặt gần. */
const CRADLE: HandPose = { t: [0.25, 0.9, 0.35, 0.2, 0.25], f: [[0.04, 0.9, 1.0, 0.45], [0.0, 0.95, 1.05, 0.5], [-0.03, 1.0, 1.05, 0.5], [-0.07, 1.05, 1.05, 0.5]] };
/** Tay trái súng lục: ôm ngoài các ngón tay phải. */
const WRAP: HandPose = { t: [0.45, 0.9, 0.3, 0.3, 0.35], f: [[0.0, 1.25, 1.2, 0.6], [0, 1.3, 1.25, 0.6], [-0.02, 1.35, 1.25, 0.6], [-0.05, 1.4, 1.25, 0.6]] };
/** Tư thế ngón theo kiểu cầm (tên hậu tố hoạt ảnh trong glbCharacter): [tay phải, tay trái]. */
export const HOLD_POSES: Record<string, [HandPose, HandPose]> = {
  Rifle: [TRIGGER, CRADLE], SMG: [TRIGGER, CRADLE], Shotgun: [TRIGGER, CRADLE], Sniper: [TRIGGER, CRADLE], MG: [TRIGGER, CRADLE],
  Bandage: [POSES.grab, { t: [0.55, 0.8, 0.35, 0.35, 0.4], f: [[0.02, 0.95, 1.05, 0.6], [0, 1.0, 1.1, 0.6], [-0.02, 1.0, 1.1, 0.6], [-0.05, 1.0, 1.1, 0.6]] }],   // tự băng bó: cầm cuộn băng, tay kia nắm hờ
  Muffle: [TRIGGER, TUBE_HOLD],   // tháo / lắp ống giảm thanh: tay trái ôm ống
  Pistol: [TRIGGER, WRAP], Dual: [TRIGGER, TRIGGER], Knife: [POSES.fist, POSES.relaxed], Grenade: [POSES.grab, POSES.relaxed],
};
const DEAD: [HandPose, HandPose] = [POSES.relaxed, POSES.relaxed];
/** Kiểu cầm có tay trái đỡ ốp / ôm báng. */
const LONG = new Set(['Rifle', 'SMG', 'Shotgun', 'Sniper', 'MG']);

/** Vật liệu chung cho mọi bàn tay (màu theo đỉnh). */
let sharedMat: THREE.MeshStandardMaterial | null = null;
const handMat = () => (sharedMat ??= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: TP_HAND_LOOK.roughness, metalness: 0 }));

const geoCache = new Map<string, THREE.BufferGeometry>();
const _inv = new THREE.Matrix4(), _m = new THREE.Matrix4();
/** Hình khối gộp của một bàn tay ở một tư thế (trong hệ gốc bàn tay FP), dùng chung. */
function bakedHand(side: Side, poseKey: string, pose: HandPose, color: THREE.Color, pad: THREE.Color | null): THREE.BufferGeometry {
  const key = `${side}|${poseKey}|${color.getHexString()}|${pad?.getHexString() ?? '-'}`;
  let g = geoCache.get(key);
  if (g) return g;
  const h = buildHand(side, handMat(), color, pad);
  setPose(h, pose);
  h.root.updateMatrixWorld(true);
  _inv.copy(h.root.matrixWorld).invert();
  const parts: THREE.BufferGeometry[] = [];
  h.root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    parts.push(m.geometry.clone().applyMatrix4(_m.multiplyMatrices(_inv, m.matrixWorld)));
    m.geometry.dispose();
  });
  g = mergeGeometries(parts) ?? new THREE.BufferGeometry();
  for (const p of parts) p.dispose();
  g.computeBoundingSphere();
  geoCache.set(key, g);
  return g;
}

const mittens = new Map<string, THREE.BufferGeometry>();
/** Khối găng tầm xa (hệ bàn tay FP: ngón −Y, lòng −Z), dùng chung theo màu. */
function mittenGeo(color: THREE.Color): THREE.BufferGeometry {
  const key = color.getHexString();
  let g = mittens.get(key);
  if (!g) {
    g = new THREE.BoxGeometry(TP_MITTEN.w, TP_MITTEN.l, TP_MITTEN.t).translate(0, -TP_MITTEN.l / 2, -0.005);
    const n = g.getAttribute('position').count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { col[i * 3] = color.r; col[i * 3 + 1] = color.g; col[i * 3 + 2] = color.b; }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    mittens.set(key, g);
  }
  return g;
}

/** Màu găng / da đọc từ khối tay cũ, nhớ theo hình khối (chỉ lần dồn đỉnh đầu tiên đọc được). */
interface HandInfo { color: THREE.Color; pad: THREE.Color | null }
function handInfoOf(mesh: THREE.SkinnedMesh): HandInfo | null {
  const ud = mesh.geometry.userData as { tpHandInfo?: HandInfo | null };
  if (ud.tpHandInfo === undefined) {
    const i = hideBlockHands(mesh);
    // Sáng hơn 1,5 lần; màu quá tối (găng đen) trộn về xám găng chiến thuật để ngón còn đọc được trong bóng
    const floor = new THREE.Color(TP_HAND_LOOK.floor);
    const lift = (c: THREE.Color) => {
      const o = c.clone().multiplyScalar(TP_HAND_LOOK.bright);
      const lum = (x: THREE.Color) => 0.2126 * x.r + 0.7152 * x.g + 0.0722 * x.b;
      return lum(o) < lum(floor) ? o.lerp(floor, TP_HAND_LOOK.floorMix) : o;
    };
    ud.tpHandInfo = i && { color: lift(i.color), pad: i.pad && lift(i.pad) };
  }
  return ud.tpHandInfo;
}

/** Chỗ cầm của một khẩu TP (hệ gốc súng): báng cho tay phải, điểm đỡ ốp / ôm báng cho tay trái. */
interface TpGrip { right: THREE.Matrix4; left: THREE.Matrix4 | null; minZ: number }
const gripCache = new Map<string, TpGrip | null>();
const _ray = new THREE.Raycaster(); _ray.layers.enableAll();   // mảnh súng đã gộp nằm ở lớp khác (shadeMerge.ts) nhưng tay vẫn phải chạm vào
const BONE_FROM_MESH: Record<Side, THREE.Matrix4> = {
  R: new THREE.Matrix4().makeRotationY(-Math.PI / 2).invert(),
  L: new THREE.Matrix4().makeRotationY(Math.PI / 2).invert(),
};

const MESH_IN_BONE: Record<Side, THREE.Matrix4> = { R: new THREE.Matrix4().makeRotationY(-Math.PI / 2), L: new THREE.Matrix4().makeRotationY(Math.PI / 2) };

/**
 * Đo báng súng từ hình khối (gốc súng ≈ ngay trên báng / vòng cò, mũi súng +Z, lên +Y): lấy các đỉnh dưới gốc, sau
 * hộp tiếp đạn → mép trên / dưới và tâm trước–sau của báng, bề ngang. Không có báng (dao, lựu) → null.
 */
export function measureGrip(gun: THREE.Object3D, hold: string): TpGrip | null {
  // Cập nhật cả xương cha: getWorldPosition bên dưới tự cập nhật cha, nên cha còn cũ thì `inv` lệch với điểm đo → chỗ cầm sai
  // bị nhớ mãi cho khẩu đó (người dùng 2026-12-24: tay trái giơ ra ngoài, không đỡ M4A1-S)
  gun.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3();
  const pts: THREE.Vector3[] = [];
  gun.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || /mag(?!7)/i.test(mesh.name) || /Magazine|LeftGun/.test(mesh.parent?.name ?? '')) return;
    if (o.name === 'LeftGun' || o.parent?.name === 'LeftGun') return;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const p = mesh.geometry.getAttribute('position');
    for (let i = 0; i < p.count; i++) pts.push(v.fromBufferAttribute(p, i).applyMatrix4(m).clone());
  });
  const grip = pts.filter((p) => p.y < -0.025 && p.z < 0.02 && p.z > -0.16);
  if (grip.length < 4) return null;
  let minY = 0, halfW = 0;
  for (const p of grip) { minY = Math.min(minY, p.y); halfW = Math.max(halfW, Math.abs(p.x)); }
  const band = (y0: number, y1: number) => {
    const s = grip.filter((p) => p.y <= y0 && p.y >= y1);
    if (!s.length) return null;
    let a = Infinity, b = -Infinity;
    for (const p of s) { a = Math.min(a, p.z); b = Math.max(b, p.z); }
    return { mid: (a + b) / 2, half: (b - a) / 2 };
  };
  const len = -minY;
  const up = band(-0.02, -0.02 - len * 0.45) ?? { mid: -0.03, half: 0.018 };
  const lo = band(minY + len * 0.4, minY) ?? up;
  const r: HandGrip = {
    top: [0, -0.012, up.mid], bottom: [0, minY, lo.mid], halfW: Math.min(0.02, Math.max(0.01, halfW)),
    front: Math.min(0.025, Math.max(0.012, up.half)), trigger: [0, 0, 0.03], index: 0.006,
  };
  const right = gripFrame(r, 'R');
  let left: THREE.Matrix4 | null = null;
  const lg = gun.getObjectByName('LeftHandGrip');
  if (hold === 'Pistol') {
    left = gripFrame(r, 'L').premultiply(new THREE.Matrix4().makeTranslation(TP_PISTOL_L.out, -TP_PISTOL_L.down, TP_PISTOL_L.fwd));
  } else if (LONG.has(hold)) {
    // Không có điểm LeftHandGrip (mp9, mac10…): đỡ dưới thân súng ở TP_LEFT.noNode phần đường từ báng tới đầu nòng
    const mz = gun.getObjectByName('Muzzle');
    const at = lg ? lg.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv)
      : new THREE.Vector3(0, 0, (mz ? mz.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).z : 0.25) * TP_LEFT.noNode);
    // Mặt dưới ốp tại chỗ cầm
    // Hình khối thấp đa giác: đỉnh chỉ ở góc hộp → bắn tia (từ dưới lên, từ trái vào) tìm mặt dưới / mặt gần của ốp
    const hit = (o: THREE.Vector3, d: THREE.Vector3) => {
      _ray.set(o.applyMatrix4(gun.matrixWorld), d.transformDirection(gun.matrixWorld));
      const h = _ray.intersectObject(gun, true).find((x) => x.object.visible !== false);
      return h ? h.point.applyMatrix4(inv) : null;
    };
    const bottom = hit(new THREE.Vector3(0, -0.4, at.z), new THREE.Vector3(0, 1, 0))?.y ?? at.y - 0.02;
    const near = hit(new THREE.Vector3(0.4, (bottom + at.y) / 2, at.z), new THREE.Vector3(-1, 0, 0))?.x ?? 0.02;
    // Bàn tay trái ngửa: lòng (−Z_fp) lên +Y súng, ngón (−Y_fp) ngang sang −X rồi xoay về trước, ngón cái (−X_fp) dọc nòng
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, -1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0));
    basis.premultiply(new THREE.Matrix4().makeRotationZ(TP_LEFT.roll)).premultiply(new THREE.Matrix4().makeRotationY(TP_LEFT.yaw));
    const palm = new THREE.Vector3(0, (HAND.knuckleY[1] + 0.016) / 2, -HAND.palmT / 2).applyMatrix4(basis);
    // Lòng tay nghiêng `roll` về mặt gần: điểm tựa dời từ giữa mặt dưới ra góc dưới-gần của ốp
    const sn = Math.sin(TP_LEFT.roll), cs = Math.cos(TP_LEFT.roll), mid = (bottom + at.y) / 2;
    const target = new THREE.Vector3(near * 0.5 * (1 + sn) + TP_LEFT.out, bottom * cs + mid * (1 - cs) + (hold === 'Shotgun' ? TP_LEFT.pumpLift : 0), at.z);
    left = basis.setPosition(target.sub(palm));
  }
  const mw = gun.getObjectByName('MagWell');
  const minZ = mw ? mw.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv).z + TP_LEFT.magGap : 0.12;
  return { right, left, minZ };
}

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3(), _p = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _qa = new THREE.Quaternion();
const _md = new THREE.Matrix4(), _s = new THREE.Vector3();
const _dir0 = new THREE.Vector3(), _dir1 = new THREE.Vector3();
const _tg = new THREE.Vector3(), _rot = new THREE.Quaternion(), _el = new THREE.Vector3(), _end = new THREE.Vector3(), _pole = new THREE.Vector3();
const _twh = new THREE.Quaternion(), _yAxis = new THREE.Vector3(0, 1, 0);
/** Phần độ vặn cổ tay chuyển sang cẳng tay (0 = cổ tay chịu hết). */
export const TP_TWIST = 0.5;
const _off = new THREE.Vector3(), _offW = new THREE.Vector3(), _axis = new THREE.Vector3();
const ELBOW_REST: Record<Side, readonly [number, number, number]> = { R: [-0.6, -1, -0.3], L: [0.6, -1, -0.3] };
/** Phần sau tay cầm của từng khẩu (đo một lần). */
const rearCache = new Map<string, GunRear>();
const _u0 = new THREE.Quaternion(), _l0 = new THREE.Quaternion(), _h0 = new THREE.Quaternion(), _lq = new THREE.Quaternion();

// Hỏi chỗ / hướng thế giới bằng getWorldPosition, getWorldQuaternion thì mỗi lần hỏi three tính lại cả chuỗi xương cha (~10 nút), mỗi
// tay hỏi chục lần. Ở đây tính chuỗi đó một lần (TpHands.fresh) rồi đọc thẳng ma trận; xương nào vừa xoay thì `redo` riêng nó.
const _dp = new THREE.Vector3(), _ds = new THREE.Vector3();
const posOf = (o: THREE.Object3D, out: THREE.Vector3) => out.setFromMatrixPosition(o.matrixWorld);
const rotOf = (o: THREE.Object3D, out: THREE.Quaternion) => { o.matrixWorld.decompose(_dp, out, _ds); return out; };
const redo = (o: THREE.Object3D) => o.updateWorldMatrix(false, false);
/** Tính lại các nút từ ngay dưới `from` (đã đúng) xuống tới `o`. */
function redoDown(o: THREE.Object3D, from: THREE.Object3D | null) {
  if (o === from) return;
  if (o.parent) redoDown(o.parent, from);
  redo(o);
}

/** Xoay xương `bone` (theo hệ thế giới) để hướng từ `from` tới `cur` thành hướng tới `to`. Ma trận của `bone` và cha nó phải đang đúng. */
function swing(bone: THREE.Object3D, from: THREE.Vector3, cur: THREE.Vector3, to: THREE.Vector3) {
  _dir0.subVectors(cur, from).normalize();
  _dir1.subVectors(to, from).normalize();
  _q.setFromUnitVectors(_dir0, _dir1);
  rotOf(bone, _qa).premultiply(_q);
  bone.quaternion.copy(rotOf(bone.parent!, _q2).invert().multiply(_qa));
}

interface Arm { side: Side; upper: THREE.Object3D; lower: THREE.Object3D; hand: THREE.Object3D; base: THREE.Quaternion[]; w: number; twist: number }

/** Bàn tay 5 ngón + IK cầm súng của một nhân vật TP. */
export class TpHands {
  private meshes: { side: Side; mesh: THREE.Mesh; outline: THREE.Mesh | null }[] = [];
  /** Nhóm gần / xa của từng tay: renderer tự bật lại lưới con mỗi khung, nên muốn ẩn tay phải ẩn cả nhóm. */
  private lods: THREE.LOD[] = [];
  private info: HandInfo | null = null;
  private poseKey = '';
  private arms: Arm[] = [];
  private touched = false;
  /** Khoảng cách tới máy quay ở lần vẽ gần nhất; -1 = khung trước không được vẽ. */
  private seenDist = -1;
  /** Thời gian (s) từ lần vẽ gần nhất; trọng số IK theo tầm xa đã làm mượt. */
  private seenAge = Infinity;
  private fade = 0;
  /** Khẩu đang được dời khỏi chỗ gắn của clip, chỗ gắn gốc, và tay phải có đang kẹp báng không. */
  private seated: { gun: THREE.Object3D; base: THREE.Vector3 } | null = null;
  private clamp = false;

  /**
   * `outline`: tạo vỏ viền đỏ cho hình khối tay (glbCharacter truyền vào; trả null = không viền).
   * `torso`: cỡ thân để đặt súng sát người (khủng bố không mặc giáp nên nhỏ hơn).
   * Gọi trước khi glbCharacter tạo vỏ viền thân (vỏ thân dùng chung hình khối đã dồn đỉnh tay).
   */
  constructor(scene: THREE.Object3D, private outline?: (g: THREE.BufferGeometry) => THREE.Mesh | null, private torso: Torso = TP_SEAT.torso.police) {
    const skinned: THREE.SkinnedMesh[] = [];
    scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (m.isSkinnedMesh) skinned.push(m); });
    for (const m of skinned) {
      if (!m.skeleton.bones.some((b) => /^Hand_[LR]$/.test(b.name))) continue;
      const i = handInfoOf(m);
      if (i && !this.info) this.info = i;
    }
    if (!this.info) return;
    for (const side of ['R', 'L'] as Side[]) {
      const hand = scene.getObjectByName('Hand_' + side);
      const lower = scene.getObjectByName('LowerArm_' + side), upper = scene.getObjectByName('UpperArm_' + side);
      if (!hand) continue;
      const mesh = new THREE.Mesh(undefined, handMat());
      mesh.name = 'tp_hand_' + side;
      mesh.rotation.y = side === 'R' ? -Math.PI / 2 : Math.PI / 2;
      // Không đổ bóng (đo 2026-12-24: hai tay × 15 nhân vật thêm ~2 ms vẽ, phần lớn ở lượt bóng)
      mesh.castShadow = false; mesh.receiveShadow = true;
      // Đánh dấu "vừa được vẽ" + khoảng cách máy quay (để chỉ giải IK cho nhân vật trong tầm nhìn, ở gần)
      mesh.onBeforeRender = (_r, _s2, cam) => {
        if ((cam as THREE.Camera & { isOrthographicCamera?: boolean }).isOrthographicCamera) return;   // lượt bóng
        const d = hand.getWorldPosition(_p).distanceTo(cam.getWorldPosition(_t)), fov = (cam as THREE.PerspectiveCamera).fov;
        this.seenDist = fov ? seenDistance(d, fov) : d;
        this.seenAge = 0;
      };
      // Xa hơn TP_IK.lod (m): không vẽ tay (tay chỉ còn vài điểm ảnh) — LOD do renderer tự cập nhật theo máy quay
      const lod = new THREE.LOD();
      lod.addLevel(mesh, 0);
      const far = new THREE.Mesh(mittenGeo(this.info.color), handMat());
      far.rotation.y = mesh.rotation.y;
      far.castShadow = false;
      far.onBeforeRender = mesh.onBeforeRender;   // xa hơn `lod` chỉ còn khối này được vẽ: ngắm ống nhòm vẫn phải biết đang bị nhìn
      lod.addLevel(far, TP_IK.lod, TP_IK.lodHys);
      hand.add(lod);
      this.lods.push(lod);
      this.meshes.push({ side, mesh, outline: null });
      if (upper && lower) this.arms.push({ side, upper, lower, hand, base: [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()], w: 0, twist: NaN });
    }
    this.setHold('Rifle', true);
  }

  /** Viền đỏ của tay theo viền thân. */
  setOutline(on: boolean) { for (const m of this.meshes) if (m.outline) m.outline.visible = on; }

  /** Hiện / ẩn hai bàn tay người (Đại Dịch: quái vật và Hero có tay riêng). */
  setVisible(on: boolean) { for (const l of this.lods) l.visible = on; }

  /** Đổi tư thế ngón theo kiểu cầm (chỉ đổi hình khối khi kiểu cầm đổi; hình khối lấy từ cache chung). */
  setHold(hold: string, alive: boolean) {
    if (!this.info) return;
    const key = alive ? (HOLD_POSES[hold] ? hold : 'Rifle') : 'Dead';
    if (key === this.poseKey) return;
    this.poseKey = key;
    const poses = alive ? HOLD_POSES[key] : DEAD;
    for (const h of this.meshes) {
      this.wear(h, bakedHand(h.side, key, poses[h.side === 'R' ? 0 : 1], this.info.color, this.info.pad));
    }
  }

  /** Trả súng về chỗ gắn của clip (chết, đổi súng, tay thôi bám súng). */
  unseat() {
    if (this.seated) this.seated.gun.position.copy(this.seated.base);
    this.seated = null;
    this.clamp = false;
  }

  /**
   * Dời súng dài cho báng kẹp giữa sườn và tay phải (tpSeat.ts), trộn theo `w`. Gọi khi ma trận xương đã cập nhật và súng đang
   * ở chỗ gắn gốc. `_offW` = độ dời trong hệ thế giới (tay trái lúc nạp đạn đi theo cùng độ dời).
   */
  private seat(gun: THREE.Object3D, gunKey: string, g: TpGrip | null, w: number) {
    _offW.set(0, 0, 0);
    const armR = this.arms.find((a) => a.side === 'R'), armL = this.arms.find((a) => a.side === 'L'), chest = armR?.upper.parent;
    if (!chest || w < 0.01) return;
    let rear = rearCache.get(gunKey);
    if (!rear) rearCache.set(gunKey, rear = measureRear(gun));
    this.seated = { gun, base: gun.position.clone() };
    this.clamp = -rear.z > TP_SEAT.shortRear;
    seatOffset(_md.copy(chest.matrixWorld).invert().multiply(gun.matrixWorld), rear, _off, this.torso);
    _axis.set(0, 0, 1).transformDirection(gun.matrixWorld);
    if (armL && g?.left && this.clamp) {
      // Tay trái với không tới chỗ cầm: lùi trên ốp trước, còn thiếu thì kéo súng về phía người (súng tì ngực thì không kéo: đuôi súng sẽ lún vào áo)
      const S = posOf(armL.upper, _a), l = S.distanceTo(posOf(armL.lower, _b)) + _b.distanceTo(posOf(armL.hand, _c));
      _tg.setFromMatrixPosition(g.left);
      const room = Math.min(TP_LEFT.slideMax, Math.max(0, _tg.z - g.minZ)) * TP_SEAT.slideFirst;
      _tg.add(_off).applyMatrix4(gun.matrixWorld).sub(S);
      const b = _tg.dot(_axis), q = _tg.lengthSq() - (l * TP_LEFT.reachK) ** 2, D = b * b - q;
      if (q > 0) _off.z -= Math.min(TP_LEFT.pullMax, Math.max(0, (D > 0 ? b - Math.sqrt(D) : b) - room));
    }
    _off.multiplyScalar(w);
    _offW.setFromMatrixPosition(gun.matrixWorld).negate();
    gun.position.add(_p.copy(_off).applyQuaternion(gun.quaternion));
    redo(gun);
    _offW.add(_p.setFromMatrixPosition(gun.matrixWorld));
  }

  /** Trả xương tay về tư thế clip (gọi ngay trước mixer.update — mixer không ghi lại rãnh đứng yên). */
  restore() {
    if (!this.touched) return;
    for (const a of this.arms) { a.upper.quaternion.copy(a.base[0]); a.lower.quaternion.copy(a.base[1]); a.hand.quaternion.copy(a.base[2]); }
    this.touched = false;
  }

  /** Tính lại ma trận của tay `a` và mọi xương cha của nó; `up`: xương cha vừa tính ở tay trước thì thôi. Trả về xương cha. */
  private fresh(a: Arm, up: THREE.Object3D | null = null): THREE.Object3D | null {
    const p = a.upper.parent;
    if (p !== up) p?.updateWorldMatrix(true, false);
    redo(a.upper); redo(a.lower); redo(a.hand);
    return p;
  }

  /**
   * IK cầm súng (gọi sau mixer.update và các chỉnh thân). `gun`: gốc súng đang hiện; `leftGun`: khẩu tay trái (súng đôi).
   * wantR / wantL: tay có nên bám súng không (trộn mượt theo TP_IK.rate).
   */
  solve(gun: THREE.Object3D | null, leftGun: THREE.Object3D | null, gunKey: string, hold: string, wantR: boolean, wantL: boolean, dt: number) {
    const k = Math.min(1, dt * TP_IK.rate);
    for (const a of this.arms) a.w += ((a.side === 'R' ? wantR : wantL) ? 1 - a.w : -a.w) * k;
    this.seenAge += dt;
    const want = this.seenAge > TP_IK.hold || this.seenDist < 0 ? 0 : Math.min(1, Math.max(0, (TP_IK.far - this.seenDist) / TP_IK.fade));
    this.fade += (want - this.fade) * k;
    if (this.fade < 0.01) this.fade = 0;
    const fade = this.fade;
    this.unseat();
    if (!gun || fade <= 0 || this.arms.every((a) => a.w < 0.01)) return;
    let g = gripCache.get(gunKey);
    if (g === undefined) { g = measureGrip(gun, hold); gripCache.set(gunKey, g); }
    const long = !leftGun && LONG.has(hold);
    if (!g && !long) return;
    let lg: TpGrip | null = null;
    if (leftGun) {
      const lk = gunKey + ':L';
      lg = gripCache.get(lk) ?? null;
      if (!gripCache.has(lk)) { lg = measureGrip(leftGun, 'Pistol'); gripCache.set(lk, lg); }
    }
    let chest: THREE.Object3D | null = null;
    for (const a of this.arms) chest = this.fresh(a, chest);
    redoDown(gun, chest);
    if (leftGun) redoDown(leftGun, chest);
    if (long) this.seat(gun, gunKey, g, fade * (this.arms.find((a) => a.side === 'R')?.w ?? 0));
    for (const a of this.arms) {
      const w = a.w * fade;
      // Nạp đạn (tay trái), khẩu không đo được chỗ cầm (hai tay): tay theo clip, cộng độ dời của súng để vẫn chạm đúng chỗ
      if (long && (!g || (a.side === 'L' && a.w < 0.99)) && _offW.lengthSq() > 1e-5) {
        this.reach(a, fade, posOf(a.hand, _tg).add(_offW), rotOf(a.hand, _rot), null, 0);
      }
      if (w < 0.01 || !g) continue;
      let frame: THREE.Matrix4 | null, on = gun;
      if (a.side === 'R') frame = g.right;
      else if (leftGun && lg) { on = leftGun; frame = mirrorGrip(lg.right); }
      else frame = g.left;
      if (!frame) continue;
      // Khung xương tay mong muốn (thế giới) = súng · khung cầm (hệ bàn tay FP) · (mesh trong xương)⁻¹
      _md.multiplyMatrices(on.matrixWorld, frame).multiply(BONE_FROM_MESH[a.side]);
      _md.decompose(_tg, _rot, _s);
      this.reach(a, w, _tg, _rot, a.side === 'L' && !leftGun && hold !== 'Pistol' ? on : null, g.minZ);
    }
  }

  /**
   * Đưa cổ tay `side` tới `target` (thế giới), giữ hướng bàn tay của clip — dùng khi đặt / gỡ bom (tay trên quả bom).
   * Gọi sau mixer.update; restore() trả về clip ở khung sau. w 0..1: trộn với tư thế clip.
   */
  reachWorld(side: Side, target: THREE.Vector3, w: number) {
    const a = this.arms.find((x) => x.side === side);
    if (!a || w < 0.01) return;
    this.fresh(a);
    this.reach(a, w, _tg.copy(target), rotOf(a.hand, _rot), null, 0);
  }

  /** Như reachWorld nhưng đặt cả hướng bàn tay: `rot` là hướng (thế giới) theo hệ bàn tay fpHand.ts (ngón −Y, lòng −Z). Trả về khoảng với hụt (m). */
  reachPose(side: Side, target: THREE.Vector3, rot: THREE.Quaternion, w: number): number {
    const a = this.arms.find((x) => x.side === side);
    if (!a || w < 0.01) return 0;
    this.fresh(a);
    const far = posOf(a.upper, _a).distanceTo(target) - a.lower.position.length() - a.hand.position.length();
    this.reach(a, w, _tg.copy(target), _rot.copy(rot).multiply(_twh.setFromAxisAngle(_yAxis, side === 'R' ? Math.PI / 2 : -Math.PI / 2)), null, 0);
    return Math.max(0, far);
  }

  /** Khung bàn tay `side` lúc này (thế giới) theo hệ bàn tay fpHand.ts, để gắn dụng cụ vào tay. */
  handWorld(side: Side, out: THREE.Matrix4): THREE.Matrix4 | null {
    const a = this.arms.find((x) => x.side === side);
    return a ? out.copy(a.hand.matrixWorld).multiply(MESH_IN_BONE[side]) : null;
  }

  /** Đổi dáng ngón của riêng một tay (đặt / gỡ bom); setHold ở khung sau trả về dáng theo kiểu cầm. */
  setFingers(side: Side, key: string, pose: HandPose) {
    const h = this.meshes.find((m) => m.side === side);
    if (!h || !this.info) return;
    this.poseKey = '';
    this.wear(h, bakedHand(side, key, pose, this.info.color, this.info.pad));
  }
  private wear(h: { mesh: THREE.Mesh; outline: THREE.Mesh | null }, g: THREE.BufferGeometry) {
    if (h.mesh.geometry === g) return;
    h.mesh.geometry = g;
    if (!this.outline) return;
    const was = h.outline?.visible ?? false;
    h.outline?.removeFromParent();
    h.outline = this.outline(g);
    if (h.outline) { h.outline.visible = was; h.mesh.add(h.outline); }
  }

  /** `target`, `rot` bị dùng làm nháp. Ma trận của cả cánh tay phải đang đúng; xong thì vẫn đúng. */
  private reach(a: Arm, w: number, target: THREE.Vector3, rot: THREE.Quaternion, slideAlong: THREE.Object3D | null, minZ: number) {
    if (!this.touched) {
      for (const x of this.arms) { x.base[0].copy(x.upper.quaternion); x.base[1].copy(x.lower.quaternion); x.base[2].copy(x.hand.quaternion); }
      this.touched = true;
    }
    const S = posOf(a.upper, _a), E = posOf(a.lower, _b), W = posOf(a.hand, _c);
    const l1 = S.distanceTo(E), l2 = E.distanceTo(W), reach = (l1 + l2) * TP_LEFT.reachK;
    // Tay trái với không tới chỗ cầm: lùi dọc nòng (về phía người) cho tới khi với tới
    if (slideAlong && target.distanceTo(S) > reach) {
      _dir0.set(0, 0, -1).transformDirection(slideAlong.matrixWorld);
      // Giới hạn lùi: không qua trước hộp tiếp đạn (chỗ cầm phải còn trên ốp lót tay)
      _p.copy(target).applyMatrix4(_inv.copy(slideAlong.matrixWorld).invert());
      const room = Math.min(TP_LEFT.slideMax, Math.max(0, _p.z - minZ));
      let moved = 0;
      while (target.distanceTo(S) > reach && moved < room) { target.addScaledVector(_dir0, 0.01); moved += 0.01; }
    }
    _u0.copy(a.upper.quaternion); _l0.copy(a.lower.quaternion); _h0.copy(a.hand.quaternion);
    // Khuỷu: trong mặt phẳng vai–đích–điểm cực (dưới, ra ngoài, hơi sau); kẹp báng súng thì vòng hẳn ra ngoài báng
    const d = Math.min(target.distanceTo(S), l1 + l2 - 1e-4);
    const n = _end.subVectors(target, S).normalize();
    const grip = a.side === 'R' && this.clamp;
    const pole = _pole.fromArray(grip ? TP_SEAT.elbow : ELBOW_REST[a.side]).transformDirection((grip ? a.upper.parent! : a.upper.parent!.parent!).matrixWorld);
    pole.addScaledVector(n, -pole.dot(n)).normalize();
    const cosA = Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d)));
    _el.copy(S).addScaledVector(n, l1 * cosA).addScaledVector(pole, l1 * Math.sqrt(1 - cosA * cosA));
    _end.multiplyScalar(d).add(S);
    swing(a.upper, S, E, _el);
    redo(a.upper); redo(a.lower); redo(a.hand);
    swing(a.lower, posOf(a.lower, E), posOf(a.hand, W), _end);
    redo(a.lower);
    a.hand.quaternion.copy(rotOf(a.lower, _lq).invert().multiply(rot));
    // Chia độ vặn quanh trục cẳng tay (Y xương) làm đôi: nửa cho cẳng tay, nửa cho cổ tay → không vặn xoắn ở cổ tay
    const hq = a.hand.quaternion;
    // Góc vặn quanh Y; quanh ±180° hai khung liền nhau có thể ra +179° / −179° → nửa góc +90° / −90°: cẳng tay lật 180°
    // qua lại (đứng thở ở sảnh: cổ găng / cẳng tay nhấp nháy). Chọn nhánh gần góc khung trước để nửa góc liên tục.
    let th = 2 * Math.atan2(hq.y, hq.w);
    if (Number.isFinite(a.twist)) { while (th - a.twist > Math.PI) th -= 2 * Math.PI; while (th - a.twist < -Math.PI) th += 2 * Math.PI; }
    if (Math.abs(th) > 2 * Math.PI) th -= Math.sign(th) * 2 * Math.PI;
    a.twist = th;
    _twh.setFromAxisAngle(_yAxis, th * TP_TWIST);
    a.lower.quaternion.multiply(_twh);
    hq.premultiply(_twh.invert());
    // Trộn với tư thế clip theo trọng số
    if (w < 0.999) {
      a.upper.quaternion.copy(_u0.slerp(a.upper.quaternion, w));
      a.lower.quaternion.copy(_l0.slerp(a.lower.quaternion, w));
      a.hand.quaternion.copy(_h0.slerp(a.hand.quaternion, w));
    }
    redo(a.upper); redo(a.lower); redo(a.hand);
  }
}

const mirrorCache = new WeakMap<THREE.Matrix4, THREE.Matrix4>();
/** Khung cầm báng tay phải → tay trái (đối xứng qua mặt phẳng giữa súng) cho khẩu thứ hai của súng đôi. */
function mirrorGrip(r: THREE.Matrix4): THREE.Matrix4 {
  let m = mirrorCache.get(r);
  if (!m) {
    // Lật X của súng và X của bàn tay (tay trái là ảnh gương của tay phải)
    const f = new THREE.Matrix4().makeScale(-1, 1, 1);
    m = f.clone().multiply(r).multiply(f);
    mirrorCache.set(r, m);
  }
  return m;
}
