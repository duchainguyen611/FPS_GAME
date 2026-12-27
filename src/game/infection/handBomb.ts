import * as THREE from 'three';
import { mergeGeometries, mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { ZOMBIES } from './config';
import type { OrbKind } from './orbs';

/**
 * Quả bom của Dược Thi (bọng ký sinh có tua quấn) và Cuồng Thi (cầu đá nứt lõi lửa). Cùng một hình cho quả cầm trên tay và quả đang bay,
 * nên người chơi thấy đúng thứ sắp ném. Không ăn đèn (màu tự có sáng tối), dùng được cả trong cảnh chính lẫn cảnh tay góc nhìn thứ nhất.
 */

/** Bán kính quả lúc cầm (m). */
export const HAND_BOMB_RADIUS = 0.056;
/** Quả nằm trong lòng bàn tay (hệ xương Hand_R): chỗ đặt và cỡ ở người thứ ba, ở tay góc nhìn thứ nhất. */
export const BOMB_IN_HAND = { tp: { at: [0, -0.095, -0.098], scale: 1.45 }, fp: { at: [0, -0.095, -0.088], scale: 1.25 } } as const;

const _n = new THREE.Vector3(), _v = new THREE.Vector3(), _q = new THREE.Vector3();
/** Màu từng đỉnh = `tone` theo vị trí, nhân bóng đổ giả từ trên xuống. */
function shade(geo: THREE.BufferGeometry, tone: (p: THREE.Vector3, n: THREE.Vector3) => [number, number, number], smooth = false) {
  let g = geo;
  if (smooth) { g = mergeVertices(geo, 1e-4); g.computeVertexNormals(); g = g.toNonIndexed(); } else g.computeVertexNormals();
  const p = g.getAttribute('position'), n = g.getAttribute('normal'), c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    _n.fromBufferAttribute(n, i);
    const k = 0.6 + 0.4 * _n.y + 0.14 * _n.x, t = tone(_v.fromBufferAttribute(p, i), _n);
    for (let j = 0; j < 3; j++) c[i * 3 + j] = Math.max(0, t[j] * k);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(p.array), 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  g.dispose();
  return out;
}
const flat = (g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position') o.deleteAttribute(k); return o; };

/** Hướng rải đều trên mặt cầu. */
const spread = (i: number, n: number) => { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); };

interface Shape { core: THREE.BufferGeometry; shell: THREE.BufferGeometry }

/** Bọng dịch xanh nổi mụn, tám tua sẫm quấn quanh thắt lại ở hai đầu. */
function parasiteShape(): Shape {
  // Mụn tròn: vòm nửa cầu, cỡ to nhỏ xen nhau
  const sac = new THREE.IcosahedronGeometry(1, 11), p = sac.getAttribute('position'), sores = Array.from({ length: 17 }, (_, i) => spread(i, 17)), lift = (d: THREE.Vector3) => sores.reduce((m, s, i) => { const w = 0.27 + 0.13 * (((i * 7) % 5) / 4), a = d.angleTo(s) / w; return a < 1 ? Math.max(m, Math.sqrt(1 - a * a) * w * 2.4) : m; }, 0);
  for (let i = 0; i < p.count; i++) { _q.fromBufferAttribute(p, i).normalize(); _q.multiplyScalar(0.76 + 0.26 * lift(_q)); p.setXYZ(i, _q.x, _q.y, _q.z); }
  const core = shade(flat(sac), (at) => { const k = 0.16 + 0.95 * lift(_q.copy(at).normalize()) ** 2; return [k * 0.9, k, k * 0.8]; }, true);
  const vines: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2, pts: THREE.Vector3[] = [];
    for (let j = 0; j <= 9; j++) { const t = j / 9, th = 0.12 + t * (Math.PI - 0.24), w = a + Math.sin(t * 7 + i * 1.7) * 0.3 + t * 0.5, r = 0.93 + 0.06 * Math.sin(t * 11 + i); pts.push(new THREE.Vector3(Math.sin(th) * Math.cos(w) * r, Math.cos(th) * r, Math.sin(th) * Math.sin(w) * r)); }
    vines.push(flat(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 22, i % 2 ? 0.07 : 0.1, 6)));
  }
  // Cuống: túm tua ở đỉnh, chỗ ngón tay móc vào
  for (let i = 0; i < 5; i++) { const a = i * 1.256, c = new THREE.ConeGeometry(0.09, 0.5, 5); c.translate(0, 0.25, 0); c.rotateZ(0.45); c.rotateY(a); c.translate(0, 0.86, 0); vines.push(flat(c)); }
  return { core, shell: shade(mergeGeometries(vines)!, (at) => { const k = 0.75 + 0.35 * Math.abs(Math.sin(at.y * 17 + at.x * 9)); return [0.07 * k, 0.12 * k, 0.035 * k]; }, true) };
}

