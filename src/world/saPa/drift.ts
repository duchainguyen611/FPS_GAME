import { ATLASF } from './foliage';
import { hash, noise, type Face, type V3 } from './kit';
import { DOOR, HALLS, HOUSES, rimBoxes, SIDE_DOOR, SP, STELE, TERRACE } from './layout';
import { Mold, Wall } from './mold';
import { indoors } from './props';

/** Tuyết dồn chân tường, cỏ khô chân tường: hình trang trí thấp, không có va chạm. Cao nhất (m), rộng nhất (m), bước chia (m). */
export const DRIFT = { high: 0.17, wide: 0.72, step: 0.86, grass: 0.21 };

/** Các mặt tường ngoài trời: mặt, toạ độ mặt, đoạn dọc tường, chỗ chừa (cửa). */
function faces() {
  const out: { f: Face; plane: number; a0: number; a1: number; gap: [number, number][] }[] = [], X = SP.halfX, Z = SP.halfZ;
  const box = (b: { x0: number; z0: number; x1: number; z1: number }, gap: Partial<Record<Face, [number, number][]>> = {}) => {
    if (b.z0 > -Z + 0.1) out.push({ f: 'n', plane: b.z0, a0: b.x0, a1: b.x1, gap: gap.n ?? [] }); if (b.z1 < Z - 0.1) out.push({ f: 's', plane: b.z1, a0: b.x0, a1: b.x1, gap: gap.s ?? [] });
    if (b.x0 > -X + 0.1) out.push({ f: 'w', plane: b.x0, a0: b.z0, a1: b.z1, gap: gap.w ?? [] }); if (b.x1 < X - 0.1) out.push({ f: 'e', plane: b.x1, a0: b.z0, a1: b.z1, gap: gap.e ?? [] });
  };
  HOUSES.forEach((h) => box(h)); box(STELE);
  for (const h of Object.values(HALLS)) { const c = (h.x0 + h.x1) / 2, d: [number, number][] = [[c - DOOR.half - 0.3, c + DOOR.half + 0.3]], s: [number, number][] = [[-SIDE_DOOR.half - 0.3, SIDE_DOOR.half + 0.3]]; box(h, { n: d, s: d, ...(h.street > 0 ? { e: s } : { w: [[TERRACE.z0, TERRACE.z1] as [number, number]] }) }); }
  out.push({ f: 's', plane: -Z, a0: -X, a1: X, gap: [] }, { f: 'n', plane: Z, a0: -X, a1: X, gap: [] }, { f: 'e', plane: -X, a0: -Z, a1: Z, gap: [] }, { f: 'w', plane: X, a0: -Z, a1: Z, gap: [] });
  return out;
}

/** Gờ tuyết mềm chạy dọc chân tường, chỗ dày chỗ đứt; vài bụi cỏ khô nhô lên khỏi tuyết. */
export function drifts(k: Mold) {
  const S = DRIFT;
  for (const { f, plane, a0, a1, gap } of faces()) {
    const w = new Wall(k, f, plane), n = Math.max(2, Math.round((a1 - a0) / S.step)), prof = [[0, 1], [0.3, 0.78], [0.68, 0.2], [1, -0.12]];
    const size = (i: number) => { const a = a0 + ((a1 - a0) * i) / n, p = w.at(a, 0, 0.35), end = Math.min(1, (a - a0) / 0.5 + 0.15, (a1 - a) / 0.5 + 0.15), g = gap.some(([u, v]) => a > u && a < v) || indoors(p[0], p[2]) ? 0 : 1, q = Math.max(0, noise(a * 0.55 + plane, plane * 1.7, 71) * 0.75 + noise(a * 1.7, plane, 72) * 0.4 - 0.3) * 1.45; return Math.min(1, q) * end * g; };
    const z = Array.from({ length: n + 1 }, (_, i) => size(i));
    for (let i = 0; i < n; i++) {
      if (z[i] < 0.05 && z[i + 1] < 0.05) continue; let j = i; while (j < n && (z[j] >= 0.05 || z[j + 1] >= 0.05)) j++;
      const row = (m: number): V3[] => { const a = a0 + ((a1 - a0) * m) / n, q = z[m], W = S.wide * (0.3 + 0.7 * q) * (0.75 + 0.5 * noise(a * 1.3, plane + 5, 73)), H = S.high * q; return prof.map(([o, h]) => w.at(a, H * h - (q < 0.05 ? 0.03 : 0.004), o * W + 0.002)); };
      k.soft('snow', Array.from({ length: j - i + 1 }, (_, m) => row(i + m)), 0xffffff, w.sg < 0); i = j;
    }
    // Cỏ khô sát tường: tấm lá thấp hơn đầu gối
    for (let a = a0 + 0.4; a < a1 - 0.3; a += 0.8 + hash(a, plane, 81) * 3.4) {
      const p = w.at(a, 0, 0.1 + hash(a, plane, 82) * 0.12); if (gap.some(([u, v]) => a > u - 0.2 && a < v + 0.2) || indoors(p[0], p[2]) || Math.abs(p[0]) > SP.halfX || Math.abs(p[2]) > SP.halfZ) continue;
      const h = S.grass * (0.62 + hash(a, plane, 83) * 0.38), t = ATLASF.tuft[Math.floor(hash(a, plane, 84) * 2)], v = 0.72 + hash(a, plane, 85) * 0.4, y0 = hash(a, plane, 86) * 6;
      for (const q of [y0, y0 + 1.3]) { const c = Math.cos(q) * h * 0.95, s = Math.sin(q) * h * 0.95, N: V3 = [w.n[0] * 0.5, 0.86, w.n[2] * 0.5]; k.quad('grass', [p[0] - c, -0.005, p[2] - s], [p[0] + c, -0.005, p[2] + s], [p[0] + c, h, p[2] + s], [p[0] - c, h, p[2] - s], [[t[0], t[1]], [t[2], t[1]], [t[2], t[3]], [t[0], t[3]]], 0xffffff, [v * 0.6, v * 0.6, v, v], [N, N, N, N]); }
    }
  }
}

