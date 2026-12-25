// Hình thật nằm trong một hộp va chạm: cắt từng tam giác theo hộp rồi lấy khung bao phần còn lại.
/** Lưới tam giác theo mặt bằng để tra nhanh; tris: mảng 9 số mỗi tam giác (x, y, z × 3 đỉnh). */
export class SoupGrid {
  constructor(tris, cell = 2) {
    this.tris = tris; this.cell = cell; this.map = new Map();
    for (let i = 0; i < tris.length; i += 9) {
      const x = [tris[i], tris[i + 3], tris[i + 6]], z = [tris[i + 2], tris[i + 5], tris[i + 8]];
      for (let a = Math.floor(Math.min(...x) / cell); a <= Math.floor(Math.max(...x) / cell); a++) for (let b = Math.floor(Math.min(...z) / cell); b <= Math.floor(Math.max(...z) / cell); b++) {
        const k = a * 100003 + b; let l = this.map.get(k); if (!l) this.map.set(k, l = []); l.push(i);
      }
    }
  }
  /** Khung bao [x0, y0, z0, x1, y1, z1] của hình trong hộp min…max; null: hộp rỗng hình. */
  fit(min, max) {
    const ids = new Set(), c = this.cell, e = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let a = Math.floor(min[0] / c); a <= Math.floor(max[0] / c); a++) for (let b = Math.floor(min[2] / c); b <= Math.floor(max[2] / c); b++) for (const i of this.map.get(a * 100003 + b) ?? []) ids.add(i);
    for (const i of ids) {
      const t = this.tris;
      let poly = [[t[i], t[i + 1], t[i + 2]], [t[i + 3], t[i + 4], t[i + 5]], [t[i + 6], t[i + 7], t[i + 8]]];
      for (let ax = 0; ax < 3 && poly.length; ax++) for (const [lim, s] of [[min[ax], 1], [max[ax], -1]]) {
        const out = [];
        for (let k = 0; k < poly.length; k++) {
          const p = poly[k], q = poly[(k + 1) % poly.length], dp = (p[ax] - lim) * s, dq = (q[ax] - lim) * s;
          if (dp >= 0) out.push(p);
          if ((dp >= 0) !== (dq >= 0)) { const f = dp / (dp - dq); out.push(p.map((v, n) => v + (q[n] - v) * f)); }
        }
        poly = out;
      }
      for (const p of poly) for (let k = 0; k < 3; k++) { e[k] = Math.min(e[k], p[k]); e[k + 3] = Math.max(e[k + 3], p[k]); }
    }
    return e[0] <= e[3] ? e : null;
  }
}
/** Lan can dài cắt đoạn chừng này (m): trụ góc cao hơn không kéo cả đoạn tay vịn lên theo. */
const RAIL_CUT = 0.5;
/** Hộp sát hình của một lan can, từng đoạn theo cạnh dài; đoạn liền nhau cùng mặt cắt thì gộp. */
function railParts(b, grid) {
  const ax = b.max[0] - b.min[0] >= b.max[2] - b.min[2] ? 0 : 2, len = b.max[ax] - b.min[ax], n = Math.max(1, Math.round(len / RAIL_CUT)), out = [];
  for (let i = 0; i < n; i++) {
    const lo = [...b.min], hi = [...b.max];
    lo[ax] = b.min[ax] + (len * i) / n; hi[ax] = b.min[ax] + (len * (i + 1)) / n;
    const e = grid.fit(lo, hi);
    if (!e) continue;
    // Mỏng quá thì đạn, lựu lọt giữa hai bước: tối thiểu 2 cm, không ra ngoài hộp gốc
    for (let k = 0; k < 3; k++) if (e[k + 3] - e[k] < 0.02) { e[k] = Math.max(b.min[k], Math.min(e[k] - 0.01, b.max[k] - 0.02)); e[k + 3] = e[k] + 0.02; }
    const p = out[out.length - 1];
    if (p && Math.abs(p[ax + 3] - e[ax]) < 0.02 && [0, 1, 2].every((k) => k === ax || (Math.abs(p[k] - e[k]) < 0.02 && Math.abs(p[k + 3] - e[k + 3]) < 0.02))) {
      p[ax + 3] = e[ax + 3];
      for (const k of [0, 1, 2]) if (k !== ax) { p[k] = Math.min(p[k], e[k]); p[k + 3] = Math.max(p[k + 3], e[k + 3]); }
    } else out.push(e);
  }
  return out;
}
const PROPS = new Set(['stall', 'crate', 'planter', 'vehicle']);
/** Chóp hộp cao hơn hình ít nhất chừng này (m) mới hạ; vật còn lại phải cao hơn STEP (quá mức tự bước lên 0,45 m) để lưới đi lại không đổi. */
const TOP_SLACK = 0.15, STEP = 0.46, SMALL = 3;
/**
 * Bỏ phần hộp "tàng hình" do khối đo 25 cm làm tròn ra (sửa tại chỗ):
 * - lan can: hộp gốc chỉ còn chặn người (giữ nguyên bề ngang và độ cao: chân lan can có gờ đứng lên được, thu hộp lại là nhảy qua ra kênh);
 *   đạn, lựu, tầm nhìn dùng hộp sát hình (shotParts);
 * - đồ vật và khối nhỏ (thúng chai…): hạ mặt trên về đúng hình khi phía trên không còn hộp nào.
 */
export function fitBoxes(boxes, grid) {
  const r3 = (v) => Math.round(v * 1000) / 1000;
  let rails = 0, tops = 0;
  const bottoms = new Map();
  for (const b of boxes) { const k = b.min[1].toFixed(2); let l = bottoms.get(k); if (!l) bottoms.set(k, l = []); l.push(b); }
  const covered = (b) => (bottoms.get(b.max[1].toFixed(2)) ?? []).some((o) => o.min[0] < b.max[0] && o.max[0] > b.min[0] && o.min[2] < b.max[2] && o.max[2] > b.min[2]);
  const lower = [];
  for (const b of boxes) {
    if (b.ramp) continue;
    if (b.type === 'railing') {
      const parts = railParts(b, grid);
      if (!parts.length) continue;
      b.shotParts = parts.map((e) => e.map(r3));
      rails++;
    } else if (PROPS.has(b.type) || (b.type === 'building' && b.min[1] >= 1 && b.max[0] - b.min[0] < SMALL && b.max[2] - b.min[2] < SMALL && b.max[1] - b.min[1] <= 1.5)) {
      const e = grid.fit(b.min, b.max);
      if (e && b.max[1] - e[4] >= TOP_SLACK && e[4] - b.min[1] >= STEP && !covered(b)) lower.push([b, e[4]]);
    }
  }
  for (const [b, y] of lower) { b.max = [b.max[0], r3(y), b.max[2]]; tops++; }
  return { rails, tops };
}
