/**
 * Tia điện nảy từ con quái vừa trúng đạn Lươn Điện sang các con đứng gần (người dùng 2026-12-29). Một lưới chung cho mọi tia (một lệnh vẽ):
 * mỗi tia là đường gãy khúc gồm hai dải mỏng bắt chéo nhau nên nhìn hướng nào cũng thấy, tắt dần trong {@link LIFE} giây.
 */
import * as THREE from 'three';

const POOL = 16, JOINTS = 7, LIFE = 0.14, WIDTH = 0.022, SWAY = 0.13;
const SEG = JOINTS - 1, VERTS = SEG * 2 * 4;   // mỗi khúc hai dải, mỗi dải bốn đỉnh
const _d = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _p = new THREE.Vector3(), _q = new THREE.Vector3();

export class ArcFx {
  readonly mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private pos = new Float32Array(POOL * VERTS * 3);
  private col = new Float32Array(POOL * VERTS * 3);
  private life = new Float32Array(POOL);
  private hue = Array.from({ length: POOL }, () => new THREE.Color());
  private next = 0;

  constructor() {
    const g = new THREE.BufferGeometry(), idx: number[] = [];
    for (let i = 0; i < POOL * SEG * 2; i++) { const o = i * 4; idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3); }
    g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.name = 'ArcFx';
  }

  /** Số tia đang hiện. */
  get alive() { let n = 0; for (const l of this.life) if (l > 0) n++; return n; }

  add(a: THREE.Vector3, b: THREE.Vector3, color: number) {
    const i = this.next++ % POOL;
    this.life[i] = LIFE; this.hue[i].set(color).multiplyScalar(2.2); this.mesh.visible = true;
    _d.copy(b).sub(a);
    const len = _d.length() || 1; _d.divideScalar(len);
    _u.set(0, 1, 0).cross(_d); if (_u.lengthSq() < 1e-4) _u.set(1, 0, 0); _u.normalize(); _w.copy(_d).cross(_u);
    let v = i * VERTS * 3;
    const joint = (k: number, out: THREE.Vector3) => {
      const t = k / SEG, s = k === 0 || k === SEG ? 0 : Math.min(SWAY, len * 0.12);
      return out.copy(a).addScaledVector(_d, len * t).addScaledVector(_u, (Math.random() - 0.5) * 2 * s).addScaledVector(_w, (Math.random() - 0.5) * 2 * s);
    };
    joint(0, _p);
    for (let k = 1; k <= SEG; k++) {
      joint(k, _q);
      const w0 = WIDTH * (1 - 0.6 * ((k - 1) / SEG)), w1 = WIDTH * (1 - 0.6 * (k / SEG));
      for (const side of [_u, _w]) for (const [c, w] of [[_p, -w0], [_p, w0], [_q, -w1], [_q, w1]] as const) { this.pos[v++] = c.x + side.x * w; this.pos[v++] = c.y + side.y * w; this.pos[v++] = c.z + side.z * w; }
      _p.copy(_q);
    }
    this.mesh.geometry.attributes.position.needsUpdate = true;
    this.paint(i);
  }

  private paint(i: number) {
    const k = Math.max(0, this.life[i] / LIFE), h = this.hue[i];
    for (let j = i * VERTS, e = j + VERTS; j < e; j++) { this.col[j * 3] = h.r * k; this.col[j * 3 + 1] = h.g * k; this.col[j * 3 + 2] = h.b * k; }
    this.mesh.geometry.attributes.color.needsUpdate = true;
  }

  update(dt: number) {
    if (!this.mesh.visible) return;
    let any = false;
    for (let i = 0; i < POOL; i++) if (this.life[i] > 0) { this.life[i] -= dt; this.paint(i); any ||= this.life[i] > 0; }
    this.mesh.visible = any;
  }
}
