import { lineOfSight, type AABB } from './collision';
import { buildMapData, inRect, type MapData, type MapId, type P, type Rect, type UtilSpot } from './mapData';
import { NavGrid, type NavPoint } from './nav';

/**
 * Dựng bản đồ và lưới đường đi. Bản đồ mới (không có dữ liệu chiến thuật viết tay như Phố Chợ):
 * tự tính từ lưới đường đi nhiều tầng —
 * - tuyến đường phe Tấn công tới mỗi khu (đường ngắn nhất + một đường vòng qua một vị trí có tên khác hẳn),
 * - chỗ đứng giữ của phe Phòng thủ (nhìn được lối vào, có chỗ nấp, ưu tiên chỗ cao),
 * - chỗ đặt bom (sát chỗ nấp, xa lối vào), lựu ném khi ập vào khu (khói lối tiếp viện, lửa góc, chớp đầu khu).
 */
export function prepareMap(id: MapId = 'pho_cho'): { map: MapData; nav: NavGrid } {
  const map = buildMapData(id);
  const nav = new NavGrid(map.boxes);
  if (map.auto) deriveTactics(map, nav);
  return { map, nav };
}

type Pt = { x: number; y: number; z: number };

const centroid = (ps: P[]): Pt => ({
  x: ps.reduce((s, p) => s + p.x, 0) / ps.length,
  y: ps.reduce((s, p) => s + (p.y ?? 0), 0) / ps.length,
  z: ps.reduce((s, p) => s + p.z, 0) / ps.length,
});
const grow = (r: Rect, g: number): Rect => ({ minX: r.minX - g, minZ: r.minZ - g, maxX: r.maxX + g, maxZ: r.maxZ + g });
const d2 = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);
const pt = (p: NavPoint | Pt): P => ({ x: round(p.x), z: round(p.z), y: round(p.y) });
const round = (v: number) => Math.round(v * 100) / 100;

function pathOf(nav: NavGrid, a: Pt, b: Pt): Pt[] | null {
  const p = nav.findPath(a.x, a.z, b.x, b.z, a.y, b.y);
  return p ? [a, ...p] : null;
}
const lengthOf = (ps: Pt[]) => ps.reduce((s, p, i) => (i ? s + d2(ps[i - 1], p) : 0), 0);

/** Đường đi → các điểm cách nhau ~step m (giữ điểm cuối). */
function resample(ps: Pt[], step: number): Pt[] {
  const out: Pt[] = [];
  let acc = 0;
  for (let i = 1; i < ps.length; i++) {
    const seg = d2(ps[i - 1], ps[i]);
    acc += seg;
    if (acc >= step) { out.push(ps[i]); acc = 0; }
  }
  const last = ps[ps.length - 1];
  if (!out.length || out[out.length - 1] !== last) out.push(last);
  return out;
}

/** Cắt đường ở chỗ đứng chờ ngay trước khu bom: lùi `back` m từ chỗ đường chạm vùng khu (nới `margin` m). */
function cutBefore(ps: Pt[], r: Rect, margin: number, back: number): Pt[] | null {
  const zone = grow(r, margin);
  let k = ps.findIndex((p) => inRect(zone, p.x, p.z));
  if (k < 0) return null;
  if (k === 0) return [ps[0]];
  // Điểm chạm biên vùng (nội suy) rồi lùi dọc đường
  const pts = ps.slice(0, k + 1);
  let left = back;
  for (let i = pts.length - 1; i > 0; i--) {
    const seg = d2(pts[i - 1], pts[i]);
    if (seg >= left) {
      const t = (seg - left) / seg, a = pts[i - 1], b = pts[i];
      return [...pts.slice(0, i), { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }];
    }
    left -= seg;
    pts.pop();
  }
  return [ps[0]];
}

/** Khoảng cách từ điểm tới đường gấp khúc (mặt phẳng xz). */
function distToPath(p: { x: number; z: number }, ps: Pt[]): number {
  let best = Infinity;
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i];
    const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2));
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.z - a.z - dz * t));
  }
  return best;
}

