import * as THREE from 'three';
import { FP_GRIPS, FP_SHOULDER, type GripSpec, type HandGrip } from './fpGrips';
import { rigOf } from './gunRigs';
import { hasMuffle, sampleMuffle, type MuffleGun } from './muffleSwap';
import type { WeaponId } from './weapons';
import { reloadStyleOf, type ReloadSample } from './fpReloadApi';
import './fpReloadIndex';
import { drawStyleFor, type DrawStyle } from './fpDraw';
import { LeftPoseDriver } from './fpLeftPoseRig';
import { DUAL_SPEC, sampleDual, type DualGrasp, type DualSample } from './fpReloadDual';
import { FEED_POSE, SHELL_FEED, shellFeed, type FeedSample, type FeedState } from './fpShellFeed';
import type { FingerPose } from './fpLeftPose';
import { gunPrint, keptGrip } from './gripStore';
import { HAND, LIMIT, POSES, buildHand, clonePose, findHand, mixPose, setPose, type FingerHand, type HandPose, type Side } from './fpHand';

/**
 * Điều khiển bàn tay 5 ngón góc nhìn thứ nhất (lớp đè sau AnimationMixer):
 * 1. Clip có sẵn đặt cánh tay / cổ tay (FK) như cũ.
 * 2. Khi cổ tay ở gần chỗ cầm của nó (so với lúc đứng yên) → IK hai đoạn kéo cổ tay vào đúng chỗ cầm định nghĩa
 *    trong fpGrips.ts (hệ toạ độ súng), trọng số giảm dần khi clip đưa tay đi chỗ khác (nạp đạn, xem súng).
 * 3. Tư thế ngón: nắm theo hình súng (giải chạm một lần, lưu theo vũ khí) trộn với tư thế thả lỏng theo trọng số đó;
 *    ngón trỏ tay phải đặt trên cò, chỉ bóp vào khi bắn.
 * Một xương chỉ có một nguồn ghi cuối: mixer → IK (UpperArm/LowerArm/Hand) → ngón.
 */

const V3 = (a: readonly number[]) => new THREE.Vector3(a[0], a[1], a[2]);
const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const GUN_L = new THREE.Vector3(1, 0, 0), GUN_R = new THREE.Vector3(-1, 0, 0), GUN_U = new THREE.Vector3(0, 1, 0), GUN_F = new THREE.Vector3(0, 0, 1);

/**
 * Khung cổ tay cầm báng súng (gốc xương Hand) trong hệ súng. Tay phải: lòng bàn tay áp mặt phải tay cầm, hàng khớp ngón
 * ngay trước mặt trước tay cầm (ngón quấn qua mặt trước sang mặt trái), khớp ngón trỏ cách đỉnh tay cầm `index` theo trục.
 * Tay trái (khẩu thứ hai của súng đôi): đối xứng qua mặt phẳng giữa súng — lòng bàn tay áp mặt trái, ngón cái bên phải.
 */
export function gripFrame(r: HandGrip, side: Side = 'R', down = GRIP_TILT.down): THREE.Matrix4 {
  const s = side === 'R' ? 1 : -1;
  const top = V3(r.top), bot = V3(r.bottom);
  const g = bot.clone().sub(top).normalize();
  const fPerp = GUN_F.clone().addScaledVector(g, -GUN_F.dot(g)).normalize();
  const palmIn = GUN_L.clone().multiplyScalar(s).addScaledVector(fPerp, 0.12).normalize();
  const X = g.clone().multiplyScalar(-s);             // phía ngón cái / ngón trỏ (tay trái: −X) = lên theo tay cầm
  const Y = new THREE.Vector3().crossVectors(palmIn.clone().negate(), X).normalize();
  const Z = new THREE.Vector3().crossVectors(X, Y);
  const m = new THREE.Matrix4().makeBasis(X, Y, Z);
  // Tay cầm nằm chéo trong lòng bàn tay như tay thật: xoay bàn tay trong mặt phẳng lòng cho trục bàn tay (cổ tay →
  // khớp ngón) chếch lên đúng bằng độ ngả của tay cầm + GRIP_TILT.down → cẳng tay duỗi thẳng ra sau hơi chúc xuống
  // (cánh tay thẳng không đâm lên ngang mắt). Xoay quanh khớp ngón giữa để cả hàng ngón vẫn ôm mặt trước tay cầm.
  const lean = Math.atan2(-g.z, -g.y);
  const tilt = Math.min(GRIP_TILT.max, Math.max(0, lean + down));
  m.multiply(new THREE.Matrix4().makeRotationZ(s * tilt));
  // Khớp ngón trỏ (mặt lòng) đặt ở điểm đích trong hệ súng như khi chưa xoay; trục xoay là khớp ngón giữa (giữ chỗ cũ)
  const k = top.clone().addScaledVector(g, r.index).addScaledVector(fPerp, r.front + 0.004).addScaledVector(GUN_L, -s * (r.halfW + 0.001));
  const mid = k.addScaledVector(X, -s * (HAND.knuckleX[0] - HAND.knuckleX[1])).addScaledVector(Y, HAND.knuckleY[1] - HAND.knuckleY[0]);
  const kMid = new THREE.Vector3(s * HAND.knuckleX[1], HAND.knuckleY[1], -HAND.palmT / 2 + 0.002);
  return m.setPosition(mid.sub(kMid.applyMatrix4(m)));
}
/** Bàn tay nghiêng chéo trên báng: trục bàn tay chếch lên = độ ngả tay cầm + down (rad), tối đa max. */
const GRIP_TILT = { down: 0.12, max: 1.1 };
/**
 * Súng dài (mọi súng trừ súng lục): hai tay GẬP như người cầm AK thật trong ảnh tham khảo, chỉ súng lục mới duỗi thẳng hai
 * tay. Tay phải: bàn tay chéo trên báng (trục bàn tay chếch lên `down` rad), cẳng tay dốc hơn trục bàn tay `dev` rad
 * (cổ tay lệch nhẹ) chúc xuống ra sau, cánh tay trên về vai thật → khuỷu gập dưới–sau báng.
 */
/** drop (m): súng dài hạ cả bàn tay phải dọc báng để CHỈ ngón trỏ nằm trong vòng cò, ngón giữa trở xuống nắm báng dưới vòng cò. */
export const GRIP_BENT = { down: 0.12, dev: 0.53, drop: 0.021 };
/**
 * Ngón cái tay phải súng dài nắm vòng quanh báng: hướng đốt bàn ngón cái về điểm cách đỉnh báng `along` (m) dọc trục, lệch
 * ra ngoài mặt trái `out` (m), về trước `fwd` × front; gập gốc ngón cái theo tỉ lệ c0 khi quấn (0 = giữ hướng đã nhắm).
 */
export const WRAP_THUMB = { along: 0.06, out: 0.002, fwd: 0.3, c0: 0.3 };

/** Hướng trục bàn tay trái (cổ tay → khớp ngón) trong hệ súng = hướng cẳng tay (cổ tay thẳng). */
export function leftAxis(l: NonNullable<GripSpec['left']>): THREE.Vector3 {
  const cp = Math.cos(l.pitch);
  return GUN_F.clone().multiplyScalar(cp * Math.cos(l.yaw)).addScaledVector(GUN_R, cp * Math.sin(l.yaw)).addScaledVector(GUN_U, Math.sin(l.pitch)).normalize();
}

/**
 * Khung cổ tay trái: tay đỡ NGỬA, ốp tay nằm trên lòng bàn tay. Trục bàn tay = hướng cẳng tay (cổ tay không gập),
 * chĩa lên – về trước – sang phải; lòng bàn tay quay lên phía ốp (roll xoay thêm quanh trục bàn tay). `at` là điểm
 * mặt lòng ở khớp gốc ngón giữa: đặt ở mép dưới-phải ốp thì bốn ngón quấn lên mặt phải, ngón cái áp mặt trái.
 */
export function leftFrame(l: NonNullable<GripSpec['left']>): THREE.Matrix4 {
  const H = leftAxis(l);
  const n = GUN_U.clone().addScaledVector(H, -GUN_U.dot(H)).normalize().applyAxisAngle(H, l.roll ?? 0);   // lòng bàn tay ngửa lên ốp
  const Y = H.clone().negate(), Z = n.clone().negate();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  const m = new THREE.Matrix4().makeBasis(X, Y, Z);
  const k = new THREE.Vector3(-HAND.knuckleX[1], HAND.knuckleY[1], -HAND.palmT / 2 + 0.002).applyMatrix4(m);
  // Súng trường ('mag'): trượt bàn tay theo hướng ngón MAG_SLIDE → góc dưới-phải ốp nằm giữa lòng bàn tay (nắm ôm, không chỉ
  // chạm ở hàng khớp ngón); seatPalm sau đó đẩy lòng bàn tay ra vừa chạm mặt súng.
  const at = V3(l.at);
  if (l.mode === 'mag') at.addScaledVector(H, MAG_SLIDE);
  return m.setPosition(at.sub(k));
}
/** Độ trượt bàn tay trái súng trường dọc hướng ngón (m), xem leftFrame. */
export const MAG_SLIDE = 0.035;

/**
 * Khung cổ tay phải cầm dao chéo kiểu kiếm (hold.saber; hệ vật, cán dọc +Z về phía lưỡi). n: hướng mặt lòng → trục cán,
 * quay quanh trục cán một góc roll từ +X sang +Y. Trục bàn tay H ngả khỏi "vuông góc cán" (nắm búa) về phía lưỡi một góc
 * tilt → cán nằm chéo trong lòng bàn tay từ gốc ngón trỏ về gò út, lưỡi ló ra giữa ngón cái và ngón trỏ. Điểm mặt lòng
 * ngay sau khớp gốc ngón trỏ nằm trên trục cán (lùi r theo n) ở chỗ z.
 */
export function saberFrame(k: NonNullable<NonNullable<GripSpec['hold']>['saber']>): THREE.Matrix4 {
  const n = GUN_L.clone().multiplyScalar(Math.cos(k.roll)).addScaledVector(GUN_U, Math.sin(k.roll));
  const w = new THREE.Vector3().crossVectors(n, GUN_F);
  const H = GUN_F.clone().multiplyScalar(Math.sin(k.tilt)).addScaledVector(w, Math.cos(k.tilt));
  const X = GUN_F.clone().multiplyScalar(Math.cos(k.tilt)).addScaledVector(w, -Math.sin(k.tilt));   // phía ngón cái = H × n
  const m = new THREE.Matrix4().makeBasis(X, H.negate(), n.clone().negate());
  const q = new THREE.Vector3(HAND.knuckleX[0] - SABER_Q[0], HAND.knuckleY[0] + SABER_Q[1], -HAND.palmT / 2).applyMatrix4(m);
  return m.setPosition(new THREE.Vector3(0, 0, k.z).addScaledVector(n, -k.r).sub(q));
}
/** Chỗ cán đi dưới lòng bàn tay so với khớp gốc ngón trỏ: lệch về phía ngón út / về phía cổ tay (m). */
const SABER_Q = [0.004, 0.012];

// ---------------------------------------------------------------- giải chạm ngón

/** Lưới tam giác của súng (hệ súng), băm theo ô 1 cm để thử đoạn thẳng ngắn nhanh. */
class TriGrid {
  private cells = new Map<number, number[]>();
  private tri: Float32Array;
  private static C = 0.01;
  constructor(gun: THREE.Object3D, near: THREE.Vector3[], radius: number) {
    const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert();
    const out: number[] = [];
    const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4();
    gun.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || !mesh.visible) return;
      m.multiplyMatrices(inv, mesh.matrixWorld);
      const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index;
      const n = idx ? idx.count : pos.count;
      for (let i = 0; i < n; i += 3) {
        const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
        a.fromBufferAttribute(pos, i0).applyMatrix4(m); b.fromBufferAttribute(pos, i1).applyMatrix4(m); c.fromBufferAttribute(pos, i2).applyMatrix4(m);
        if (!near.some((p) => p.distanceTo(a) < radius || p.distanceTo(b) < radius || p.distanceTo(c) < radius)) continue;
        out.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      }
    });
    this.tri = new Float32Array(out);
    const C = TriGrid.C;
    for (let t = 0; t < this.tri.length / 9; t++) {
      const T = this.tri, o = t * 9;
      const lo = [0, 1, 2].map((k) => Math.floor(Math.min(T[o + k], T[o + 3 + k], T[o + 6 + k]) / C));
      const hi = [0, 1, 2].map((k) => Math.floor(Math.max(T[o + k], T[o + 3 + k], T[o + 6 + k]) / C));
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
        const k = TriGrid.key(x, y, z);
        const l = this.cells.get(k);
        if (l) l.push(t); else this.cells.set(k, [t]);
      }
    }
  }
  get size() { return this.tri.length / 9; }
  private static key(x: number, y: number, z: number) { return ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512); }
  /** Đoạn p→q có cắt tam giác nào không (Möller–Trumbore, chỉ xét ô của hai đầu mút). */
  hit(p: THREE.Vector3, q: THREE.Vector3): boolean {
    const C = TriGrid.C;
    const seen = new Set<number>();
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    for (const e of [p, q]) {
      const l = this.cells.get(TriGrid.key(Math.floor(e.x / C), Math.floor(e.y / C), Math.floor(e.z / C)));
      if (!l) continue;
      for (const t of l) {
        if (seen.has(t)) continue;
        seen.add(t);
        if (this.cross(t, p, dx, dy, dz) <= 1) return true;
      }
    }
    return false;
  }
  /**
   * Tham số t ∈ [0, 1] nhỏ nhất mà đoạn p→q cắt bề mặt (Infinity nếu không cắt). Xét mọi ô trong hộp bao của đoạn nên đúng
   * cả với đoạn dài vài cm (áp lòng bàn tay vào súng), không chỉ đoạn ngắn như hit().
   */
  first(p: THREE.Vector3, q: THREE.Vector3): number {
    const C = TriGrid.C;
    const seen = new Set<number>();
    const dx = q.x - p.x, dy = q.y - p.y, dz = q.z - p.z;
    const x0 = Math.floor(Math.min(p.x, q.x) / C), x1 = Math.floor(Math.max(p.x, q.x) / C);
    const y0 = Math.floor(Math.min(p.y, q.y) / C), y1 = Math.floor(Math.max(p.y, q.y) / C);
    const z0 = Math.floor(Math.min(p.z, q.z) / C), z1 = Math.floor(Math.max(p.z, q.z) / C);
    let best = Infinity;
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (let z = z0; z <= z1; z++) {
      const l = this.cells.get(TriGrid.key(x, y, z));
      if (!l) continue;
      for (const t of l) {
        if (seen.has(t)) continue;
        seen.add(t);
        best = Math.min(best, this.cross(t, p, dx, dy, dz));
      }
    }
    return best;
  }
  /** Tham số trên đoạn p→p+d nơi đoạn cắt tam giác t (Möller–Trumbore), Infinity nếu không cắt. */
  private cross(t: number, p: THREE.Vector3, dx: number, dy: number, dz: number): number {
    const T = this.tri, o = t * 9;
    const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
    const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) return Infinity;
    const inv = 1 / det;
    const sx = p.x - T[o], sy = p.y - T[o + 1], sz = p.z - T[o + 2];
    const u = (sx * px + sy * py + sz * pz) * inv;
    if (u < 0 || u > 1) return Infinity;
    const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
    const v = (dx * qx + dy * qy + dz * qz) * inv;
    if (v < 0 || u + v > 1) return Infinity;
    const tt = (e2x * qx + e2y * qy + e2z * qz) * inv;
    return tt >= 0 && tt <= 1 ? tt : Infinity;
  }
}

/**
 * Điểm mẫu (hệ khớp) trên mặt lòng + đầu của đốt k ngón f; f = 0 là ngón cái. Ba hàng ngang (giữa và hai MÉP đốt, để cạnh
 * khối ngón không cắm vào mặt súng nghiêng) cách da CONTACT: ngón dừng sát súng, không hở, không đè lên súng.
 */
function samplePts(f: number, k: number): THREE.Vector3[] {
  const len = f === 0 ? HAND.thumbSeg[k] : HAND.seg[f - 1][k];
  const w = f === 0 ? HAND.thumbW[k] : HAND.fingerW[f - 1];
  const T = f === 0 ? HAND.thumbT[k] : HAND.fingerT;
  const pts: THREE.Vector3[] = [];
  const from = f === 0 && k === 0 ? HAND.thumbHidden / len : 0;
  for (const fr of [0.3, 0.65, 1]) for (const xo of [-0.5, 0, 0.5]) pts.push(new THREE.Vector3(xo * w, -len * (from + (1 - from) * fr), -T / 2 - CONTACT));
  for (const xo of [-0.4, 0, 0.4]) pts.push(new THREE.Vector3(xo * w, -len - CONTACT, 0));
  return pts;
}
/** Khe chừa giữa da ngón / lòng bàn tay và mặt súng khi giải chạm (m): đủ nhỏ để nhìn là áp sát, đủ để không đè hình. */
const CONTACT = 0.0005;
/** Số lần chia đôi bước gập khi ngón chạm súng (bước 0,035 rad → sai số ≈ 0,002 rad). */
const REFINE = 4;
const PTS = [0, 1, 2, 3, 4].map((f) => [0, 1, 2].map((k) => samplePts(f, k)));

/** Đọc / ghi góc "cong" khớp k của ngón f trong một tư thế (ngón cái: gập bàn ngón, cong gốc, cong đầu). */
const getC = (p: HandPose, f: number, k: number) => (f === 0 ? p.t[[0, 3, 4][k]] : p.f[f - 1][k + 1]);
const setC = (p: HandPose, f: number, k: number, v: number) => { if (f === 0) p.t[[0, 3, 4][k]] = v; else p.f[f - 1][k + 1] = v; };
const MAXC = (f: number, k: number) => (f === 0 ? [1.2, 1.1, 1.3][k] : LIMIT.c[k][1]);

/**
 * Gập dần các khớp của ngón f từ tư thế `start` cho đến khi đốt chạm súng (đốt nào chạm thì khớp đó và các khớp gần
 * lòng bàn tay dừng, khớp đầu ngón vẫn gập tiếp) — kiểu nắm tự quấn quanh vật.
 * wrap: ngón cầm báng (2–4 của tay cầm báng). Ngón duỗi thẳng có thể chạm vật phía trước tay cầm (ổ băng đạn ngay trước
 * vòng cò) trước khi kịp quấn báng → thử thêm tư thế bắt đầu đã gập đốt giữa, lấy cách nắm gập được nhiều nhất mà tư thế
 * bắt đầu không đâm xuyên vật.
 */
function curlToContact(h: FingerHand, frame: THREE.Matrix4, grid: TriGrid, pose: HandPose, f: number, rates = [1, 1.1, 0.8], wrap = false) {
  const prev = [0, 1, 2].map((k) => PTS[f][k].map(() => new THREE.Vector3()));
  const cur = [0, 1, 2].map((k) => PTS[f][k].map(() => new THREE.Vector3()));
  const knuckle = [0, 1, 2].map(() => new THREE.Vector3());
  const place = (out: THREE.Vector3[][]) => {
    setPose(h, pose);
    h.root.updateMatrixWorld(true);
    for (let k = 0; k < 3; k++) PTS[f][k].forEach((p, i) => out[k][i].copy(p).applyMatrix4(h.j[f][k].matrixWorld));
    // Gốc ngón (mặt lòng, ngay khớp gốc — nằm ngoài súng): mốc để biết ngón có đâm xuyên vật không
    knuckle.forEach((v, xi) => v.copy(PTS[f][0][xi]).setY(0).applyMatrix4(h.j[f][0].matrixWorld));
  };
  /** Đường mặt lòng từ gốc tới đầu ngón có cắt bề mặt nào không (ngón đâm xuyên vật). */
  const pierced = (pts: THREE.Vector3[][]) => {
    for (let xi = 0; xi < 3; xi++) {
      let a = knuckle[xi];
      for (let k = 0; k < 3; k++) for (let fi = 0; fi < 3; fi++) {
        const b = pts[k][fi * 3 + xi];
        if (grid.hit(a, b)) return true;
        a = b;
      }
    }
    return false;
  };
  const sweep = () => {
    const frozen = rates.map((r) => r <= 0);
    place(prev);
    const STEP = 0.035;
    const firstHit = () => {
      for (let k = 2; k >= 0; k--) for (let i = 0; i < cur[k].length; i++) if (grid.hit(prev[k][i], cur[k][i])) return k;
      return -1;
    };
    for (let it = 0; it < 120 && frozen.some((x) => !x); it++) {
      const before = [0, 1, 2].map((k) => getC(pose, f, k)), next = before.slice();
      for (let k = 0; k < 3; k++) {
        if (frozen[k]) continue;
        const v = before[k] + STEP * rates[k];
        if (v >= MAXC(f, k)) { frozen[k] = true; continue; }
        next[k] = v;
      }
      const at = (lam: number) => { for (let k = 0; k < 3; k++) setC(pose, f, k, before[k] + (next[k] - before[k]) * lam); place(cur); };
      at(1);
      const hitSeg = firstHit();
      if (hitSeg >= 0) {
        // Chạm trong bước này: chia đôi bước vài lần để đốt dừng sát mặt súng (khe ≈ CONTACT) thay vì lùi trọn một bước
        let lo = 0, hi = 1;
        for (let r = 0; r < REFINE; r++) { const mid = (lo + hi) / 2; at(mid); if (firstHit() >= 0) hi = mid; else lo = mid; }
        at(lo);
        for (let k = 0; k <= hitSeg; k++) frozen[k] = true;
      }
      for (let k = 0; k < 3; k++) for (let i = 0; i < cur[k].length; i++) prev[k][i].copy(cur[k][i]);
    }
  };
  h.root.matrixAutoUpdate = false;
  h.root.matrix.copy(frame);
  sweep();
  if (wrap && f > 0) {
    const sum = () => getC(pose, f, 0) + getC(pose, f, 1) + getC(pose, f, 2);
    let best = [0, 1, 2].map((k) => getC(pose, f, k)), bestSum = sum();
    for (const st of WRAP_STARTS) {
      if (bestSum >= 2.4) break;   // đã quấn đủ
      for (let k = 0; k < 3; k++) setC(pose, f, k, st[k]);
      place(cur);
      if (pierced(cur)) continue;
      sweep();
      if (sum() > bestSum + 0.05) { bestSum = sum(); best = [0, 1, 2].map((k) => getC(pose, f, k)); }
    }
    for (let k = 0; k < 3; k++) setC(pose, f, k, best[k]);
  }
  setPose(h, pose);
}
/** Tư thế bắt đầu thử thêm cho ngón cầm báng (gốc, giữa, đầu): đốt giữa gập sẵn để ngón không vươn tới ổ băng đạn. */
const WRAP_STARTS = [[0.05, 0.8, 0.6], [0.3, 1.1, 0.8], [0.05, 1.3, 0.9]];
/**
 * Tay trái súng trường (mode 'mag'): đốt giữa / đầu gập nhanh hơn đốt gốc → bốn ngón cong ôm mặt phải ốp tay (đầu ngón tì
 * vào ốp) thay vì duỗi thẳng đứng dọc thành ốp rồi thò quá nóc.
 */
const MAG_RATES = [0.6, 1.2, 1.0];

/** Tư thế nắm đã giải cho (file, tay): grip (tay phải: ngón trỏ đặt trên cò), squeeze (ngón trỏ bóp cò). */
interface Solved { grip: HandPose; squeeze?: HandPose; frame?: THREE.Matrix4 }

/**
 * Áp sát lòng bàn tay vào súng: dời khung cổ tay dọc pháp tuyến mặt lòng cho điểm gần súng nhất của mặt lòng (lòng, gò
 * ngón cái, gò cổ tay) cách mặt súng đúng CONTACT — không hở, không đè lên súng. Mặt súng xa quá SEAT.reach thì giữ nguyên.
 */
function seatPalm(h: FingerHand, frame: THREE.Matrix4, grid: TriGrid): number {
  h.root.matrixAutoUpdate = false;
  h.root.matrix.copy(frame);
  h.root.updateMatrixWorld(true);
  const n = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize().negate();
  const p = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  let gap = Infinity;
  for (const name of ['palm', 'wrist', 'thenar']) {
    const m = h.root.getObjectByName('fp_arms_' + name) as THREE.Mesh | undefined;
    if (!m) continue;
    m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!;
    for (let i = 0; i <= SEAT.n; i++) for (let j = 0; j <= SEAT.n; j++) {
      p.set(bb.min.x + (bb.max.x - bb.min.x) * i / SEAT.n, bb.min.y + (bb.max.y - bb.min.y) * j / SEAT.n, bb.min.z).applyMatrix4(m.matrixWorld);
      a.copy(p).addScaledVector(n, -SEAT.back); b.copy(p).addScaledVector(n, SEAT.reach);
      const t = grid.first(a, b);
      if (t <= 1) gap = Math.min(gap, t * (SEAT.back + SEAT.reach) - SEAT.back);
    }
  }
  if (!Number.isFinite(gap)) return 0;
  const d = gap - CONTACT;
  frame.premultiply(new THREE.Matrix4().makeTranslation(n.x * d, n.y * d, n.z * d));
  return d;
}
/** Áp lòng bàn tay: lưới (n+1)² điểm mỗi mặt; xét mặt súng từ back (m) sau tới reach (m) trước mặt lòng. */
const SEAT = { n: 8, back: 0.015, reach: 0.03 };
/** Tay trái súng trường: độ xoè 4 ngón (trỏ→út) khép sát nhau, ngón út quay vào súng thay vì xoè ra phía hộp khoá nòng. */
const MAG_SPREAD = [0.02, 0.01, 0.0, 0.02];
const solvedCache = new Map<string, Solved>();