/** Tường bao đá hộc: mặt trong xây đá, vài viên lồi, hàng đá mặt, tuyết dày trên đỉnh. */
export function rimWall(k: Mold) {
  const X = SP.halfX, Z = SP.halfZ, { t, h } = SP.rim, HEX = [0xc4bdb2, 0xaaa59e, 0xd0c6b6];
  for (const b of rimBoxes()) k.box('stone', b.minX, b.minY, b.minZ, b.maxX, b.maxY - 0.02, b.maxZ, 0xe2dacc, { skip: 'bnsew' });
  for (const [f, plane, a0, a1] of [['s', -Z, -X, X], ['n', Z, -X, X], ['e', -X, -Z, Z], ['w', X, -Z, Z]] as [Face, number, number, number][]) {
    const w = new Wall(k, f, plane), shade = (y: number) => 0.62 + 0.38 * Math.min(1, y / 0.9) - 0.14 * Math.max(0, (y - 2.6) / 0.6), n = Math.round((a1 - a0) / 4);
    for (let i = 0; i < n; i++) { const a = a0 + ((a1 - a0) * i) / n, c = a0 + ((a1 - a0) * (i + 1)) / n; if (HOUSES.some((q) => (f === 'n' || f === 's' ? Math.min(Math.abs(q.z0 - plane), Math.abs(q.z1 - plane)) < 0.1 && a >= q.x0 && c <= q.x1 : Math.min(Math.abs(q.x0 - plane), Math.abs(q.x1 - plane)) < 0.1 && a >= q.z0 && c <= q.z1))) continue; w.course('stone', a, c, 0, h - 0.1, 0xfff6ea, shade, [0.4, 1, 2.4]); }
    const back = f === 's' || f === 'n' ? { x0: a0 - t, x1: a1 + t } : { x0: a0, x1: a1 }, out = -t, o = new Wall(k, ({ n: 's', s: 'n', e: 'w', w: 'e' } as Record<Face, Face>)[f], w.at(0, 0, out)[f === 's' || f === 'n' ? 2 : 0]); o.course('stone', back.x0, back.x1, 0, h, 0xd8cfc0, () => 0.8, []);
    for (let a = a0 + 0.3, i = 0; a < a1; a += 0.56 + hash(i, plane) * 0.36, i++) { const l = 0.58 + hash(i, plane) * 0.34; w.brick('granite', a, h - 0.1, l, 0.19, 0.05 + hash(i, plane, 2) * 0.02, HEX[i % 3], plane); }
    for (let a = a0 + 0.8, i = 0; a < a1 - 0.6; a += 0.9 + hash(i, plane, 5) * 1.9, i++) w.k.cobble('granite', f, plane, a, 0.3 + hash(i, plane, 6) * 2.4, 0.26 + hash(i, plane, 7) * 0.26, 0.18 + hash(i, plane, 8) * 0.14, 0.035 + hash(i, plane, 9) * 0.025, HEX[(i + 1) % 3], plane, 5);
    // Tuyết đỉnh tường: mép tròn chờm ra trước, dày mỏng theo đoạn
    const m = Math.round((a1 - a0) / 0.8), prof = [[0.045, -0.02], [0.085, 0.45], [-0.05, 1], [-t - 0.05, 0.6]];
    k.soft('snow', Array.from({ length: m + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / m, q = 0.1 + 0.17 * noise(a * 0.5, plane, 91); return prof.map(([o0, u], j) => w.at(a, h + q * u, o0 + (j < 2 ? (noise(a * 1.6, plane, 92) - 0.5) * 0.09 : 0))); }), 0xffffff, w.sg > 0);
  }
}