/** Đường gấp khúc có đi qua vùng chữ nhật không (lấy mẫu mỗi mét). */
function crosses(ps: Pt[], r: Rect): boolean {
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], n = Math.max(1, Math.ceil(d2(a, b)));
    for (let k = 0; k <= n; k++) if (inRect(r, a.x + ((b.x - a.x) * k) / n, a.z + ((b.z - a.z) * k) / n)) return true;
  }
  return false;
}

/** Có vật cản cao ngang người đứng sát bên (để nấp). */
function coverNear(boxes: AABB[], p: Pt, r: number): boolean {
  for (const b of boxes) {
    if (b.minY > p.y + 0.3 || b.maxY < p.y + 1.1) continue;
    if (p.x > b.minX - r && p.x < b.maxX + r && p.z > b.minZ - r && p.z < b.maxZ + r) return true;
  }
  return false;
}

/** Chỗ đứng được trong vùng (lưới bước `step` m, mọi tầng). */
function standSpots(nav: NavGrid, r: Rect, step: number): Pt[] {
  const out: Pt[] = [];
  for (let x = r.minX + step / 2; x < r.maxX; x += step) for (let z = r.minZ + step / 2; z < r.maxZ; z += step) {
    for (const y of nav.heightsAt(x, z)) out.push({ x, y, z });
  }
  return out;
}

/** Chọn tối đa n điểm điểm cao nhất, cách nhau ít nhất `gap` m. */
function pickSpread(cands: { p: Pt; s: number }[], n: number, gap: number): Pt[] {
  cands.sort((a, b) => b.s - a.s);
  const out: Pt[] = [];
  for (const c of cands) {
    if (out.length >= n) break;
    if (out.some((o) => d2(o, c.p) < gap && Math.abs(o.y - c.p.y) < 1.5)) continue;
    out.push(c.p);
  }
  return out;
}

const eye = (p: Pt, h = 1.6) => ({ x: p.x, y: p.y + h, z: p.z });