/** Tư thế bắt đầu trước khi gập (ngón gần thẳng). */
const START: HandPose = { t: [0.3, 0.6, 0.3, 0.0, 0.0], f: [[0.04, 0.05, 0.05, 0.02], [0.0, 0.05, 0.05, 0.02], [-0.03, 0.05, 0.05, 0.02], [-0.07, 0.05, 0.05, 0.02]] };

/**
 * Đặt đệm đốt đầu ngón f (1–4) lên điểm P (hệ súng): xoè cho mặt phẳng gập chứa P, rồi dò gập gốc / giữa
 * (đầu = 0,75 × giữa, như khớp ngón thật) cho đệm ngón gần P nhất. Dùng cho ngón trỏ đặt / bóp cò.
 */
function reachFinger(side: Side, frame: THREE.Matrix4, f: number, P: THREE.Vector3, pose: HandPose, quick = false) {
  const s = side === 'R' ? 1 : -1;
  const v = P.clone().applyMatrix4(frame.clone().invert()).sub(new THREE.Vector3(s * HAND.knuckleX[f - 1], HAND.knuckleY[f - 1], 0.002));
  const phi = Math.max(-0.4, Math.min(0.4, Math.atan2(v.x, -v.y)));
  const ut = v.x * Math.sin(phi) - v.y * Math.cos(phi), wt = -v.z;
  const [L1, L2, L3] = HAND.seg[f - 1], T = HAND.fingerT;
  let best = Infinity, ba = 0, bb = 0;
  // quick: dò lưới thưa rồi dò kỹ quanh chỗ tốt nhất (nhanh hơn khoảng 8 lần, dùng khi phải thử nhiều chỗ đặt ngón)
  const scan = (a0: number, a1: number, b0: number, b1: number, st: number) => { for (let a = a0; a <= a1; a += st) for (let b = b0; b <= b1; b += st) {
    const t2 = a + b, t3 = t2 + 0.75 * b;
    const u = L1 * Math.cos(a) + L2 * Math.cos(t2) + 0.62 * L3 * Math.cos(t3) - (T / 2) * Math.sin(t3);
    const w = L1 * Math.sin(a) + L2 * Math.sin(t2) + 0.62 * L3 * Math.sin(t3) + (T / 2) * Math.cos(t3);
    const d = (u - ut) ** 2 + (w - wt) ** 2;
    if (d < best) { best = d; ba = a; bb = b; }
  } };
  if (quick) { scan(-0.3, 1.6, 0, 1.8, 0.06); scan(ba - 0.06, ba + 0.06, Math.max(0, bb - 0.06), bb + 0.06, 0.015); } else scan(-0.3, 1.6, 0, 1.8, 0.015);
  pose.f[f - 1] = [s * phi, ba, bb, 0.75 * bb];
  return Math.sqrt(best);
}

/** Hướng đốt bàn ngón cái về điểm A (hệ súng), đệm ngón quay về điểm B; trả về tư thế (gập, xoay, dạng) tương ứng. */
function aimThumb(side: Side, frame: THREE.Matrix4, A: THREE.Vector3, B: THREE.Vector3, pose: HandPose) {
  const s = side === 'R' ? 1 : -1;
  const inv = frame.clone().invert();
  const base = new THREE.Vector3(s * HAND.thumbAt.x, HAND.thumbAt.y, HAND.thumbAt.z);
  const dir = A.clone().applyMatrix4(inv).sub(base).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const pad = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
  const want = B.clone().applyMatrix4(inv).sub(base);
  want.addScaledVector(dir, -want.dot(dir)).normalize();
  const ang = Math.atan2(new THREE.Vector3().crossVectors(pad, want).dot(dir), pad.dot(want));
  q.premultiply(new THREE.Quaternion().setFromAxisAngle(dir, ang));
  const e = new THREE.Euler().setFromQuaternion(q, 'XZY');
  pose.t[0] = e.x; pose.t[1] = s * e.y; pose.t[2] = s * e.z;
}

/**
 * other: bàn tay kia đã giải (khung trong hệ súng + tư thế) — dựng tạm làm vật cản để ngón tay này quấn NGOÀI ngón tay kia
 * (súng lục cầm hai tay: tay trái ôm ngoài các ngón tay phải).
 */
function solve(gun: THREE.Object3D, key: string, side: Side, frame: THREE.Matrix4, spec: GripSpec, other?: { side: Side; frame: THREE.Matrix4; pose: HandPose }, wrapThumb = false): Solved {
  let hit = solvedCache.get(key);
  if (!hit) {
    // Khung vào tính vào dấu vân; tư thế tay kia chỉ phụ thuộc cùng khẩu súng đó nên không cần
    const kept = keptGrip(() => `${key}|${gunPrint(gun, frame)}`, () => {
      const { frame: f, ...pose } = solveFresh(gun, key, side, frame.clone(), spec, other, wrapThumb);
      return { ...pose, at: f?.toArray() };
    });
    const { at, ...pose } = kept;
    hit = at ? { ...pose, frame: new THREE.Matrix4().fromArray(at) } : pose;
    solvedCache.set(key, hit);
  }
  if (hit.frame) frame.copy(hit.frame);
  return hit;
}
function solveFresh(gun: THREE.Object3D, key: string, side: Side, frame: THREE.Matrix4, spec: GripSpec, other?: { side: Side; frame: THREE.Matrix4; pose: HandPose }, wrapThumb = false): Solved {
  const r = side === 'R' ? spec.right : spec.leftGun ?? spec.foregrip;
  const origin = new THREE.Vector3().setFromMatrixPosition(frame);
  let tmp: FingerHand | null = null;
  if (other) {
    tmp = buildHand(other.side, new THREE.MeshBasicMaterial(), new THREE.Color(), null);
    setPose(tmp, other.pose);
    tmp.root.matrixAutoUpdate = false;
    tmp.root.matrix.copy(other.frame);
    gun.add(tmp.root);
    gun.updateMatrixWorld(true);
  }
  const grid = new TriGrid(gun, [origin], 0.2);
  if (tmp) { gun.remove(tmp.root); tmp.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
  const h = buildHand(side, new THREE.MeshBasicMaterial(), new THREE.Color(), null);
  const pose = clonePose(START);
  const out: Solved = { grip: pose };
  // Lòng bàn tay trái đỡ ốp súng trường / tay phải nắm báng súng dài: áp sát mặt súng trước khi gập ngón
  const magL = side === 'L' && !r && spec.left?.mode === 'mag';
  if (magL || wrapThumb) {
    seatPalm(h, frame, grid);
    out.frame = frame.clone();
  }
  if (magL) for (let k = 0; k < 4; k++) pose.f[k][0] = MAG_SPREAD[k];
  if (r) {
    // Cầm báng (tay phải; tay trái của súng đôi / tay cầm đứng phía trước đối xứng qua mặt phẳng giữa súng)
    const s = side === 'R' ? 1 : -1;
    const top = V3(r.top), g = V3(r.bottom).sub(top).normalize();
    const fPerp = GUN_F.clone().addScaledVector(g, -GUN_F.dot(g)).normalize();
    // Ngón cái: từ gò cái sau lưng tay cầm vòng sang mặt kia, chĩa xuống-trước dọc mặt bên tay cầm (không gác lên hộp khoá nòng)
    if (wrapThumb) {
      // Súng dài: ngón cái NẮM VÒNG quanh báng như ba ngón dưới — chĩa xuống thấp hơn dọc mặt trái, đệm ngón quay vào báng
      aimThumb(side, frame, top.clone().addScaledVector(g, WRAP_THUMB.along).addScaledVector(GUN_L, s * (r.halfW + WRAP_THUMB.out)).addScaledVector(fPerp, r.front * WRAP_THUMB.fwd),
        top.clone().addScaledVector(g, WRAP_THUMB.along + 0.02).addScaledVector(fPerp, r.front * 0.5), pose);
    } else {
      aimThumb(side, frame, top.clone().addScaledVector(g, r.thumb ?? 0.034).addScaledVector(GUN_L, s * (r.halfW + 0.004)).addScaledVector(fPerp, -r.front * 0.35),
        top.clone().addScaledVector(g, (r.thumb ?? 0.034) + 0.01), pose);
    }
    // Tay cầm đứng phía trước (tay trái, foregrip): không có cò — ngón trỏ cũng quấn tới khi chạm như ba ngón dưới
    const fg = side === 'L' && !spec.leftGun && !!spec.foregrip;
    for (let f = fg ? 1 : 2; f <= 4; f++) curlToContact(h, frame, grid, pose, f, undefined, true);
    curlToContact(h, frame, grid, pose, 0, wrapThumb ? [WRAP_THUMB.c0, 1, 0.9] : [0, 1, 0.9]);
    if (!fg) {
      // Ngón trỏ: đệm ngón đặt trên lưng lưỡi cò; bóp = lưỡi cò lùi ~6 mm (phóng đại một chút cho thấy rõ)
      const trig = V3(r.trigger);
      const rest = clonePose(pose), sq = clonePose(pose);
      reachFinger(side, frame, 1, trig.clone().addScaledVector(GUN_F, TRIG_REST), rest);
      reachFinger(side, frame, 1, trig.clone().addScaledVector(GUN_F, TRIG_PULL), sq);
      out.grip = rest;
      out.squeeze = sq;
    }
  } else if (side === 'R' && spec.hold) {
    const hg = spec.hold.grip;
    if (hg) {
      // Lựu cầm như lon: ngón cái vòng sau thân sang mặt trái (như cầm báng), bốn ngón quấn mặt trước
      const top = V3(hg.top), g = V3(hg.bottom).sub(top).normalize();
      aimThumb(side, frame, top.clone().addScaledVector(g, hg.thumb ?? 0.034).addScaledVector(GUN_L, hg.halfW + 0.004).addScaledVector(GUN_F, -hg.front * 0.35),
        top.clone().addScaledVector(g, (hg.thumb ?? 0.034) + 0.01), pose);
    }
    // Dao / lựu: 5 ngón gập tới khi chạm vật
    for (let f = 1; f <= 4; f++) curlToContact(h, frame, grid, pose, f, undefined, true);
    curlToContact(h, frame, grid, pose, 0, hg ? [0, 1, 0.9] : spec.hold.thumb ? [0.6, 1, 0.9] : [0, 1, 0.9]);
  } else if (side === 'L' && spec.left) {
    const l = spec.left;
    // Ngón cái áp mặt trái ốp (súng lục: dọc khung dưới bệ trượt) chĩa về phía nòng, đệm ngón quay vào thân súng
    aimThumb(side, frame, V3(l.thumb), V3(l.thumb).addScaledVector(l.mode === 'pistol' ? GUN_R : GUN_U, 0.03), pose);
    for (let f = 1; f <= 4; f++) curlToContact(h, frame, grid, pose, f, l.mode === 'mag' ? MAG_RATES : undefined, l.mode === 'mag');   // út ngắn: thử tư thế đã gập sẵn để quặp vào ốp
    curlToContact(h, frame, grid, pose, 0, [0, 1, 0.9]);
  }
  // Hậu kiểm: đốt ngón (kể cả ngón cái và đốt bàn ngón cái) còn nằm trong thân súng → duỗi dần ngón đó tới khi ra ngoài
  const hull = new BodyHull(gun, () => false);
  const clear = () => {
    const snug = !!r?.snug;   // P90: ngón trỏ giữ nguyên trong khe cò
    if (out.squeeze && !snug) { seatTrigger(side, h, frame, hull, V3(r!.trigger), TRIG_REST, out.grip); seatTrigger(side, h, frame, hull, V3(r!.trigger), TRIG_PULL, out.squeeze); }
    unclip(h, frame, hull, out.grip, snug ? 2 : 1);
    if (out.squeeze) unclip(h, frame, hull, out.squeeze, snug ? 2 : 1);
    // Cò bị thân che (AUG): ngón đi từ đặt hờ tới bóp cắt ngang thân súng → lúc bắn ngón trỏ đứng yên
    if (out.squeeze && r?.covered) out.squeeze.f[0] = [...out.grip.f[0]];
  };
  clear();
  // Gò ngón cái (khối lòng, unclip không chạm tới) còn lún thân súng (súng lục, Nova, Negev): lùi bàn tay theo pháp tuyến lòng
  const thenar = h.root.getObjectByName('fp_arms_thenar');
  if (thenar && thenarInside(h, thenar, frame, out.grip, hull)) {
    // Thử lùi theo +pháp tuyến lòng rồi theo −: chọn chiều thoát ít bước nhất (tay trái súng lục có khung lật)
    const nb = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize(), f0 = frame.clone();
    let best: THREE.Matrix4 | null = null, bestN = Infinity;
    for (const sg of [1]) {   // chỉ lùi ra khỏi mặt súng
      frame.copy(f0);
      for (let i = 1; i <= SEAT_OUT.n && i < bestN; i++) {
        frame.premultiply(new THREE.Matrix4().makeTranslation(nb.x * sg * SEAT_OUT.step, nb.y * sg * SEAT_OUT.step, nb.z * sg * SEAT_OUT.step));
        if (!thenarInside(h, thenar, frame, out.grip, hull)) { best = frame.clone(); bestN = i; break; }
      }
    }
    if (best) frame.copy(best);   // không thoát hẳn: giữ khung đã lùi tối đa (bớt lún vẫn hơn)
    out.frame = frame.clone();
    clear();
  }
  // Hậu kiểm chỉ xét góc khối đốt nên còn sót mặt đốt lún vài mm: dạng thêm gốc ngón cái, lúc bóp cò ngón cái giữ nguyên
  if (r?.thumbOpen) { out.grip.t[0] += r.thumbOpen; if (out.squeeze) out.squeeze.t = [...out.grip.t]; }
  h.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  if ((globalThis as { __handDbg?: unknown[] }).__handDbg) (globalThis as unknown as { __handDbg: unknown[] }).__handDbg.push({ key, contact: out.grip, sq: out.squeeze, tris: grid.size });
  return out;
}

// ---------------------------------------------------------------- IK hai đoạn

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _t = new THREE.Vector3();
const _d = new THREE.Vector3(), _p = new THREE.Vector3(), _e = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3();
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _q3 = new THREE.Quaternion();

/** Xoay xương (trong thế giới) để hướng from (thế giới) trùng hướng to. */
function aim(bone: THREE.Object3D, from: THREE.Vector3, to: THREE.Vector3) {
  _q.setFromUnitVectors(from.normalize(), to.normalize());
  bone.getWorldQuaternion(_q2);
  _q2.premultiply(_q);
  bone.parent!.getWorldQuaternion(_q3).invert();
  bone.quaternion.copy(_q3.multiply(_q2));
  bone.updateMatrixWorld(true);
}

/**
 * IK: cánh tay (upper → lower → hand) đưa cổ tay tới `target` (thế giới), hướng bàn tay `rot` (thế giới).
 * pole: hướng khuỷu tay (thế giới). Sau đó chia `twist` phần độ vặn của bàn tay quanh trục cẳng tay sang cẳng tay
 * (cổ găng vuông không bị xoắn lệch với lòng bàn tay).
 */
export function twoBone(upper: THREE.Object3D, lower: THREE.Object3D, hand: THREE.Object3D, target: THREE.Vector3, rot: THREE.Quaternion, pole: THREE.Vector3, twist: number) {
  upper.getWorldPosition(_a); lower.getWorldPosition(_b); hand.getWorldPosition(_c);
  const l1 = _a.distanceTo(_b), l2 = _b.distanceTo(_c);
  _d.subVectors(target, _a);
  const dist = Math.min(l1 + l2 - 1e-4, Math.max(Math.abs(l1 - l2) + 1e-4, _d.length()));
  _d.normalize();
  _p.copy(pole).addScaledVector(_d, -pole.dot(_d));
  if (_p.lengthSq() < 1e-10) _p.set(0, -1, 0);
  _p.normalize();
  const cosA = (l1 * l1 + dist * dist - l2 * l2) / (2 * l1 * dist);
  const sinA = Math.sqrt(Math.max(0, 1 - cosA * cosA));
  _e.copy(_a).addScaledVector(_d, l1 * cosA).addScaledVector(_p, l1 * sinA);
  aim(upper, _u.subVectors(_b, _a), _w.subVectors(_e, _a));
  lower.getWorldPosition(_b); hand.getWorldPosition(_c);
  _t.copy(_a).addScaledVector(_d, dist);
  aim(lower, _u.subVectors(_c, _b), _w.subVectors(_t, _b));
  if (twist > 0) {
    // Trục cẳng tay; trục X của cẳng tay và của bàn tay chiếu lên mặt phẳng vuông góc trục → góc vặn
    _u.subVectors(_t, _b).normalize();
    lower.getWorldQuaternion(_q2);
    _w.set(1, 0, 0).applyQuaternion(_q2); _w.addScaledVector(_u, -_w.dot(_u));
    _e.set(1, 0, 0).applyQuaternion(rot); _e.addScaledVector(_u, -_e.dot(_u));
    if (_w.lengthSq() > 1e-8 && _e.lengthSq() > 1e-8) {
      const ang = Math.atan2(_v.crossVectors(_w, _e).dot(_u), _w.dot(_e));
      _q.setFromAxisAngle(_u, ang * twist);
      _q2.premultiply(_q);
      lower.parent!.getWorldQuaternion(_q3).invert();
      lower.quaternion.copy(_q3.multiply(_q2));
      lower.updateMatrixWorld(true);
    }
  }
  lower.getWorldQuaternion(_q3).invert();
  hand.quaternion.copy(_q3.multiply(rot));
  hand.updateMatrixWorld(true);
}
const _v = new THREE.Vector3();

// ---------------------------------------------------------------- điều khiển theo khung hình

interface Arm {
  side: Side; hand: FingerHand; upper: THREE.Object3D; lower: THREE.Object3D; bone: THREE.Object3D;
  /** Node mà chỗ cầm bám theo (thân súng, hoặc tay bơm shotgun); frame / ref tính trong hệ node này. */
  anchor: THREE.Object3D;
  frame: THREE.Matrix4 | null; ref: THREE.Vector3 | null; solved: Solved | null; w: number;
  /** Vị trí vai gốc trong file (clip tính cổ tay theo vai này) và vai ảo (IK); hướng khuỷu (hệ Root). */
  orig: THREE.Vector3; shoulder: THREE.Vector3; pole: THREE.Vector3;
  /** Vai thật (hệ Root): tay rảnh (không có khung cầm) xoay bàn tay theo đường vai thật → cổ tay rồi duỗi thẳng. */
  real: THREE.Vector3;
  /** Hướng cẳng tay phải riêng của khẩu (GripSpec.foreR). */
  foreR?: [number, number, number];
  /**
   * Tay gập như cầm AK thật (tay trái mode 'mag', tay phải mọi súng dài): cẳng tay thẳng theo bàn tay, khuỷu gập về vai
   * thật (thay vì duỗi thẳng).
   */
  elbow: boolean;
  /** Dao (hold.saber): cổ tay lệch về phía ngón út (rad) — cánh tay duỗi theo trục bàn tay xoay về phía ngón cái góc này. */
  dev: number;
  /**
   * Dao (hold.saber): góc clip (fk) và góc IK đã ghi (ik) của cánh tay trên / cẳng tay / bàn tay ở khung trước. AnimationMixer
   * chỉ ghi xương khi giá trị clip đổi so với khung trước, nên ở đoạn clip đứng yên (Inspect 0,47–1,2 s) xương còn giữ góc IK
   * → đọc "cổ tay theo clip" sai, tay trôi khỏi dao. Xương nào còn đúng góc IK đã ghi thì trả lại góc clip đã lưu.
   */
  fk: THREE.Quaternion[] | null; ik: THREE.Quaternion[] | null;
  /** Điểm mẫu kiểm xuyên (tâm từng khối ngón / lòng bàn tay, hệ khối đó). */
  probes: { o: THREE.Object3D; c: THREE.Vector3 }[];
  /** Tay trái mode 'mag': hướng cẳng tay riêng [drop, back] (GripSpec.left.fore); null = cẳng tay thẳng theo bàn tay. */
  fore: [number, number] | null;
  /**
   * Tay trái nạp đạn: khung cổ tay nắm băng đạn (hệ node Magazine, lòng bàn tay áp mặt trái băng, bốn ngón ôm mặt trước sang
   * mặt phải, ngón cái mặt sau) + tư thế ngón đã giải chạm với băng. null = súng không có băng rời (shotgun, dao, lựu).
   */
  mag: MagGrip | null;
  /** Trọng số nắm băng khung vừa rồi (0–1) và khoảng cổ tay clip – cổ tay nắm băng (m); để soi / kiểm thử. */
  wm: number; dm: number;
  /** Trọng số cầm đã lọc theo thời gian (dùng khi rút / nạp theo clip gốc: clip quét qua dải 3–9 cm trong 1–2 khung). */
  cs?: number;
  /** Vị trí vai cuối khung trước (biết mixer có ghi vị trí vai hay không). */
  lastPos?: THREE.Vector3;
  /** Súng đôi: khung trước tay này đang rời báng để lắp băng cho khẩu kia. */
  away?: boolean;
  /** Lọc đích cổ tay (hệ súng): vị trí, vận tốc, hướng; sf = đã có mẫu. */
  sp?: THREE.Vector3; sv?: THREE.Vector3; sq?: THREE.Quaternion; sf?: boolean;
  /** Hệ đang lọc đích (đổi hệ thì chuyển trạng thái lọc sang hệ mới, không nhảy). */
  sref?: THREE.Object3D;
  /** Độ đẩy ra khỏi thân súng đã lọc (m) và hướng đẩy cuối (hệ súng). */
  ps?: number; pd?: THREE.Vector3; pv?: THREE.Vector3;
  /** Chỗ kẹp (giữa đầu ngón cái và đầu ngón trỏ) trong hệ xương bàn tay, đo lại mỗi khung đang kẹp. */
  pinch: THREE.Vector3;
  /** Tỉ lệ cẳng tay khi giải IK (FOREARM_L cho tay trái, 1 cho tay phải); tỉ lệ gốc của cẳng tay / xương bàn tay. */
  fs: number; ls: THREE.Vector3; hs: THREE.Vector3;
}

export interface HandState {
  /** 1 khi vừa bắn (giữ vài khung), 0 khi không bắn. */
  fire: number;
  /** Súng đôi: khẩu tay trái vừa bắn (ngón trỏ tay trái bóp cò). */
  fireL?: number;
  dt: number;
  /** Đang nạp đạn: t giây kể từ lúc bắt đầu, dur tổng thời gian nạp (luật chơi). Không có = không nạp. */
  reload?: { t: number; dur: number };
  /** Đang tháo / lắp ống giảm thanh: tiến độ của muffleSwap.ts. */
  muffle?: number;
  /** Đang rút súng (fpDraw): tiến độ p 0..1, mốc bắt đầu nghiêng / cú lên đạn (0..1), độ lùi cú lên đạn (m). */
  draw?: { p: number; tiltFrom: number; rackAt: number; rackBack: number };
  /** Đang khoe súng (F): tiến độ 0..1. Không có = không khoe. Dùng cho bộ tư thế tay trái (fpLeftPoseRig). */
  inspect?: number;
  /**
   * Đang rút / nạp theo clip .glb gốc (2026-12-24 người dùng: rút và nạp về như bản cũ 80c4bbe, giữ cách cầm 5 ngón):
   * cánh tay theo đúng clip, IK / đẩy tay / hút băng tắt dần; ngón vẫn theo tư thế nắm 5 ngón (thả lỏng khi rời chỗ cầm).
   */
  clip?: 'draw' | 'reload';
  /** Tiến độ clip đang chạy 0..1 (rút / nạp theo luật chơi) — để trả tay về chỗ cầm dần ở cuối, rời dần ở đầu. */
  clipP?: number;
  /** Súng săn nạp từng viên: pha đang chạy (xem fpShellFeed.ts). */
  feed?: FeedState;
  /** Súng kéo khóa từng phát: giây đã chạy của clip bắn (undefined = không chạy). */
  shotT?: number;
  /** Dao: nhát chém / đâm đang chạy (tiến độ 0..1, heavy = đâm) — tay trái đưa ngược chiều lấy thăng bằng. */
  knife?: { t: number; heavy: boolean };
  /** Tiến độ rút dao 0–1 (tay trái dao trồi lên cùng nhịp tay phải); undefined = không rút. */
  knifeDraw?: number;
}

/** Nắm băng: khung cổ tay (hệ băng), tư thế ngón, trục ổ (hệ súng, chiều rút ra), dài băng, khung băng lúc nghỉ (hệ súng). */
interface MagGrip { frame: THREE.Matrix4; pose: HandPose; axis: THREE.Vector3; len: number; rest: THREE.Matrix4; big: boolean }
/**
 * Khung nắm băng đạn cho tay trái khi nạp (hệ node Magazine): coi băng như một tay cầm đứng — hộp bao băng (hệ súng, lúc
 * đứng yên) cho trục trên→dưới, nửa bề rộng, nửa bề sâu; giải chạm ngón như tay cầm phía trước (foregrip).
 */
function magGrip(gun: THREE.Object3D, mag: THREE.Object3D, key: string, topY = Infinity, shift: readonly [number, number, number] = [0, 0, 0]): MagGrip | null {
  gun.updateWorldMatrix(true, true);
  const rest = new THREE.Matrix4().copy(gun.matrixWorld).invert().multiply(mag.matrixWorld);
  const g = keptGrip(() => `${key}#|${gunPrint(gun, rest)}`, () => {
    const m = magGripFresh(gun, mag, key, topY, shift);
    return m && { ...m, frame: m.frame.toArray(), rest: m.rest.toArray(), axis: m.axis.toArray() };
  });
  return g && { ...g, frame: new THREE.Matrix4().fromArray(g.frame), rest: new THREE.Matrix4().fromArray(g.rest), axis: new THREE.Vector3().fromArray(g.axis) };
}
function magGripFresh(gun: THREE.Object3D, mag: THREE.Object3D, key: string, topY: number, shift: readonly [number, number, number]): MagGrip | null {
  gun.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert(), m = new THREE.Matrix4(), a = new THREE.Vector3();
  const pts: THREE.Vector3[] = [];
  mag.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh || !mesh.geometry) return;
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const pos = mesh.geometry.getAttribute('position');
    for (let i = 0; i < pos.count; i++) if (a.fromBufferAttribute(pos, i).applyMatrix4(m).y <= topY) pts.push(a.clone());
  });
  if (pts.length < 8) return null;
  let y0 = Infinity, y1 = -Infinity;
  for (const p of pts) { y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y); }
  const len = y1 - y0;
  // Băng cong (AK): lấy tâm / bề rộng / bề sâu theo từng lát ngang thay vì hộp bao cả băng
  const slice = (f: number) => {
    const y = y1 - f * len, b = new THREE.Box3();
    for (const p of pts) if (Math.abs(p.y - y) < Math.max(0.006, len * 0.08)) b.expandByPoint(p);
    return { c: b.getCenter(new THREE.Vector3()).setY(y), s: b.getSize(new THREE.Vector3()) };
  };
  const top = slice(0.05), mid = slice(RELOAD_MAG.index), bot = slice(0.9);
  // Hộp đạn to hơn nắm tay (M249, Negev): không nắm kiểu tay cầm, để clip + đẩy ra khỏi thân lo
  const all = new THREE.Box3().setFromPoints(pts).getSize(new THREE.Vector3());
  const big = Math.max(mid.s.x, all.x) > RELOAD_MAG.maxW || Math.max(mid.s.z, all.z * 0.6) > RELOAD_MAG.maxD;
  const g: HandGrip = {
    top: [top.c.x, top.c.y, top.c.z], bottom: [bot.c.x, bot.c.y, bot.c.z], halfW: mid.s.x / 2, front: mid.s.z / 2,
    trigger: [top.c.x, top.c.y, top.c.z], index: len * (RELOAD_MAG.index - 0.05), thumb: len * (RELOAD_MAG.index - 0.05) + 0.02,
  };
  const toMag = new THREE.Matrix4().copy(mag.matrixWorld).invert().multiply(gun.matrixWorld);
  // Áp lòng bàn tay vừa chạm mặt băng (hệ băng): lùi ra trước RELOAD_MAG.out theo pháp tuyến lòng rồi seatPalm tiến vào
  const frame = gripFrame(g, 'L', 0).premultiply(toMag);
  const n = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize();
  frame.premultiply(new THREE.Matrix4().makeTranslation(n.x * RELOAD_MAG.out, n.y * RELOAD_MAG.out, n.z * RELOAD_MAG.out));
  const tmp = buildHand('L', new THREE.MeshBasicMaterial(), new THREE.Color(), null);
  seatPalm(tmp, frame, new TriGrid(mag, [new THREE.Vector3().setFromMatrixPosition(frame)], 0.25));
  const gf = frame.clone().premultiply(new THREE.Matrix4().copy(toMag).invert());
  const solved = solve(gun, key, 'L', gf, { foregrip: g } as GripSpec);
  // Ngón cái áp dọc mặt bên băng (cùng phía lòng bàn tay) thay vì vòng ra sau băng — vòng sau thì gốc ngón cắm vào băng
  const pose = clonePose(solved.grip);
  pose.t = [...RELOAD_THUMB];
  // Hậu kiểm với chính băng (hệ băng): ngón cái / ngón còn cắm vào băng thì duỗi ra (SG 553: thumb0–2 xuyên băng)
  const magHull = new BodyHull(mag, () => false);
  unclip(tmp, frame, magHull, pose);
  // Gò ngón cái (thenar) còn trong băng: lùi cả bàn tay ra theo pháp tuyến lòng, từng bước nhỏ
  const thenar = tmp.root.getObjectByName('fp_arms_thenar') ?? null;
  if (thenar) {
    const nb = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize();
    for (let i = 0; i < RELOAD_MAG.thenarN && thenarInside(tmp, thenar, frame, pose, magHull); i++)
      frame.premultiply(new THREE.Matrix4().makeTranslation(nb.x * RELOAD_MAG.thenarStep, nb.y * RELOAD_MAG.thenarStep, nb.z * RELOAD_MAG.thenarStep));
  }
  unclip(tmp, frame, magHull, pose);   // khung đã lùi: soát lại ngón
  if (big) {
    frame.premultiply(new THREE.Matrix4().makeTranslation(...shift));
    // Hộp / trống to: bàn tay mở áp mặt ngoài — lùi ra tới khi không ngón nào, lòng hay gò cái nào còn nằm trong hộp
    const palm = tmp.root.getObjectByName('fp_arms_palm'), wrist = tmp.root.getObjectByName('fp_arms_wrist'), nb = new THREE.Vector3().setFromMatrixColumn(frame, 2).normalize().multiplyScalar(RELOAD_MAG.boxStep);
    const hit = () => [palm, thenar, wrist].some((o) => o && thenarInside(tmp, o, frame, STYLE_POSE.open, magHull)) || [0, 1, 2, 3, 4].some((k) => fingerInside(tmp, magHull, k));
    for (let i = 0; i < RELOAD_MAG.boxN && hit(); i++) frame.premultiply(new THREE.Matrix4().makeTranslation(nb.x, nb.y, nb.z));
  }
  tmp.root.traverse((o) => (o as THREE.Mesh).geometry?.dispose());
  // Trục ổ đạn (hệ súng, chiều rút băng ra) và chiều dài băng; hộp đạn to (súng máy): lòng bàn tay áp mặt hộp, ngón duỗi
  const axis = new THREE.Vector3(bot.c.x - top.c.x, bot.c.y - top.c.y, bot.c.z - top.c.z).normalize();
  return { frame, pose: big ? STYLE_POSE.open : pose, axis, len, rest: new THREE.Matrix4().copy(gun.matrixWorld).invert().multiply(mag.matrixWorld), big };
}
/**
 * Nạp đạn: near / far (m) — cổ tay clip cách cổ tay nắm băng dưới near thì nắm hẳn, trên far thì theo clip;
 * index — khớp ngón trỏ cách đỉnh băng (tỉ lệ chiều dài băng); out (m) — lùi lòng bàn tay ra trước khi áp vào mặt băng;
 * maxW / maxD (m) — băng rộng / sâu hơn thì không nắm (hộp đạn súng máy).
 */
