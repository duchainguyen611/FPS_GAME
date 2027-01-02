import * as THREE from 'three';
import { characterModel } from '../assets';
import { OPEN, gripMatrix, solveGrip, type Box } from '../fpBombHands';
import { POSES } from '../fpHand';
import { TpHands } from '../tpHands';
import type { P3 } from './deviceModelsKit';
import { matte, Sculpt } from './sculpt';

/**
 * Người kéo tời trên trực thăng cứu hộ (người dùng 2027-01-01: "sửa người trên trực thăng đẹp như nhân vật của tôi").
 * Là đúng một nhân vật đặc nhiệm của game (hình, mặt, giáp, bàn tay 5 ngón), chỉ đổi màu áo sang cam cứu hộ và mũ trắng trên bản sao;
 * file .glb gốc không bị sửa. Ngồi mép cửa, chân buông ngoài: tay trái giữ tay nắm cửa, tay phải dẫn dây thang (không có thang thì để trên đùi).
 * Toạ độ theo tâm cửa, bên phải thân: x ra ngoài, y lên, z về đuôi. Mặt nhân vật quay ra +x nên bên phải người là +z, phía thang.
 */
/** Số nhân vật cố định, ngoài mọi số người trong trận: luôn ra mẫu "Đặc nhiệm 2" (lộ mặt, tai nghe có mic). */
const WHO = 9001;
/** Chỗ xương hông (m). */ const SEAT: P3 = [0.93, 0.135, -0.61];
/** Dây treo từ tời xuống đầu thang: móc trên, đầu dưới, nửa bề ngang thang, bán kính dây (m). */
export const SLING = { top: [1.53, 1.8, 0], foot: [1.5, 0], half: 0.23, r: 0.017 } as const;
/** Tay nắm cạnh cửa: chân dưới, chiều cao, bán kính (m). */ const BAR = { at: [1.1, 0.86, -0.96], h: 0.36, r: 0.016 } as const;
const STEEL = 0x8b9298, COAL = 0x2d3237, ROPE = 0xe9d9ac;

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v)), smooth = (t: number) => { const x = clamp(t, 0, 1); return x * x * (3 - 2 * x); };
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

// ───────────────────────── Đồ cứu hộ ─────────────────────────

/** Vải rằn ri xanh → rằn ri cam: giữ nguyên hoa văn, đổi theo độ sáng từng điểm ảnh. */
export function orangeCloth(src: THREE.MeshStandardMaterial): THREE.MeshStandardMaterial {
  const out = src.clone(), map = src.map, im = map?.image as (CanvasImageSource & { width: number; height: number }) | undefined; out.name = 'vucda-ao-cuu-ho';
  if (!map || !im || typeof document === 'undefined') { out.color.setHex(0xe0702a); return out; }
  const cv = document.createElement('canvas'); cv.width = im.width; cv.height = im.height; const g = cv.getContext('2d', { willReadFrequently: true }); if (!g) return out;
  g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, cv.width, cv.height), a = d.data, LOW = [126, 50, 18], MID = [212, 98, 32], HIGH = [246, 160, 88];
  for (let i = 0; i < a.length; i += 4) { const l = clamp((0.3 * a[i] + 0.59 * a[i + 1] + 0.11 * a[i + 2]) / 190, 0, 1), up = l > 0.45, k = up ? (l - 0.45) / 0.55 : l / 0.45; for (let c = 0; c < 3; c++) a[i + c] = up ? MID[c] + (HIGH[c] - MID[c]) * k : LOW[c] + (MID[c] - LOW[c]) * k; }
  // Nguồn ảnh riêng: bản sao của texture vẫn dùng chung nguồn với bản gốc, gán `image` là nhuộm cam luôn đồng đội cùng mẫu
  g.putImageData(d, 0, 0); const dyed = map.clone(); dyed.source = new THREE.Source(cv); dyed.needsUpdate = true; out.map = dyed; return out;
}
/** Mũ trắng ngà: đổi màu đỉnh trên bản sao hình khối, giữ chỗ tối chỗ sáng. */
function whiteShell(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const g = src.clone(), c = g.getAttribute('color') as THREE.BufferAttribute | undefined; if (!c) return g;
  let top = 1e-4; const lum = (i: number) => 0.3 * c.getX(i) + 0.59 * c.getY(i) + 0.11 * c.getZ(i); for (let i = 0; i < c.count; i++) top = Math.max(top, lum(i));
  const n = new Float32Array(c.count * 3), w = new THREE.Color(0xf1ecdf); for (let i = 0; i < c.count; i++) { const k = 0.55 + 0.45 * (lum(i) / top); n[i * 3] = w.r * k; n[i * 3 + 1] = w.g * k; n[i * 3 + 2] = w.b * k; }
  g.setAttribute('color', new THREE.BufferAttribute(n, 3)); return g;
}

