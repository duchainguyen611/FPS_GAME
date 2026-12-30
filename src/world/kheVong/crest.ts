/**
 * Huy hiệu "Mắt Khe": một con ngươi dựng đứng giữa hai mí cong, bốn móng vuốt quặp ra bốn góc. Hoa văn tự nghĩ, không theo hoa văn có thật nào
 * (người dùng 2026-12-30: ải không dùng mặt trống, bát quái). Dùng chung cho đá khắc, cổng, đồ đồng, giáp boss và quái con.
 * Chỉ là số trong vòng tròn bán kính 1 (x sang phải, y lên) nên vẽ được cả bằng canvas lẫn bằng khối nổi.
 */
export type P2 = readonly [number, number];
/** Một lưỡi: hai mép trái, phải cùng số điểm, giữa gờ nổi. `glow`: phần sáng (con ngươi). */
export interface Blade { l: readonly P2[]; r: readonly P2[]; glow: boolean }

/** Lưỡi cong theo đường cong bậc hai a → b → c, bề rộng nửa `w` phình ở `peak` rồi nhọn dần hai đầu. */
function blade(a: P2, b: P2, c: P2, w: number, peak: number, n: number, glow = false): Blade {
  const l: P2[] = [], r: P2[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, u = 1 - t, x = u * u * a[0] + 2 * u * t * b[0] + t * t * c[0], y = u * u * a[1] + 2 * u * t * b[1] + t * t * c[1];
    const dx = 2 * u * (b[0] - a[0]) + 2 * t * (c[0] - b[0]), dy = 2 * u * (b[1] - a[1]) + 2 * t * (c[1] - b[1]), d = Math.hypot(dx, dy) || 1, k = w * (t < peak ? Math.sin((t / peak) * Math.PI / 2) : Math.cos(((t - peak) / (1 - peak)) * Math.PI / 2));
    l.push([x - (dy / d) * k, y + (dx / d) * k]); r.push([x + (dy / d) * k, y - (dx / d) * k]);
  }
  return { l, r, glow };
}
const flip = (q: Blade): Blade => ({ l: q.r.map(([x, y]) => [-x, y] as P2), r: q.l.map(([x, y]) => [-x, y] as P2), glow: q.glow });
const pair = (q: Blade): Blade[] => [q, flip(q)];

const build = (eye: number, lid: number, claw: number, side: number): readonly Blade[] => [
  blade([0, -0.44], [0, 0], [0, 0.44], 0.12, 0.5, eye, true),
  ...pair(blade([-0.02, -0.68], [-0.62, 0], [-0.02, 0.68], 0.12, 0.5, lid)),
  ...pair(blade([-0.36, 0.42], [-0.98, 0.42], [-0.6, 0.98], 0.13, 0.35, claw)),
  ...pair(blade([-0.38, -0.36], [-0.86, -0.62], [-0.2, -0.97], 0.11, 0.35, claw)),
  ...(side ? pair(blade([-0.56, 0.02], [-0.78, 0.0], [-0.99, -0.2], 0.06, 0.3, side)) : []),
];
/** Mọi lưỡi của huy hiệu. */
export const CREST: readonly Blade[] = build(4, 8, 6, 3);
/** Bản ít mặt cho huy hiệu nhỏ (quái con, khoá đai): bỏ hai gai bên. */
export const CREST_LOW: readonly Blade[] = build(2, 4, 3, 0);

/** Tam giác phẳng của huy hiệu, ngược chiều kim đồng hồ khi nhìn từ trước. */
export const CREST_TRIS: readonly { p: readonly [P2, P2, P2]; glow: boolean }[] = CREST.flatMap(({ l, r, glow }) => l.slice(1).flatMap((_, i) => [[r[i], r[i + 1], l[i]], [r[i + 1], l[i + 1], l[i]]].map((p) => ({ p: p as [P2, P2, P2], glow }))));

/** Một mặt vát: bốn góc (cao 0 ở mép, 1 ở gờ giữa); `lit`: mặt sáng của gờ. */
export interface Facet { p: readonly [number, number, number][]; glow: boolean; lit: boolean }
/** Hai mặt vát của từng lưỡi (nhân độ cao với bề dày khi dựng khối nổi). */
const facets = (from: readonly Blade[]): readonly Facet[] => from.flatMap(({ l, r, glow }) => {
  const mid = l.map((q, i): [number, number, number] => [(q[0] + r[i][0]) / 2, (q[1] + r[i][1]) / 2, i && i < l.length - 1 ? 1 : 0.2]), P = (q: P2): [number, number, number] => [q[0], q[1], 0];
  return l.slice(1).flatMap((_, i) => [{ p: [P(r[i]), P(r[i + 1]), mid[i + 1], mid[i]], glow, lit: true }, { p: [mid[i], mid[i + 1], P(l[i + 1]), P(l[i])], glow, lit: false }]);
});
export const CREST_FACETS = facets(CREST), CREST_FACETS_LOW = facets(CREST_LOW);

/** Vẽ huy hiệu lên canvas, tâm (cx, cy), bán kính R; `eye`: màu con ngươi. */
export function drawCrest(g: CanvasRenderingContext2D, cx: number, cy: number, R: number, ink: string, eye = ink) {
  for (const q of CREST) { g.fillStyle = q.glow ? eye : ink; g.beginPath(); for (const [x, y] of [...q.l, ...q.r.slice().reverse()]) g.lineTo(cx + x * R, cy - y * R); g.closePath(); g.fill(); }
}