/**
 * Nhịp đổi băng (tỉ lệ thời gian nạp): reach tay tới băng; hold băng trong tay; pull rút ra (out × dài băng); away thả xuống
 * thêm drop (m) ra khỏi khung hình; hide ẩn băng (cũ → mới); up đưa băng mới lên còn pre × đoạn rút; seat đẩy vào khớp;
 * back tay về chỗ cầm.
 */
const MAG_SWAP = { reach: 0.12, hold: [0.12, 0.66], pull: [0.14, 0.28], out: 1.1, away: [0.28, 0.4], drop: 0.22, hide: [0.38, 0.46],
  up: [0.46, 0.56], pre: 0.6, seat: [0.56, 0.65], back: [0.72, 0.9], open: 0.8, arc: 0.03, alongBarrel: 0.7 } as const;
/** Lùi bàn tay khi gò ngón cái lún thân súng: bước (m), số bước tối đa. */
/** Súng lục: tay nắm băng thấp hơn đáy báng (m, dọc trục rút) lúc với tới. */
const PISTOL_GRAB = 0.035;
/** Súng lục: độ hạ tay lúc với tới (m) — lớn hơn thì ngón chạm vỏ đầu lượt (phe phòng thủ); tăng lên PISTOL_GRAB khi bắt đầu rút. */
const PISTOL_GRAB_REACH = 0.02;
/** Súng lục: gò bàn tay trái dừng dưới đáy báng khi đẩy băng vào (m). */
const PISTOL_SEAT = 0.01;
/** Súng lục: độ vòng ra mặt trái báng khi tay trái về ốp sau nạp (m). */
const PISTOL_BACK = 0.035;
/** Nhấc ngón cái phải khi đổi băng (tỉ lệ lượt nạp): out / in = [vào, đủ, bắt đầu thả, thả hẳn]; t = tư thế ngón cái nhấc. */
const MAG_THUMB = { out: [0.02, 0.08, 0.3, 0.36], in: [0.44, 0.52, 0.74, 0.82], t: [0.3, 0.6, 0.3, -0.2, -0.3], guns: ['mac10', 'mp9', 'mp7'] as string[], idx: [3, 4],
  /** SMG đi vòng trái lúc với tới băng (m). */ side: ['ump45', 'mp7', 'mp5sd'] as string[], reachSide: 0.06 };
const SEAT_OUT = { step: 0.0015, n: 14 };
const RELOAD_MAG = { near: 0.1, far: 0.18, index: 0.45, out: 0.012, maxW: 0.045, maxD: 0.09, thenarStep: 0.002, thenarN: 8, boxStep: 0.003, boxN: 16 };
/** Gò ngón cái của bàn tay tạm (đặt theo frame + pose) có điểm nào nằm trong hull (hệ băng) không. */
function thenarInside(h: FingerHand, o: THREE.Object3D, frame: THREE.Matrix4, pose: HandPose, hull: BodyHull): boolean {
  h.root.matrixAutoUpdate = false; h.root.matrix.copy(frame); setPose(h, pose); h.root.updateMatrixWorld(true);
  const p = new THREE.Vector3();
  let hit = false;
  o.traverse((m) => {
    const g = (m as THREE.Mesh).geometry; if (hit || !g) return;
    g.computeBoundingBox(); const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3());
    for (let i = 0; i < 9 && !hit; i++) {
      p.copy(c); if (i < 8) p.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).lerp(c, 0.3);
      p.applyMatrix4(m.matrixWorld);
      if (hull.depth(p, _ux.set(1, 0, 0), UNCLIP.ray) > 0 && hull.depth(p, _ux.set(-1, 0, 0), UNCLIP.ray) > 0) hit = true;
    }
  });
  return hit;
}
/** Ngón trỏ phải khi rút khỏi cò: [xoè, gập gốc, gập giữa, gập đầu] (rad) — gần thẳng, đặt dọc thân trên vòng cò. */
const TRIGGER_OFF = [0.02, 0.1, 0.08, 0.05];
/** Khẩu có hộp đạn to sát trước cò: ngón trỏ chỉ duỗi một phần (0–1), duỗi hết thì cắm vào hộp. Súng đôi: 0 — duỗi thì đầu ngón quét xuyên vòng cò, và tay trái cũng để ngón trong vòng cò. */
const TRIGGER_OFF_K: Record<string, number> = { negev: 0.4, kriss_dual: 0, dual_berettas: 0 };
/** Tư thế ngón cái khi nắm băng (xem HandPose.t): khép sát mép lòng bàn tay, gập nhẹ. */
/**
 * Rút súng – lên đạn: tay tới nơi trước cú lên đạn `lead` (tỉ lệ thời gian rút), giữ thêm `hold`, rời về trong `out`;
 * kéo lùi trong ±snap quanh cú lên đạn = rackBack × pull; side / top / back / ahead (m) — chỗ kẹp so với hộp bao thân; ej (m) — lệch dọc nòng so với cửa hất vỏ (Eject); long — bật tay lên đạn cho súng dài / súng tỉa (đang tắt).
 */
/** Tay về chỗ cầm theo style: khoảng cổ tay – khung cầm (m) dưới [0] thì nắm hẳn, trên [1] thì thả lỏng. */
const GRIP_SNAP = [0.01, 0.045];
/** Chỗ kẹp của tư thế pinch (đầu ngón cái – trỏ) trong hệ bàn tay phải (m); tay trái lật x. */
const PINCH_AT = [0.03, -0.115, -0.045];
/**
 * Hướng bàn tay khi kẹp lên đạn (hệ súng): 'side' — lòng bàn tay áp mặt phải hộp khoá (quay về +X), ngón chĩa về trước
 * hơi ngóc lên; 'top' — úp lên đỉnh bệ trượt súng lục (lòng quay xuống), ngón chĩa sang phải.
 */
function rackQuat(k: 'side' | 'sideL' | 'top'): THREE.Quaternion {
  const Z = k === 'side' ? new THREE.Vector3(-1, 0, 0) : k === 'sideL' ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
  const Y = k !== 'top' ? new THREE.Vector3(0, -RACK.up, -1).normalize() : new THREE.Vector3(1, 0, 0);
  const X = new THREE.Vector3().crossVectors(Y, Z);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z));
}
/** Chỗ tay khoá theo kiểu (hệ súng, m): x âm = ngoài mặt phải hộp bao, dương = mặt trái, 0 = giữa; top = y tính từ nóc,
 *  không thì từ node Eject; z lệch dọc nòng so với Eject (âm = về sau). */
const HANDLE: Record<NonNullable<DrawStyle['rackHandle']>, { x: number; y: number; z: number; top: boolean }> = {
  right: { x: -0.012, y: 0.01, z: 0.02, top: false },
  // Vòng qua nóc úp xuống tay khoá phải, ngay tại Eject (AK/Galil/SG553 theo CS2)
  over: { x: 0, y: 0.03, z: 0, top: false },
  // M4: chữ T đuôi nóc hộp khoá — tính từ Eject (nóc hộp bao gồm cả kính ngắm → tay lơ lửng trên cao)
  'top-rear': { x: 0, y: 0.035, z: -0.1, top: false },
  'left-top': { x: 0.012, y: -0.01, z: 0.0, top: true },
  'under-carry': { x: 0, y: -0.02, z: 0.02, top: true },
  // MAC-10: bàn tay úp núm lên đạn giữa nóc, trước Eject (xa camera hơn top-rear)
  'top-knob': { x: 0, y: 0.012, z: 0.05, top: true },
  // UMP-45 (CS2): tay trái vào từ bên trái, nắm cần ngang mặt trái phía trước hộp khoá (không vươn qua giữa khung)
  'left-side': { x: 0.015, y: 0.0, z: 0.1, top: false },
};
/** Xoè bật tay sau khi buông tay khoá: ra ngoài, lên (m). */
/** Dời vai trái (hệ gốc viewmodel, m) lúc kéo tay khoá qua nóc: ra ngoài, xuống, lùi. */
const OVER_SHOULDER = [0.02, -0.2, 0.12];
const HANDLE_FLING = [0.07, 0.1];
const RACK = { lead: 0.06, hold: 0.06, out: 0.14, snap: 0.04, pull: 1.4, side: 0.012, top: 0.01, back: 0.03, ahead: 0.06, ej: -0.01, up: 0.3, long: false };
/** Tư thế ngón cho style nạp đạn: kẹp (viên đạn / tay khoá giữa cái và trỏ), xoè mở, bấm (ngón cái duỗi ấn nút). */
export const STYLE_POSE: Record<'pinch' | 'open' | 'press', HandPose> = {
  pinch: { t: [0.6, 0.43, 0.14, 0.33, 0.3], f: [[0.02, 1.2, 0.75, 0.4], [0.0, 1.1, 1.1, 0.7], [-0.03, 1.15, 1.1, 0.7], [-0.07, 1.2, 1.1, 0.7]] },   // đầu ngón cái chạm đầu ngón trỏ (≈ 2 mm, tests/unit/fpHands/pinch.test.ts)
  open: { t: [0.1, 0.2, 0.45, 0.05, 0.05], f: [[0.08, 0.08, 0.08, 0.04], [0.02, 0.08, 0.08, 0.04], [-0.04, 0.1, 0.1, 0.05], [-0.1, 0.12, 0.12, 0.06]] },
  press: { t: [0.35, 0.45, 0.15, 0.0, 0.0], f: [[0.03, 0.8, 0.9, 0.5], [0.0, 0.85, 0.95, 0.55], [-0.03, 0.9, 1.0, 0.55], [-0.07, 0.95, 1.0, 0.55]] },
};
const RELOAD_THUMB = [0.15, 0.25, 0.1, 0.15, 0.15];
const _mp = new THREE.Vector3(), _mq = new THREE.Quaternion();
const _pw = new THREE.Vector3(), _pm = new THREE.Matrix4(), _pp = new THREE.Vector3(), _pd = new THREE.Vector3(), _pb = new THREE.Vector3();
/** Góc khối lùi về tâm (tỉ lệ) khi lấy điểm kiểm xuyên. */
const PROBE_IN = 0.3;
/** Tâm + góc từng khối hộp của bàn tay (lòng, gò cái, các đốt) làm điểm kiểm xuyên. */
function probes(h: FingerHand): { o: THREE.Object3D; c: THREE.Vector3 }[] {
  const out: { o: THREE.Object3D; c: THREE.Vector3 }[] = [];
  h.root.traverse((o) => {
    const g = (o as THREE.Mesh).geometry;
    // Bỏ mesh gộp cả bàn tay (SkinnedMesh fp_arms_hand_*, fpHand.skinHand): hộp bao của nó trùm cả bàn tay → góc hộp nằm
    // ngoài da, đẩy tay oan. Khối gốc (đã ẩn) vẫn đúng hình và matrixWorld.
    if (!(o as THREE.Mesh).isMesh || !g || (o as THREE.SkinnedMesh).isSkinnedMesh) return;
    g.computeBoundingBox();
    const b = g.boundingBox!, c = b.getCenter(new THREE.Vector3());
    out.push({ o, c });
    // 8 góc khối lùi PROBE_IN về tâm: mép đốt / cạnh lòng bàn tay cắm vào súng dù tâm khối còn ở ngoài
    for (let k = 0; k < 8; k++) out.push({ o, c: new THREE.Vector3(k & 1 ? b.max.x : b.min.x, k & 2 ? b.max.y : b.min.y, k & 4 ? b.max.z : b.min.z).lerp(c, PROBE_IN) });
  });
  return out;
}

/**
 * Thân súng cứng (hệ súng; bỏ băng đạn, khoá nòng, tay bơm, vỏ đạn — các phần clip làm chuyển động) để đẩy bàn tay ra khi
 * clip đưa tay rời chỗ cầm (nạp đạn, khoe súng, kéo khoá) mà ngón / lòng bàn tay cắm vào thân. Điểm nằm trong một mesh
 * = tia từ điểm đi ra xa trục nòng cắt mặt của CHÍNH mesh đó số lẻ lần (các khối chồng nhau không triệt tiêu nhau).
 */
class BodyHull {
  private static C = 0.01;
  private cells = new Map<number, number[]>();
  private tri: Float32Array;
  private id: Int32Array;
  /** Trục nòng (hệ súng): đường song song +Z qua (axis.x, axis.y). */
  readonly axis = new THREE.Vector2();
  /** Hộp bao thân (hệ node dựng khối). */
  readonly box = new THREE.Box3();
  constructor(gun: THREE.Object3D, skip: (o: THREE.Object3D) => boolean) {
    gun.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(gun.matrixWorld).invert(), m = new THREE.Matrix4(), a = new THREE.Vector3(), box = new THREE.Box3();
    const out: number[] = [], ids: number[] = [];
    let mid = 0;
    gun.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || (mesh as THREE.SkinnedMesh).isSkinnedMesh || !mesh.visible || skip(o)) return;
      m.multiplyMatrices(inv, mesh.matrixWorld);
      const pos = mesh.geometry.getAttribute('position'), idx = mesh.geometry.index, n = idx ? idx.count : pos.count;
      for (let i = 0; i < n; i++) { a.fromBufferAttribute(pos, idx ? idx.getX(i) : i).applyMatrix4(m); out.push(a.x, a.y, a.z); box.expandByPoint(a); if (i % 3 === 0) ids.push(mid); }
      mid++;
    });
    this.tri = new Float32Array(out);
    this.id = new Int32Array(ids);
    const c = box.isEmpty() ? new THREE.Vector3() : box.getCenter(new THREE.Vector3());
    this.axis.set(c.x, c.y);
    this.box.copy(box);
    const C = BodyHull.C, T = this.tri;
    for (let t = 0; t < T.length / 9; t++) {
      const o = t * 9;
      const lo = [0, 1, 2].map((k) => Math.floor(Math.min(T[o + k], T[o + 3 + k], T[o + 6 + k]) / C));
      const hi = [0, 1, 2].map((k) => Math.floor(Math.max(T[o + k], T[o + 3 + k], T[o + 6 + k]) / C));
      for (let x = lo[0]; x <= hi[0]; x++) for (let y = lo[1]; y <= hi[1]; y++) for (let z = lo[2]; z <= hi[2]; z++) {
        const k = ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512);
        const l = this.cells.get(k);
        if (l) l.push(t); else this.cells.set(k, [t]);
      }
    }
  }
  /**
   * p (hệ súng) nằm trong một mesh thân súng → khoảng cách (m) đi theo d (đơn vị) tới lúc ra khỏi mesh đó; 0 nếu ở ngoài.
   * Chỉ xét tia dài len.
   */
  /** Bộ đệm dùng lại giữa các lần gọi depth (mỗi khung nạp đạn gọi hàng trăm lần): dấu tam giác đã xét, chẵn lẻ / lối ra theo mesh. */
  private seen: Int32Array | null = null;
  private stamp = 0;
  private par: Int32Array | null = null;
  private exit: Float64Array | null = null;
  depth(p: THREE.Vector3, d: THREE.Vector3, len: number): number {
    // Điểm ngoài hộp bao cả thân thì không thể nằm trong mesh nào (kết quả như cũ: 0), bỏ qua dò tia
    if (!this.box.containsPoint(p)) return 0;
    const C = BodyHull.C, T = this.tri, ID = this.id;
    if (!this.seen) {
      let nm = 0;
      for (let i = 0; i < ID.length; i++) nm = Math.max(nm, ID[i] + 1);
      this.seen = new Int32Array(ID.length);
      this.par = new Int32Array(nm);
      this.exit = new Float64Array(nm);
    }
    const seen = this.seen, par = this.par!, exit = this.exit!;
    if (++this.stamp >= 0x7fffffff) { seen.fill(0); this.stamp = 1; }
    const st = this.stamp;
    par.fill(0);
    exit.fill(Infinity);
    let any = false;
    for (let s = 0; s <= len; s += C / 2) {
      const l = this.cells.get(((Math.floor((p.x + d.x * s) / C) + 512) * 1024 + (Math.floor((p.y + d.y * s) / C) + 512)) * 1024 + (Math.floor((p.z + d.z * s) / C) + 512));
      if (!l) continue;
      for (let li = 0; li < l.length; li++) {
        const t = l[li];
        if (seen[t] === st) continue;
        seen[t] = st;
        const o = t * 9;
        const e1x = T[o + 3] - T[o], e1y = T[o + 4] - T[o + 1], e1z = T[o + 5] - T[o + 2];
        const e2x = T[o + 6] - T[o], e2y = T[o + 7] - T[o + 1], e2z = T[o + 8] - T[o + 2];
        const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const iv = 1 / det, sx = p.x - T[o], sy = p.y - T[o + 1], sz = p.z - T[o + 2];
        const u = (sx * px + sy * py + sz * pz) * iv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
        const v = (d.x * qx + d.y * qy + d.z * qz) * iv;
        if (v < 0 || u + v > 1) continue;
        const tt = (e2x * qx + e2y * qy + e2z * qz) * iv;
        if (tt < 0 || tt > len) continue;
        const k = ID[t];
        par[k]++;
        if (tt < exit[k]) exit[k] = tt;
        any = true;
      }
    }
    if (!any) return 0;
    let best = 0;
    for (let k = 0; k < par.length; k++) if (par[k] % 2 === 1) best = Math.max(best, exit[k]);
    return best;
  }
}

