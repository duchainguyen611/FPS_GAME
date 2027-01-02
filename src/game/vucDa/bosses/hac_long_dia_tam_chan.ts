import * as THREE from 'three';
import { hash } from '../../../world/saPa/kit';
import { armorCarving, type DragonModel } from '../models';
import { muotLuoi } from '../species/muotLuoi';
import { hanMat } from './muot';

/**
 * Bốn chân của rồng lúc bay (người dùng 2027-01-01: "chân chuẩn chân rồng chưa").
 * Chân nào cũng có đùi, khuỷu, cẳng, cổ chân và bàn vuốt thật, gập đúng chiều khớp: chân trước khuỷu chìa về sau, cẳng vươn tới; chân sau gối chìa về trước, cẳng duỗi ra sau.
 * Bay thì quạt so le như bơi; lúc lao xuống giếng hai chân trước vươn vuốt ra vồ, hai chân sau duỗi thẳng.
 * Khung của chân: gốc trên trục thân, +Y lưng, +Z về phía đuôi, +X bên phải rồng.
 */
/** Hai cặp chân cách đầu bao xa (m), to bao nhiêu. */
export const LEGS = [{ at: 16, k: 1 }, { at: 51, k: 1.16 }] as const;
const { sin, cos, PI, max, min } = Math, mix = (a: number, b: number, k: number) => a + (b - a) * k, smooth = (v: number, a: number, b: number) => { const k = min(1, max(0, (v - a) / (b - a))); return k * k * (3 - 2 * k); };
const SLATE = 0x282e39, BASALT = 0x181d27, INK = 0x090e16, SILVER = [0xc1bbbe, 0xefe8df, 0x787584];
/** Dài đùi, dài cẳng, cỡ bàn vuốt so với bàn tay lúc đánh. */
const THIGH = 4, SHIN = 3.9, PAW = 0.74;

type Ring = readonly [z: number, r: number];
/** Một đoạn chân nằm dọc +Z, +Y là phía mỏm khuỷu: thịt, hai lớp vảy lợp xuôi, đường lửa, và lông bờm ở khuỷu thổi về phía `wind`. */
function limb(skin: THREE.Material, rings: readonly Ring[], from: number, to: number, rows: number, wind: -1 | 0 | 1) {
  const Carve = armorCarving('hac-long'), c = new Carve(), hot = new Carve(), X: [number, number, number] = [1, 0, 0];
  const radius = (z: number) => { let j = 0; while (j < rings.length - 2 && z > rings[j + 1][0]) j++; const [a, r] = rings[j], [b, s] = rings[j + 1]; return mix(r, s, min(1, max(0, (z - a) / (b - a)))); };
  c.sweep(INK, rings.map(([z, r]) => [0, 0, z, r]), X, 14, 2);
  const step = (to - from) / rows;
  for (let row = 0; row < rows; row++) for (let i = 0; i < 9; i++) {
    const a = ((i + (row % 2) * 0.5) / 9) * PI * 2, x = cos(a), y = sin(a), z = from + row * step, r = radius(z) * 0.97, d = radius(z + step * 1.3) - radius(z), belly = y < -0.75;
    c.scale(belly ? 0x7e4820 : hash(i, row, 3) < 0.45 ? BASALT : SLATE, [x * r, y * r, z], [d * x + 0.06 * x, d * y + 0.06 * y, step * 1.55], [x, y, 0], r * 0.44, 0.13);
  }
  for (let f = 0; f < 3; f++) hot.sweep(0xffffff, Array.from({ length: 9 }, (_, j): [number, number, number, number] => { const z = mix(from + 0.25, to - 0.1, j / 8), a = 0.5 + f * 2.1 + 0.2 * sin(j * 1.7 + f), r = radius(z) + 0.12; return [cos(a) * r, sin(a) * r, z, 0.022 + 0.022 * hash(j, f)]; }), X, 4, 1);
  if (wind) for (let i = 0; i < 7; i++) {
    const s = (i - 3) / 3, l = 2.1 + 1.5 * hash(i, 5), y = 0.52 - 0.12 * s * s;
    c.sweep(SILVER[i % 3], [[s * 0.42, y, 0, 0.1], [s * 0.66, y + 0.55, wind * l * 0.28, 0.2, 0.1], [s * 0.86, y + 0.72, wind * l * 0.62, 0.14, 0.07], [s * 1.0, y + 0.62 + 0.3 * hash(i, 8), wind * l, 0.006]], X, 7, 3, 0.25);
  }
  const body = muotLuoi(hanMat(c.mesh(skin).geometry), 0.02), glow = hot.mesh(skin).geometry, k = glow.attributes.color as THREE.BufferAttribute; for (let i = 0; i < k.count; i++) k.setXYZ(i, -1, 0, 0);
  return [body, glow];
}

