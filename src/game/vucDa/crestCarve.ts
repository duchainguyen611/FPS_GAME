import * as THREE from 'three';
import { CREST, CREST_FACETS, CREST_FACETS_LOW, type Facet } from '../../world/kheVong/crest';
import type { XYZ } from './sculpt';

/** Nét của huy hiệu trên giáp: `hex` màu lưỡi, `eye` màu con ngươi, `up` hướng lên của hình, `th` độ nổi (theo bán kính), `side`: chỉ lấy nửa trái (−1) hoặc nửa phải (1) của hình, `low`: bản ít mặt. */
export interface CrestOpt { hex: number; eye?: number; up?: XYZ; th?: number; side?: -1 | 1; low?: boolean; /** Bỏ con ngươi. */ blind?: boolean }
const dark = (hex: number, k: number) => (Math.round(((hex >> 16) & 255) * k) << 16) | (Math.round(((hex >> 8) & 255) * k) << 8) | Math.round((hex & 255) * k);

/**
 * Chạm nổi huy hiệu Mắt Khe lên giáp boss: tâm `at`, mặt quay theo `out`, bán kính `r`. `tri` nhận từng tam giác (triangle của armorCarving).
 * Hai cánh nắp mở ra hai bên thì mỗi cánh mang một nửa (`side`), khi khép lại thành hình trọn.
 */
export function carveCrest(tri: (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, hex: number) => unknown, at: XYZ, out: XYZ, r: number, o: CrestOpt) {
  const n = new THREE.Vector3(...out).normalize(), u = new THREE.Vector3(...(o.up ?? [0, 1, 0])).cross(n).normalize(), v = n.clone().cross(u), c = new THREE.Vector3(...at), th = o.th ?? 0.12;
  const list: readonly Facet[] = o.low ? CREST_FACETS_LOW : CREST_FACETS;
  for (const q of list) {
    if (q.glow && (o.blind || o.side)) continue;
    if (o.side && (q.p[0][0] + q.p[2][0]) * o.side < 0) continue;
    const p = q.p.map(([x, y, h]) => c.clone().addScaledVector(u, x * r).addScaledVector(v, y * r).addScaledVector(n, h * th * r)), hex = q.glow ? o.eye ?? o.hex : q.lit ? o.hex : dark(o.hex, 0.66);
    tri(p[0], p[1], p[2], hex); tri(p[0], p[2], p[3], hex);
  }
}

let face: THREE.CanvasTexture | null = null;
/** Mặt đồng của trống hiệu: đồng nện lấm tấm, vết sượt, huy hiệu Mắt Khe sáng viền sẫm. */
export function crestFace(): THREE.CanvasTexture {
  if (face) return face;
  const S = 1024, cv = document.createElement('canvas'); cv.width = cv.height = S;
  const g = cv.getContext('2d')!, C = S / 2, rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  g.fillStyle = '#8f713c'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 420; i++) { const a = rnd(i, 1) * 6.2832, r = Math.sqrt(rnd(i, 2)) * 500, x = C + Math.cos(a) * r, y = C + Math.sin(a) * r, k = 8 + rnd(i, 3) * 18; g.fillStyle = rnd(i, 4) < 0.5 ? 'rgba(66,46,20,0.16)' : 'rgba(226,190,120,0.12)'; g.beginPath(); g.ellipse(x, y, k, k * 0.7, a, 0, 7); g.fill(); }
  g.strokeStyle = 'rgba(48,32,14,0.5)'; g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const x = C + (rnd(i, 5) - 0.5) * 760, y = C + (rnd(i, 6) - 0.5) * 760, l = 24 + rnd(i, 7) * 90; g.lineWidth = 1.5 + rnd(i, 8) * 2; g.beginPath(); g.moveTo(x, y); g.lineTo(x + l * 0.5, y + l); g.stroke(); }
  const draw = (dx: number, dy: number, R: number, ink: string, eye: string) => { for (const q of CREST) { g.fillStyle = q.glow ? eye : ink; g.beginPath(); for (const [x, y] of [...q.l, ...q.r.slice().reverse()]) g.lineTo(C + dx + x * R, C + dy - y * R); g.closePath(); g.fill(); g.lineWidth = 9; g.strokeStyle = '#3b2a14'; g.lineJoin = 'round'; g.stroke(); } };
  draw(0, 0, 372, '#d9b36a', '#fff2c4');
  g.strokeStyle = '#d9b36a'; g.lineWidth = 12; g.beginPath(); g.arc(C, C, 496, 0, 7); g.stroke();
  face = new THREE.CanvasTexture(cv); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4;
  return face;
}