/** Ngón f (0 = cái) của tư thế hiện tại có điểm nào nằm trong thân súng không (tâm + góc khối đốt, hệ súng). */
function fingerInside(h: FingerHand, hull: BodyHull, f: number): boolean {
  for (let k = 0; k < 3; k++) for (const o of h.j[f][k].children) {
    const g = (o as THREE.Mesh).geometry;
    if (!g) continue;
    g.computeBoundingBox();
    const b = g.boundingBox!, c = b.getCenter(_uc);
    for (let i = 0; i < 9; i++) {
      _up.copy(c);
      if (i < 8) _up.set(i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z).lerp(c, PROBE_IN);
      _up.applyMatrix4(o.matrixWorld);
      if (hull.depth(_up, _ux.set(1, 0, 0), UNCLIP.ray) > 0 && hull.depth(_up, _ux.set(-1, 0, 0), UNCLIP.ray) > 0) return true;
      // Mesh hở (thân không kín theo trục X) lọt phép dò ±X → dò thêm 3 tia chéo, đa số 2/3 lẻ = trong thân
      let n = 0;
      for (const d of DIAG) if (hull.depth(_up, _ux.copy(d), UNCLIP.ray) > 0 && ++n >= 2) return true;
    }
  }
  return false;
}
/**
 * Duỗi ngón đang cắm vào súng (giải chạm chỉ xét mặt lòng ngón khi gập, nên mép đốt / đốt bàn ngón cái vẫn có thể nằm trong
 * thân): mỗi bước bớt gập UNCLIP.step ở hai khớp ngoài (ngón cái: thêm bớt đối ngón), tối đa UNCLIP.n bước.
 */
function unclip(h: FingerHand, frame: THREE.Matrix4, hull: BodyHull, pose: HandPose, first = 1) {
  h.root.matrixAutoUpdate = false;
  h.root.matrix.copy(frame);
  const inside = () => { setPose(h, pose); h.root.updateMatrixWorld(true); return fingerInside(h, hull, 0); };
  // Ngón cái: thử từng hướng (bớt cong hai đốt ngoài, gập / duỗi gốc, khép / dang) — chọn hướng ra khỏi súng ít bước nhất
  if (inside()) {
    const save = [...pose.t];
    let best: number[] | null = null, bestN = Infinity;
    for (const [idx, sg] of THUMB_TRY) {
      pose.t = [...save];
      for (let n = 1; n <= UNCLIP.n && n < bestN; n++) {
        for (const i of idx) pose.t[i] += sg * UNCLIP.step;
        if (!inside()) { best = [...pose.t]; bestN = n; break; }
      }
    }
    pose.t = best ?? save;
  }
  for (let f = first; f < 5; f++) {
    for (let n = 0; n < UNCLIP.n; n++) {
      setPose(h, pose);
      h.root.updateMatrixWorld(true);
      if (!fingerInside(h, hull, f)) break;
      const p = pose.f[f - 1]; p[2] -= UNCLIP.step; p[3] -= UNCLIP.step; p[1] -= UNCLIP.step * 0.5;
    }
  }
}
/** Đệm ngón trỏ so với mặt trước lưỡi cò (m, theo nòng): lúc đặt hờ và lúc bóp. */
const TRIG_REST = 0.003, TRIG_PULL = -0.006;
/** Các chỗ đặt ngón trỏ quanh lưỡi cò (vào trong tay, lên, tới nòng; m), gần giữa lưỡi cò nhất đứng trước. */
const TRIG_TRY = (() => {
  const l: [number, number, number][] = [];
  for (const x of [0, 0.003, 0.006, 0.009]) for (const y of [0.004, 0.002, 0, -0.002, -0.004, -0.006, -0.008, -0.01, -0.012]) for (const z of [0, 0.002, 0.004, 0.006]) l.push([x, y, z]);
  const cost = ([x, y, z]: number[]) => x * 0.8 + Math.abs(y) + z * 2;
  return l.sort((a, b) => cost(a) - cost(b));
})();
/**
 * Ngón trỏ đặt giữa lưỡi cò mà chạm bụng súng / vòng cò → dời chỗ đặt dọc lưỡi cò tới chỗ ngón nằm gọn trong vòng cò. Trước đây
 * unclip duỗi thẳng ngón ra ngoài nên lúc bắn ngón không bóp cò (người dùng 2026-12-29). Không có chỗ nào thì để unclip xử lý.
 */
function seatTrigger(side: Side, h: FingerHand, frame: THREE.Matrix4, hull: BodyHull, trig: THREE.Vector3, dz: number, pose: HandPose) {
  h.root.matrixAutoUpdate = false;
  h.root.matrix.copy(frame);
  const inside = () => { setPose(h, pose); h.root.updateMatrixWorld(true); return fingerInside(h, hull, 1); };
  if (!inside()) return;
  const save = pose.f[0], s = side === 'R' ? 1 : -1, P = new THREE.Vector3();
  // Đặt hờ mà vướng (Bizon: ổ đạn sát trước cò) thì đặt ngón sát lưỡi cò hơn
  for (const d of dz > 0 ? [dz, 0, -0.003] : [dz]) for (const [x, y, z] of TRIG_TRY) {
    P.copy(trig); P.x -= s * x; P.y += y; P.z += d + z;
    if (reachFinger(side, frame, 1, P, pose, true) < 0.004 && !inside()) return;
  }
  pose.f[0] = save;
}
/** Hậu kiểm ngón: tia dò (m), bước duỗi (rad), số bước tối đa. */
const UNCLIP = { ray: 0.25, step: 0.06, n: 30 };
/** Các hướng thử cho ngón cái: [chỉ số trong HandPose.t, dấu]. */
const THUMB_TRY: [number[], number][] = [[[3, 4], -1], [[0], -1], [[0], 1], [[2], -1], [[2], 1], [[1], -1], [[1], 1]];
const DIAG = [new THREE.Vector3(0.577, 0.577, 0.577), new THREE.Vector3(-0.7, 0.1, 0.7), new THREE.Vector3(0.1, -0.7, -0.7)].map((v) => v.normalize());
const _uc = new THREE.Vector3(), _up = new THREE.Vector3(), _ux = new THREE.Vector3();
const hullCache = new Map<string, BodyHull>();
/** Đẩy tay khỏi thân súng (ngang, ra phía của tay): tia dò dài ray (m), khe chừa gap (m), số lượt đẩy – giải IK lại; trọng số mục tiêu style từ full trở lên thì đẩy đủ (dưới đó giảm dần, tay đang về chỗ cầm không bị đẩy văng). */
const PUSH = { ray: 0.2, gap: 0.003, iter: 4, full: 0.08, mid: 0.01 };
const MOVING = /^(Magazine|Bolt|Pump|Shell|PinRing|FingerHand_)/;

/** Lò xo lọc đích cổ tay (rad/s): ~0,1 s ổn định; tốc lọc hướng bàn tay (1/s). */
export const TARGET_OMEGA = 32, TARGET_QW = 22;
/** Tốc tiến của cú đẩy tay ra khỏi thân súng (1/s): ~50 ms. */
export const PUSH_RATE = 20;
/** Tốc lọc dời / xoay gốc súng của style nạp (1/s). */
export const GUN_RATE = 30;
const _pr = new THREE.Vector3(), _zero3 = new THREE.Vector3(), _qId = new THREE.Quaternion();
const _sx = new THREE.Vector3(), _sa = new THREE.Vector3(), _sm = new THREE.Matrix4(), _sgq = new THREE.Quaternion(), _sxq = new THREE.Quaternion(), _sr = new THREE.Matrix4(), _so = new THREE.Matrix4();

export class FpHands {
  private arms: Arm[] = [];
  private gun: THREE.Object3D;
  private mag: THREE.Object3D | null;
  private trig = 0;
  private trigL = 0;
  private pose = clonePose(POSES.relaxed);
  private tmp = clonePose(POSES.relaxed);
  private gunInv = new THREE.Matrix4();
  /** 1 − trọng số bám súng của tay trái (tay phải đọc giá trị khung trước vì tay phải được tính trước). */
  private leftOff = 0;
  /** Chỉ súng (có báng): dao / lựu không đẩy. */
  private hull: BodyHull | null = null;
  private parts: { node: THREE.Object3D; hull: BodyHull }[] = [];

  /** scene: bản sao fp đã có bàn tay (fitFingerHands), đang ở tư thế Idle; weapon: tên khẩu (không có _vN). */
  /** Style nạp đạn thủ tục (fpReloadApi): tên khẩu, gốc viewmodel + tư thế gốc, vị trí gốc của băng; mẫu khung này. */
  private weapon: string;
  private root: THREE.Object3D;
  private rootPos = new THREE.Vector3();
  private rootQuat = new THREE.Quaternion();
  private magBase: THREE.Vector3 | null = null;
  private styled = false;
  private rs: ReloadSample | null = null;
  /** Mẫu khung này là cú lên đạn lúc rút súng (mục tiêu = chỗ kẹp ngón, không phải cổ tay). */
  private racking = false;
  /** Băng đang nằm trong tay trái: khung băng trong hệ xương bàn tay; null = băng không ở trong tay. */
  private magHold: THREE.Matrix4 | null = null;
  /** Nhịp đổi băng khung này: −1 không chạy, 0 băng theo nhịp (trong ổ), 1 băng trong tay; ẩn băng; khung băng (hệ súng). */
  private magSwap = -1;
  /** Ngón cái tay phải nhấc khỏi báng khi băng trượt qua (rút ra / cắm vào), 0..1 — xem MAG_THUMB. */
  private thumbLift = 0;
  /** Súng đôi (fpReloadDual.ts): khẩu trái, băng của nó, cách nắm băng, mẫu khung này, dáng gốc của hai khẩu trước khi dời. */
  private gunL: THREE.Object3D | null = null;
  private magL: THREE.Object3D | null = null;
  private grasp: DualGrasp | null = null;
  private dual: DualSample | null = null;
  /** Mức cẳng tay đi thẳng theo bàn tay khi súng đôi đang nạp (0 lúc cầm). */
  private dualFore = 0;
  private dualBase = new Map<THREE.Object3D, { p: THREE.Vector3; q: THREE.Quaternion; lp: THREE.Vector3; lq: THREE.Quaternion }>();
  private magHide = false;
  private magAt = new THREE.Matrix4();
  private magQuat = new THREE.Quaternion();

  constructor(scene: THREE.Object3D, weapon: string) {
    this.weapon = weapon;
    this.root = scene;
    this.rootPos.copy(scene.position);
    this.rootQuat.copy(scene.quaternion);
    this.gun = scene.getObjectByName('Weapon_' + weapon) ?? scene;
    // Tay trái nắm lại khi tới gần băng đạn (nạp đạn) hoặc khoen chốt lựu (rút chốt)
    this.mag = this.gun.getObjectByName('Magazine') ?? this.gun.getObjectByName('PinRing') ?? null;
    if (this.mag) { this.magBase = this.mag.position.clone(); this.magQuat.copy(this.mag.quaternion); }
    const spec = FP_GRIPS[weapon];
    scene.updateWorldMatrix(true, true);
    const skip = (o: THREE.Object3D) => { for (let p: THREE.Object3D | null = o; p && p !== this.gun; p = p.parent) if (MOVING.test(p.name)) return true; return false; };
    if (spec?.right) {
      this.hull = hullCache.get(weapon) ?? new BodyHull(this.gun, skip);
      hullCache.set(weapon, this.hull);
      // Phần chuyển động (băng đạn, tay bơm): khối riêng trong hệ của node đó — style nạp đạn có thể đưa chúng vào tay
      for (const n of ['Magazine', 'Pump']) {
        const node = this.gun.getObjectByName(n);
        if (!node) continue;
        const key = `${weapon}#${n}`;
        const hull = hullCache.get(key) ?? new BodyHull(node, (o) => /^FingerHand_/.test(o.name));
        hullCache.set(key, hull);
        this.parts.push({ node, hull });
      }
    }   // cả gốc viewmodel đã dời → mốc ref cùng hệ với anchor
    this.gunInv.copy(this.gun.matrixWorld).invert();
    const ds = DUAL_SPEC[weapon];
    if (ds && spec?.leftGun && this.mag) {
      this.gunL = scene.getObjectByName(spec.leftGun.node) ?? null;
      this.magL = this.gunL?.getObjectByName('Magazine_L') ?? null;
      this.grasp = magGrip(this.gun, this.mag, `${weapon}/dual`, ds.top);
      if (this.grasp && ds.thumb) this.grasp = { ...this.grasp, pose: { ...this.grasp.pose, t: this.grasp.pose.t.map((v, i) => i ? v : v + ds.thumb!) as HandPose['t'] } };
    }
    let rightGun: { side: Side; frame: THREE.Matrix4; pose: HandPose } | undefined;
    // Súng dài (không phải súng lục, không phải súng đôi): tay gập như cầm AK thật — xem GRIP_BENT
    const long = !!spec?.right && !spec.leftGun && spec.left?.mode !== 'pistol';
    for (const side of ['R', 'L'] as Side[]) {
      const hand = findHand(scene, side);
      const bone = scene.getObjectByName('Hand_' + side);
      const lower = scene.getObjectByName('LowerArm_' + side), upper = scene.getObjectByName('UpperArm_' + side);
      if (!hand || !bone || !lower || !upper) continue;
      // Súng đôi: tay trái cầm khẩu thứ hai — node riêng dưới WeaponSocket_L, không nằm trong súng chính
      const lg = side === 'L' ? spec?.leftGun : undefined;
      const gunNode = (lg && scene.getObjectByName(lg.node)) || this.gun;
      // Tay cầm đứng phía trước (AUG): tay trái nắm như tay phải nắm báng, trên chính súng (GripSpec.foregrip)
      const fg = side === 'L' && !lg ? spec?.foregrip : undefined;
      const grip = side === 'R' ? spec?.right : lg && gunNode !== this.gun ? lg : fg;
      // Dao / lựu (hold): khung cầm = cầm thân lựu như lon (hold.grip), hoặc cổ tay của clip gốc lúc đứng yên (hệ vật)
      const holdFrame = side === 'R' && !grip && spec?.hold
        ? spec.hold.saber ? saberFrame(spec.hold.saber) : spec.hold.grip ? gripFrame(spec.hold.grip, 'R') : new THREE.Matrix4().copy(this.gunInv).multiply(bone.matrixWorld)
        : null;
      const gunFrame = grip ? gripFrame(side === 'R' && long ? { ...grip, index: grip.index + GRIP_BENT.drop } : grip, side, side === 'R' && long ? grip.down ?? GRIP_BENT.down : fg ? fg.down ?? GRIP_BENT.down : undefined) : holdFrame ?? (side === 'L' && spec?.left ? leftFrame(spec.left) : null);
      const other = side === 'L' && !grip && spec?.left?.mode === 'pistol' && rightGun ? rightGun : undefined;
      const solved = gunFrame ? solve(gunNode, `${weapon}/${side}`, side, gunFrame, grip ? (side === 'R' ? { right: grip } : fg ? { foregrip: fg } : { leftGun: lg }) : spec!, other, side === 'R' && long) : null;
      if (side === 'R' && gunFrame && solved) rightGun = { side: 'R', frame: gunFrame, pose: solved.grip };
      // Tay đỡ bám theo node con (tay bơm shotgun): đổi khung cầm sang hệ node đó
      const nodeName = side === 'L' && !grip ? spec?.left?.node : undefined;
      const anchor = (nodeName && gunNode.getObjectByName(nodeName)) || gunNode;
      const toAnchor = new THREE.Matrix4().copy(anchor.matrixWorld).invert().multiply(gunNode.matrixWorld);
      const frame = gunFrame ? gunFrame.clone().premultiply(toAnchor) : null;
      const anchorInv = new THREE.Matrix4().copy(anchor.matrixWorld).invert();
      // Vị trí cổ tay lúc đứng yên (hệ anchor): mốc để biết clip đang để tay ở chỗ cầm hay đã đưa đi
      // Dao (hold.saber): đọc thẳng bone.matrixWorld (cùng lượt scene.updateMatrixWorld với anchorInv). getWorldPosition
      // cập nhật cả node cha ngoài `scene` (gốc viewmodel đã dời) trong khi anchor.matrixWorld vẫn tính theo cha cũ → mốc lệch
      // đúng bằng độ dời gốc (~5 cm), trọng số cầm tụt còn ~0,6 ngay khi đứng yên.
      const ref = frame ? (side === 'R' && !grip && spec?.hold?.saber ? new THREE.Vector3().setFromMatrixPosition(bone.matrixWorld) : bone.getWorldPosition(new THREE.Vector3())).applyMatrix4(anchorInv) : null;
      const sh = (side === 'R' ? spec?.shoulderR : spec?.shoulderL) ?? FP_SHOULDER[side];
      const elbow = (side === 'L' && !grip && spec?.left?.mode === 'mag') || (side === 'R' && long) || !!fg;
      this.arms.push({ side, hand, upper, lower, bone, anchor, frame, ref, solved, w: 0, orig: upper.position.clone(), shoulder: V3(sh), pole: V3(FP_SHOULDER.pole[side]).normalize(), real: V3((side === 'R' && spec?.realR) || FP_SHOULDER.real[side]), foreR: side === 'R' ? spec?.foreR : undefined, elbow, dev: side === 'R' && !grip ? spec?.hold?.saber?.dev ?? 0 : 0,
        fore: fg ? fg.fore ?? null : side === 'L' && !grip && spec?.left?.mode === 'mag' ? spec.left.fore ?? null : null,
        fk: [upper, lower, bone].map((b) => b.quaternion.clone()), ik: [0, 1, 2].map(() => new THREE.Quaternion(NaN, NaN, NaN, NaN)),
        probes: probes(hand), wm: 0, dm: Infinity, pinch: new THREE.Vector3(side === 'R' ? PINCH_AT[0] : -PINCH_AT[0], PINCH_AT[1], PINCH_AT[2]),
        mag: side === 'L' && (!grip || (!!fg && !!CLIP_FIT[weapon]?.reload?.swap)) && spec?.right && this.mag?.name === 'Magazine' ? magGrip(this.gun, this.mag, `${weapon}/Lmag`, spec.magTop, spec.magShift) : null,
        fs: side === 'L' ? FOREARM_L : 1, ls: lower.scale.clone(), hs: bone.scale.clone() });
    }
    // Bộ tư thế tay trái theo khoá (fpLeftPose): chỉ khi tay trái có chỗ cầm trên chính súng
    const la = this.arms.find((x) => x.side === 'L');
    if (LEFT_POSE_ON && la?.frame && spec?.right && !spec.leftGun) {
      const magwell = this.mag?.name === 'Magazine' ? this.mag.getWorldPosition(new THREE.Vector3()).applyMatrix4(new THREE.Matrix4().copy(this.gun.matrixWorld).invert()) : null;
      const drv = new LeftPoseDriver(weapon, {
        gun: this.gun, box: this.hull?.box ?? null,
        restGrip: (pos, quat) => {
          la.anchor.updateWorldMatrix(true, false);
          _lm.copy(this.gun.matrixWorld).invert().multiply(la.anchor.matrixWorld).multiply(la.frame!).decompose(pos, quat, _ls);
        },
        magAnchor: (out) => {
          if (this.magSwap === 0) { out.setFromMatrixPosition(this.magAt); return true; }
          if (la.mag) { out.setFromMatrixPosition(la.mag.rest); return true; }
          return false;
        },
        magwell: (out) => { if (la.mag) { out.setFromMatrixPosition(la.mag.rest); return true; } if (magwell) { out.copy(magwell); return true; } return false; },
      });
      this.lp = drv.any ? drv : null;
    }
  }
  private cam: THREE.Camera | null | undefined;
  /**
   * Chặn che màn hình (hệ camera): cổ tay trái không gần camera hơn chỗ cầm nghỉ quá SCREEN_GUARD.near, và không lọt vào
   * vùng giữa màn hình (cx × cy của nửa khung nhìn VM) — đẩy xuống hoặc sang trái, đường ngắn hơn. Theo trọng số e.
   */
  private guard(tp: THREE.Vector3, e: number) {
    if (this.cam === undefined) { let o: THREE.Object3D | null = this.root; while (o && !(o as THREE.Camera).isCamera) o = o.parent; this.cam = (o as THREE.Camera | null) ?? null; }
    const cam = this.cam;
    if (!cam || !this.lp) return;
    cam.updateWorldMatrix(true, false);
    _gm.copy(cam.matrixWorld).invert();
    const G = SCREEN_GUARD;
    _gp.copy(tp).applyMatrix4(_gm);
    this.lp.restWorld(_gr).applyMatrix4(_gm);
    const minD = -_gr.z - G.near;
    if (-_gp.z < minD) _gp.z = -minD;
    const d = Math.max(0.05, -_gp.z), th = Math.tan((G.fov * Math.PI) / 360);
    const bx = G.cx * G.aspect * th * d, by = G.cy * th * d;
    if (Math.abs(_gp.x) < bx && Math.abs(_gp.y) < by) {
      const dy = _gp.y + by, dx = _gp.x + bx;
      if (dy <= dx) _gp.y = -by; else _gp.x = -bx;
    }
    _gp.applyMatrix4(cam.matrixWorld);
    tp.lerp(_gp, e);
  }
  /** Bộ tư thế tay trái theo khoá (null = khẩu chưa có clip → cách cũ). */
  private lp: LeftPoseDriver | null = null;
  /** Mức tay trái rời chỗ cầm do bộ tư thế (trọng số × độ xa), khung này. */
  private lpAway = 0;

  /** dt khung hiện tại (cho lọc cú đẩy). */
  private fdt = 0;
  private gOff = new THREE.Vector3();
  private gRot = new THREE.Quaternion();
  private gOff1 = new THREE.Vector3();
  private gRot1 = new THREE.Quaternion();
  /**
   * Cú đẩy tay ra khỏi thân súng, lọc theo thời gian: cú đẩy thô bật / tắt theo va chạm hộp bao (5–10 cm trong 1 khung);
   * ở đây độ đẩy thực tiến về độ đẩy thô theo mũ (PUSH_RATE), kể cả khi thôi đẩy (k = 0) thì nhả dần.
   */
  private pushSmooth(a: Arm, tp: THREE.Vector3, fq: THREE.Quaternion, pole: THREE.Vector3, twist: number, k: number, move = false) {
    if (!a.pd) { a.pd = new THREE.Vector3(); a.ps = 0; a.pv = new THREE.Vector3(); }
    const raw = k > 0 && this.hull ? this.pushOut(a, tp, fq, pole, twist, k, move) : 0;
    // Vectơ đẩy (hệ súng) lọc theo mũ: phía đẩy đổi bên (trái ↔ phải trục nòng) cũng không nhảy gấp đôi
    // Theo clip gốc (move): đẩy tối đa CLIP_PUSH_MAX — đẩy đủ làm tay lệch hẳn khỏi đường clip cũ (Nova: tay giơ trên súng)
    _pr.copy(a.pd).multiplyScalar(move ? Math.min(raw, this.fit.push ?? CLIP_PUSH_MAX) : raw);
    const kk = this.fdt > 0.1 ? 1 : 1 - Math.exp(-PUSH_RATE * this.fdt);
    a.pv!.lerp(_pr, kk);
    _pr.subVectors(a.pv!, _pb.copy(a.pd).multiplyScalar(raw));
    if (_pr.lengthSq() < 1e-8) return;
    // Đặt lại theo độ đẩy đã lọc: dời cổ tay + vai ảo theo phần chênh (hệ thế giới) rồi giải IK lại
    this.gun.updateWorldMatrix(true, false);
    _pb.copy(_pr).transformDirection(this.gun.matrixWorld).multiplyScalar(_pr.length());
    tp.add(_pb);
    a.upper.updateMatrixWorld(true);
    a.upper.getWorldPosition(_pp).add(_pb);
    a.upper.position.copy(a.upper.parent!.worldToLocal(_pp));
    a.upper.updateMatrixWorld(true);
    if (move) return;
    twoBone(a.upper, a.lower, a.bone, tp, fq, pole, twist);
    if (a.ik) { a.ik[0].copy(a.upper.quaternion); a.ik[1].copy(a.lower.quaternion); a.ik[2].copy(a.bone.quaternion); }
  }

