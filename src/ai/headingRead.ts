import type { MapData, SiteId } from '../world/mapData';
import type { NavGrid } from '../world/nav';
import { HEADING_READ } from './config';

/** Bảng khoảng cách (từ bãi xuất phát phe Công, tới từng khu) tính một lần cho mỗi lưới + bản đồ. */
interface Fields { sites: SiteId[]; spawn: Float32Array; field: Map<SiteId, Float32Array>; direct: Map<SiteId, number> }
const cache = new WeakMap<NavGrid, WeakMap<MapData, Fields>>();

function fieldsOf(nav: NavGrid, map: MapData): Fields {
  let perMap = cache.get(nav);
  if (!perMap) cache.set(nav, perMap = new WeakMap());
  let f = perMap.get(map);
  if (f) return f;
  const sites = Object.keys(map.siteCenters) as SiteId[];
  const sp = map.spawns.attack;
  const sx = sp.reduce((a, p) => a + p.x, 0) / sp.length, sz = sp.reduce((a, p) => a + p.z, 0) / sp.length;
  const field = new Map<SiteId, Float32Array>(), direct = new Map<SiteId, number>();
  for (const s of sites) {
    const c = map.siteCenters[s]!;
    const df = nav.distanceField(c.x, c.z);
    field.set(s, df);
    direct.set(s, nav.distanceAt(df, sx, sz));
  }
  f = { sites, spawn: nav.distanceField(sx, sz), field, direct };
  perMap.set(map, f);
  return f;
}

/** Dựng sẵn bảng khoảng cách lúc nạp bản đồ (~10–20 ms), khỏi giật một khung giữa hiệp khi đọc hướng lần đầu. */
export function warmHeadingRead(nav: NavGrid, map: MapData): void { fieldsOf(nav, map); }

/** Quãng đường đi bộ (m) từ (x, z) tới khu `site`; không đi tới được thì Infinity. */
export function walkToSite(nav: NavGrid, map: MapData, site: SiteId, x: number, z: number, y?: number): number {
  return nav.distanceAt(fieldsOf(nav, map).field.get(site)!, x, z, y);
}

/**
 * Khu mà người phe Công đứng ở (x, z) đang đi tới — một luật chung cho mọi bản đồ.
 * Với mỗi khu: đi vòng = (bãi → chỗ đứng) + (chỗ đứng → khu) − (bãi → khu), theo đường đi thật.
 * Đang trên đường tới khu nào thì đi vòng tới khu đó gần 0, tới các khu kia lớn. Khu ít vòng nhất
 * mà các khu khác vòng hơn nó ít nhất `lead` m thì trả về khu đó; giữa bản đồ, mới ra bãi (chưa rõ): null.
 */
export function headingSite(nav: NavGrid, map: MapData, x: number, z: number, y?: number, lead = HEADING_READ.lead): SiteId | null {
  const f = fieldsOf(nav, map);
  const fromSpawn = nav.distanceAt(f.spawn, x, z, y);
  if (!Number.isFinite(fromSpawn)) return null;
  let best: SiteId | null = null, bestE = Infinity, second = Infinity;
  for (const s of f.sites) {
    const e = fromSpawn + nav.distanceAt(f.field.get(s)!, x, z, y) - f.direct.get(s)!;
    if (!Number.isFinite(e)) continue;
    if (e < bestE) { second = bestE; bestE = e; best = s; } else if (e < second) second = e;
  }
  return best && second - bestE >= lead ? best : null;
}