const _h = new THREE.Vector3(), _t = new THREE.Vector3(), _d = new THREE.Vector3(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _k = new THREE.Vector3(), _w = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _r = new THREE.Matrix4(), _q = new THREE.Quaternion(), ONE = new THREE.Vector3(1, 1, 1);
/** Trong bàn tay gốc: cổ tay ở đâu, cẳng tay đi vào theo hướng nào, ngón duỗi về phía nào. */
const WRIST = new THREE.Vector3(0, 1.97, 0.61), IN = new THREE.Vector3(0, -0.835, -0.55), OPEN = new THREE.Vector3(0, 0.55, -0.835), HAND = new THREE.Matrix4().makeBasis(new THREE.Vector3(1, 0, 0), OPEN, IN).transpose();
const along = (z: THREE.Vector3, back: THREE.Vector3, at: THREE.Vector3, k: number, out: THREE.Matrix4) => { _y.copy(back).addScaledVector(z, -back.dot(z)).normalize(); _x.crossVectors(_y, z); return out.makeBasis(_x, _y, z).scale(_s.setScalar(k)).setPosition(at); };

export class LongChan {
  readonly root = new THREE.Group(); private readonly part: Record<'thigh' | 'fore' | 'shank' | 'left' | 'right', THREE.InstancedMesh>;
  constructor(m: DragonModel, skin: THREE.Material, merge: (g: THREE.BufferGeometry[]) => THREE.BufferGeometry, dress: <T extends THREE.Mesh>(o: T) => T) {
    const many = (g: THREE.BufferGeometry, n: number) => { const o = new THREE.InstancedMesh(g, skin, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); dress(o); this.root.add(o); return o; };
    const shin: readonly Ring[] = [[-0.62, 0.3], [-0.45, 0.72], [0, 0.95], [0.9, 0.93], [2, 0.74], [3.1, 0.6], [SHIN, 0.56], [SHIN + 0.3, 0.4]];
    const paw = (i: number) => { const g = (m.hands[i].children[0] as THREE.Mesh).geometry.clone(); return muotLuoi(hanMat(g), 0.02); };
    this.part = {
      thigh: many(merge(limb(skin, [[-1.5, 0.7], [-0.8, 1.3], [0.3, 1.5], [1.4, 1.42], [2.6, 1.08], [THIGH - 0.2, 0.84], [THIGH + 0.3, 0.5]], 0.1, THIGH - 0.1, 5, 0)), 4),
      fore: many(merge(limb(skin, shin, -0.1, SHIN - 0.35, 6, -1)), 2), shank: many(merge(limb(skin, shin, -0.1, SHIN - 0.35, 6, 1)), 2), left: many(paw(1), 2), right: many(paw(0), 2),
    };
  }
  /** Đầu chuỗi: bỏ hết chân đang vẽ. */
  clear() { for (const o of Object.values(this.part)) o.count = 0; }
  private put(o: THREE.InstancedMesh, m: THREE.Matrix4) { o.setMatrixAt(o.count++, m); o.instanceMatrix.needsUpdate = true; }
  /**
   * Đặt chân cặp `j` (0 trước, 1 sau), bên `e` (1 phải, −1 trái). `frame`: khung thân ở chỗ háng; `g`: thân dày bao nhiêu; `i`: giờ phim; `dive` 0…1: đang lao xuống giếng.
   */
  pose(j: number, e: 1 | -1, frame: THREE.Matrix4, g: number, i: number, dive: number) {
    const front = j === 0, k = LEGS[j].k, a = i * 3.5 + (e > 0 ? PI : 0) + (front ? 0 : 1.9), w = mix(sin(a), front ? -0.8 : 0.85, dive), fold = (0.5 - 0.5 * cos(a)) * (1 - dive);   // w: −1 vươn tới trước, 1 quạt hết về sau; fold: đang co chân đưa lên
    _h.set(e * 0.62 * g, -0.4 * g, 0);
    if (front) { _t.set(e * 0.86, -0.5 + 0.22 * fold, 0.36 + 0.4 * w); _d.set(e * (0.3 - 0.1 * w), -0.62 + 0.3 * fold, -0.86 + 0.5 * w); _p.set(e * 0.1, 0.6, -0.8); } else { _t.set(e * 0.9, -0.42 + 0.14 * fold, -0.4 + 0.36 * w); _d.set(e * 0.26, -0.46 + 0.22 * w, 0.84 + 0.2 * w); _p.set(0, -0.9, -0.45); }
    _t.normalize(); _d.normalize(); _n.copy(_t).sub(_d).normalize();   // mỏm khuỷu nằm phía ngoài chỗ gập
    along(_t, _n, _h, k, _m).premultiply(frame); this.put(this.part.thigh, _m);
    _k.copy(_h).addScaledVector(_t, THIGH * k); along(_d, _n, _k, k, _m).premultiply(frame); this.put(front ? this.part.fore : this.part.shank, _m);
    _w.copy(_k).addScaledVector(_d, SHIN * k);
    // Cổ chân: quạt về sau thì bàn xoè đẩy gió, đưa lên thì bàn rủ theo cẳng
    _p.addScaledVector(_d, -_p.dot(_d)).normalize(); _x.crossVectors(_d, _p).normalize(); _q.setFromAxisAngle(_x, -(front ? mix(0.12, 0.62, max(fold, 0)) : mix(0.2, 0.55, 0.5 + 0.5 * w)));
    _r.makeBasis(_x, _p, _d).multiply(HAND).premultiply(_m.compose(_y.set(0, 0, 0), _q, ONE)).scale(_s.setScalar(PAW * k));
    _y.copy(WRIST).applyMatrix4(_r); _r.setPosition(_w.sub(_y)); _r.premultiply(frame); this.put(e > 0 ? this.part.right : this.part.left, _r);
  }
}
/** Lúc nào thì hai chân trước vươn vuốt ra vồ. */
export const pounce = (i: number, dive: number) => smooth(i, dive - 0.15, dive + 0.3);