  /** Đẩy thô; trả độ đẩy tổng (m) dọc a.pd (hệ súng). move: chỉ tịnh tiến cả cánh tay (giữ góc khớp của clip), không giải IK. */
  private pushOut(a: Arm, tp: THREE.Vector3, fq: THREE.Quaternion, pole: THREE.Vector3, twist: number, k: number, move = false): number {
    this.gun.updateWorldMatrix(true, true);
    const G = this.gun.matrixWorld;
    let tot = 0;
    // Đẩy ngang ra phía của tay (phải → −X súng, trái → +X): đẩy theo trục nòng dễ đẩy tay xuyên sang ống ngắm / tay cầm khác
    // Phía đẩy = phía cổ tay đang ở so với trục nòng (tay trái vòng sang kéo tay khoá bên phải thì đẩy sang phải)
    _pp.copy(tp).applyMatrix4(_pm.copy(G).invert());
    const sx = Math.abs(_pp.x - this.hull!.axis.x) > PUSH.mid ? Math.sign(_pp.x - this.hull!.axis.x) : a.side === 'R' ? -1 : 1;
    const dW = _pw.set(sx, 0, 0).transformDirection(G);
    a.pd!.set(sx, 0, 0);
    const hulls = [{ node: this.gun, hull: this.hull! }, ...this.parts.filter((p) => p.node.visible && p.node.scale.x > 0.01)];
    for (let it = 0; it < PUSH.iter; it++) {
      a.upper.updateMatrixWorld(true);
      let best = 0;
      for (const h of hulls) {
        const inv = _pm.copy(h.node.matrixWorld).invert();
        _pd.copy(dW).transformDirection(inv);
        for (const pr of a.probes) {
          _pp.copy(pr.c).applyMatrix4(pr.o.matrixWorld).applyMatrix4(inv);
          best = Math.max(best, h.hull.depth(_pp, _pd, PUSH.ray));
        }
      }
      if (best <= 0) break;
      _pb.copy(dW);
      _pb.multiplyScalar((best + PUSH.gap) * k);
      tot += (best + PUSH.gap) * k;
      tp.add(_pb);
      // Dời cả vai ảo cùng độ đẩy: cánh tay tịnh tiến theo bàn tay, IK không bị giới hạn tầm với giữ bàn tay lại trong súng
      a.upper.getWorldPosition(_pp).add(_pb);
      a.upper.position.copy(a.upper.parent!.worldToLocal(_pp));
      a.upper.updateMatrixWorld(true);
      if (move) continue;
      twoBone(a.upper, a.lower, a.bone, tp, fq, pole, twist);
      if (a.ik) { a.ik[0].copy(a.upper.quaternion); a.ik[1].copy(a.lower.quaternion); a.ik[2].copy(a.bone.quaternion); }
    }
    return tot;
  }

  /**
   * Style nạp đạn thủ tục (fpReloadApi.ts): lấy mẫu khung này; dời / xoay gốc viewmodel (hệ cha, ~hệ camera), đặt / ẩn băng.
   * Hết nạp hoặc khẩu không có style → trả gốc viewmodel và băng về như cũ (một lần).
   */
  private partBase = new Map<string, { o: THREE.Object3D; p: THREE.Vector3; q: THREE.Quaternion; vis: boolean }>();
  /** Đặt các vật của style (ReloadSample.parts) sau khi tay trái đã giải IK: vật đang cầm bám đúng bàn tay thật. Hết nạp thì trả chỗ cũ. */
  private placeParts(bone: THREE.Object3D | null) {
    const parts = this.rs?.parts;
    if (!parts) {
      for (const b of this.partBase.values()) { b.o.position.copy(b.p); b.o.quaternion.copy(b.q); b.o.visible = b.vis; }
      this.partBase.clear();
      return;
    }
    bone?.updateWorldMatrix(true, false);
    for (const part of parts) {
      let b = this.partBase.get(part.name);
      if (!b) {
        const o = part.name === 'Magazine' ? this.mag : this.gun.getObjectByName(part.name);
        if (!o) continue;
        const mag = o === this.mag;
        b = { o, p: (mag && this.magBase ? this.magBase : o.position).clone(), q: (mag ? this.magQuat : o.quaternion).clone(), vis: mag || o.visible };
        this.partBase.set(part.name, b);
      }
      _m.multiplyMatrices(this.gun.matrixWorld, part.m).premultiply(_pm.copy(b.o.parent!.matrixWorld).invert()).decompose(b.o.position, b.o.quaternion, _ts);
      if (part.inHand && part.k > 0.001 && bone) {
        _m.multiplyMatrices(bone.matrixWorld, part.inHand).premultiply(_pm.copy(b.o.parent!.matrixWorld).invert()).decompose(_tp2, _lq, _ts);
        b.o.position.lerp(_tp2, part.k); b.o.quaternion.slerp(_lq, part.k);
      }
      b.o.visible = part.visible;
      b.o.updateMatrixWorld(true);
    }
  }

  /** Camera góc nhìn thứ nhất chứa cánh tay này. */
  private camOf(): THREE.Object3D {
    let cam: THREE.Object3D = this.root;
    while (cam.parent && !(cam as THREE.Camera).isCamera) cam = cam.parent;
    return cam;
  }
  /**
   * Súng đôi đang nạp: dời / xoay từng khẩu quanh chỗ nắm báng (hệ camera) và đặt hai băng theo {@link sampleDual}. Mixer không ghi
   * lại xương đứng yên nên phải trả dáng gốc của khung trước rồi mới dời tiếp (như knifeInspect).
   */
  private poseDual(s: HandState) {
    const was = this.dual;
    this.dual = s.reload && this.grasp && this.gunL && this.magL ? sampleDual(this.weapon, clamp01(s.reload.t / Math.max(1e-3, s.reload.dur)), s.reload.dur, this.grasp) : null;
    const d = this.dual, u = s.reload ? s.reload.t / Math.max(1e-3, s.reload.dur) : 0;
    this.dualFore = d ? smooth(0, 0.06, u) * (1 - smooth(0.94, 1, u)) : 0;
    if (!d && !was) return;
    const cam = this.camOf();
    for (const [node, side, mag] of [[this.gun, d?.R, this.mag!], [this.gunL!, d?.L, this.magL!]] as const) {
      const b = this.dualBase.get(node);
      if (b && node.position.equals(b.lp) && node.quaternion.equals(b.lq)) { node.position.copy(b.p); node.quaternion.copy(b.q); }
      if (!side) { node.visible = true; mag.visible = true; mag.position.copy(this.magBase!); mag.quaternion.copy(this.magQuat); node.updateMatrixWorld(true); continue; }
      const n = b ?? { p: new THREE.Vector3(), q: new THREE.Quaternion(), lp: new THREE.Vector3(), lq: new THREE.Quaternion() };
      n.p.copy(node.position); n.q.copy(node.quaternion);
      node.updateWorldMatrix(true, false);
      _m.copy(cam.matrixWorld).invert().multiply(node.matrixWorld).decompose(_tp, _tq, _ts);
      _m.compose(_tp.add(side.p), _tq.premultiply(side.q), _ts).premultiply(cam.matrixWorld).premultiply(_pm.copy(node.parent!.matrixWorld).invert()).decompose(node.position, node.quaternion, _ts);
      n.lp.copy(node.position); n.lq.copy(node.quaternion);
      this.dualBase.set(node, n);
      side.mag.decompose(mag.position, mag.quaternion, _ts);
      mag.visible = side.magOn && !side.hand;
      node.visible = !side.hand;   // khẩu đang cất (đã khuất dưới mép màn hình): ẩn hẳn như đã cho vào bao, tay áo khỏi quẹt qua
      node.updateMatrixWorld(true);
    }
    if (!d) this.dualBase.clear();
  }

  private applyStyle(s: HandState) {
    const style = s.reload ? reloadStyleOf(this.weapon) : undefined;
    this.openMix = -1; this.overW = 0;   // handleRack đặt lại nếu đang kéo tay khoá
    const tube = s.muffle !== undefined && hasMuffle(this.weapon as WeaponId) ? sampleMuffle(this.weapon as MuffleGun, s.muffle) : null;
    this.rs = tube ? tube : style && s.reload ? style.sample(this.weapon, s.reload.t, s.reload.dur, this.gun) : s.draw && !s.reload ? this.rackSample(s.draw) : null;
    this.racking = !s.reload && !tube && !!this.rs;
    this.magSwap = -1; this.thumbLift = 0;
    if (s.reload && this.rs && !this.rs.parts) this.swapMag(this.rs, s.reload.t / Math.max(1e-3, s.reload.dur));
    else if (s.draw && !s.reload) this.drawMagIn(s.draw);
    // Bộ tư thế tay trái: chạy sau nhịp đổi băng (neo 'mag' đọc vị trí băng của nhịp); đích tay trái của style / kéo khoá
    // nhường dần theo trọng số bộ tư thế (style vẫn lo súng, băng, tay phải)
    this.lpAway = 0;
    if (this.lp) {
      this.lp.update({ dt: s.dt, fire: s.fire, reload: s.reload, draw: s.draw && !s.reload ? s.draw : undefined, inspect: s.inspect });
      if (this.lp.e > 0.001) {
        this.lpAway = this.lp.e * smooth(GRIP_SNAP[0], GRIP_SNAP[1], this.lp.away);
        if (this.rs?.leftTarget) this.rs.leftTarget.w *= 1 - this.lp.e;
      }
      // Nạp theo clip: băng theo tay (nhịp suy từ khoá clip), không theo MAG_SWAP
      const la = this.arms.find((x) => x.side === 'L');
      if (this.lp.action === 'reload' && this.lp.e > 0.3 && la?.mag && this.mag?.name === 'Magazine') {
        this.magSwap = this.lp.magState ? 1 : 0;
        this.magAt.copy(la.mag.rest);
        this.magHide = this.lp.magHide;
      }
    }
    const rs = this.rs;
    // Dời / xoay gốc súng của style lọc theo thời gian (đầu / cuối lượt nạp, style đổi pha không bật phụt 5–10 cm)
    const kg = s.dt > 0.1 ? 1 : 1 - Math.exp(-GUN_RATE * s.dt);
    // Hai tầng lọc mũ nối tiếp: vị trí lẫn vận tốc đều liền (style nhảy đích thì súng tăng tốc dần, không giật)
    this.gOff1.lerp(rs?.gunOffset ?? _zero3, kg);
    this.gRot1.slerp(rs?.gunRot ? _mq.setFromEuler(rs.gunRot) : _qId, kg);
    this.gOff.lerp(this.gOff1, kg);
    this.gRot.slerp(this.gRot1, kg);
    const moving = this.gOff.lengthSq() > 1e-10 || 1 - Math.abs(this.gRot.w) > 1e-8;
    if (!rs && !this.styled && !moving) return;
    this.styled = !!rs || moving;
    this.root.position.copy(this.rootPos);
    this.root.quaternion.copy(this.rootQuat);
    this.root.position.add(this.gOff);
    this.root.quaternion.premultiply(this.gRot);
    if (this.mag && this.magBase) {
      this.mag.visible = rs?.magVisible ?? true;
      if (rs?.magPos) {
        this.root.updateMatrixWorld(true);
        this.mag.position.copy(rs.magPos).applyMatrix4(this.gun.matrixWorld);
        this.mag.parent!.worldToLocal(this.mag.position);
        this.mag.quaternion.copy(this.magQuat);
      } else { this.mag.position.copy(this.magBase); this.mag.quaternion.copy(this.magQuat); }
    }
    this.root.updateMatrixWorld(true);
  }

  /**
   * Rút súng: cú lên đạn của fpDraw — tay với tới chỗ lên đạn rồi kéo lùi theo rackBack. Súng lục: tay trái kẹp đuôi bệ
   * trượt (trên – sau thân). Súng có khoá nòng (Bolt): tay phải kẹp cần khoá. Súng dài khác: tay trái kẹp tay khoá bên phải
   * hộp khoá (trên băng đạn). Shotgun bơm: tay trái đã ở tay bơm, không đè. Chỉ vị trí tay — không đổi biên độ súng.
   */
  private rackSample(d: NonNullable<HandState['draw']>): ReloadSample | null {
    if (!this.hull || d.rackAt >= 1) return null;
    const spec = FP_GRIPS[this.weapon];
    if (spec?.left?.node) return null;
    const w = smooth(d.tiltFrom, d.rackAt - RACK.lead, d.p) * (1 - smooth(d.rackAt + RACK.hold, d.rackAt + RACK.hold + RACK.out, d.p));
    if (w < 0.001) return null;
    const pull = smooth(d.rackAt - RACK.snap, d.rackAt + RACK.snap, d.p) * d.rackBack * RACK.pull;
    // Chỉ súng lục: hai lần thử với súng dài (tay khoá cạnh Eject) và súng tỉa (cần khoá Bolt) tay đều lơ lửng xa thân /
    // trên ống ngắm (production/qa/evidence/fp-clip-check/draw-rack/thief/sheet-v2.png, sheet-v3.png) → tắt, chỉ súng chuyển động.
    const ds = drawStyleFor(this.weapon, '');
    if (ds?.rackHandle && spec?.left?.mode !== 'pistol') return this.handleRack(d, ds, w);
    if (!RACK.long && spec?.left?.mode !== 'pistol' && ds?.rackHand !== 'right') return null;
    const b = this.hull.box, bolt = this.gun.getObjectByName('Bolt');
    const pos = new THREE.Vector3();
    if (bolt && spec?.left?.mode !== 'pistol') {   // súng lục có node Bolt (Deagle…) vẫn để tay trái kéo bệ trượt
      bolt.updateWorldMatrix(true, false);
      pos.setFromMatrixPosition(bolt.matrixWorld).applyMatrix4(_pm.copy(this.gun.matrixWorld).invert());
      pos.x = Math.min(pos.x, b.min.x) - RACK.side - (ds?.rackHand === 'right' ? 0.02 : 0); pos.z -= pull;
      return { rightTarget: { pos, w, quat: rackQuat('side') }, rightHand: 'pinch' };
    }
    if (spec?.left?.mode === 'pistol') {
      // Kẹp hai bên đuôi bệ trượt từ mặt trái (không úp cả bàn tay lên nóc: nóc đuôi bệ trượt sát camera, tay che giữa màn hình)
      // CS2: kẹp từ mặt TRÁI bệ trượt (+X hệ súng; −X là mặt phải, xem Eject của AK) — tay không vắt qua nóc che súng
      pos.set(b.max.x + RACK.side, b.max.y - RACK.top, b.min.z + RACK.back - pull);
      return { leftTarget: { pos, w, quat: rackQuat('sideL') }, leftHand: 'pinch' };
    }
    // Súng dài: tay khoá nằm bên phải hộp khoá ngay cạnh cửa hất vỏ (node Eject) — GLB không có node tay khoá riêng
    const ej = this.gun.getObjectByName('Eject');
    if (ej) {
      ej.updateWorldMatrix(true, false);
      pos.setFromMatrixPosition(ej.matrixWorld).applyMatrix4(_pm.copy(this.gun.matrixWorld).invert());
      pos.set(Math.min(pos.x, b.min.x) - RACK.side, pos.y + RACK.top, pos.z + RACK.ej - pull);
    } else {
      const mz = this.mag ? this.mag.position.z : (b.min.z + b.max.z) / 2;
      pos.set(b.min.x - RACK.side, b.max.y * 0.5 + RACK.top, mz + RACK.ahead - pull);
    }
    return { leftTarget: { pos, w, quat: rackQuat('side') }, leftHand: 'pinch' };
  }

  /**
   * Rút súng có pha cắm hộp đạn (fpDraw magIn, CZ75 theo CS2): chạy nửa sau nhịp đổi băng chung (băng mới hiện trong tay
   * trái dưới khung → đưa lên → đẩy khớp → tay về ốp) trong khoảng p [from, to]; tay vào dần ở 25% đầu khoảng.
   */
  private drawMagIn(d: NonNullable<HandState['draw']>) {
    const ds = drawStyleFor(this.weapon, '');
    const mi = ds?.magIn;
    if (!mi || d.p < mi[0] || d.p >= mi[1] || this.rs) return;
    const u = (d.p - mi[0]) / (mi[1] - mi[0]);
    const f = MAG_SWAP.hide[1] + (MAG_SWAP.back[1] - MAG_SWAP.hide[1]) * u;
    const rs: ReloadSample = {};
    this.swapMag(rs, f);
    if (this.magSwap < 0) return;   // súng không có băng rời / băng to
    this.magHide = false;
    if (rs.leftTarget) rs.leftTarget.w *= smooth(0, 0.25, u);
    this.rs = rs; this.racking = true;
  }

  /**
   * Súng dài kiểu CS2 (fpDraw rackHandle): tay trái vòng qua nóc nắm tay khoá, giật dọc trục súng (về sau) rackPull,
   * buông rồi xoè bật ra (pose open, dời ra ngoài + lên) trước khi về ốp. Điểm tay khoá đặt theo hộp bao + node Eject
   * (GLB không có node tay khoá riêng), chỉnh tay bằng rackSpot.
   */
  /** Trọng số dời vai trái khi kéo tay khoá qua nóc (0..1). */
  private overW = 0;
  /** Độ xoè ngón tay trái sau khi buông tay khoá (0..1); −1 = không trong handleRack. */
  private openMix = -1;
  private handleRack(d: NonNullable<HandState['draw']>, ds: DrawStyle, w: number): ReloadSample | null {
    const b = this.hull!.box, pos = new THREE.Vector3();
    const ej = this.gun.getObjectByName('Eject');
    if (ej) {
      ej.updateWorldMatrix(true, false);
      pos.setFromMatrixPosition(ej.matrixWorld).applyMatrix4(_pm.copy(this.gun.matrixWorld).invert());
    } else pos.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
    const H = HANDLE[ds.rackHandle!];
    const over = ds.rackHandle === 'over';
    const palmDown = over || ds.rackHandle === 'top-rear' || ds.rackHandle === 'top-knob';
    this.overW = over ? w : 0;
    if (over) pos.y += H.y;
    else pos.set(H.x < 0 ? b.min.x + H.x : H.x > 0 ? b.max.x + H.x : (b.min.x + b.max.x) / 2,
      H.top ? b.max.y + H.y : pos.y + H.y, pos.z + H.z);
    if (ds.rackSpot) pos.add(_pb.fromArray(ds.rackSpot));
    const pullLen = ds.rackPull ?? ds.rackBack * RACK.pull;
    const pull = smooth(d.rackAt - RACK.snap, d.rackAt + RACK.snap * 0.5, d.p);
    pos.z -= pull * pullLen;
    // Buông: tay xoè bật ra ngoài (-X là phía phải súng) và lên
    const fling = smooth(d.rackAt + RACK.snap * 0.5, d.rackAt + RACK.hold + 0.02, d.p);
    pos.x -= fling * HANDLE_FLING[0]; pos.y += fling * HANDLE_FLING[1];
    this.openMix = fling * w;   // về ốp: ngón khép dần lại theo trọng số tay (xoè sát thân súng thì xuyên)
    return { leftTarget: { pos, w, quat: rackQuat(palmDown ? 'top' : ds.rackHandle === 'left-side' ? 'sideL' : 'side') }, leftHand: 'pinch' };
  }

  /**
   * Nhịp đổi băng chung cho mọi súng có băng rời (đè tay trái + băng của style; súng và tay phải vẫn theo style):
   * 1 tay trái tới băng trong ổ, nắm lại · 2 rút băng ra dọc trục ổ (băng trong tay) · 3 thả xuống khỏi khung hình, ẩn ·
   * 4 băng mới hiện trong tay · 5 đưa lên, đẩy dọc trục ổ tới khớp, buông · 6 tay về chỗ cầm. Mốc ở MAG_SWAP (tỉ lệ lượt nạp).
   */
  private swapMag(rs: ReloadSample, f: number) {
    const a = this.arms.find((x) => x.side === 'L');
    const g = a?.mag;
    if (!a || !g || !this.mag || this.mag.name !== 'Magazine') return;
    // Hộp đạn to (M249, Negev: vượt RELOAD_MAG.maxW / maxD) hoặc băng nằm dọc nòng (P90: rút dọc trục sẽ cắt qua tay phải):
    // không chạy nhịp đổi băng chung, để style của súng lo
    if (g.big || Math.abs(g.axis.z) > MAG_SWAP.alongBarrel) return;
    const T = MAG_SWAP, sm = (x0: number, x1: number) => smooth(x0, x1, f);
    const out = g.len * T.out, drop = out + T.drop;
    const d = f < T.pull[0] ? 0 : f < T.pull[1] ? out * sm(T.pull[0], T.pull[1])
      : f < T.away[1] ? out + (drop - out) * sm(T.away[0], T.away[1])
      : f < T.up[0] ? drop : f < T.up[1] ? drop + (out * T.pre - drop) * sm(T.up[0], T.up[1])
      : f < T.seat[1] ? out * T.pre * (1 - sm(T.seat[0], T.seat[1])) : 0;
    const w = sm(0, T.reach) * (1 - sm(T.back[0], T.back[1]));
    const M = g.rest.clone().premultiply(new THREE.Matrix4().makeTranslation(g.axis.x * d, g.axis.y * d, g.axis.z * d));
    this.magSwap = f >= T.hold[0] && f < T.hold[1] ? 1 : 0;
    // Băng trượt qua báng / ổ sát tay phải (rút ra, cắm hẳn): ngón cái phải nhấc khỏi mặt báng (MAC-10, Five-SeveN, CZ75)
    const L = MAG_THUMB;
    this.thumbLift = !(FP_GRIPS[this.weapon]?.left?.mode === 'pistol' || MAG_THUMB.guns.includes(this.weapon)) ? 0 : sm(L.out[0], L.out[1]) * (1 - sm(L.out[2], L.out[3])) + sm(L.in[0], L.in[1]) * (1 - sm(L.in[2], L.in[3]));
    this.magHide = f >= T.hide[0] && f < T.hide[1];
    this.magAt.copy(M);
    const pos = new THREE.Vector3(), quat = new THREE.Quaternion();
    M.multiply(g.frame).decompose(pos, quat, new THREE.Vector3());
    // Súng lục: băng nằm lọt trong báng — tay nắm hơi dưới đáy báng (dọc trục rút) lúc với tới / bắt đầu rút, khỏi ngón
    // tay trái cắm vào báng / tay phải (CZ75, Five-SeveN đè 5 điểm ở f ≈ 0,13). Nhả dần về 0 khi băng đã ra.
    if ((FP_GRIPS[this.weapon]?.left?.mode === 'pistol' || this.weapon === 'mac10') && f < T.pull[1]) {
      const k = f < T.pull[0] ? PISTOL_GRAB_REACH * smooth(0, T.reach, f) + (PISTOL_GRAB - PISTOL_GRAB_REACH) * smooth(T.reach, T.pull[0], f)
        : PISTOL_GRAB * (1 - smooth(T.pull[0], T.pull[1], f));
      pos.addScaledVector(g.axis, k);
    }
    // Súng lục: băng đã khớp (hết hold) → gò bàn tay rời đáy báng trước khi về ốp (Five-SeveN / CZ75 đè 4–5 điểm ở pha này)
    // (cuối pha đẩy băng: gò bàn tay dừng thấp hơn 1 cm — băng trong tay thò ra ≤ 1 cm trong ~0,03 lượt rồi khớp)
    if ((FP_GRIPS[this.weapon]?.left?.mode === 'pistol' || this.weapon === 'mac10') && f >= T.seat[0] && f < T.back[1])
      pos.addScaledVector(g.axis, f < T.hold[1] ? PISTOL_SEAT * smooth(T.seat[0], T.seat[1], f)
        : PISTOL_SEAT + (PISTOL_GRAB - PISTOL_SEAT) * smooth(T.hold[1], T.hold[1] + 0.03, f));
    // Pha reach / back: tay giữa chỗ cầm và băng đi vòng xuống dưới thân (hệ súng −Y) thay vì đường thẳng xuyên thân (FAMAS)
    if (f > T.back[0] && f < T.back[1]) {
      const sb = Math.sqrt(Math.sin(Math.PI * (f - T.back[0]) / (T.back[1] - T.back[0])));
      pos.y -= T.arc * sb;
      // Súng lục: về ốp vòng ra mặt trái báng (+X hệ súng) — đường thẳng cắt qua tay phải đang nắm báng (CZ75, Five-SeveN)
      if (FP_GRIPS[this.weapon]?.left?.mode === 'pistol') pos.x += PISTOL_BACK * sb;
    }
    else if (f < T.reach) {
      const sr = Math.sqrt(Math.sin(Math.PI * f / T.reach));
      pos.y -= T.arc * sr;
      // SMG báng thẳng (UMP-45, MP7, MP5-SD): rời chỗ cầm sang trái (+X hệ súng) rồi mới xuống băng, khỏi xuyên thân
      if (MAG_THUMB.side.includes(this.weapon)) pos.x += MAG_THUMB.reachSide * sr;
    }
    // Từ pha back: style đã đặt đích tay trái (kéo bệ trượt / cần lên đạn) thì trả quyền cho style
    if (f >= T.back[0] && rs.leftTarget) { rs.magPos = null; rs.magVisible = true; return; }
    rs.leftTarget = w > 1e-3 ? { pos, quat, w } : null;
    rs.leftHand = f < T.back[0] && w > MAG_SWAP.open ? 'mag' : 'grip';
    rs.magPos = null; rs.magVisible = true;
  }

