import * as THREE from 'three';
import { BANDAGE, gauze, rollGeometry, stretch, stripGeometry, wrapCount, wrapGeometry, wrapRadius, type BandageFrame, type Section } from './fpBandage';
import { gripMatrix, type Grip } from './fpBombHands';
import type { TpHands } from './tpHands';

/**
 * Tự băng bó nhìn từ ngoài (đồng đội, bot, bóng của mình): tay trái đưa ngang ngực, tay phải cầm cuộn băng quấn quanh cẳng tay.
 * Cùng nhịp với góc nhìn thứ nhất (bandagePose). Chân giữ dáng đang có.
 */
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
const TURN = Math.PI * 2, FROM = BANDAGE.from * Math.PI / 180;
/** Số đo (m) theo người: phải, lên, ra trước tính từ giữa hai vai; vòng quấn tính từ cổ tay trái ngược về khuỷu. */
const TP = {
  wristL: V(0.09, -0.2, 0.36), pull: V(0.05, 0.05, 0.05), roll: 0.5, along: [0.13, 0.075], width: 0.045, ring: 0.1, near: 0.02,
  /** Phía trên cẳng tay ứng với góc này quanh xương cẳng tay (rad), khi tay trái đã ngang ngực. */ top: 2.67,
  r: [0.028, 0.02], skew: 0.6, held: V(0.002, -0.125, -0.04),
} as const;

const sections = new Map<THREE.BufferGeometry, readonly [number, number, number]>();
/** Nửa bề ngang, nửa dày (+z, −z) lớn nhất của cẳng tay trái, đo từ lưới thân (nhớ theo hình khối). */
function sectionOf(scene: THREE.Object3D, name: string): readonly [number, number, number] {
  const out: [number, number, number] = [0.03, 0.03, 0.03], v = new THREE.Vector3(), m4 = new THREE.Matrix4();
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.visible) return;
    let s = sections.get(m.geometry);
    if (!s) {
      const e: [number, number, number] = [0, 0, 0], bi = m.skeleton.bones.findIndex((b) => b.name === name);
      const P = m.geometry.getAttribute('position'), J = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight');
      if (bi >= 0 && P && J && W) {
        m4.multiplyMatrices(m.skeleton.boneInverses[bi], m.bindMatrix);
        for (let i = 0; i < P.count; i++) for (let k = 0; k < 4; k++) if (J.getComponent(i, k) === bi && W.getComponent(i, k) > 0.6) {
          v.fromBufferAttribute(P, i).applyMatrix4(m4);
          if (v.y > -0.06 || v.y < -0.3) continue;
          e[0] = Math.max(e[0], Math.abs(v.x)); e[1] = Math.max(e[1], v.z); e[2] = Math.max(e[2], -v.z);
        }
      }
      sections.set(m.geometry, s = e);
    }
    for (let k = 0; k < 3; k++) out[k] = Math.max(out[k], s[k]);
  });
  return out;
}

const wraps = new Map<string, THREE.BufferGeometry>();
const _g: Grip = { H: V(0, 0, 0), N: V(0, 0, 0), C: V(0, 0, 0) };
const _S = V(0, 0, 0), _S2 = V(0, 0, 0), _R = V(0, 0, 0), _U = V(0, 0, 0), _F = V(0, 0, 0), _A = V(0, 0, 0), _E = V(0, 0, 0), _W = V(0, 0, 0), _t = V(0, 0, 0), _c = V(0, 0, 0), _a = V(0, 0, 0), _b = V(0, 0, 0), _d = V(0, 0, 0), _w = V(0, 0, 0);
const _q = new THREE.Quaternion(), _m = new THREE.Matrix4(), UP = V(0, 1, 0);

/** Đồ băng bó của một nhân vật. */
export class TpBandage {
  private wrap: THREE.Mesh; private roll: THREE.Mesh; private strip: THREE.Mesh;
  private sec: readonly [number, number, number];
  private len: number;
  private constructor(private root: THREE.Object3D, private lowerL: THREE.Object3D, private handL: THREE.Object3D, handR: THREE.Object3D, private upperL: THREE.Object3D, private upperR: THREE.Object3D, body: THREE.Object3D) {
    this.sec = sectionOf(body, 'LowerArm_L'); this.len = handL.position.length();
    const s = this.sec, key = [...s, this.len].map((x) => x.toFixed(3)).join();
    let g = wraps.get(key);
    if (!g) wraps.set(key, g = wrapGeometry((() => s) as Section, FROM - 1 + TP.top, BANDAGE.turns + 1 / TURN, -this.len + TP.along[0], -this.len + TP.along[1], TP.width, 0.0015));
    // Mỗi người quấn tới một mức khác nhau: cùng đỉnh trên card, riêng phần được vẽ
    const own = new THREE.BufferGeometry(); own.setIndex(g.getIndex());
    for (const [n, a] of Object.entries(g.attributes)) own.setAttribute(n, a);
    const mt = gauze('tp');
    this.wrap = new THREE.Mesh(own, mt); this.roll = new THREE.Mesh(rollGeometry(), mt); this.strip = new THREE.Mesh(stripGeometry(), mt);
    for (const o of [this.wrap, this.roll, this.strip]) { o.visible = false; o.frustumCulled = false; o.receiveShadow = true; o.name = 'bandage'; }
    lowerL.add(this.wrap); root.add(this.strip);
    const held = new THREE.Group(); held.rotation.y = -Math.PI / 2; this.roll.position.copy(TP.held); this.roll.rotation.z = TP.skew; held.add(this.roll); handR.add(held);
  }
  /** `body`: cảnh nhân vật; null nếu thiếu xương. */
  static from(root: THREE.Object3D, body: THREE.Object3D): TpBandage | null {
    const b = ['LowerArm_L', 'Hand_L', 'Hand_R', 'UpperArm_L', 'UpperArm_R'].map((n) => body.getObjectByName(n));
    return b.every(Boolean) ? new TpBandage(root, b[0]!, b[1]!, b[2]!, b[3]!, b[4]!, body) : null;
  }
  hide() { this.wrap.visible = this.roll.visible = this.strip.visible = false; }
  dispose() { for (const o of [this.wrap, this.roll, this.strip]) o.removeFromParent(); }

