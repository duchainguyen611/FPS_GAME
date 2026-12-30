import * as THREE from 'three';
import { waveAt, type Shape, type Strike } from './strikes';

/** Vạch báo đòn trên sàn và màn năng lượng lúc đòn nổ; hình học lấy đúng của luật (strikes.ts). */
const add = (hex: number, op: number) => new THREE.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
/** Màu sáng nhạt (băng, trăng) cộng dồn sẽ cháy trắng che cả sân: kéo độ chói mọi màu về cùng mức. */
const tame = (c: THREE.Color, k: number) => c.multiplyScalar(k * Math.min(1, 0.32 / (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b)));
type P = [number, number];
const polar = (a: number, r: number): P => [-Math.sin(a) * r, -Math.cos(a) * r];
type Flat = THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
const flatMesh = (op: number): Flat => { const m = new THREE.Mesh(new THREE.BufferGeometry(), add(0xffffff, op)); m.renderOrder = 4; m.userData.noBulletHoles = true; m.frustumCulled = false; return m; };
/** Màu báo: đòn boss, đòn quái, vạch dẫn, đường an toàn, lúc nổ. */
export const TELE_HEX = { boss: 0xff3a1c, mob: 0xffb02a, mark: 0x9fe8ff, safe: 0x3df0b0, live: 0xffffff } as const;

/** Tam giác phủ sàn của một vùng trong hệ trục vùng (yaw = 0 nhìn −Z). `rim` > 0: chỉ lấy viền. */
export function flat(k: Shape, rim: number): THREE.BufferGeometry {
  const V: number[] = [], tri = (...v: P[]) => { for (const [x, z] of v) V.push(x, 0, z); }, quad = (a: P, b: P, c: P, d: P) => { tri(a, b, c); tri(a, c, d); };
  const band = (r0: number, r1: number, arc: number, N: number) => { for (let i = 0; i < N; i++) { const a = -arc / 2 + (i / N) * arc, b = -arc / 2 + ((i + 1) / N) * arc; if (r0 > 0) quad(polar(a, r0), polar(a, r1), polar(b, r1), polar(b, r0)); else tri([0, 0], polar(a, r1), polar(b, r1)); } };
  /** Hai cạnh thẳng của hình quạt / cung. */
  const sides = (r0: number, r1: number, arc: number) => { for (const a of [-arc / 2, arc / 2]) { const [x, z] = polar(a, 1), n: P = [z * rim * 0.5, -x * rim * 0.5]; quad([x * r0 + n[0], z * r0 + n[1]], [x * r1 + n[0], z * r1 + n[1]], [x * r1 - n[0], z * r1 - n[1]], [x * r0 - n[0], z * r0 - n[1]]); } };
  if (k.k === 'circle') band(rim ? Math.max(0, k.r - rim) : 0, k.r, Math.PI * 2, 48);
  else if (k.k === 'fan') { band(rim ? Math.max(0, k.r - rim) : 0, k.r, k.arc, 28); if (rim) sides(0, k.r, k.arc); }
  else if (k.k === 'ring') {
    const full = k.arc >= Math.PI * 2 - 0.01, N = full ? 56 : Math.max(16, Math.ceil(k.arc * 9));
    if (!rim) band(k.r0, k.r1, k.arc, N); else { band(k.r1 - rim, k.r1, k.arc, N); if (k.r0 > 0.05) band(k.r0, k.r0 + rim, k.arc, N); if (!full) sides(k.r0, k.r1, k.arc); }
  } else if (k.k === 'strip') {
    const w = k.w / 2, l = k.len, box = (x0: number, z0: number, x1: number, z1: number) => quad([x0, z0], [x1, z0], [x1, z1], [x0, z1]);
    if (!rim) box(-w, 0, w, -l); else { box(-w, 0, -w + rim, -l); box(w - rim, 0, w, -l); box(-w, -l + rim, w, -l); box(-w, 0, w, -rim); for (let z = 2; z < l - 1; z += 3) { tri([-w * 0.5, -z + 0.7], [0, -z - 0.3], [0, -z + 0.15]); tri([w * 0.5, -z + 0.7], [0, -z - 0.3], [0, -z + 0.15]); } }   // mũi tên chỉ hướng đánh
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); return g;
}
/** Các đường bao kín của vùng, để dựng màn đứng. */
function outline(k: Shape): P[][] {
  const arc = (r: number, a: number, N: number): P[] => Array.from({ length: N + 1 }, (_, i) => polar(-a / 2 + (i / N) * a, r));
  if (k.k === 'circle') return [arc(k.r, Math.PI * 2, 32)];
  if (k.k === 'fan') return [[[0, 0], ...arc(k.r, k.arc, 18), [0, 0]]];
  if (k.k === 'ring') return k.arc >= Math.PI * 2 - 0.01 ? [arc(k.r1, Math.PI * 2, 40), ...(k.r0 > 0.3 ? [arc(k.r0, Math.PI * 2, 32)] : [])] : [[...arc(k.r1, k.arc, 28), ...arc(k.r0, k.arc, 20).reverse(), polar(-k.arc / 2, k.r1)]];
  if (k.k === 'strip') { const w = k.w / 2, l = k.len; return [[[-w, 0], [-w, -l], [w, -l], [w, 0], [-w, 0]]]; }
  return [];
}