  /**
   * Băng đạn nằm TRONG tay trái khi style cho tay nắm băng ('mag'): gắn băng vào xương bàn tay với độ lệch cố định — nghịch
   * đảo khung nắm băng (magGrip) nếu có, không thì độ lệch đo lúc tay vừa chuyển sang nắm — và luôn hiện băng khi đang cầm
   * (đè magVisible của style). Thôi nắm thì trả về cho style / clip (applyStyle đặt lại vị trí băng mỗi khung).
   */
  private holdMag(a: Arm, on: boolean) {
    const m = this.mag;
    if (m && this.magSwap >= 0) {
      // Nhịp đổi băng: băng trong ổ (theo vị trí nhịp) hoặc trong tay (gắn xương bàn tay); ẩn đúng lúc ở ngoài khung hình
      if (this.magSwap === 1 && a.mag) {
        a.bone.updateMatrixWorld(true);
        _m.multiplyMatrices(a.bone.matrixWorld, _pm.copy(a.mag.frame).invert());
        // Bộ tư thế tay trái lái tay (lòng bàn tay theo khoá, không theo khung nắm băng): băng giữ hướng đứng như trong ổ,
        // chỉ đi theo vị trí tay — tránh băng nằm ngang khi khoá ngửa / úp bàn tay
        if (this.lp && this.lp.e > 0.001) {
          _lp.setFromMatrixPosition(_m);
          _pm.multiplyMatrices(this.gun.matrixWorld, a.mag.rest);
          _pm.decompose(_tp2, _lq, _ls); _m.decompose(_ts, _lq2, _ls); _lq2.slerp(_lq, this.lp.e);
          _m.compose(_lp, _lq2, _ls);
        }
      } else _m.multiplyMatrices(this.gun.matrixWorld, this.magAt);
      _m.premultiply(_pm.copy(m.parent!.matrixWorld).invert()).decompose(m.position, m.quaternion, _ts);
      m.visible = !this.magHide;
      m.updateMatrixWorld(true);
      return;
    }
    if (!on || !m || m.name !== 'Magazine' || !this.rs) { this.magHold = null; return; }
    a.bone.updateMatrixWorld(true);
    if (!this.magHold) {
      m.updateWorldMatrix(true, false);
      this.magHold = a.mag ? a.mag.frame.clone().invert() : new THREE.Matrix4().copy(a.bone.matrixWorld).invert().multiply(m.matrixWorld);
    }
    _m.multiplyMatrices(a.bone.matrixWorld, this.magHold).premultiply(_pm.copy(m.parent!.matrixWorld).invert());
    _m.decompose(m.position, m.quaternion, m.scale);
    m.visible = true;
    m.updateMatrixWorld(true);
  }

  /** Gọi sau mixer.update mỗi khung. */
  /** Viên đạn đang cầm (node Shell dưới xương tay trái): đặt theo khung cổ tay thật, clip chỉ còn lo cỡ lúc không nạp. */
  private shellNode: THREE.Object3D | null | undefined;
  private placeShell(a: Arm, rel: THREE.Matrix4 | null) {
    if (this.shellNode === undefined) this.shellNode = a.bone.getObjectByName('Shell') ?? null;
    const n = this.shellNode;
    if (!n) return;
    if (!rel) { n.scale.setScalar(1e-4); return; }
    a.bone.updateWorldMatrix(true, false);
    a.bone.matrixWorld.decompose(_mp, _mq, _ts);
    _m.compose(_mp, _mq, _one3).multiply(rel).premultiply(_pm.copy(a.bone.matrixWorld).invert()).decompose(n.position, n.quaternion, n.scale);
  }

  /** Ma trận thế giới của `ref`; băng đạn thì bỏ tỉ lệ riêng — clip MP5-SD giấu băng bằng cách thu về 0, nghịch đảo ra NaN là mất cả tay. */
  private unscaled(ref: THREE.Object3D, out: THREE.Matrix4): THREE.Matrix4 {
    return ref === this.mag && ref.parent ? out.compose(ref.position, ref.quaternion, _one3).premultiply(ref.parent.matrixWorld) : ref.matrixWorld;
  }

  /**
   * Lọc đích cổ tay trong hệ súng bằng lò xo tắt dần tới hạn (ω = TARGET_OMEGA): mọi chỗ đổi nguồn đích (clip → style →
   * bộ tư thế → chỗ cầm, đổi băng, hết nạp / rút) không còn nhảy phụt trong 1 khung. Hệ súng nên súng đứng yên thì tay
   * cầm cố định không bị trễ; chỉ chuyển động tương đối tay – súng bị làm mượt.
   */
  private smoothTarget(a: Arm, tp: THREE.Vector3, fq: THREE.Quaternion, dt: number) {
    if (!a.sp) { a.sp = new THREE.Vector3(); a.sv = new THREE.Vector3(); a.sq = new THREE.Quaternion(); }
    // Tay rảnh (tay trái khi cầm dao / lựu, không có khung cầm): lọc trong hệ cha cánh tay (~camera), KHÔNG trong hệ vật —
    // dao vung trong nhát chém, lọc theo hệ dao kéo tay trái quăng theo lưỡi dao (2026-12-24, "tay trái loăng quăng")
    // Đường tay riêng (route): lọc trong hệ khung cầm (thân súng chạy riêng trong clip → lọc theo gốc súng thì cổ tay trễ
    // sau thân đang nghiêng, lòng bàn tay lún thân)
    const ref = a.frame ? (this.onMag && a.side === 'L' && this.mag ? this.mag : a.side === 'L' && (this.routeL || BOTH_HOLD.has(this.weapon)) ? a.anchor : this.gun) : a.upper.parent!;
    ref.updateWorldMatrix(true, false);
    const M = this.unscaled(ref, _sr);
    if (a.sref && a.sref !== ref && a.sf) {
      // Chuyển trạng thái lọc từ hệ cũ sang hệ mới (cùng vị trí thế giới)
      const o = this.unscaled(a.sref, _so);
      _sm.copy(M).invert();
      a.sp.applyMatrix4(o).applyMatrix4(_sm);
      a.sv!.set(0, 0, 0);
      a.sq!.premultiply(a.sref.getWorldQuaternion(_sxq)).premultiply(ref.getWorldQuaternion(_sgq).invert());
    }
    a.sref = ref;
    _sx.copy(tp).applyMatrix4(_sm.copy(M).invert());
    ref.getWorldQuaternion(_sgq);
    _sxq.copy(_sgq).invert().multiply(fq);
    if (!a.sf || dt <= 0 || dt > 0.1) {
      if (dt > 0) { a.sp.copy(_sx); a.sv!.set(0, 0, 0); a.sq!.copy(_sxq); a.sf = true; }
      return;
    }
    const W = TARGET_OMEGA, n = Math.max(1, Math.ceil(dt * W / 0.5)), h = dt / n;
    for (let i = 0; i < n; i++) {
      _sa.subVectors(_sx, a.sp).multiplyScalar(W * W).addScaledVector(a.sv!, -2 * W);
      a.sv!.addScaledVector(_sa, h);
      a.sp.addScaledVector(a.sv!, h);
    }
    if (a.sq!.dot(_sxq) < 0) _sxq.set(-_sxq.x, -_sxq.y, -_sxq.z, -_sxq.w);
    a.sq!.slerp(_sxq, 1 - Math.exp(-TARGET_QW * dt));
    tp.copy(a.sp).applyMatrix4(M);
    fq.copy(_sgq).multiply(a.sq!);
  }

  /**
   * Cầm lại vũ khí: bỏ trạng thái của lần cầm trước (bộ lọc đích, cú đẩy, dời gốc súng, góc IK lưu cho dao) — khung đầu
   * không hiện tư thế cũ rồi trượt / nhảy về.
   */
  reset() {
    for (const a of this.arms) {
      a.sf = false; a.pv?.set(0, 0, 0);
      if (a.ik) for (const q of a.ik) q.set(2, 2, 2, 2);   // khác mọi quaternion thật → không trả góc clip cũ
    }
    this.gOff.set(0, 0, 0); this.gRot.identity(); this.gOff1.set(0, 0, 0); this.gRot1.identity();
  }