  /** Đặt hai tay và băng theo khung hình `f`, trộn `w` 0..1 với dáng của clip. Gọi sau hoạt ảnh và IK cầm súng. */
  pose(hands: TpHands, f: BandageFrame, w: number) {
    this.root.updateMatrixWorld(true);
    _F.set(0, 0, 1).transformDirection(this.root.matrixWorld).negate(); _R.crossVectors(_F, UP).normalize();
    const S = this.upperL.getWorldPosition(_S).add(this.upperR.getWorldPosition(_S2)).multiplyScalar(0.5);
    const place = (v: THREE.Vector3, out: THREE.Vector3) => out.addScaledVector(_R, v.x).addScaledVector(UP, v.y).addScaledVector(_F, v.z);
    // Tay trái ngang ngực, mu tay ngửa về phía mặt
    place(TP.wristL, _t.copy(S)).addScaledVector(UP, -0.015 * f.tug);
    _A.copy(_R).multiplyScalar(0.93).addScaledVector(UP, 0.12).addScaledVector(_F, 0.34).normalize();
    _U.copy(UP).multiplyScalar(Math.cos(TP.roll)).addScaledVector(_F, -Math.sin(TP.roll));
    _g.H.copy(_A); _g.N.copy(_U).negate(); _g.C.copy(_t); _g.palm = ZERO;
    hands.reachPose('L', _t, _q.setFromRotationMatrix(gripMatrix(_g, _m)), w);
    // Trục cẳng tay sau khi đặt: tay phải đi vòng quanh đúng trục ấy
    this.lowerL.getWorldPosition(_E); this.handL.getWorldPosition(_W); _A.subVectors(_W, _E).normalize();
    _U.copy(UP).addScaledVector(_A, -UP.dot(_A)).normalize(); const out = _d.crossVectors(_U, _A);
    const k = f.turns / BANDAGE.turns, th = FROM + f.turns * TURN, s = Math.sin(th), c = Math.cos(th), y = TP.along[0] + (TP.along[1] - TP.along[0]) * k, R = TP.ring - TP.near * s;
    const F = _w.copy(out);
    const at = _c.copy(_W).addScaledVector(_A, -y).addScaledVector(_U, R * c).addScaledVector(F, R * s); at.addScaledVector(_R, TP.pull.x * f.tug).addScaledVector(UP, TP.pull.y * f.tug).addScaledVector(_F, TP.pull.z * f.tug);
    const phi = 1.05 - 1.1 * c + 0.35 * s, cp = Math.cos(phi), sp = Math.sin(phi);
    _g.N.copy(_U).multiplyScalar(-cp).addScaledVector(F, -sp);
    _g.H.copy(_A).multiplyScalar(-Math.cos(TP.skew)).addScaledVector(F, Math.sin(TP.skew) * cp).addScaledVector(_U, -Math.sin(TP.skew) * sp).addScaledVector(_g.N, 0.12)
      .addScaledVector(_U, -0.55 * Math.max(0, s)).normalize();   // lúc vòng ra phía trước: cổ tay nhấc lên, đi qua trên nắm tay trái
    _g.C.copy(at); _g.palm = TP.held;
    gripMatrix(_g, _m);
    hands.reachPose('R', _t.setFromMatrixPosition(_m), _q.setFromRotationMatrix(_m), w);
    const r = TP.r[0] + (TP.r[1] - TP.r[0]) * k;
    this.roll.visible = w > 0.3; this.roll.scale.set(r, TP.width, r);
    this.wrap.visible = f.turns > 0 && w > 0.05;
    const lag = Math.acos(Math.min(1, this.sec[0] / R));
    this.wrap.geometry.setDrawRange(0, wrapCount(f.turns + (1 - lag) / TURN));
    this.strip.visible = w > 0.7;
    if (!this.strip.visible) return;
    const ta = th - lag, ra = wrapRadius(this.sec, ta + TP.top) + 0.003;
    _a.copy(_W).addScaledVector(_A, -y).addScaledVector(_U, ra * Math.cos(ta)).addScaledVector(F, ra * Math.sin(ta));
    this.roll.getWorldPosition(_b); _t.subVectors(_b, _a).normalize();
    _S.crossVectors(_A, _t).normalize(); const sg = _S.dot(_U) * Math.cos(ta) + _S.dot(F) * Math.sin(ta) > 0 ? r : -r; _b.addScaledVector(_S, sg);
    _m.copy(this.root.matrixWorld).invert();
    stretch(this.strip, _a.applyMatrix4(_m), _b.applyMatrix4(_m), _A.transformDirection(_m), TP.width * 0.96);
  }
}
const ZERO = V(0, 0, 0);