/** Một vạch báo: viền đúng vùng trúng, phần tô đầy dần tới lúc đánh. Sóng lan: vành chạy thật và các làn an toàn màu xanh. */
export class Tele {
  readonly root = new THREE.Group(); id = -1;
  private edge = flatMesh(0.95); private back = flatMesh(0.16); private fill = flatMesh(0.34); private safe = flatMesh(0.3);
  private wall: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private wavy = false;
  constructor() {
    this.wall = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); this.wall.userData.noBulletHoles = true; this.wall.frustumCulled = false; this.wall.renderOrder = 6;
    this.root.add(this.back, this.fill, this.edge, this.safe, this.wall); this.root.visible = false;
  }
  bind(s: Strike) {
    this.id = s.id; const k = s.shape; this.wavy = k.k === 'wave';
    for (const m of [this.edge, this.back, this.fill, this.safe, this.wall]) m.geometry.dispose();
    this.safe.visible = this.wall.visible = this.wavy; this.back.visible = !this.wavy; this.fill.visible = !this.wavy && !s.mark;
    if (k.k === 'wave') {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 18), 3).setUsage(THREE.DynamicDrawUsage)); this.edge.geometry = g;
      const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 18), 3).setUsage(THREE.DynamicDrawUsage)); const c = new Float32Array(N * 18); for (let i = 0; i < N * 6; i++) { const hi = [0, 0, 1, 0, 1, 1][i % 6] ? 0 : 0.8; c.fill(hi, i * 3, i * 3 + 3); } w.setAttribute('color', new THREE.BufferAttribute(c, 3)); this.wall.geometry = w;
      const V: number[] = [], h = k.gw / 2 - 0.15, far = Math.max(k.a, k.b), near = Math.max(1, Math.min(k.a, k.b)); for (const a of k.gaps) { const [x, z] = polar(a, 1), q = (r: number, o: number) => V.push(x * r - z * o, 0, z * r + x * o); for (const [r, o] of [[near, -h], [far, -h], [far, h], [near, -h], [far, h], [near, h]]) q(r, o); }
      this.safe.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); return;
    }
    this.edge.geometry = flat(k, s.owner === -1 ? 0.2 : 0.09); this.back.geometry = flat(k, 0); this.fill.geometry = flat(k, 0);
  }
  update(s: Strike, t: number, y: number, hue: number) {
    const k = s.shape; if (k.k === 'all') return;
    const f = Math.min(1, Math.max(0.02, (t - s.start) / Math.max(0.05, s.fire - s.start))), live = t >= s.fire, boss = s.owner === -1, hex = s.mark ? TELE_HEX.mark : boss ? TELE_HEX.boss : TELE_HEX.mob, col = this.edge.material.color.setHex(hex).multiplyScalar(live ? 1 : 1.2 + (f > 0.75 ? Math.sin(t * 30) * 0.5 : 0));
    // Đã nổ: hiệu ứng của chiêu tự nói vùng trúng (art/), vạch chỉ còn viền mảnh theo màu boss; đòn kéo dài thì giữ viền tới hết
    const stay = live ? (s.until - s.fire > 0.6 ? 0.5 : 0.5 * Math.max(0, 1 - (t - s.fire) / 0.25)) : 1; if (live) tame(col.setHex(hue), 1.1);
    this.root.visible = true; this.root.position.set(k.x, y, k.z); this.root.rotation.y = k.k === 'circle' || k.k === 'wave' ? 0 : k.yaw;
    if (k.k === 'wave') {
      const r = waveAt(k, t - s.fire), pos = this.edge.geometry.attributes.position as THREE.BufferAttribute, wp = this.wall.geometry.attributes.position as THREE.BufferAttribute, h = live ? 1.05 + Math.sin(t * 17) * 0.12 : 0.35 * f; let n = 0, m = 0;
      const hole = (a: number) => k.gaps.some((g) => { const d = Math.atan2(Math.sin(a - g), Math.cos(a - g)); return Math.abs(d) < Math.PI / 2 && Math.abs(Math.sin(d)) * r < k.gw / 2; });
      for (let i = 0; i < N; i++) { const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2; if (hole((a + b) / 2)) continue; const r0 = Math.max(0, r - k.w / 2), r1 = r + k.w / 2, q = [polar(a, r0), polar(a, r1), polar(b, r1), polar(a, r0), polar(b, r1), polar(b, r0)]; for (const [x, z] of q) pos.setXYZ(n++, x, 0, z); const A = polar(a, r), B = polar(b, r); wp.setXYZ(m++, A[0], 0, A[1]); wp.setXYZ(m++, B[0], 0, B[1]); wp.setXYZ(m++, B[0], h, B[1]); wp.setXYZ(m++, A[0], 0, A[1]); wp.setXYZ(m++, B[0], h, B[1]); wp.setXYZ(m++, A[0], h, A[1]); }
      this.edge.geometry.setDrawRange(0, n); this.wall.geometry.setDrawRange(0, m); pos.needsUpdate = wp.needsUpdate = true;
      this.edge.material.opacity = live ? 0.22 : 0.3 + f * 0.5; tame(this.wall.material.color.setHex(hue), 1.4); this.wall.material.opacity = live ? 0 : 0.5 * f; this.safe.material.color.setHex(TELE_HEX.safe); this.safe.material.opacity = 0.2 + Math.sin(t * 6) * 0.06; return;
    }
    // Vùng có tâm rỗng (vành) không phóng to được từ tâm: tô đậm dần
    const grow = k.k !== 'ring'; this.fill.scale.set(k.k === 'strip' || !grow ? 1 : f, 1, grow ? f : 1);
    this.back.material.color.copy(col.clone().setHex(hex)); if (live) tame(this.fill.material.color.setHex(hue), 1.2); else this.fill.material.color.setHex(hex); this.edge.material.opacity = 0.95 * stay; this.back.material.opacity = (s.mark ? 0.3 : boss ? 0.2 : 0.12) * (live ? stay * 0.4 : 1); this.fill.material.opacity = live ? 0.12 * stay : grow ? 0.34 : 0.4 * f;
  }
}
/** Số khúc của vành sóng. */
const N = 80;