  /** Khung trước đang rút súng (để đặt lại bộ lọc lúc bắt đầu rút: không mang tư thế cũ của lần cầm trước). */
  private wasDraw = false;
  /** Trọng số theo clip gốc (0 = IK chỗ cầm, 1 = cánh tay đúng clip), chạy theo dt; cwOn: khung trước đang theo clip. */
  private cw = 0;
  private cwOn = false;
  /** Mức về chỗ cầm (clipReturn) ở khung cuối của clip vừa chạy — giữ khi trộn ra. */
  private lastRet = 0;
  /** Chỉnh theo clip gốc của khẩu đang cầm (CLIP_FIT), theo clip đang chạy. */
  private fit: ClipFit = {};
  /** Tay trái đang đi đường tay riêng (CLIP_FIT route). */
  private routeL = false;
  /** Tay trái đang nắm băng theo SwapPath: lọc đích cổ tay trong hệ băng (bám cứng theo băng, không trễ). */
  private onMag = false;
  /** Khoe dao: biến đổi gốc của dao (trước khi xoay) và giá trị đã ghi khung trước (mixer không ghi lại thì trả gốc). */
  private kBase: { p: THREE.Vector3; q: THREE.Quaternion; lp: THREE.Vector3; lq: THREE.Quaternion } | null = null;
  /**
   * Khoe dao (F): xoay cả con dao quanh chỗ nắm — lăn quanh trục cán (vặn cẳng tay, ≤ KNIFE_INSPECT.roll) cho thấy mặt
   * này rồi mặt kia của lưỡi, ngóc mũi lên và quay mặt lưỡi về phía mắt quanh cổ tay. Tay phải IK bám khung cầm trong hệ
   * dao nên luôn nắm cán; không tung / xoay dao rời tay.
   */
  private knifeInspect(p: number | undefined) {
    const g = this.gun, b = this.kBase;
    if (b && g.position.equals(b.lp) && g.quaternion.equals(b.lq)) { g.position.copy(b.p); g.quaternion.copy(b.q); }
    if (p === undefined || p < 0) { this.kBase = null; return; }
    const kb = this.kBase ??= { p: new THREE.Vector3(), q: new THREE.Quaternion(), lp: new THREE.Vector3(), lq: new THREE.Quaternion() };
    kb.p.copy(g.position); kb.q.copy(g.quaternion);
    const K = KNIFE_INSPECT;
    const env = Math.min(smooth(0, K.in, p), 1 - smooth(K.out, 1, p));
    const roll = keyed(K.rollKeys, p), yaw = keyed(K.yawKeys, p);
    // Lăn quanh trục cán (hệ dao: cán dọc +Z qua gốc), rồi ngóc / quay quanh cổ tay (gốc khung cầm phải)
    _kq.setFromAxisAngle(GUN_F, roll);
    _kq2.setFromEuler(_ke.set(-K.pitch * env, yaw, 0));
    const wr = _kv.set(...K.pivot);
    // M = T(wr)·R2·T(−wr)·R1 → vị trí mới = p + q·(wr − R2·wr + lift), hướng mới = q·R2·R1
    const off = _kv2.copy(wr).sub(_kv3.copy(wr).applyQuaternion(_kq2)).addScaledVector(_kv3.set(...K.lift), env);
    g.position.add(off.multiply(g.scale).applyQuaternion(g.quaternion));
    g.quaternion.multiply(_kq2).multiply(_kq);
    kb.lp.copy(g.position); kb.lq.copy(g.quaternion);
    g.updateMatrixWorld(true);
  }
  /** Gốc viewmodel lọc chậm (hệ camera) — tay trái dao nhún / lắc theo độ lệch của gốc khỏi mức này. */
  private kRoot: THREE.Vector3 | null = null;
  /**
   * Tay trái khi cầm dao: dáng nắm hờ ở góc dưới trái (hệ camera, KNIFE_LEFT), nhún theo gốc viewmodel; chém / đâm thì
   * kéo ngược chiều lấy thăng bằng.
   */
  private knifeLeft(a: Arm, s: HandState, tp: THREE.Vector3, fq: THREE.Quaternion) {
    let cam: THREE.Object3D = a.upper.parent!, root: THREE.Object3D | null = null;
    while (cam.parent && !(cam as THREE.Camera).isCamera) { root = cam; cam = cam.parent; }
    cam.updateWorldMatrix(true, false);
    const K = KNIFE_LEFT;
    _kv.set(...K.pos);
    // Lúc rút dao: không theo độ lệch gốc (gốc tụt xuống rồi trồi lên, mức lọc đuổi kịp giữa chừng → tay trái lên trước tay
    // phải), đi đường riêng trồi từ dưới, hai tay lên bằng nhau (K.draw: dời lúc đầu, K.drawWin: [bắt đầu, xong] tiến độ rút)
    const dp = s.knifeDraw;
    if (dp !== undefined) {
      const t = clamp01((dp - K.drawWin[0]) / (K.drawWin[1] - K.drawWin[0])), e = t * t * t * (t * (t * 6 - 15) + 10);
      _kv.addScaledVector(_kv2.set(...K.draw), 1 - e);
      if (root) this.kRoot = root.position.clone();
    } else if (root) {
      if (!this.kRoot || s.dt > 0.1) this.kRoot = root.position.clone();
      else this.kRoot.lerp(root.position, 1 - Math.exp(-s.dt / K.tau));
      _kv.addScaledVector(_kv2.subVectors(root.position, this.kRoot), K.follow);
    }
    const k = s.knife;
    if (k) _kv.addScaledVector(_kv2.set(...(k.heavy ? K.stab : K.slash)), Math.sin(Math.PI * k.t));
    tp.copy(_kv).applyMatrix4(cam.matrixWorld);
    // Hướng bàn tay (hệ camera): ngón (−Y xương) theo K.fwd, lòng bàn tay (−Z xương) theo K.palm
    const f = _kv.set(...K.fwd).normalize(), n = _kv2.set(...K.palm);
    n.addScaledVector(f, -n.dot(f)).normalize();
    const y = _kv3.copy(f).negate(), z = _kv4.copy(n).negate();
    _km.makeBasis(_kv5.crossVectors(y, z), y, z);
    fq.setFromRotationMatrix(_km).premultiply(cam.getWorldQuaternion(_kq));
  }
  update(s: HandState) {
    this.fit = (CLIP_FIT[this.weapon] ?? CLIP_FIT[rigOf(this.weapon)])?.[s.clip ?? 'idle'] || {};
    this.fdt = s.dt;
    // Theo clip gốc: bắt đầu rút thì vào ngay (súng mới, chưa có tư thế cũ để trộn), các chỗ khác trộn CLIP_BLEND giây
    if (s.clip === 'draw' && !this.cwOn) this.cw = 1;
    this.cwOn = !!s.clip;
    this.cw = clamp01(this.cw + (s.clip ? 1 : -1) * (s.dt > 0.1 ? 1 : s.dt / CLIP_BLEND));
    const cw = this.cw * this.cw * (3 - 2 * this.cw);
    if (s.clip) this.lastRet = s.clipP !== undefined ? clipReturn(s.clip, s.clipP, this.fit.back, this.fit.out) : 0;
    const drawing = !!s.draw && !s.reload;
    if (drawing && !this.wasDraw) for (const a of this.arms) { a.sf = false; a.pv?.set(0, 0, 0); this.gOff.set(0, 0, 0); this.gRot.identity(); this.gOff1.set(0, 0, 0); this.gRot1.identity(); }
    this.wasDraw = drawing;
    const k = Math.min(1, s.dt * 30);
    this.trig += ((s.fire > 0 ? 1 : 0) - this.trig) * k;
    this.trigL += (((s.fireL ?? 0) > 0 ? 1 : 0) - this.trigL) * k;
    this.applyStyle(s);
    if (this.grasp) this.poseDual(s);
    if (this.weapon === 'dao') this.knifeInspect(s.inspect);
    for (const a of this.arms) {
      if (a.fk && a.ik) {
        // Dao: xương mixer không ghi lại khung này (đoạn clip đứng yên) vẫn mang góc IK khung trước → trả góc clip đã lưu
        const bs = [a.upper, a.lower, a.bone];
        for (let i = 0; i < 3; i++) { if (bs[i].quaternion.equals(a.ik[i])) bs[i].quaternion.copy(a.fk[i]); a.fk[i].copy(bs[i].quaternion); }
      }
      // 1. Cổ tay theo clip (vai gốc); cẳng tay tỉ lệ gốc khi đọc clip (thu ngắn chỉ lúc giải IK, bước 3)
      a.lower.scale.copy(a.ls); a.bone.scale.copy(a.hs);
      // Tay trái theo hẳn clip gốc: dao (tay rảnh, clip để ngoài khung khi chém / đâm như bản cũ) và lúc nạp đạn
      // (khung cầm tay trái bám tay bơm / ốp kéo bàn tay dựng lên cạnh súng — Nova); tay phải vẫn giữ IK chỗ cầm
      // Khẩu khai route: tay trái lúc nạp đi theo đường riêng (hệ súng), bỏ góc tay trái của clip gốc
      const rt = a.side === 'L' && a.frame && s.clip === 'reload' && s.clipP !== undefined ? this.fit.route : undefined;
      const sp = a.side === 'L' && a.frame && a.mag && this.mag && s.clip === 'reload' && s.clipP !== undefined ? this.fit.swap : undefined;
      // Súng săn nạp từng viên: đường tay riêng của fpShellFeed.ts (hệ súng)
      let fd: FeedSample | null = null;
      if (a.side === 'L' && a.frame && s.clip === 'reload' && s.feed && SHELL_FEED[this.weapon]) {
        this.gun.updateWorldMatrix(true, false); a.anchor.updateWorldMatrix(true, false);
        fd = shellFeed(SHELL_FEED[this.weapon], s.feed, new THREE.Matrix4().copy(this.gun.matrixWorld).invert().multiply(a.anchor.matrixWorld).multiply(a.frame));
      }
      if (a.side === 'L') { this.routeL = !!rt || !!sp || !!fd; this.onMag = false; }
      // Mức tay đã rời chỗ cầm theo đường riêng (0 ở chỗ cầm) — đẩy khỏi thân theo mức này, ở chỗ cầm không đẩy
      let rAway = 0, swF = 0;
      // Dao: tay trái không theo clip (clip để bàn tay xoè, cụt ở mép trái) — đặt dáng nắm hờ trong hệ camera (knifeLeft)
      const kl = a.side === 'L' && !a.frame && this.weapon === 'dao';
      const full = !rt && !sp && !fd && a.side === 'L' && s.clip === 'reload' && !BOTH_HOLD.has(this.weapon);
      const cwa = full && !a.frame ? 1 : cw;
      if (cwa > 0.001) { _cp0.copy(a.lastPos && a.upper.position.equals(a.lastPos) ? a.orig : a.upper.position); _cq0.copy(a.upper.quaternion); _cq1.copy(a.lower.quaternion); _cq2.copy(a.bone.quaternion); }
      a.upper.position.copy(a.orig);
      a.upper.updateMatrixWorld(true);
      a.anchor.updateWorldMatrix(true, false);
      const AW = a.anchor.matrixWorld;
      this.gunInv.copy(AW).invert();
      a.bone.getWorldPosition(_c);
      a.bone.getWorldQuaternion(_fq);
      // 2. Gần chỗ cầm → kéo vào khung cầm (hệ anchor) theo trọng số
      let w = 0;
      if (a.frame && a.ref) w = 1 - smooth(0.03, 0.09, _t.copy(_c).applyMatrix4(this.gunInv).distanceTo(a.ref));
      a.cs = a.cs === undefined || s.dt > 0.1 ? w : a.cs + (w - a.cs) * (1 - Math.exp(-s.dt / CLIP_GRIP_TAU));
      if (cw > 0.001) w += (a.cs - w) * cw;
      // Dao: tay phải luôn nắm cán (khoe dao xoay cả dao quanh cổ tay — cổ tay clip lệch chỗ cầm không được làm tay rời cán)
      if (this.weapon === 'dao' && a.side === 'R' && a.frame && !s.clip) w = 1;
      // Theo clip gốc: đầu nạp rời chỗ cầm dần, cuối nạp / cuối rút về chỗ cầm dần (vị trí + hướng cổ tay cùng tới, ngón nắm
      // sau cùng) — không để tay nằm ngang theo clip rồi vặn dọc vào tư thế nắm trong vài khung lúc clip tắt
      // Clip vừa hết (đang trộn ra theo cw): giữ mức về chỗ cầm cuối cùng nhân cw — tư thế cuối clip có thể còn xa chỗ cầm,
      // bỏ ret ngay thì w rơi 1 → 0 trong 1 khung (Five-SeveN cuối nạp nhảy 4 cm)
      const ret = (s.clip === 'reload' ? this.fit.ret ?? 1 : 1) * (!a.frame ? 0 : s.clip && s.clipP !== undefined ? clipReturn(s.clip, s.clipP, this.fit.back, this.fit.out) : s.clip ? 0 : this.lastRet * cw);
      // Khẩu khai ret < 1: clip gốc tự đưa tay về chỗ cầm theo khoảng cách (thân súng chạy riêng trong clip → ép IK chỗ cầm
      // lúc thân còn nghiêng làm lòng bàn tay lún thân — P90 / PP-Bizon / FAMAS)
      // Khẩu khai gate: giữa lượt nạp tay trái không tự hút về chỗ cầm theo khoảng cách (clip đưa cổ tay ngang chỗ cầm lúc
      // súng còn dựng nghiêng → tư thế nắm lún thân), chỉ về theo cửa sổ back
      if (this.fit.gate && s.clip === 'reload' && a.side === 'L') w *= ret;
      if (ret > 0) w += (1 - w) * ret;
      // Súng đôi mượn tay: mỗi tay giữ một khẩu suốt lúc rút / nạp / xem, không có lúc nào buông
      if (a.frame && BOTH_HOLD.has(this.weapon)) w = 1;
      a.w = w;
      _tp.copy(_c);
      // 2b. Nạp đạn: clip đưa tay trái tới băng đạn → cổ tay hút vào khung nắm băng (bám node Magazine đang chạy theo clip),
      //     ngón ôm băng thật thay vì lòng bàn tay cắm vào băng. Trọng số theo khoảng cổ tay clip – cổ tay nắm băng.
      let wm = 0;
      if (a.mag && this.mag && w < 0.999) {
        this.mag.updateWorldMatrix(true, false);
        _m.multiplyMatrices(this.mag.matrixWorld, a.mag.frame).decompose(_mp, _mq, _ts);
        a.dm = _c.distanceTo(_mp);
        wm = (1 - w) * (1 - smooth(RELOAD_MAG.near, RELOAD_MAG.far, a.dm));
        if (wm > 0.001) { _tp.lerp(_mp, wm); _fq.slerp(_mq, wm); }
      }
      if (w > 0.001 && a.frame) {
        _m.multiplyMatrices(AW, a.frame).decompose(_tp2, _tq, _ts);
        _tp.lerp(_tp2, w);
        _fq.slerp(_tq, w);
      }
      const bp = this.fit.bolt && a.side === 'R' && a.frame && !s.clip && s.shotT !== undefined ? BOLT_PATH : null;
      if (bp) {
        // Bắn từng phát: ngón mở tại báng, tay phải tách ra bên phải thân rồi mới lên tay khoá; về cũng vòng bên phải, áp vào rồi mới nắm
        const u = smooth(bp.go[0], bp.go[1], s.shotT!) * (1 - smooth(bp.back[0], bp.back[1], s.shotT!)), v = smooth(0.3, 1, u);
        _tp.copy(_c); a.bone.getWorldQuaternion(_fq);
        _m.multiplyMatrices(AW, a.frame!).decompose(_tp2, _tq, _ts);
        _tp.lerpVectors(_tp2, _c, v); _fq.slerpQuaternions(_tq, _fq, v);
        this.gun.getWorldQuaternion(_q5);
        _tp.addScaledVector(_ts.set(-bp.out[0], bp.out[1], -bp.out[2]).applyQuaternion(_q5), smooth(0, 0.35, u) * (1 - (1 - bp.stay) * smooth(0.7, 1, u)));
        opened(a.solved?.grip ?? POSES.relaxed, _swapA); _swapA.t[1] += bp.thumb;
        mixPose(_swapA, mixPose(POSES.relaxed, POSES.grab, bp.curl, _swapB), smooth(0.7, 1, u), _boltOpen);
        w = a.w = 1 - v; wm = 0;
      }
      if (rt) {
        // Đường tay riêng: chỗ cầm → tới băng đạn (lệch ra ngoài thân) → bám băng → về chỗ cầm; hướng cổ tay giữ như lúc cầm
        w = 1; wm = 0;
        const [m, o, dn] = routeAt(rt, s.clipP!);
        rAway = Math.min(1, m * 2 + o * 20);
        _m.multiplyMatrices(AW, a.frame!).decompose(_tp, _fq, _ts);
        this.gun.updateWorldMatrix(true, false);
        if (this.mag && m > 0) { this.mag.updateWorldMatrix(true, false); _tp.lerp(this.mag.getWorldPosition(_mp), m); }
        this.gun.getWorldQuaternion(_q5);
        _tp.addScaledVector(_ts.copy(GUN_L).applyQuaternion(_q5), o).addScaledVector(_ts.copy(GUN_U).applyQuaternion(_q5), -dn);
        // Rời chỗ cầm: lăn nhẹ cổ tay quanh trục nòng (đầu ngón quay ra xa thân súng), không lật ngang → dọc
        if (this.fit.roll) _fq.premultiply(_q4.setFromAxisAngle(_ts.copy(GUN_F).applyQuaternion(_q5), this.fit.roll * rAway));
        a.w = w;
      }
      if (fd) {
        w = 1; a.w = 1; wm = 0; rAway = fd.away;
        _m.multiplyMatrices(this.gun.matrixWorld, fd.hand).decompose(_tp, _fq, _ts);
        opened(a.solved?.grip ?? POSES.relaxed, _swapA);
        mixPose(_swapA, FEED_POSE, fd.mix, _swapOpen);
      }
      if (sp) {
        const p = s.clipP!, u = smooth(sp.go[0], sp.go[1], p) * (1 - smooth(sp.back[0], sp.back[1], p)), bow = 4 * u * (1 - u) * smooth(0.05, 0.3, u) * (1 - smooth(0.7, 0.95, u));
        w = 1; a.w = 1; rAway = smooth(0, 0.3, u); wm = smooth(0.85, 1, u); if (sp.fore) swF = smooth(0.1, 0.7, u);
        _m.multiplyMatrices(AW, a.frame!).decompose(_tp, _fq, _ts);
        if (sp.slide && this.magBase) {
          _mp.subVectors(this.mag!.position, this.magBase);
          const along = _mp.dot(a.mag!.axis), side = smooth(a.mag!.len * 0.8, a.mag!.len * 1.3, along);
          if (side < 1) { this.mag!.position.copy(this.magBase).addScaledVector(a.mag!.axis, along).addScaledVector(_mp.addScaledVector(a.mag!.axis, -along), side); this.mag!.quaternion.slerp(this.magQuat, 1 - side); }
        }
        // Khung nắm băng trong hệ thế giới, bỏ tỉ lệ của node băng (clip có thể thu băng về 0 lúc giấu)
        this.mag!.updateWorldMatrix(true, false);
        _m.compose(this.mag!.position, this.mag!.quaternion, _one3).premultiply(this.mag!.parent!.matrixWorld).multiply(a.mag!.frame).decompose(_mp, _mq, _ts);
        // Rời / áp vào chỗ nắm theo đúng pháp tuyến lòng bàn tay (+Z khung nắm), chỉ đi ngang và xoay cổ tay khi tay đã lùi ra ngoài
        // Nhích khỏi ốp một chút ngay trong lúc ngón đang mở / đang khép lại, không thì đầu ngón quẹt qua mép ốp
        const v = smooth(0.2, 0.8, u), pre = smooth(0, sp.go[0] + 0.01, p) * (1 - smooth(sp.back[1], sp.back[1] + 0.05, p));
        this.gun.getWorldQuaternion(_q5);
        _ts.set(0, 0, 1).applyQuaternion(_fq).addScaledVector(_hl.copy(GUN_L).applyQuaternion(_q5), SWAP_SIDE * smooth(0, 0.25, u)).normalize();
        _tp.addScaledVector(_ts, Math.max((sp.pre ?? SWAP_PRE) * pre, sp.lift * smooth(0, 0.3, u)));
        if (sp.aft) _tp.addScaledVector(_ts.copy(GUN_F).applyQuaternion(_q5), -sp.aft * Math.max(pre, smooth(0, 0.3, u)));
        _mp.addScaledVector(_ts.set(0, 0, 1).applyQuaternion(_mq), sp.lift * (1 - smooth(0.7, 1, u)));
        _tp.lerp(_mp, v); _fq.slerp(_mq, v);
        this.gun.getWorldQuaternion(_q5);
        _tp.addScaledVector(_ts.copy(GUN_L).applyQuaternion(_q5), sp.out * bow).addScaledVector(_ts.copy(GUN_U).applyQuaternion(_q5), -sp.down * bow);
        this.onMag = u > 0.98;
        // Ngón duỗi ra từ chính tư thế đang nắm (ngón cái giữ nguyên) — tư thế thả lỏng chung đặt ngay tại ốp thì ngón cắm vào thân
        opened(a.solved?.grip ?? POSES.relaxed, _swapA); if (sp.thumb) sp.thumb.forEach((x, i) => { _swapA.t[i] += x; }); else _swapA.t[2] += SWAP_THUMB;
        mixPose(_swapA, opened(a.mag!.pose, _swapB), v, _swapOpen);
      }
      // Súng đôi: tay này đang lắp băng cho khẩu bên kia (đổi từ báng sang băng khi đã khuất dưới mép màn hình → bỏ bộ lọc cũ)
      const du = this.dual ? this.dual[a.side].hand : null;
      if (du) {
        w = 1; a.w = 1; wm = 0;
        _m.multiplyMatrices((a.side === 'L' ? this.gun : this.gunL!).matrixWorld, du.m).decompose(_tp, _fq, _ts);
      }
      if (du || a.away) a.sf = false;
      a.away = !!du;
      a.wm = wm;
      // 2c. Style nạp đạn theo loại súng: mục tiêu cổ tay (hệ súng) ưu tiên hơn clip và chỗ cầm, theo trọng số của style
      const st = this.rs ? (a.side === 'L' ? this.rs.leftTarget : this.rs.rightTarget) : null;
      if (st && st.w > 0.001) {
        this.gun.updateWorldMatrix(true, false);
        if (st.quat) _fq.slerp(_mq.copy(st.quat).premultiply(this.gun.getWorldQuaternion(_q5)), st.w);
        _mp.copy(st.pos).applyMatrix4(this.gun.matrixWorld);
        // Lên đạn lúc rút súng: mục tiêu là chỗ kẹp (đầu ngón cái – ngón trỏ), không phải cổ tay → lùi cổ tay theo hướng bàn tay
        if (this.racking) _mp.sub(_ts.copy(a.pinch).applyQuaternion(_fq));
        _tp.lerp(_mp, st.w);
      }
      // 2d. Bộ tư thế tay trái theo khoá (fpLeftPoseRig): đè đích cổ tay theo trọng số trộn của clip
      const lpe = a.side === 'L' && this.lp ? this.lp.e : 0;
      if (lpe > 0.001) {
        this.gun.updateWorldMatrix(true, false);
        _fq.slerp(_mq.copy(this.lp!.out.quat).premultiply(this.gun.getWorldQuaternion(_q5)), lpe);
        _tp.lerp(_mp.copy(this.lp!.out.pos).applyMatrix4(this.gun.matrixWorld), lpe);
      }
      if (lpe > 0.001) this.guard(_tp, lpe);
      if (kl) {
        this.knifeLeft(a, s, _tp, _fq);
        // Đang rút dao: đường tay trái đã mượt sẵn, không lọc (lọc theo gốc đang trồi lên làm tay trái lệch nhịp tay phải)
        if (s.knifeDraw !== undefined) a.sf = false;
      }
      // Tháo / lắp ống giảm thanh: đường tay (muffleSwap.ts) đã mượt sẵn; lọc nữa thì tay trễ sau ống, ống bay khỏi tay
      if (s.muffle !== undefined && a.side === 'L') a.sf = false;
      this.smoothTarget(a, _tp, _fq, s.dt);
      if (a.side === 'L') this.leftOff = Math.max(1 - w, this.lpAway, rAway, this.dualFore);
      // 3. Tay duỗi thẳng (như tư thế bắn hai tay thẳng): vai ảo lùi sau cổ tay theo trục bàn tay (cổ tay → khớp ngón)
      //    đúng chiều dài cánh tay → vai, khuỷu, cổ tay, bàn tay nằm trên một đường; vai ảo luôn ở sau / dưới camera.
      //    Chỉ khi bàn tay chĩa về phía trước và không cắm xuống — clip nạp đạn / xem súng xoay bàn tay đi hướng khác
      //    thì vai về chỗ cố định, khuỷu gập tự nhiên theo clip.
      const parent = a.upper.parent!;
      // Thu ngắn cẳng tay (tay trái FOREARM_L): co xương cẳng tay, bù ngược xương bàn tay → bàn tay giữ cỡ, cẳng tay ngắn lại
      if (a.fs !== 1) { a.lower.scale.copy(a.ls).multiplyScalar(a.fs); a.bone.scale.copy(a.hs).divideScalar(a.fs); a.lower.updateMatrixWorld(true); }
      const fl = a.bone.position.length() * a.fs;
      const len = a.lower.position.length() + fl;
      if (!a.frame && !kl) {
        // Tay rảnh (tay trái khi cầm dao / lựu): xoay bàn tay (ít nhất) cho trục bàn tay nằm trên đường vai thật → cổ tay
        // của clip, cánh tay duỗi theo đúng đường đó (cổ tay không gập).
        _sw.copy(a.real).applyMatrix4(parent.matrixWorld);
        _hw.subVectors(_tp, _sw).normalize();
        _hl.set(0, -1, 0).applyQuaternion(_fq);
        _fq.premultiply(_q5.setFromUnitVectors(_hl, _hw));
      }
      parent.getWorldQuaternion(_q3);
      _hw.set(0, -1, 0).applyQuaternion(_fq);
      // Dao: hướng cánh tay = trục bàn tay xoay về phía ngón cái góc dev (cổ tay lệch nhẹ về phía ngón út như cầm dao thật)
      if (a.dev && w > 0.001) _hw.multiplyScalar(Math.cos(a.dev * w)).addScaledVector(_hl.set(1, 0, 0).applyQuaternion(_fq), Math.sin(a.dev * w)).normalize();
      _hl.copy(_hw).applyQuaternion(_q4.copy(_q3).invert());
      const ks = smooth(STRAIGHT.fwd[0], STRAIGHT.fwd[1], -_hl.z) * smooth(STRAIGHT.up[0], STRAIGHT.up[1], _hl.y);
      a.upper.position.copy(a.shoulder);
      // Kéo tay khoá qua nóc (CS2): hạ / dời vai trái ra ngoài để cẳng – bắp tay không chéo qua nửa trên khung
      if (a.side === 'L' && this.overW > 0) a.upper.position.addScaledVector(_sw.fromArray(OVER_SHOULDER), this.overW);
      if (ks > 0.001) {
        _sw.copy(_tp).addScaledVector(_hw, -STRAIGHT.reach * len);
        a.upper.position.lerp(parent.worldToLocal(_sw), ks);
      }
      a.upper.updateMatrixWorld(true);
      const reach = (HAND_REACH + (STRAIGHT.reach - HAND_REACH) * ks) * len;
      a.upper.getWorldPosition(_a);
      const d = _a.distanceTo(_tp);
      if (d > reach) {
        // Clip đưa tay xa hơn tầm với từ vai ảo → dời vai ảo về phía cổ tay (vai nằm ngoài khung nhìn)
        _a.addScaledVector(_d.subVectors(_tp, _a).normalize(), d - reach);
        a.upper.position.copy(parent.worldToLocal(_a));
        a.upper.updateMatrixWorld(true);
      }
      _pole.copy(a.pole).applyQuaternion(_q3);
      // Tay thẳng: cẳng tay vặn theo trọn bàn tay (cổ tay không xoắn lệch với cổ găng)
      let twist = FP_SHOULDER.twist + (1 - FP_SHOULDER.twist) * ks;
      const sFore = !!(st && st.w > 0.001 && a.side === 'L' && this.rs?.leftFore);
      // Rút súng lục (và nạp súng đôi): cẳng tay đi thẳng theo bàn tay (như lúc cầm), không theo vai ảo — súng còn dựng nghiêng thì ống tay cắt qua báng
      if (!a.elbow && !swF && s.clipP !== undefined && this.hull) {
        const both = BOTH_HOLD.has(this.weapon);
        if (s.clip === 'draw' && (a.side === 'R' || both)) swF = 1 - smooth(0.6, 0.95, s.clipP);
        else if (s.clip === 'reload' && both) swF = smooth(0, 0.1, s.clipP) * (1 - smooth(0.85, 1, s.clipP));
      }
      // Xem súng đôi: đoạn súng lật mặt, cẳng tay phải đi theo trục bàn tay để ống tay không cạ đáy băng đạn
      const look = a.side === 'R' && !swF && s.inspect !== undefined && s.inspect >= 0 ? LOOK_FORE[this.weapon] : undefined;
      if (look) swF = look.k * smooth(look.on[0], look.on[1], s.inspect!) * (1 - smooth(look.off[0], look.off[1], s.inspect!));
      if (this.dual) swF = du ? 1 : this.dualFore;
      if ((a.elbow || sFore || swF > 0.001) && (w > 0.001 || bp)) {
        // Tay trái súng trường (như cầm AK thật): khuỷu = cổ tay lùi theo trục bàn tay đúng chiều dài cẳng tay (cổ tay
        // thẳng, cẳng tay chúc dốc); vai ảo cách khuỷu đúng chiều dài cánh tay trên, về phía vai thật → khuỷu gập dưới súng.
        // Tay phải súng dài: cẳng tay dốc hơn trục bàn tay GRIP_BENT.dev (cổ tay lệch nhẹ như tay thật trên báng AK —
        // bàn tay giữ nguyên chỗ nắm báng để ngón vẫn ôm kín), quay quanh trục ngang của súng.
        // Tay trái có `fore`: cẳng tay theo hướng riêng trong hệ súng (cổ tay gập như tay thật đỡ ốp AK).
        _fw.copy(_hw);
        if (du) _fw.copy(du.fore).transformDirection(this.camOf().matrixWorld);
        else if (a.side === 'R' && !a.elbow) { if (look) _fw.addScaledVector(_hl.set(...look.elbow).applyQuaternion(a.anchor.getWorldQuaternion(_q5)), -1).normalize(); /* súng lục: đúng trục bàn tay */ } else if (a.side === 'R') {
          _fw.applyAxisAngle(_ax.copy(GUN_L).applyQuaternion(a.anchor.getWorldQuaternion(_q5)), -GRIP_BENT.dev);
          if (a.foreR) _fw.set(...a.foreR).normalize().applyQuaternion(_q5);
          if (bp) _fw.lerp(_hl.set(...bp.fore).normalize().applyQuaternion(_q5), smooth(0, 0.5, 1 - w)).normalize();
        } else if (st && st.w > 0.001 && this.rs?.leftFore) {
          // Style khai hướng cẳng tay riêng: trộn từ hướng lúc cầm
          if (a.fore) { const [dr, bk] = a.fore; _fw.set(-Math.cos(dr) * Math.cos(bk), Math.sin(dr) * Math.cos(bk), Math.sin(bk)).applyQuaternion(a.anchor.getWorldQuaternion(_q5)); }
          _fw.lerp(_hl.copy(this.rs.leftFore).applyQuaternion(this.gun.getWorldQuaternion(_q5)), st.w).normalize();
        } else if (a.fore || sp?.fore) {
          const [dr, bk] = a.fore ?? sp!.fore!;
          _fw.set(-Math.cos(dr) * Math.cos(bk), Math.sin(dr) * Math.cos(bk), Math.sin(bk)).applyQuaternion(a.anchor.getWorldQuaternion(_q5));
        }
        _ew.copy(_tp).addScaledVector(_fw, -fl);
        _sw.copy(a.real).applyMatrix4(parent.matrixWorld).sub(_ew).normalize().multiplyScalar(a.lower.position.length()).add(_ew);
        _dw.subVectors(_tp, _sw).normalize();
        _a.subVectors(_ew, _sw); _a.addScaledVector(_dw, -_a.dot(_dw));
        const we = bp ? 1 : a.elbow ? w : swF > 0.001 ? swF : w * st!.w;   // súng lục: chỉ theo hướng cẳng tay của style, chỗ cầm giữ như cũ
        if (_a.lengthSq() > 1e-10) _pole.lerp(_a.normalize(), we).normalize();
        a.upper.position.lerp(parent.worldToLocal(_sw), we);
        a.upper.updateMatrixWorld(true);
        twist += (1 - twist) * (look ? swF : w);
      }
      twoBone(a.upper, a.lower, a.bone, _tp, _fq, _pole, twist);
      if (a.ik) { a.ik[0].copy(a.upper.quaternion); a.ik[1].copy(a.lower.quaternion); a.ik[2].copy(a.bone.quaternion); }
      // 4. Ngón
      const base = a.solved ? (a.solved.squeeze ? mixPose(a.solved.grip, a.solved.squeeze, a.side === 'R' ? this.trig : this.trigL, this.tmp) : a.solved.grip) : POSES.relaxed;
      // Theo clip gốc, tay rời súng: ngón khum nửa nắm (như tay găng nắm của clip cũ), không xoè thẳng
      let free: HandPose = sp || fd ? _swapOpen : bp ? _boltOpen : cw > 0.001 ? mixPose(POSES.relaxed, POSES.grab, (this.fit.curl ?? CLIP_CURL) * cw, _curl) : POSES.relaxed;
      if (wm > 0.001 && a.mag) free = mixPose(free, a.mag.pose, smooth(0, 0.6, wm), _free);
      else if (a.side === 'L' && this.mag && w < 0.5) {
        // Tay trái tới gần băng đạn (nạp đạn) → nắm lại cầm băng
        const dm = a.bone.getWorldPosition(_t).distanceTo(this.mag.getWorldPosition(_c));
        free = mixPose(free, POSES.grab, (1 - smooth(0.06, 0.14, dm)) * (1 - cw), _free);
      }
      // Theo clip gốc: tay chưa nằm hẳn ở chỗ cầm thì ngón chưa nắm (tư thế nắm đặt lệch chỗ gập xuyên thân súng)
      let wf = w;
      if (rt) {
        // Đường tay riêng: ngón mở tại chỗ trước khi tay rời súng, chỉ nắm lại khi cổ tay đã về chỗ cầm (theo tiến độ clip,
        // không theo khoảng cách — ngón không quét qua thân lúc tay đang đi)
        const p = s.clipP!;
        wf = Math.max(1 - smooth(0, ROUTE_FINGER[0], p), smooth(ROUTE_FINGER[1], ROUTE_FINGER[2], p));
      } else if (sp) {
        // Ngón mở xong trước khi rời ốp, chỉ nắm lại khi cổ tay đã về đúng chỗ cầm
        const p = s.clipP!;
        const lt = sp.late ?? 0;
        wf = Math.max(1 - smooth(lt, sp.go[0] + 0.01 + lt, p), smooth(sp.back[1] - lt, sp.back[1] + 0.05 - lt, p));
      } else if (fd) {
        wf = fd.grip;
      } else if (bp) {
        wf = Math.max(1 - smooth(bp.open[0], bp.open[1], s.shotT!), smooth(bp.close[0], bp.close[1], s.shotT!));
      } else if (cw > 0.001 && a.frame && w > 0.001 && !BOTH_HOLD.has(this.weapon)) {
        // khoảng cổ tay thật (sau lọc) – khung cầm: còn lệch thì ngón thả lỏng
        _m.multiplyMatrices(a.anchor.matrixWorld, a.frame).decompose(_tp2, _tq, _ts);
        const gw = 1 - smooth(GRIP_SNAP[0], GRIP_SNAP[1], _tp.distanceTo(_tp2));
        wf = w + (smooth(0.75, 1, w) * gw - w) * cw * (1 - (this.fit.grip ?? 0));
      } else if (this.fit.snap && a.frame && w > 0.001) {
        // Ngoài clip (khẩu khai snap): cổ tay chưa về hẳn chỗ cầm (clip bắn đưa tay kéo khoá) thì ngón chưa nắm
        _m.multiplyMatrices(a.anchor.matrixWorld, a.frame).decompose(_tp2, _tq, _ts);
        const gw = 1 - smooth(GRIP_SNAP[0], GRIP_SNAP[1], _tp.distanceTo(_tp2));
        wf = w + (smooth(0.75, 1, w) * gw - w) * this.fit.snap;
      }
      let pose = kl ? mixPose(POSES.relaxed, POSES.grab, KNIFE_LEFT.curl, this.pose) : wf > 0.999 ? base : mixPose(free, base, wf, this.pose);
      if ((sp || bp || fd) && wf > 0 && wf < 1) {
        // Mở: gốc ngón bật ra trước rồi mới duỗi đốt ngoài (khép thì ngược lại) — duỗi đều thì đầu ngón chọc vào thân
        if (pose !== this.pose) pose = mixPose(pose, pose, 0, this.pose);
        for (let g = 0; g < 4; g++) for (let j = 1; j < 4; j++) pose.f[g][j] = free.f[g][j] + (base.f[g][j] - free.f[g][j]) * (j === 1 ? smooth(0.5, 1, wf) : smooth(0, 0.7, wf));
      }
      if (a.side === 'R' && a.solved?.squeeze && this.leftOff > 0.001 && this.trig < 0.01) {
        // Tay trái rời súng (nạp đạn / khoe súng / kéo khoá): ngón trỏ phải rút khỏi cò, duỗi dọc thân (kỷ luật cò)
        if (pose !== this.pose) pose = mixPose(pose, pose, 0, this.pose);
        const k = smooth(0.2, 0.7, this.leftOff) * (TRIGGER_OFF_K[this.weapon] ?? 1);
        for (let j = 0; j < 4; j++) pose.f[0][j] += (TRIGGER_OFF[j] - pose.f[0][j]) * k;
      }
      if (a.side === 'R' && this.thumbLift > 0.001) {
        if (pose !== this.pose) pose = mixPose(pose, pose, 0, this.pose);
        for (const i of MAG_THUMB.idx) pose.t[i] += (MAG_THUMB.t[i] - pose.t[i]) * this.thumbLift;
      }
      const hs = this.rs ? (a.side === 'L' ? this.rs.leftHand : this.rs.rightHand) : undefined;
      if (st && st.w > 0.001 && (!hs || hs === 'grip') && a.frame && !(a.side === 'L' && this.rs!.leftPose)) {
        // Style đưa tay về chỗ cầm: chỉ dùng tư thế nắm đã giải chạm khi cổ tay đã tới đúng khung cầm; còn cách xa thì ngón
        // thả lỏng (tư thế nắm đặt lệch chỗ sẽ gập xuyên thân súng)
        _m.multiplyMatrices(a.anchor.matrixWorld, a.frame).decompose(_tp2, _tq, _ts);
        const gw = 1 - smooth(GRIP_SNAP[0], GRIP_SNAP[1], _tp.distanceTo(_tp2));
        if (gw < 0.999) pose = mixPose(POSES.relaxed, pose, gw, this.pose === pose ? _free : this.pose);
      }
      const lpo = a.side === 'L' && (st || this.rs?.leftPoseW) ? this.rs!.leftPose : undefined;
      if (a.side === 'L' && this.rs?.leftFree) {
        opened(pose, _swapA).t[2] += SWAP_THUMB;
        pose = mixPose(pose, _swapA, this.rs.leftFree, this.pose);
      }
      if (lpo) {
        // Trộn thẳng từ tư thế nắm: ngón mở / khép cùng nhịp tay rời / về chỗ cầm
        mixPose(pose, lpo, this.rs!.leftPoseW ?? st!.w, this.pose);
        pose = this.pose;
      }
      if (hs && hs !== 'grip' && (hs === 'press' || (a.side === 'L' ? this.rs!.leftTarget : this.rs!.rightTarget) !== null)) {
        // Trọng số tư thế ngón = trọng số mục tiêu tay. Mục tiêu null (style đã trả tay về chỗ cầm) → tư thế nắm đã giải chạm,
        // không áp 'open' / 'pinch' tại chỗ cầm (ngón cái mở cắm vào thân, ~1 khung cuối lượt nạp MP9 / Glock / AWP).
        // Chưa khai báo mục tiêu (undefined) → style chỉ đổi ngón, áp đủ; 'press' luôn áp (ngón cái bấm nút ngay chỗ cầm).
        const tgt = a.side === 'L' ? this.rs!.leftTarget : this.rs!.rightTarget;
        const tw = hs === 'press' || tgt === undefined ? 1 : tgt === null ? 0 : tgt.w;
        if (pose !== this.pose) pose = mixPose(pose, pose, 0, this.pose);
        if (hs === 'press') {
          // Bấm nút: bốn ngón giữ nguyên chỗ nắm đã giải chạm (không gập xuyên báng), chỉ ngón cái duỗi ra ấn
          // (hướng gốc ngón cái giữ như lúc nắm — nút nhả băng nằm ngay chỗ ngón cái tì; chỉ duỗi hai đốt ngoài)
          for (const i of [3, 4]) pose.t[i] += (STYLE_POSE.press.t[i] - pose.t[i]) * tw;
        } else if (a.side === 'L' && this.openMix >= 0) {
          // Kéo tay khoá (handleRack): ngón chuyển dần kẹp → xoè theo độ bật tay, không đổi tư thế trong 1 khung
          mixPose(pose, STYLE_POSE.pinch, tw, pose);
          mixPose(pose, STYLE_POSE.open, tw * this.openMix, pose);
        } else mixPose(pose, hs === 'mag' ? a.mag?.pose ?? POSES.grab : hs === 'pinch' ? STYLE_POSE.pinch : STYLE_POSE.open, tw, pose);
      }
      if (lpe > 0.001) {
        // Ngón theo khoá: 'grip' = tư thế nắm đã giải chạm (thả lỏng dần khi tay rời chỗ cầm), còn lại theo bảng LEFT_FINGERS
        if (pose !== this.pose) pose = mixPose(pose, pose, 0, this.pose);
        const lo = this.lp!.out, away = smooth(GRIP_SNAP[0], GRIP_SNAP[1], this.lp!.away);
        const fp = (f: FingerPose, dst: HandPose) => f === 'grip' ? mixPose(base, POSES.relaxed, away, dst) : mixPose(LEFT_FINGERS[f], LEFT_FINGERS[f], 0, dst);
        fp(lo.fa, _lfa); fp(lo.fb, _lfb);
        mixPose(_lfa, _lfb, lo.fm, _lfa);
        mixPose(pose, _lfa, lpe, pose);
      }
      setPose(a.hand, du ? du.pose : pose);
      if (hs === 'pinch') {
        // Đo lại chỗ kẹp thực (tư thế đã trộn) trong hệ xương bàn tay cho khung sau
        a.bone.updateMatrixWorld(true);
        const t0 = a.hand.j[0][2].localToWorld(_ts.set(0, -HAND.thumbSeg[2], 0)), t1 = a.hand.j[1][2].localToWorld(_mp.set(0, -HAND.seg[0][2], 0));
        a.pinch.copy(t0).add(t1).multiplyScalar(0.5);
        a.bone.worldToLocal(a.pinch);
      }
      // 5. Tay rời chỗ cầm (clip nạp đạn / khoe súng / kéo khoá) mà ngón hay lòng bàn tay cắm vào thân súng → đẩy cả bàn tay ra
      //    xa trục nòng vừa đủ ra khỏi mặt súng rồi giải IK lại (ngón giữ tư thế). Đang cầm (w = 1) thì giữ chỗ cầm đã giải.
      // Style nạp đạn đang lái tay (mục tiêu riêng) cũng được đẩy ra, kể cả khi cổ tay clip còn ở chỗ cầm
      const sw = st ? st.w : 0;
      // Tay phải sắp chạm báng (w = 1, rw style < 0.1, tư thế nắm): tắt dần cú đẩy — k ≈ 0.5 ở rw 0.03 đẩy cổ tay lệch 12–50 mm,
      // ngón thả lỏng theo GRIP_SNAP và ngón cái cắm thân (M249 / Negev cuối đoạn tay về báng)
      // Tay trái cũng vậy (đầu / cuối lượt nạp, đích style < 0.1, tư thế 'grip'): cú đẩy bật cả bàn tay đang ôm ốp ra 5–9 cm
      // trong 1 khung, lòng bàn tay + ngón lún thân (UMP-45 75 điểm ở u 0,014; MP7 / UMP-45 70 điểm ở u 0,976)
      const rg = w >= 0.999 && this.rs && (!hs || hs === 'grip') && !this.racking
        ? smooth(0.01, 0.1, (a.side === 'R' ? this.rs.rightTarget?.w : this.rs.leftTarget?.w) ?? 0) : 1;
      const lpa = a.side === 'L' ? this.lpAway : 0;
      // Dao: tay trái rảnh không đẩy khỏi hộp bao lưỡi dao (dao vung qua → cú đẩy bật tay trái 3 cm trong 1 khung)
      // Theo clip gốc, tay rời chỗ cầm: bỏ cú đẩy IK ở đây (đẩy tịnh tiến trên tư thế clip ở dưới)
      const cb = full ? cwa * (1 - wm) * (1 - ret) * (1 - (this.fit.grip ?? 0) * smooth(0.6, 1, w)) : cw * (1 - w) * (1 - wm);
      // Theo clip gốc, tay ở / gần chỗ cầm: đẩy đủ (chỗ cầm nghỉ không chạm nên không đẩy gì; chỉ đẩy khi clip kéo súng / tay lệch)
      // Khẩu khai hold: tay đang ở / về chỗ cầm trong lúc clip còn nghiêng súng (đầu / cuối nạp) vẫn đẩy khỏi thân
      const hold = rt || sp ? rAway * (1 - wm) : s.clip && a.frame ? this.fit.hold ?? 0 : 0;
      // Style có `parts`: đường tay đã vẽ sẵn ngoài thân súng, không đẩy (đẩy làm vật rời tay)
      if (cb <= 0.05) this.pushSmooth(a, _tp, _fq, _pole, twist, !(a.side === 'L' && this.rs?.parts) && (a.frame || this.weapon !== 'dao') && (w < 0.999 || sw > 0.001 || lpa > 0.001 || hold > 0) && this.hull ? Math.max(1 - w, smooth(0, PUSH.full, sw) * rg, lpa, hold) : 0);
      // Băng theo tay trái sau khi tay đã đặt xong (kể cả cú đẩy ra khỏi thân)
      // Trộn về clip từ cb > 0,001 (không phải 0,05): cắt ở 0,05 thì bỏ 5 % độ lệch clip–IK trong 1 khung — tay trái nhảy
      // 2–14 cm lúc đầu / cuối nạp (phe thủ, 2026-12-24)
      if (cb > 0.001) {
        // Theo clip gốc: tay đang nắm chỗ cầm (w = 1) giữ IK 5 ngón (bám súng đang chạy theo clip); tay rời chỗ cầm thì
        // cánh tay về đúng clip (vai, góc khớp, tỉ lệ cẳng tay) theo cw·(1−w); ngón giữ tư thế đã đặt
        a.upper.position.lerp(_cp0, cb);   // vị trí vai theo clip (clip có rãnh vị trí vai), không phải vai gốc
        a.upper.quaternion.slerp(_cq0, cb); a.lower.quaternion.slerp(_cq1, cb); a.bone.quaternion.slerp(_cq2, cb);
        a.lower.scale.lerp(a.ls, cb); a.bone.scale.lerp(a.hs, cb);
        a.upper.updateMatrixWorld(true);
        if (a.ik) { a.ik[0].copy(a.upper.quaternion); a.ik[1].copy(a.lower.quaternion); a.ik[2].copy(a.bone.quaternion); }
        // Bàn tay 5 ngón to hơn tay găng cũ: clip để lòng bàn tay / ngón lún thân súng → tịnh tiến cả cánh tay ra (góc khớp giữ)
        if ((a.frame || this.weapon !== 'dao') && this.hull) { a.bone.getWorldPosition(_tp); this.pushSmooth(a, _tp, _fq, _pole, twist, 1, true); }
      }
      if (a.side === 'L') { this.holdMag(a, hs === 'mag'); this.placeParts(a.bone); if (fd) this.placeShell(a, fd.shell); }
      (a.lastPos ??= new THREE.Vector3()).copy(a.upper.position);   // mixer không ghi vị trí vai thì khung sau dùng vai gốc
    }
  }
}
/** Bộ tư thế tay trái (fpLeftPose) — tắt 2026-12-24: rút / nạp về clip gốc. */
const LEFT_POSE_ON = !!(globalThis as { __vmNewDR?: boolean }).__vmNewDR;
/**
 * Khoe dao (hệ dao): rollKeys = [tiến độ, góc lăn quanh trục cán (rad, ngửa cẳng tay ≤ 80°)]; yawKeys = [tiến độ, góc quay
 * lưỡi về phía mắt quanh cổ tay (rad)] — nâng dao khoe mặt lưỡi → ngửa cổ tay khoe sống / mặt kia, ngón ôm cán → về;
 * pitch = ngóc mũi quanh cổ tay (rad); pivot = cổ tay
 * (gần khung cầm phải, m); lift = dời dao (m, hệ dao) lúc khoe; in / out = tiến độ xong nâng / bắt đầu hạ.
 */