// ───────────────────────── Chỗ cầm ─────────────────────────

/** Vật dài dựng dọc trục Y để giải dáng ngón. */ const rod = (r: number): Box[] => [[V(-r, -1, -r), V(r, 1, r)]];
/** Khung bàn tay nắm một thanh đi qua `p` hướng `up`: ngón chỉ về `h`, ngón cái về phía `up`; `side` 1 tay phải, −1 tay trái. */
function hold(p: THREE.Vector3, up: THREE.Vector3, h: THREE.Vector3, side: 1 | -1, r: number, out: THREE.Matrix4): THREE.Matrix4 {
  const H = h.clone().addScaledVector(up, -h.dot(up)).normalize(), N = V(0, 0, 0).crossVectors(up, H).multiplyScalar(side);
  return gripMatrix({ H, N, C: p.clone().addScaledVector(N, -r), palm: V(0, -0.072, -0.015) }, out);
}

export class Winchman {
  readonly root = new THREE.Group();
  private bones: Record<string, THREE.Object3D> = {}; private hands: TpHands; private grab = 0; private near = V(0, 0, 0); private up = V(0, 0, 0);
  private bar = new THREE.Matrix4(); private lap = new THREE.Matrix4(); private rope = new THREE.Matrix4(); private world = new THREE.Matrix4();
  private p = V(0, 0, 0); private q = new THREE.Quaternion(); private p2 = V(0, 0, 0); private q2 = new THREE.Quaternion(); private s = V(1, 1, 1); private e = new THREE.Euler();
  private fingers: Record<'rope' | 'bar', ReturnType<typeof solveGrip>>;

  /** Dựng người; mô hình nhân vật chưa tải xong (hoặc không có trình duyệt) thì trả null. */
  static make(): Winchman | null { const m = characterModel('police', WHO); return m ? new Winchman(m.scene) : null; }

