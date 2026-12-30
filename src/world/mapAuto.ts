import { keepNav, savedNav } from './navStore';
import { getPits, lineOfSight, setPits, underWater, type AABB, type Pit } from './collision';
import { buildNavRadar } from './navRadar';
import { buildMapData, CELL, GRID, inRect, ORIGIN, setMapBounds, type MapData, type MapId, type P, type Rect, type UtilSpot } from './mapData';
import { NavGrid, type NavPoint, type NavSave } from './nav';

/**
 * Dựng bản đồ và lưới đường đi. Bản đồ mới (không có dữ liệu chiến thuật viết tay như Phố Chợ):
 * tự tính từ lưới đường đi nhiều tầng —
 * - tuyến đường phe Tấn công tới mỗi khu (đường ngắn nhất + một đường vòng qua một vị trí có tên khác hẳn),
 * - chỗ đứng giữ của phe Phòng thủ (nhìn được lối vào, có chỗ nấp, ưu tiên chỗ cao),
 * - chỗ đặt bom (sát chỗ nấp, xa lối vào), lựu ném khi ập vào khu (khói lối tiếp viện, lửa góc, chớp đầu khu).
 */
export function prepareMap(id: MapId = 'hue'): { map: MapData; nav: NavGrid } {
  // Dữ liệu bản đồ không đổi trong trận → tính một lần mỗi bản đồ, đổi qua lại ở menu khỏi tính lại (~1 giây)
  let p = prepared.get(id);
  // Đang dựng từng phần (prepareMapAsync) mà cần ngay: dựng nốt phần còn lại luôn bây giờ
  const job = building.get(id);
  if (!p && job) { job.finish(); p = prepared.get(id); }
  if (!p) {
    setPits([]);   // bản đồ không có hồ lội được (Huế) không tự đặt → khỏi dính hồ của bản đồ trước
    const map = buildMapData(id);
    const bounds = { cell: CELL, grid: GRID, origin: ORIGIN }, pits = getPits();
    const old = savedNav(id), nav = new NavGrid([], undefined, true);
    for (const _ of nav.steps(navBoxes(map), undefined, old)) { /* chạy hết */ }
    if (!old) keepNav(id, nav.save());
    if (map.auto) deriveTactics(map, nav);
    if (map.radarFromNav && !map.radar) map.radar = buildNavRadar(map, nav);
    prepared.set(id, p = { map, nav, bounds, pits });
  }
  // Kích thước bản đồ (ORIGIN / MAP_SIZE…) và vùng nước lội được là biến chung: lấy bản đã lưu thì phải đặt lại,
  // không thì còn số của bản đồ dựng sau cùng (dựng sẵn các bản đồ khác ở menu) → radar lệch chỗ, sai tỉ lệ;
  // đứng ở Sài Gòn mà lún xuống như lội hồ Hà Nội
  setMapBounds(p.bounds.cell, p.bounds.grid, p.bounds.origin);
  setPits(p.pits);
  return { map: p.map, nav: p.nav };
}
const prepared = new Map<MapId, { map: MapData; nav: NavGrid; bounds: { cell: number; grid: number; origin: number }; pits: Pit[] }>();

/** Chỉ tính lưới đường đi, không nhớ gì (luồng phụ navWorker.ts gọi). */
export function computeNav(id: MapId): NavSave {
  setPits([]);
  const map = buildMapData(id), nav = new NavGrid([], undefined, true);   // sau buildMapData: lấy đúng gốc, cỡ của bản đồ này
  for (const _ of nav.steps(navBoxes(map))) { /* chạy hết */ }
  return nav.save();
}

/** Hộp để dựng lưới đi lại: thêm vùng cấm bước (khe sâu của Khe Vọng). Bản đồ không khai báo thì y như cũ. */
const navBoxes = (map: MapData): AABB[] => (map.navBlocks?.length ? [...map.boxes, ...map.navBlocks] : map.boxes);

/** Bản đồ đang dựng từng phần: `finish` dựng nốt ngay (đồng bộ), `done` xong khi dựng xong. */
const building = new Map<MapId, { finish: () => void; done: Promise<void> }>();