const KNIFE_INSPECT = {
  pitch: 0.35, in: 0.16, out: 0.84,
  pivot: [0, 0, -0.06] as [number, number, number], lift: [0, 0.02, 0] as [number, number, number],
  rollKeys: [[0, 0], [0.5, 0], [0.64, 1.4], [0.8, 1.4], [0.94, 0], [1, 0]] as readonly (readonly [number, number])[],
  yawKeys: [[0, 0], [0.16, 0.3], [0.46, 0.3], [0.64, 0.55], [0.8, 0.55], [0.94, 0], [1, 0]] as readonly (readonly [number, number])[],
};
/**
 * Tay trái khi cầm dao (hệ camera, m): pos = cổ tay lúc nghỉ; fwd = hướng ngón; palm = hướng lòng bàn tay; curl = độ nắm
 * (0 thả lỏng – 1 nắm); follow = theo độ lệch gốc viewmodel (nhún, lắc); tau = lọc mức gốc (s); slash / stab = dời đỉnh
 * khi chém / đâm (ngược chiều tay phải); draw / drawWin dò cho khớp độ cao tay phải từng khung lúc rút (đổi KNIFE ở
 * fpDraw.ts thì dò lại).
 */
const KNIFE_LEFT = {
  pos: [-0.18, -0.165, -0.3] as [number, number, number], fwd: [0.3, 0.05, -1] as [number, number, number], palm: [0.25, -1, 0] as [number, number, number],
  curl: 0.6, follow: 0.8, tau: 0.6,
  draw: [-0.03, -0.08, 0.02] as [number, number, number], drawWin: [0.1, 0.85] as [number, number],
  slash: [-0.04, -0.02, 0.05] as [number, number, number], stab: [-0.01, -0.03, 0.07] as [number, number, number],
};
/** Nội suy khoá [tiến độ, giá trị] (smoothstep giữa hai khoá). */
function keyed(k: readonly (readonly [number, number])[], p: number): number {
  let i = 0;
  while (i < k.length - 2 && p > k[i + 1][0]) i++;
  return k[i][1] + (k[i + 1][1] - k[i][1]) * smooth(k[i][0], k[i + 1][0], p);
}
const _kq = new THREE.Quaternion(), _kq2 = new THREE.Quaternion(), _ke = new THREE.Euler();
const _kv = new THREE.Vector3(), _kv2 = new THREE.Vector3(), _kv3 = new THREE.Vector3(), _kv4 = new THREE.Vector3(), _kv5 = new THREE.Vector3(), _km = new THREE.Matrix4();
/** Thời gian trộn giữa IK chỗ cầm và clip gốc lúc vào / ra rút, nạp (giây). */
const CLIP_BLEND = 0.12;
/** Hằng thời gian lọc trọng số cầm lúc theo clip gốc (giây). */
const CLIP_GRIP_TAU = 0.06;
/** Đẩy tay khỏi thân súng tối đa khi theo clip gốc (m). */
const CLIP_PUSH_MAX = 0.025;
/** Độ khum ngón khi tay rời súng lúc theo clip gốc (0 thả lỏng – 1 nắm). */
const CLIP_CURL = 0.55;
/** Đường tay riêng: ngón mở xong ở tiến độ [0], bắt đầu / xong nắm lại ở [1]–[2] (tay rời sau khi mở, về trước khi nắm). */
const ROUTE_FINGER = [0.05, 0.94, 0.995] as const;
/**
 * Chỉnh riêng từng khẩu khi theo clip gốc (tay 5 ngón to hơn tay găng cũ nên vài clip đưa tay lún thân súng):
 * push = đẩy tối đa (m) thay CLIP_PUSH_MAX; curl = độ khum ngón tay rời súng thay CLIP_CURL;
 * side = tay phải vòng ra bên phải (m) lúc rời báng kéo khóa nòng;
 * grip = 0–1 giữ IK chỗ cầm khi cổ tay clip đã gần chỗ cầm (nạp: tay trái thôi theo hẳn góc clip; bắn: ngón nắm đủ).
 */
/** Khoá đường tay trái: [tiến độ clip, mức tới băng 0–1, lệch ra trái thân (m), hạ xuống (m)]. */
type RouteKey = readonly [number, number, number, number];
/**
 * Đường tay trái lúc thay băng của súng mượn tay (gunRigs.ts), không theo clip gốc: rời ốp trong khoảng tiến độ `go`, vòng ra
 * ngoài thân súng, nắm đúng mặt băng đạn (khung nắm đã giải chạm, đi cùng băng suốt lúc tháo – lắp nên băng không trôi một mình),
 * rồi về ốp trong khoảng `back`. lift (m): lùi khỏi / áp vào mặt nắm theo pháp tuyến lòng bàn tay; out / down (m): độ vòng ra
 * trái / hạ xuống ở giữa đường, để tay không xuyên thân súng. aft (m): trượt lùi dọc ốp ngay khi mở ngón (có tay nắm đứng sát trước tay).
 * thumb (rad, 5 khớp): ngón cái mở thêm lúc rời / về ốp, thay cho SWAP_THUMB.
 * fore: hướng cẳng tay lúc nắm băng [chúc, ngả] như `left.fore` của FP_GRIPS (súng lục: cẳng tay mặc định cắt qua báng).
 * late (tiến độ): ngón mở muộn / khép sớm đi chừng này, lúc tay đã nhích ra ngoài (TEC-9: băng đứng ngay trước các ngón).
 * slide: băng nằm trong báng — băng đi thẳng theo trục ổ tới khi ra khỏi báng rồi mới lệch ngang (clip gốc kéo chéo qua tay phải).
 */
type SwapPath = { go: readonly [number, number]; back: readonly [number, number]; lift: number; out: number; down: number; pre?: number; aft?: number; thumb?: readonly number[]; slide?: boolean; late?: number; fore?: readonly [number, number] };
type ClipFit = { swap?: SwapPath; route?: readonly RouteKey[]; roll?: number; push?: number; curl?: number; grip?: number; snap?: number; bolt?: boolean; hold?: number; ret?: number; out?: number; gate?: boolean; back?: readonly [number, number] };
const swapFit = (go: readonly [number, number], back: readonly [number, number], out = 0.03, down = 0.03, lift = 0.055) => ({ reload: { swap: { go, back, lift, out, down } } });
const BOX_SWAP = swapFit([0.03, 0.13], [0.64, 0.8]), BELT_SWAP = swapFit([0.24, 0.36], [0.76, 0.88], 0.05, 0.04), GRIP_MAG_SWAP = { reload: { swap: { ...BOX_SWAP.reload.swap, slide: true } } };
/** Tay trái nắm tay cầm đứng phía trước (AUG, Thompson): ngón cái vòng sau tay cầm nên nhấc ra trước đã. */
const OPEN_SWAP = { reload: { swap: { ...BOX_SWAP.reload.swap, thumb: [0.4, 0.6, -0.2] } } };
const CLIP_FIT: Record<string, Partial<Record<'draw' | 'reload' | 'idle', ClipFit>>> = {
  // Súng mượn tay (gunRigs.ts): thân khác dáng khẩu cho mượn nên tay trái không theo clip lúc nạp — xem SwapPath
  barrett: { reload: { swap: { ...BOX_SWAP.reload.swap, pre: 0.004, late: -0.02 } } }, vsk94: { reload: { swap: { ...BOX_SWAP.reload.swap, out: 0.05, pre: 0.004, late: -0.02 } } }, scar_l: BOX_SWAP, scar_h: { reload: { swap: { ...BOX_SWAP.reload.swap, go: [0.04, 0.13], pre: 0 } } }, xm8: BOX_SWAP, ktr08: BOX_SWAP, ar70: BOX_SWAP,
  kriss: swapFit([0.03, 0.13], [0.64, 0.8], 0.06), kriss_mk5: BOX_SWAP, thompson: OPEN_SWAP, rpk: BOX_SWAP,
  m200: { ...BOX_SWAP, idle: { snap: 1, bolt: true } }, kar98k: { ...BOX_SWAP, idle: { snap: 1, bolt: true } },
  gatling: BELT_SWAP, m240b: BELT_SWAP, m240_tesla: BELT_SWAP,
  forge_crossbow: BOX_SWAP, forge_cannon: BOX_SWAP, forge_drum: BOX_SWAP, forge_ray: swapFit([0.03, 0.13], [0.64, 0.8], 0.04), forge_flame: BELT_SWAP,   // súng lò rèn của Vượt ải
  // Súng máy cũ: clip gốc đưa tay trái xuyên hộp đạn và thân (tới 5 cm) → cùng đường tay với M240B
  negev: BELT_SWAP, m249: { reload: { swap: { ...BELT_SWAP.reload.swap, aft: 0.03 } } },
  // Súng dài cũ nạp băng (2026-12-29): theo clip gốc thì tay trái lún thân súng 2–3 cm → cùng đường tay với súng mới
  ak47: BOX_SWAP, m4a4: BOX_SWAP, m4a1s: BOX_SWAP, galil: BOX_SWAP, famas: BOX_SWAP, sg553: BOX_SWAP,
  aug: OPEN_SWAP,
  mp7: GRIP_MAG_SWAP, mp9: GRIP_MAG_SWAP, mac10: GRIP_MAG_SWAP, bizon: BOX_SWAP, mp5sd: swapFit([0.03, 0.1], [0.64, 0.8]), ump45: BOX_SWAP, mag7: GRIP_MAG_SWAP,
  g3sg1: BOX_SWAP, scar20: BOX_SWAP,
  // Súng lục: clip gốc để băng trôi cách tay tới 10 cm và ống tay cắt qua báng
  glock18: GRIP_MAG_SWAP, usp_s: GRIP_MAG_SWAP, p2000: GRIP_MAG_SWAP, p250: GRIP_MAG_SWAP, five_seven: GRIP_MAG_SWAP, cz75: GRIP_MAG_SWAP, deagle: GRIP_MAG_SWAP,
  tec9: { reload: { swap: { ...BOX_SWAP.reload.swap, go: [0.02, 0.14], fore: [0.6, 0.2], late: 0.05, aft: 0.05 } } },
  // Bắn (clip bắn gốc kéo khoá bằng tay phải, không phải chế độ clip): ngón chờ cổ tay về đúng chỗ cầm mới nắm
  awp: { ...BOX_SWAP, idle: { snap: 1, bolt: true } },
  ssg08: { ...BOX_SWAP, idle: { snap: 1, bolt: true } },
};
/**
 * Cửa sổ trả tay về chỗ cầm theo tiến độ clip (tỉ lệ thời gian): nạp — rời chỗ cầm trong RELOAD_OUT đầu, về chỗ cầm
 * từ RELOAD_BACK; rút — về chỗ cầm từ DRAW_BACK. Trộn smoothstep (vào / ra êm).
 */
const CLIP_RET = { reloadOut: 0.1, reloadBack: [0.72, 0.97], drawBack: [0.7, 0.98] } as const;
/** back: cửa sổ về chỗ cầm riêng của khẩu (CLIP_FIT) — về muộn hơn khi clip còn nghiêng súng lúc cuối nạp. */
const _rk: [number, number, number] = [0, 0, 0];
/** Nội suy đường tay (smoothstep giữa hai khoá). */
function routeAt(r: readonly RouteKey[], p: number): [number, number, number] {
  let i = 0;
  while (i < r.length - 2 && p > r[i + 1][0]) i++;
  const a = r[i], b = r[i + 1], t = smooth(a[0], b[0], p);
  for (let j = 0; j < 3; j++) _rk[j] = a[j + 1] + (b[j + 1] - a[j + 1]) * t;
  return _rk;
}
function clipReturn(clip: 'draw' | 'reload', p: number, back?: readonly [number, number], out?: number): number {
  if (clip === 'draw') return smooth(CLIP_RET.drawBack[0], CLIP_RET.drawBack[1], p);
  return Math.max(1 - smooth(0, out ?? CLIP_RET.reloadOut, p), smooth((back ?? CLIP_RET.reloadBack)[0], (back ?? CLIP_RET.reloadBack)[1], p));
}
/** Lúc xem súng: `k` phần cẳng tay phải đi thẳng theo bàn tay (0 = theo vai ảo, 1 = thẳng hẳn), vào / ra theo tiến độ xem 0..1. Ngoài đoạn này kéo thẳng lại làm ống tay cạ băng đạn. */
export const LOOK_FORE: Record<string, { k: number; on: readonly [number, number]; off: readonly [number, number]; /** Khuỷu lệch thêm (hệ súng: ngang, lên, ra trước; so với cẳng tay dài 1). */ elbow: readonly [number, number, number] }> = { dual_berettas: { k: 0.7, on: [0.555, 0.65], off: [0.9, 1], elbow: [-0.2, 0.2, 0] } };
/** Súng đôi: hai tay luôn nắm báng; tay trái lọc theo khẩu trái và không theo góc tay của clip nạp. */
const BOTH_HOLD: ReadonlySet<string> = new Set(['kriss_dual', 'dual_berettas']);
const _swapA = clonePose(POSES.relaxed), _swapB = clonePose(POSES.relaxed), _swapOpen = clonePose(POSES.relaxed), _boltOpen = clonePose(POSES.relaxed);
/** Tư thế nắm `p` với bốn ngón duỗi thẳng, giữ độ xoè và ngón cái. */
function opened(p: HandPose, out: HandPose): HandPose {
  mixPose(p, p, 0, out);
  for (const g of out.f) for (let k = 1; k < 4; k++) g[k] = Math.min(g[k], SWAP_OPEN);
  return out;
}
/** Độ gập còn lại mỗi khớp khi tay mở để rời / áp vào chỗ nắm (rad). */
const SWAP_OPEN = 0.06;
/** Tay nhích khỏi ốp trong lúc mở / khép ngón (m). */
const SWAP_PRE = 0.014;
/** Lúc rời / về ốp: hướng lùi pha thêm về bên trái thân (tỉ lệ so với pháp tuyến lòng bàn tay) để đầu ngón không quẹt mép ốp. */
const SWAP_SIDE = 0.5;
/** Ngón cái mở thêm ở khớp giữa khi rời chỗ cầm (rad). */
const SWAP_THUMB = 0.3;
/**
 * Tay phải kéo khóa sau mỗi phát (awp, ssg08, m200, kar98k), theo giây của clip bắn: open = ngón mở tại báng, go = tách khỏi báng
 * rồi lên tay khóa, back = về báng, close = ngón nắm lại. out: độ tách khỏi thân giữa đường (phải, lên, sau; m), stay: phần còn giữ khi đã nắm tay khóa (ngón không quẹt ống ngắm); thumb: ngón cái
 * mở thêm (rad); fore: hướng cẳng tay lúc nắm tay khóa (hệ súng, khuỷu mở sang phải để ống tay không cắt qua báng); curl: độ khum ngón.
 */
const BOLT_PATH = { open: [0.08, 0.2], go: [0.18, 0.38], back: [0.82, 1.0], close: [0.98, 1.1], out: [0.07, 0, 0.03], stay: 0.2, thumb: 0.4, fore: [0.6, 0.35, 0.7] as [number, number, number], curl: 0.8 } as const;
const _curl = clonePose(POSES.relaxed), _one3 = new THREE.Vector3(1, 1, 1);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const _cp0 = new THREE.Vector3(), _cq0 = new THREE.Quaternion(), _cq1 = new THREE.Quaternion(), _cq2 = new THREE.Quaternion();
/** Tầm với tối đa (tỉ lệ tổng chiều dài cánh tay) trước khi dời vai ảo khi tay không duỗi (clip đưa tay đi chỗ khác). */
const HAND_REACH = 0.97;
/**
 * Tay thẳng: reach = khoảng vai ảo – cổ tay (tỉ lệ chiều dài cánh tay; 0,999 ≈ khuỷu gập 5°, đủ để IK không lật);
 * fwd / up: trục bàn tay (hệ camera) phải chĩa về trước (−z) và không cắm xuống (y) trong khoảng này thì tay mới duỗi.
 */
const STRAIGHT = { reach: 0.999, fwd: [0.1, 0.4], up: [-0.45, -0.15] } as const;
const _tp2 = new THREE.Vector3(), _pole = new THREE.Vector3(), _sw = new THREE.Vector3(), _hw = new THREE.Vector3(), _hl = new THREE.Vector3();
const _q4 = new THREE.Quaternion(), _q5 = new THREE.Quaternion(), _ew = new THREE.Vector3(), _dw = new THREE.Vector3();
const _fw = new THREE.Vector3(), _ax = new THREE.Vector3();
const _m = new THREE.Matrix4(), _tp = new THREE.Vector3(), _tq = new THREE.Quaternion(), _ts = new THREE.Vector3();
const _free = clonePose(POSES.relaxed), _fq = new THREE.Quaternion();
/** Tỉ lệ cẳng tay trái góc nhìn thứ nhất lúc giải IK (cẳng tay trong GLB dài, che khung khi tay rời súng). */
export const FOREARM_L = 0.83;
const _lm = new THREE.Matrix4(), _ls = new THREE.Vector3(), _lp = new THREE.Vector3(), _lq = new THREE.Quaternion(), _lq2 = new THREE.Quaternion();
/** Tư thế ngón cho khoá tay trái (fpLeftPose FingerPose); 'grip' lấy tư thế nắm đã giải chạm của súng. */
const LEFT_FINGERS: Record<Exclude<FingerPose, 'grip'>, HandPose> = {
  open: STYLE_POSE.open,
  pinch: STYLE_POSE.pinch,
  flat: { t: [0.15, 0.25, 0.3, 0.05, 0.05], f: [[0.02, 0.05, 0.05, 0.02], [0.0, 0.05, 0.05, 0.02], [-0.02, 0.06, 0.06, 0.03], [-0.05, 0.08, 0.08, 0.04]] },
  cup: mixPose(POSES.relaxed, POSES.grab, 0.5, clonePose(POSES.relaxed)),
  relax: POSES.relaxed,
};
const _lfa = clonePose(POSES.relaxed), _lfb = clonePose(POSES.relaxed);
/** Chặn che màn hình khi bộ tư thế lái tay trái: lùi tối đa về camera so với chỗ cầm (m), FOV viewmodel (độ, = VM_FOV), tỉ lệ khung, nửa vùng giữa (0,2 = 40 % màn hình). */
export const SCREEN_GUARD = { near: 0.04, fov: 60, aspect: 16 / 9, cx: 0.2, cy: 0.2 };
const _gm = new THREE.Matrix4(), _gp = new THREE.Vector3(), _gr = new THREE.Vector3();
