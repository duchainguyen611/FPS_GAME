import * as THREE from 'three';
import { hash, noise } from '../outside/common';
import type { TreeKit } from './kit';

/**
 * Ô đất trồng cây (người dùng 2026-12-30: "có cây thì ở dưới có chỗ đất trồng cây"). Viền chỉ cao vài cm nên không cần hộp va chạm:
 * người đi qua, đặt bom, lăn lựu như cũ. Cây có bồn, chậu sẵn thì chỉ đổ đất lên mặt bồn.
 */
export interface Bed {
  x: number; z: number; /** Mặt nền hoặc mặt bồn. */ y: number;
  /** Nửa cạnh ô vuông hoặc bán kính ô tròn, tính tới mép ngoài. */
  r: number; square?: boolean;
  /** Màu viền; không có: đất đổ trong bồn, chậu sẵn có. */
  curb?: number;
  /** Bán kính gốc cây: cỏ chỉ mọc ngoài khoảng này. */
  stem: number; /** Số khóm cỏ. */ tufts?: number; /** Số cánh hoa rụng quanh gốc. */ petals?: number;
}
const SOIL = new THREE.Color(0x5d432e), DARK = new THREE.Color(0x46311f), PETAL = new THREE.Color(0xd9482c), CURB_W = 0.1, CURB_H = 0.045;

/** Gom mọi ô đất thành một lưới 'dat-trong-cay'; cỏ gửi vào `kit` để nằm chung lưới lá. */
export function buildBeds(beds: readonly Bed[], kit?: TreeKit): THREE.Mesh | null {
  if (!beds.length) return null;
  const P: number[] = [], C: number[] = [], I: number[] = [], c = new THREE.Color();
  const vert = (x: number, y: number, z: number, col: THREE.Color, k: number) => { P.push(x, y, z); C.push(col.r * k, col.g * k, col.b * k); return P.length / 3 - 1; };
  beds.forEach((b, q) => {
    const S = b.square ? 8 : 28, inner = b.r - (b.curb === undefined ? 0 : CURB_W);
    // Điểm trên đường biên cách tâm `d` (ô vuông: đi theo cạnh, có đúng bốn góc)
    const at = (d: number, s: number): [number, number] => { const a = (s / S) * 6.28319 + (b.square ? 0 : q); if (!b.square) return [b.x + Math.cos(a) * d, b.z + Math.sin(a) * d]; const m = Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))); return [b.x + (Math.cos(a) / m) * d, b.z + (Math.sin(a) / m) * d]; };
    // Mặt đất: vun nhẹ quanh gốc, loang màu
    const rings = [0, 0.35, 0.6, 0.82, 1], rows = rings.map((t, k) => Array.from({ length: S }, (_, s) => { const [x, z] = at(inner * t, s), n = noise(x * 5.1, z * 5.1, 3); c.copy(DARK).lerp(SOIL, n); return vert(x, b.y + 0.012 + 0.03 * (1 - t) + (k && k < 4 ? 0.012 * n : 0), z, c, 0.86 + 0.28 * hash(x * 31, z * 17, q)); }));
    for (let k = 0; k < 4; k++) for (let s = 0; s < S; s++) { const e = (s + 1) % S, [a, d, f, g] = [rows[k][s], rows[k][e], rows[k + 1][s], rows[k + 1][e]]; I.push(a, d, f, d, g, f); }
    // Viền: từng viên rời, cao thấp và đậm nhạt hơi khác nhau
    if (b.curb !== undefined) {
      const side = new THREE.Color(b.curb), n = b.square ? 4 * Math.max(2, Math.round((b.r * 2) / 0.34)) : Math.round((b.r * 6.283) / 0.3);
      const edge = (d: number, t: number): [number, number] => { if (!b.square) return [b.x + Math.cos(t * 6.28319) * d, b.z + Math.sin(t * 6.28319) * d]; const u = t * 4, e = Math.floor(u) % 4, f = (u - Math.floor(u)) * 2 - 1, [x, z] = [[f, -1], [1, f], [-f, 1], [-1, -f]][e]; return [b.x + x * d, b.z + z * d]; };
      for (let i = 0; i < n; i++) {
        const g = 0.05 / n * (b.square ? 1 : 1.4), t0 = i / n + g, t1 = (i + 1) / n - g, h = b.y + CURB_H * (0.9 + 0.22 * hash(i, q, 5)), k = 0.86 + 0.26 * hash(i, q, 9), p = [edge(b.r, t0), edge(b.r, Math.min(t1, 0.99999)), edge(inner, Math.min(t1, 0.99999)), edge(inner, t0)];
        const lo = p.map(([x, z]) => vert(x, b.y - 0.02, z, side, k * 0.62)), wall = p.map(([x, z]) => vert(x, h, z, side, k * 0.8)), top = p.map(([x, z]) => vert(x, h, z, side, k));
        for (let j = 0; j < 4; j++) { const e = (j + 1) % 4; I.push(lo[j], wall[j], lo[e], lo[e], wall[j], wall[e]); }
        I.push(top[0], top[3], top[1], top[1], top[3], top[2]);
      }
    }
    for (let i = 0; i < (b.petals ?? 0); i++) {   // cánh hoa rụng: phiến nhỏ hình giọt nằm sát đất, càng xa gốc càng thưa
      const a = i * 2.39996 + q, d = b.stem + 0.15 + 2.1 * hash(i, q, 11) ** 1.4, x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, y = b.y + (d < b.r ? CURB_H * 1.12 : 0) + 0.006, t = hash(i, q, 12) * 6.283, s = 0.032 + 0.022 * hash(i, q, 13), k = 0.8 + 0.4 * hash(i, q, 14), o = vert(x, y + 0.004, z, PETAL, k);
      const e = [[1, 0], [0.45, 0.62], [-0.5, 0.55], [-0.85, 0], [-0.5, -0.55], [0.45, -0.62]].map(([u, v]) => vert(x + (Math.cos(t) * u - Math.sin(t) * v) * s, y, z + (Math.sin(t) * u + Math.cos(t) * v) * s, PETAL, k * 0.9));
      e.forEach((p, j) => I.push(o, e[(j + 1) % 6], p));
    }
    if (!kit) return;
    kit.begin(9000 + q);
    for (let i = 0; i < (b.tufts ?? 6); i++) { const a = i * 2.39996 + q, d = b.stem + 0.05 + (inner - b.stem - 0.08) * (0.45 + 0.55 * kit.rnd()), w = 0.07 + 0.05 * kit.rnd(), h = 0.05 + 0.05 * kit.rnd(), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d, y0 = kit.rnd() * 3; if (d < b.stem) continue; for (const o of [0, 1.57]) kit.leaf([x, b.y + h + 0.012, z], [Math.cos(y0 + o) * w, 0, Math.sin(y0 + o) * w], [0, h, 0], [0, 1, 0], 'strap', 0.86 + 0.2 * kit.rnd(), [0.006, 0]); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); g.computeVertexNormals();
  // Đất nằm sát nền: đẩy độ sâu về phía mắt để nhìn xa không nháy
  const m = new THREE.Mesh(g, Object.assign(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 }), { name: 'dat-trong-cay' }));
  m.name = 'dat-trong-cay'; m.receiveShadow = true; return m;
}