  private constructor(body: THREE.Object3D) {
    this.root.name = 'vucda-nguoi-keo-toi'; body.position.set(SEAT[0], SEAT[1], SEAT[2]); body.rotation.y = Math.PI / 2; this.root.add(body);
    this.hands = new TpHands(body);
    const drop: THREE.Object3D[] = [], cloth = new Map<THREE.Material, THREE.Material>();
    body.traverse((o) => {
      if ((o as THREE.Bone).isBone || /^(Hips|Root)$/.test(o.name)) this.bones[o.name] = o;
      const m = o as THREE.SkinnedMesh; if (!m.isSkinnedMesh) return; const mt = m.material as THREE.MeshStandardMaterial; if (!m.visible || !mt.visible) { drop.push(m); return; }
      if (mt.name === 'camo') { let c = cloth.get(mt); if (!c) cloth.set(mt, c = orangeCloth(mt)); m.material = c; }
      if (mt.name === 'helmet') m.geometry = whiteShell(m.geometry);
      m.castShadow = /camo|gear|helmet/.test(mt.name); m.boundingSphere = new THREE.Sphere(V(0, 0.2, 0.1), 1.3);   // ngồi: gốc mô hình ở hông
    });
    for (const o of drop) o.removeFromParent();
    if (this.bones.Hips) this.bones.Hips.position.set(0, 0, 0);
    // Tay nắm cửa và dây giữ người buộc lên trần
    const k = new Sculpt(), [bx, by, bz] = BAR.at; k.cyl(STEEL, BAR.r, BAR.r, BAR.h, [bx, by + BAR.h / 2, bz], undefined, 8); for (const y of [0, BAR.h]) k.box(COAL, 0.04, 0.045, 0.16, [bx, by + y, bz - 0.07]);
    const a = V(SEAT[0] - 0.13, 0.52, SEAT[2]), b = V(0.55, 1.77, -0.5), d = b.clone().sub(a), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()));
    k.cyl(ROPE, 0.011, 0.011, d.length(), [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], [e.x, e.y, e.z], 6); this.root.add(k.mesh(matte('metal')));
    // Chỗ cầm: tay nắm (tay trái), dây treo bên gần (tay phải), mặt đùi (tay phải lúc không có thang)
    const Y = V(0, 1, 0); hold(V(bx, by + BAR.h * 0.55, bz), Y, V(0.55, 0, -0.45), -1, BAR.r, this.bar);
    this.near.set(SLING.foot[0], SLING.foot[1], -SLING.half); this.up.set(SLING.top[0], SLING.top[1], SLING.top[2]).sub(this.near).normalize();
    gripMatrix({ H: V(0.95, -0.12, -0.2), N: V(0, -1, 0), C: V(SEAT[0] + 0.3, SEAT[1] + 0.075, SEAT[2] + 0.1) }, this.lap);
    this.fingers = { rope: solveGrip('R', hold(V(0, 0, 0), Y, V(1, 0, 0), 1, SLING.r, new THREE.Matrix4()), rod(SLING.r), OPEN), bar: solveGrip('L', hold(V(0, 0, 0), Y, V(1, 0, 0), -1, BAR.r, new THREE.Matrix4()), rod(BAR.r), OPEN) };
    this.hands.setFingers('L', 'nam-cua', this.fingers.bar); this.hands.setFingers('R', 'day-thang', this.fingers.rope);
  }

  /** `ladder` 0…1: thang đã thả tới đâu. Gọi sau khi máy bay đã được đặt chỗ (tay giải theo toạ độ thế giới). */
  update(t: number, dt: number, ladder: number, calm: boolean): void {
    const want = ladder > 0.004 ? 1 : 0; this.grab += clamp(want - this.grab, -dt * 3, dt * 3); const g = smooth(this.grab), k = calm ? 0.4 : 1, B = this.bones, sway = Math.sin(t * 1.15) * 0.025 * k, pay = ladder > 0 && ladder < 1 ? 1 : 0;
    this.hands.restore();
    const set = (n: string, x: number, y = 0, z = 0) => { const b = B[n]; if (b) b.quaternion.setFromEuler(this.e.set(x, y, z)); };
    // Người chồm ra và xoay về phía thang khi có thang; đầu cúi nhìn xuống chân thang
    set('Hips', 0.06 + 0.06 * g + sway * 0.5, -0.06 * g); set('Spine', 0.1 + 0.14 * g + sway, -0.13 * g); set('Chest', 0.06 + 0.12 * g, -0.17 * g, sway * 0.6);
    set('Neck', 0.04 + 0.02 * g, -0.12 * g); set('Head', 0.04 + 0.06 * g + 0.05 * Math.sin(t * 0.7) * k, -0.2 * g + 0.12 * Math.sin(t * 0.43) * k);
    for (const [s, n, w] of [['L', 1, 0], ['R', -1, 1.9]] as const) { set(`UpperLeg_${s}`, -1.56 - 0.06 * g, 0, n * 0.06); set(`LowerLeg_${s}`, 1.42 + 0.07 * Math.sin(t * 1.9 + w) * k, 0, 0); set(`Foot_${s}`, 0.22 + 0.05 * Math.sin(t * 1.6 + w) * k); }
    this.root.updateWorldMatrix(true, true);
    this.place(this.bar, this.p, this.q); this.hands.reachPose('L', this.p, this.q, 1);
    // Tay phải: thả dây thì vuốt lên xuống theo dây, xong thì giữ yên
    this.p2.copy(this.near).addScaledVector(this.up, 0.52 + (pay ? 0.07 * Math.sin(t * 6) * k : 0)); hold(this.p2, this.up, V(0.8, 0, 0.6), 1, SLING.r, this.rope);
    this.place(this.lap, this.p, this.q); this.place(this.rope, this.p2, this.q2); this.hands.reachPose('R', this.p.lerp(this.p2, g), this.q.slerp(this.q2, g), 1);
    this.hands.setFingers('R', g > 0.5 ? 'day-thang' : 'de-dui', g > 0.5 ? this.fingers.rope : POSES.relaxed);
  }
  private place(m: THREE.Matrix4, p: THREE.Vector3, q: THREE.Quaternion) { this.world.multiplyMatrices(this.root.matrixWorld, m).decompose(p, q, this.s); }
}
