import * as THREE from 'three';
import type { Forge } from './forge';
import type { Piece } from './layout';
import { CRETE } from './parts';
import { RockMesh, TONE } from './rockMesh';
import type { Work } from './slice';
import { rockMaterial } from './rockTextures';
import { n2, n3, rnd, sm } from './terrain';
import type { Yard } from './yard';

/**
 * Mỏm đá trong sân (khối `rock` của yards.json): các khối 2 m chồng bậc ở góc sân được nặn thành MỘT mỏm đá liền, cùng lưới
 * và vật liệu với vách đá phía sau. Mặt đứng bám đúng mặt hộp va chạm (thụt không quá 10 cm ở tầm người), đỉnh gồ ghề cao 3 m
 * ăn sâu vào vách nên không hở khe nào giữa mỏm và núi.
 */
const ROWS = [-0.2, 0.45, 1.05, 1.7, 2.3, 2.82], BACK = 2;
export class Crag {
  readonly m: RockMesh;
  constructor(private readonly yd: Yard) { this.m = new RockMesh([`khevong-san${yd.id}-mom`], [0]); }

  /** Nặn mọi khối đá của sân. `f` nhận khối đổ bóng. */
  *raise(rocks: Piece[], shadeOf: (y: number) => Forge): Work {
    const { W, D } = this.yd, cell = new Set<string>(), key = (i: number, j: number) => `${i},${j}`, has = (i: number, j: number) => cell.has(key(i, j));
    for (const p of rocks) {
      for (let i = p.x - p.w / 2; i < p.x + p.w / 2; i++) for (let j = p.y - p.d / 2; j < p.y + p.d / 2; j++) cell.add(key(i, j));
      const f = shadeOf(p.y), x = this.yd.wx(p.x), z = this.yd.wz(p.y); f.shade(() => f.box(CRETE, x - p.w / 2 + 0.14, 0, z - p.d / 2 + 0.14, x + p.w / 2 - 0.14, p.top - 0.2, z + p.d / 2 - 0.14, 0, { skip: 'b' }));
    }
    // Ăn vào vách phía ngoài mép sân
    for (const k of [...cell]) { const [i, j] = k.split(',').map(Number); for (let q = 1; q <= BACK; q++) { if (i === 0) cell.add(key(-q, j)); if (i === W - 1) cell.add(key(W - 1 + q, j)); if (j === 0) cell.add(key(i, -q)); if (j === D - 1) cell.add(key(i, D - 1 + q)); if (i === 0 && j === 0) for (let r = 1; r <= BACK; r++) cell.add(key(-q, -r)); if (i === W - 1 && j === 0) for (let r = 1; r <= BACK; r++) cell.add(key(W - 1 + q, -r)); if (i === 0 && j === D - 1) for (let r = 1; r <= BACK; r++) cell.add(key(-q, D - 1 + r)); if (i === W - 1 && j === D - 1) for (let r = 1; r <= BACK; r++) cell.add(key(W - 1 + q, D - 1 + r)); } }
    yield 'mỏm đá';
    const top = new Map<string, number>(), side = new Map<string, number[]>(), m = this.m;
    /** Đỉnh lưới ở góc ô (i, j): cột đứng nếu nằm trên viền, một đỉnh nếu ở trong. */
    const column = (i: number, j: number): number[] => {
      const k = key(i, j), old = side.get(k); if (old) return old;
      const a = has(i - 1, j - 1), b = has(i, j - 1), c = has(i - 1, j), d = has(i, j), n = +a + +b + +c + +d, ox = (+b + +d - +a - +c), oy = (+c + +d - +a - +b), l = Math.max(1, Math.abs(ox), Math.abs(oy)), nx = ox / l, ny = oy / l;   // (nx, ny): hướng vào trong đá
      const s = this.yd.id * 977 + i * 31 + j, out = ROWS.map((h, r) => {
        const low = 1 - sm(1.7, 2.6, h), X = this.yd.wx(i), Z = this.yd.wz(j), cut = n3(X * 0.7, h * 1.1, Z * 0.7, 401), step = rnd(Math.floor((h + n2(X / 5, Z / 5, 402)) / 0.75), s, 403);
        let t = n === 1 ? 0.07 + 0.05 * step + (1 - low) * (0.2 + 0.5 * cut) : n === 3 ? 0.02 : 0.01 + 0.07 * step + (1 - low) * (0.1 + 0.42 * cut); if (r === 0) t = 0;
        const slip = n === 2 ? (rnd(s, r, 404) - 0.5) * (0.16 + (1 - low) * 0.3) : 0, y = r === 0 ? h : h + (rnd(s, r, 405) - 0.5) * (r === ROWS.length - 1 ? 0.28 : 0.3);
        return m.vert(X + nx * t + (ox === 0 ? slip : 0), y, Z - ny * t - (oy === 0 ? slip : 0), r === ROWS.length - 1 ? 0.35 : 0.05, r < 2 ? 0.35 : 0);
      });
      side.set(k, out); top.set(k, out[ROWS.length - 1]); return out;
    };
    const cap = (i: number, j: number): number => {
      const k = key(i, j), old = top.get(k); if (old !== undefined) return old;
      if (!(has(i - 1, j - 1) && has(i, j - 1) && has(i - 1, j) && has(i, j))) return column(i, j)[ROWS.length - 1];
      const X = this.yd.wx(i), Z = this.yd.wz(j), out = Math.max(0, -i, i - W, -j, j - D), y = 2.98 + (n2(X / 2.3, Z / 2.3, 406) - 0.3) * 0.75 + out * 0.45, v = m.vert(X + (rnd(i, j, 407) - 0.5) * 0.3, y, Z + (rnd(i, j, 408) - 0.5) * 0.3, 0.45, 0.05);
      top.set(k, v); return v;
    };
    let n = 0;
    for (const k of cell) {
      const [i, j] = k.split(',').map(Number), T = (a: number, b: number) => cap(a, b);
      m.quad(T(i, j), T(i + 1, j), T(i + 1, j + 1), T(i, j + 1), 0);
      const face = (ai: number, aj: number, bi: number, bj: number) => { const p = column(ai, aj), q = column(bi, bj); for (let r = 0; r + 1 < ROWS.length; r++) m.quad(p[r], q[r], q[r + 1], p[r + 1], 0, r === 2 && n2((ai + bi) / 6 + this.yd.id * 7, (aj + bj) / 6, 409) > 0.52 ? TONE.coal : TONE.rock); };
      if (!has(i, j - 1)) face(i, j, i + 1, j); if (!has(i, j + 1)) face(i + 1, j + 1, i, j + 1); if (!has(i - 1, j)) face(i, j + 1, i, j); if (!has(i + 1, j)) face(i + 1, j, i + 1, j + 1);
      if (++n % 40 === 0) yield 'mỏm đá';
    }
    // Đá tảng lăn trên đỉnh
    for (const p of rocks) for (let q = 0; q < p.w * 0.35; q++) { const s = p.x * 13 + p.y * 7 + q, x = p.x + (rnd(Math.floor(s), 1, 410) - 0.5) * (p.w - 1.4), y = p.y + (rnd(Math.floor(s), 2, 410) - 0.5) * (p.d - 1); m.boulder(this.yd.wx(x), 3.08, this.yd.wz(y), 0.18 + rnd(Math.floor(s), 3, 410) ** 2 * 0.4, Math.floor(s), 0, { soil: 0.15 }); }
  }
  /** Tảng đá rời (toạ độ sân). */
  boulder(x: number, h: number, y: number, r: number, seed: number, flat = 1) { this.m.boulder(this.yd.wx(x), h, this.yd.wz(y), r, seed, 0, { soil: 0.12, flat }); }
  *build(): Work<THREE.Mesh | null> {
    const g = (yield* this.m.finishing()).rock[0]; if (!g) return null;
    const q = new THREE.Mesh(g, rockMaterial(this.yd.id)); q.name = this.m.names[0]; q.receiveShadow = true; return q;
  }
}