/** Lõi than hồng trong mười hai mảnh vỏ đá vát cạnh, hở khe lửa. */
function impulseShape(): Shape {
  const core = shade(flat(new THREE.IcosahedronGeometry(0.93, 3)), (at) => { const k = 0.75 + 0.45 * Math.sin(at.x * 9 + at.y * 5) * Math.sin(at.z * 8 - at.y * 6); return [k, k, k]; });
  const dode = flat(new THREE.DodecahedronGeometry(1, 0)), p = dode.getAttribute('position'), v: number[] = [];
  const tri = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3) => v.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
  for (let f = 0; f < p.count; f += 9) {
    const mid = new THREE.Vector3(), ring: THREE.Vector3[] = [];
    for (let i = f; i < f + 9; i++) { const q = new THREE.Vector3().fromBufferAttribute(p, i); if (!ring.some((o) => o.distanceTo(q) < 1e-3)) ring.push(q); }
    for (const q of ring) mid.addScaledVector(q, 1 / ring.length);
    const n = mid.clone().normalize(), x = ring[0].clone().sub(mid).normalize(), y = n.clone().cross(x), ang = (q: THREE.Vector3) => Math.atan2(q.clone().sub(mid).dot(y), q.clone().sub(mid).dot(x));
    ring.sort((a, b) => ang(a) - ang(b));
    // Ba vành: chân mảnh, mép vát, mặt trên nhô nhẹ
    const at = (q: THREE.Vector3, k: number, h: number) => mid.clone().lerp(q, k).addScaledVector(n, h);
    const foot = ring.map((q) => at(q, 0.9, -0.12)), edge = ring.map((q) => at(q, 0.86, 0.13)), top = ring.map((q) => at(q, 0.6, 0.23)), cap = mid.clone().addScaledVector(n, 0.2);
    for (let i = 0; i < 5; i++) { const j = (i + 1) % 5; for (const [lo, hi] of [[foot, edge], [edge, top]]) { tri(lo[i], lo[j], hi[j]); tri(lo[i], hi[j], hi[i]); } tri(top[i], top[j], cap); }
  }
  const plates = new THREE.BufferGeometry();
  plates.setAttribute('position', new THREE.Float32BufferAttribute(v, 3));
  // Mảnh vỏ gần đen, chân mảnh hắt màu lửa từ khe (cùng màu lửa của Cuồng Thi)
  const hot = new THREE.Color(ZOMBIES.frenzy.look.glow);
  return { core, shell: shade(plates, (at) => { const r = at.length(), k = 0.085 * (0.8 + 0.4 * Math.abs(Math.sin(at.x * 13 + at.y * 7 + at.z * 11))); return r < 0.86 ? [hot.r * 0.6, hot.g * 0.6, hot.b * 0.6] : [k * 1.15, k, k * 0.98]; }) };
}

const _white = new THREE.Color(0xffffff);
const shapes = new Map<OrbKind, Shape>();
let shellMat: THREE.MeshBasicMaterial | null = null;
const hexOf = (k: OrbKind) => (k === 'impulse' ? ZOMBIES.frenzy : ZOMBIES.healer).look.glow;

/** Dựng một quả, tâm ở gốc, cỡ cầm tay; quả bay phóng to bằng `scale` của vật cha. */
export function handBomb(kind: OrbKind): THREE.Object3D {
  let s = shapes.get(kind);
  if (!s) shapes.set(kind, (s = kind === 'impulse' ? impulseShape() : parasiteShape()));
  shellMat ??= new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
  const root = new THREE.Group(), core = new THREE.Mesh(s.core, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })), shell = new THREE.Mesh(s.shell, shellMat);
  root.name = `bomb_${kind}`;
  root.userData.bomb = kind;
  core.name = 'core';
  for (const o of [core, shell]) { o.userData.noBulletHoles = true; o.castShadow = o.receiveShadow = false; o.scale.setScalar(HAND_BOMB_RADIUS); }
  root.add(core, shell);
  updateHandBomb(root, 0, false);
  return root;
}

/** Nhịp đập của lõi; `aiming`: đập dồn hơn. `bright`: độ sáng lõi (cảnh tay góc nhìn thứ nhất không qua phơi sáng nên để khoảng 0,4–0,5). */
export function updateHandBomb(o: THREE.Object3D, time: number, aiming: boolean, bright = 1) { pulseBomb(o, 0.5 + 0.5 * Math.sin(time * (aiming ? 17 : 8)), bright); }
/** Đặt thẳng nhịp 0–1 (quả đang bay, sắp nổ). */
export function pulseBomb(o: THREE.Object3D, beat: number, bright = 1) {
  const core = o.children[0] as THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  const k = o.userData.bomb as OrbKind, fire = k === 'impulse';   // khe lửa hẹp nên lõi sáng hơn bọng ký sinh
  core.material.color.setHex(hexOf(k)).multiplyScalar((1.1 + beat * 1.3) * bright * (fire ? 1.9 : 1));
  if (fire) core.material.color.lerp(_white, 0.12);
  core.scale.setScalar(HAND_BOMB_RADIUS * (1 + beat * (o.userData.bomb === 'impulse' ? 0.035 : 0.09)));
}