/** Màn năng lượng bật lên quanh vùng lúc đòn nổ rồi tan; dùng xoay vòng. */
export class Veils {
  readonly root = new THREE.Group();
  private pool: { m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>; from: number; until: number; h: number }[] = [];
  private next = 0;
  constructor(n = 12) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ transparent: true, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.visible = false; m.renderOrder = 6; m.userData.noBulletHoles = true; this.root.add(m); this.pool.push({ m, from: 0, until: -1, h: 1 }); } }
  fire(k: Shape, y: number, hex: number, t: number, hold: number, h: number) {
    const loops = outline(k); if (!loops.length || k.k === 'all' || k.k === 'wave') return;
    const o = this.pool[this.next++ % this.pool.length], V: number[] = [], C: number[] = [];
    for (const l of loops) for (let i = 0; i + 1 < l.length; i++) { const [a, b] = [l[i], l[i + 1]]; V.push(a[0], 0, a[1], b[0], 0, b[1], b[0], 1, b[1], a[0], 0, a[1], b[0], 1, b[1], a[0], 1, a[1]); for (const v of [1, 1, 0, 1, 0, 0]) C.push(v, v, v); }
    o.m.geometry.dispose(); const g = o.m.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(V, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    tame(o.m.material.color.setHex(hex), 1.5); o.m.position.set(k.x, y, k.z); o.m.rotation.y = k.k === 'circle' ? 0 : k.yaw; o.from = t; o.until = t + Math.max(0.45, hold + 0.2); o.h = h; o.m.visible = true;
  }
  update(t: number) { for (const o of this.pool) { if (!o.m.visible) continue; const left = o.until - t; if (left <= 0 || left > 20) { o.m.visible = false; continue; } const up = Math.min(1, (t - o.from) / 0.1); o.m.scale.y = o.h * up * (0.86 + Math.sin(t * 26 + o.h) * 0.14); o.m.material.opacity = Math.min(0.7, left * 2.4); } }
  dispose() { for (const o of this.pool) { o.m.geometry.dispose(); o.m.material.dispose(); } }
}