function deriveTactics(map: MapData, nav: NavGrid) {
  const boxes = map.boxes;
  const tSpawn = centroid(map.spawns.attack), dSpawn = centroid(map.spawns.defend);
  const named = map.callouts.map((c) => ({ ...c, y: nav.heightsAt(c.x, c.z)[0] ?? 0 }));
  const dZone = map.zones.find((z) => z.id === 'D');
  for (const site of map.sites) {
    const r = map.bombsites[site];
    const c = map.siteCenters[site];
    const center: Pt = { x: c.x, y: c.y ?? 0, z: c.z };

    // ── Tuyến đường của phe Tấn công: ngắn nhất, rồi một đường vòng qua vị trí có tên ở xa đường đó ──
    const routes: Pt[][] = [];
    const main = pathOf(nav, tSpawn, center);
    if (main) {
      const cut = cutBefore(main, r, 2, 5);
      if (cut) routes.push(resample(cut, 10));
      const mainLen = lengthOf(main);
      let best: { ps: Pt[]; len: number } | null = null;
      for (const co of named) {
        if (inRect(grow(r, 4), co.x, co.z) || distToPath(co, main) < 10) continue;
        if (map.zones.some((z) => (z.id === 'T' || z.id === 'D') && inRect(z, co.x, co.z))) continue;
        const a = pathOf(nav, tSpawn, co), b = a && pathOf(nav, co, center);
        if (!a || !b) continue;
        const ps = [...a, ...b.slice(1)];
        // Không đi xuyên qua chỗ xuất phát của phe Phòng thủ
        // và không đi xuyên qua khu bom khác
        if ((dZone && crosses(ps, dZone)) || map.sites.some((o) => o !== site && crosses(ps, map.bombsites[o]))) continue;
        const len = lengthOf(ps);
        if (len > mainLen * 1.7 || (best && len >= best.len)) continue;
        const cutAlt = cutBefore(ps, r, 2, 5);
        if (!cutAlt || !routes[0] || d2(cutAlt[cutAlt.length - 1], routes[0][routes[0].length - 1]) < 8) continue;
        best = { ps: cutAlt, len };
      }
      if (best) routes.push(resample(best.ps, 10));
    }
    map.routes[site] = routes.map((rt) => rt.map(pt));
    const entries = routes.map((rt) => rt[rt.length - 1]);

    // ── Chỗ giữ của phe Phòng thủ ──
    const cands = standSpots(nav, grow(r, 3), 2).map((p) => {
      let s = 0;
      const de = entries.length ? Math.min(...entries.map((e) => d2(e, p))) : 15;
      s += 2 - Math.abs(de - 15) / 6;
      if (entries.some((e) => lineOfSight(boxes, eye(p), eye(e, 1.2)))) s += 2;
      if (coverNear(boxes, p, 1.4)) s += 1;
      if (p.y > center.y + 0.8) s += 0.8;                         // chỗ cao (ban công, sân thượng)
      if (d2(p, tSpawn) > d2(center, tSpawn)) s += 0.5;          // sâu trong khu (xa phía Tấn công)
      return { p, s };
    });
    const holds = pickSpread(cands, 4, 6).filter((h) => pathOf(nav, dSpawn, h));
    map.holds[site] = (holds.length ? holds : [center]).map(pt);

    // ── Chỗ đặt bom: trong khu, sát chỗ nấp, xa lối vào ──
    const inner: Rect = grow(r, -1);
    const plant = standSpots(nav, inner, 1.5)
      .filter((p) => Math.abs(p.y - center.y) < 1.2)
      .map((p) => {
        let s = coverNear(boxes, p, 1.2) ? 2 : 0;
        const de = entries.length ? Math.min(...entries.map((e) => d2(e, p))) : 10;
        if (de > 6) s += 1;
        s -= d2(p, center) / 30;
        return { p, s };
      });
    const spots = pickSpread(plant, 4, 5);
    map.plantSpots[site] = (spots.length ? spots : [center]).map(pt);

    // ── Lựu khi ập vào khu ──
    const util: UtilSpot[] = [];
    const nameAt = (p: { x: number; z: number }) => {
      let best = named[0]?.name ?? site, bd = Infinity;
      for (const co of named) { const d = d2(co, p); if (d < bd) { bd = d; best = co.name; } }
      return best;
    };
    // Khói: chắn tầm nhìn từ trong khu ra mỗi lối vào (cách chỗ chờ ~7 m về phía khu)
    for (const e of entries) {
      const dx = center.x - e.x, dz = center.z - e.z, l = Math.hypot(dx, dz) || 1;
      const k = Math.min(7, l * 0.5);
      const x = e.x + (dx / l) * k, z = e.z + (dz / l) * k;
      const y = nav.heightsAt(x, z)[0] ?? e.y;
      util.push({ type: 'luuKhoi', at: { x: round(x), z: round(z) }, y: round(y), name: nameAt({ x, z }) });
    }
    // Lửa: chỗ giữ sâu nhất; chớp: trên đầu khu và trên chỗ giữ thứ hai
    const deep = holds[0] ?? center;
    util.push({ type: 'luuChay', at: { x: round(deep.x), z: round(deep.z) }, y: round(deep.y), name: `deep ${site}` });
    util.push({ type: 'luuChop', at: { x: round(center.x), z: round(center.z) }, y: round(center.y + 2.5), name: `${site} site` });
    const h2 = holds[1] ?? holds[0];
    if (h2) util.push({ type: 'luuChop', at: { x: round(h2.x), z: round(h2.z) }, y: round(h2.y + 2.5), name: `${site} hold` });
    map.utility[site] = util;
  }

  // ── Giữ giữa: phía Phòng thủ của khu giữa, nhìn được tâm khu giữa ──
  const mid = map.zones.find((z) => z.id === 'mid')!;
  const mc: Pt = { x: (mid.minX + mid.maxX) / 2, z: (mid.minZ + mid.maxZ) / 2, y: 0 };
  mc.y = nav.heightsAt(mc.x, mc.z)[0] ?? 0;
  const midCands = standSpots(nav, grow(mid, 6), 2)
    .filter((p) => d2(p, dSpawn) < d2(p, tSpawn))
    .map((p) => ({ p, s: (lineOfSight(boxes, eye(p), eye(mc, 1.2)) ? 2 : 0) + (coverNear(boxes, p, 1.4) ? 1 : 0) - d2(p, mc) / 20 }));
  const midHolds = pickSpread(midCands, 3, 5).filter((h) => pathOf(nav, dSpawn, h));
  map.holds.mid = (midHolds.length ? midHolds : [mc]).map(pt);
}