/**
 * Như {@link prepareMap} nhưng không chặn luồng lâu: lưới đường đi (phần nặng, 1–4 giây) dựng thành nhiều lát,
 * mỗi lát tối đa `budgetMs`, giữa hai lát chờ `pause()` (game: chờ khung hình kế). Kết quả y hệt prepareMap.
 * Gọi lại khi đang dựng thì chờ chung một lần dựng; gọi prepareMap(id) giữa chừng thì phần còn lại dựng ngay.
 * Biến chung (kích thước bản đồ, vùng nước) chỉ đổi trong từng lát rồi trả lại như trước lát.
 * Khác prepareMap: KHÔNG đặt kích thước bản đồ chung thành của `id` khi xong.
 * @example await prepareMapAsync('sai_gon', () => new Promise((r) => requestAnimationFrame(() => r())));
 */
export function prepareMapAsync(id: MapId, pause: () => Promise<void>, budgetMs: () => number = () => 8): Promise<void> {
  if (prepared.has(id)) return Promise.resolve();
  const old = building.get(id);
  if (old) return old.done;
  // Giữ biến chung của bản đồ đang dùng, dựng trong "phạm vi" của bản đồ mới rồi trả lại
  const saved = () => ({ cell: CELL, grid: GRID, origin: ORIGIN, pits: getPits() });
  const restore = (s: ReturnType<typeof saved>) => { setMapBounds(s.cell, s.grid, s.origin); setPits(s.pits); };
  let outer = saved();
  setPits([]);
  const map = buildMapData(id);
  const bounds = { cell: CELL, grid: GRID, origin: ORIGIN }, pits = getPits();
  const nav = new NavGrid(map.boxes, undefined, true);   // chụp ORIGIN của bản đồ này
  restore(outer);
  const kept = savedNav(id), navSteps = nav.steps(navBoxes(map), undefined, kept);
  const steps = (function* () {
    yield* navSteps;
    if (!kept) keepNav(id, nav.save());
    if (map.auto) yield* deriveTacticsSteps(map, nav);
  })();
  let finished = false;
  const enter = () => { outer = saved(); setMapBounds(bounds.cell, bounds.grid, bounds.origin); setPits(pits); };
  /** Chạy tiếp tối đa `ms` (Infinity: tới hết). Xong lưới thì tính nốt chiến thuật và lưu. */
  const run = (ms: number) => {
    if (finished) return;
    enter();
    try {
      const t0 = performance.now();
      for (;;) {
        if (steps.next().done) {
          if (map.radarFromNav && !map.radar) map.radar = buildNavRadar(map, nav);
          prepared.set(id, { map, nav, bounds, pits });
          finished = true;
          building.delete(id);
          return;
        }
        if (performance.now() - t0 >= ms) return;
      }
    } finally { restore(outer); }
  };
  const done = (async () => {
    while (!finished) { await pause(); run(budgetMs()); }
  })();
  building.set(id, { finish: () => run(Infinity), done });
  return done;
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

/** Số tuyến Tấn công tối đa cho mỗi khu. */
const MAX_ROUTES = 3;

/**
 * Chỗ giữ giữa của phe Thủ (tự tính): `count` chỗ, mỗi chỗ phe Thủ tới không muộn hơn phe Công (hơn ít nhất `lead` m
 * đường đi; 0: tới cùng lúc vẫn được — Hà Nội cân cho hai bên ra giữa bằng nhau). Tìm trong khu giữa nới thêm lần lượt từng mức `grow` (m) cho tới khi đủ chỗ — khu giữa sát bãi Công
 * (Sài Gòn) thì lùi ra phía Thủ.
 */
export const MID_HOLD = { count: 3, lead: 0, grow: [6, 12, 18, 24, 30, 36], gap: 5 };

/** Các điểm cách nhau ~step m dọc đường gấp khúc, bỏ `skipStart` m đầu và `skipEnd` m cuối. */
function samples(ps: Pt[], step: number, skipStart = 0, skipEnd = 0): Pt[] {
  const total = lengthOf(ps), out: Pt[] = [];
  let walked = 0;
  for (let i = 1; i < ps.length; i++) {
    const a = ps[i - 1], b = ps[i], seg = d2(a, b);
    for (let t = 0; t < seg; t += step) {
      const s = walked + t;
      if (s >= skipStart && s <= total - skipEnd) {
        const k = t / (seg || 1);
        out.push({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, z: a.z + (b.z - a.z) * k });
      }
    }
    walked += seg;
  }
  return out;
}

/** Tỉ lệ điểm của đường a nằm sát đường b (≤ rad m theo mặt bằng, cùng tầng). */
function overlap(a: Pt[], b: Pt[], rad: number, skipStart = 0, skipEnd = 0): number {
  const sa = samples(a, 2, skipStart, skipEnd), sb = samples(b, 1);
  if (!sa.length) return 0;
  let n = 0;
  for (const p of sa) if (sb.some((q) => Math.abs(q.x - p.x) <= rad && Math.abs(q.z - p.z) <= rad && d2(p, q) <= rad && Math.abs(q.y - p.y) < 2)) n++;
  return n / sa.length;
}

/** Hai tuyến trùng lối bao nhiêu (0..1): bỏ đoạn đầu chung ở chỗ xuất phát và đoạn cuối sát khu. */
function routeOverlap(a: Pt[], b: Pt[]): number {
  return Math.max(overlap(a, b, 5, 14, 6), overlap(b, a, 5, 14, 6));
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
  for (const _ of deriveTacticsSteps(map, nav)) { /* chạy hết */ }
}

/** Chấm điểm từng chỗ đứng (dò tầm nhìn, chỗ nấp quanh đó: chậm), dừng được sau mỗi vài chỗ. */
function* scoreSpots(ps: Pt[], score: (p: Pt) => number): Generator<void, { p: Pt; s: number }[], void> {
  const out: { p: Pt; s: number }[] = [];
  for (let i = 0; i < ps.length; i++) { if ((i & 7) === 7) yield; out.push({ p: ps[i], s: score(ps[i]) }); }
  return out;
}

/** {@link deriveTactics} chia bước: dừng được giữa các tuyến đường, các chỗ đứng đang xét (prepareMapAsync). */
function* deriveTacticsSteps(map: MapData, nav: NavGrid): Generator<void, void, void> {
  const boxes = map.boxes;
  const tSpawn = centroid(map.spawns.attack), dSpawn = centroid(map.spawns.defend);
  const named = map.callouts.map((c) => ({ ...c, y: nav.heightsAt(c.x, c.z)[0] ?? 0 }));
  const dZone = map.zones.find((z) => z.id === 'D');
  for (const site of map.sites) {
    yield;
    const r = map.bombsites[site];
    const c = map.siteCenters[site];
    const center: Pt = { x: c.x, y: c.y ?? 0, z: c.z };

    // ── Tuyến đường của phe Tấn công: đường ngắn nhất + các đường vòng qua từng vị trí có tên,
    // giữ tối đa MAX_ROUTES tuyến khác hẳn nhau (ít đoạn trùng), ưu tiên tuyến không đi qua giữa map ──
    const routes: Pt[][] = [];
    const main = pathOf(nav, tSpawn, center);
    const midZone = map.zones.find((z) => z.id === 'mid');
    if (main) {
      const mainLen = lengthOf(main);
      const cands: { ps: Pt[]; score: number }[] = [];
      const cutMain = cutBefore(main, r, 2, 5);
      if (cutMain) cands.push({ ps: cutMain, score: 1 + (midZone && crosses(cutMain, midZone) ? 0.5 : 0) });
      for (const co of named) {
        yield;
        if (inRect(grow(r, 4), co.x, co.z)) continue;
        if (map.zones.some((z) => (z.id === 'T' || z.id === 'D') && inRect(z, co.x, co.z))) continue;
        const a = pathOf(nav, tSpawn, co), b = a && pathOf(nav, co, center);
        if (!a || !b) continue;
        const ps = [...a, ...b.slice(1)];
        // Không đi xuyên qua chỗ xuất phát của phe Phòng thủ, không đi xuyên qua khu bom khác
        if ((dZone && crosses(ps, dZone)) || map.sites.some((o) => o !== site && crosses(ps, map.bombsites[o]))) continue;
        const len = lengthOf(ps);
        if (len > mainLen * 2.0) continue;
        const cut = cutBefore(ps, r, 2, 5);
        if (!cut || cut.length < 2 || lengthOf(cut) < 8) continue;
        // Không vòng vèo: đoạn đi tới vị trí rồi quay ngược lại gần như cùng đường thì bỏ
        if (overlap(a, b, 4) > 0.5) continue;
        cands.push({ ps: cut, score: len / mainLen + (midZone && crosses(cut, midZone) ? 0.5 : 0) });
      }
      cands.sort((p, q) => p.score - q.score);
      const picked: Pt[][] = [];
      for (const c of cands) {
        if (picked.length >= MAX_ROUTES) break;
        if (picked.some((o) => routeOverlap(o, c.ps) > 0.45 || d2(o[o.length - 1], c.ps[c.ps.length - 1]) < 4 && routeOverlap(o, c.ps) > 0.3)) continue;
        picked.push(c.ps);
      }
      // Tuyến 0 giữ là đường ngắn nhất (nếu có) cho các chỗ dùng routes[0]
      picked.sort((p, q) => lengthOf(p) - lengthOf(q));
      for (const ps of picked) routes.push(resample(ps, 10));
    }
    map.routes[site] = routes.map((rt) => rt.map(pt));
    const entries = routes.map((rt) => rt[rt.length - 1]);

    // ── Chỗ giữ của phe Phòng thủ ──
    yield;
    const cands = yield* scoreSpots(standSpots(nav, grow(r, 3), 2), (p) => {
      let s = 0;
      const de = entries.length ? Math.min(...entries.map((e) => d2(e, p))) : 15;
      s += 2 - Math.abs(de - 15) / 6;
      if (entries.some((e) => lineOfSight(boxes, eye(p), eye(e, 1.2)))) s += 2;
      if (coverNear(boxes, p, 1.4)) s += 1;
      if (p.y > center.y + 0.8) s += 0.8;                         // chỗ cao (ban công, sân thượng)
      if (d2(p, tSpawn) > d2(center, tSpawn)) s += 0.5;          // sâu trong khu (xa phía Tấn công)
      return s;
    });
    const holds = pickSpread(cands, 4, 6).filter((h) => pathOf(nav, dSpawn, h));
    map.holds[site] = (holds.length ? holds : [center]).map(pt);

    // ── Chỗ đặt bom: trong khu, sát chỗ nấp, xa lối vào ──
    const inner: Rect = grow(r, -1);
    yield;
    const dry = standSpots(nav, inner, 1.5).filter((p) => Math.abs(p.y - center.y) < 1.2 && !underWater(p.x, p.z));   // dưới nước không đặt bom được
    const plant = yield* scoreSpots(dry, (p) => {
      let s = coverNear(boxes, p, 1.2) ? 2 : 0;
      const de = entries.length ? Math.min(...entries.map((e) => d2(e, p))) : 10;
      if (de > 6) s += 1;
      s -= d2(p, center) / 30;
      return s;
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
  // (bản đồ đã ghi sẵn chỗ giữ giữa — vd. Huế: sau bia đá — thì giữ nguyên)
  if (map.holds.mid.length) return;
  yield;
  const mid = map.zones.find((z) => z.id === 'mid')!;
  const mc: Pt = { x: (mid.minX + mid.maxX) / 2, z: (mid.minZ + mid.maxZ) / 2, y: 0 };
  mc.y = nav.heightsAt(mc.x, mc.z)[0] ?? 0;
  // Phe Thủ tới không muộn hơn phe Công (theo đường đi thật); khu giữa sát bãi Công thì nới vùng tìm ra phía Thủ
  const fromD = nav.distanceField(dSpawn.x, dSpawn.z, dSpawn.y);
  yield;
  const fromT = nav.distanceField(tSpawn.x, tSpawn.z, tSpawn.y);
  const ctFirst = (p: Pt) => nav.distanceAt(fromD, p.x, p.z, p.y) + MID_HOLD.lead <= nav.distanceAt(fromT, p.x, p.z, p.y);
  let midHolds: Pt[] = [];
  for (const g of MID_HOLD.grow) {
    yield;
    const midCands = yield* scoreSpots(standSpots(nav, grow(mid, g), 2).filter(ctFirst),
      (p) => (lineOfSight(boxes, eye(p), eye(mc, 1.2)) ? 2 : 0) + (coverNear(boxes, p, 1.4) ? 1 : 0) - d2(p, mc) / 20);
    midHolds = pickSpread(midCands, MID_HOLD.count, MID_HOLD.gap).filter((h) => pathOf(nav, dSpawn, h));
    if (midHolds.length >= MID_HOLD.count) break;
  }
  map.holds.mid = (midHolds.length ? midHolds : [mc]).map(pt);
}
