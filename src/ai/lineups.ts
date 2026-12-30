import type { GrenadeId } from '../game/weapons';
import type { Vec3 } from '../world/collision';
import type { MapId, P, SiteId } from '../world/mapData';
import { LINEUPS } from './config';
import hueLineups from './lineups_hue.json';
import haNoi from './lineups_ha_noi.json';
import saiGon from './lineups_sai_gon.json';
import daNang from './lineups_da_nang.json';

/**
 * Một điểm ném sinh sẵn (§8.2): đứng ở `from`, ngắm `yaw`/`pitch` (hướng bay thật),
 * ném với lực `strength` thì lựu rơi / nổ ở `land` sau `flightTime` giây.
 */
export interface Lineup {
  id: string;
  /** Mục đích, ví dụ smoke_hold2_A, flash_site_B, molly_choke0_A. */
  purpose: string;
  type: GrenadeId;
  site: SiteId;
  /** T = phe Tấn công, CT = phe Phòng thủ. */
  side: 'T' | 'CT';
  from: Vec3;
  yaw: number;
  pitch: number;
  strength: number;
  /** Throw = ném mạnh (lực ≥ 0,7), Lob = tung nhẹ. */
  throwKind: 'Throw' | 'Lob';
  target: Vec3;
  land: Vec3;
  flightTime: number;
  tags: string[];
  stats: LineupStats;
}

export interface LineupStats { used: number; success: number }

export interface LineupQuery {
  side: 'T' | 'CT';
  site?: SiteId;
  type: GrenadeId;
  /** Lọc theo đầu chuỗi mục đích, ví dụ 'smoke_hold'. */
  purpose?: string;
  /** Chỉ lấy điểm ném có điểm rơi cách chỗ này dưới landTol mét. */
  land?: P;
  landTol?: number;
  /** Người ném đang đứng ở đây: điểm đứng ném phải cách dưới maxWalk mét. */
  near?: P;
  maxWalk?: number;
  /** Bỏ qua những mục đích đã được giao cho người khác trong lần ập này. */
  exclude?: Set<string>;
}

const KEY = 'diemnong.lineupStats.v1';

/** Đọc localStorage an toàn (không có trong Node / test). */
function storage(): Storage | null {
  try { return typeof localStorage === 'undefined' ? null : localStorage; } catch { return null; }
}

/** Mẫu Beta(a, b) xấp xỉ (đủ dùng cho chọn ngẫu nhiên có ưu tiên tỉ lệ thành công). */
function betaSample(a: number, b: number, rnd: () => number): number {
  const ga = gammaSample(a, rnd), gb = gammaSample(b, rnd);
  return ga / (ga + gb);
}
function gammaSample(k: number, rnd: () => number): number {
  // Marsaglia–Tsang, k ≥ 1 (luôn đúng vì có tiên nghiệm 1)
  const d = k - 1 / 3, c = 1 / Math.sqrt(9 * d);
  for (;;) {
    let x: number, v: number;
    do {
      const u1 = rnd() || 1e-9, u2 = rnd();
      x = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      v = 1 + c * x;
    } while (v <= 0);
    v = v * v * v;
    const u = rnd();
    if (u < 1 - 0.0331 * x ** 4 || Math.log(u) < 0.5 * x * x + d * (1 - v + Math.log(v))) return d * v;
  }
}

/**
 * Kho điểm ném: chọn điểm ném theo mục đích / chỗ đứng, ưu tiên điểm có tỉ lệ thành công cao,
 * ngưng dùng điểm có tỉ lệ dưới 20% sau 10 lần ném (§10.4). Kết quả học lưu localStorage.
 */
export class LineupDB {
  private learned = new Map<string, LineupStats>();

  /** key: khóa lưu localStorage (mỗi bản đồ một khóa: tên điểm ném trùng nhau giữa các bản đồ). */
  constructor(readonly list: Lineup[], private store: Storage | null = storage(), private key = KEY) {
    try {
      const raw = this.store?.getItem(this.key);
      if (raw) for (const [id, s] of Object.entries(JSON.parse(raw) as Record<string, LineupStats>)) this.learned.set(id, s);
    } catch { /* dữ liệu hỏng → học lại từ đầu */ }
  }

  stats(id: string): LineupStats {
    const base = this.list.find((l) => l.id === id)?.stats ?? { used: 0, success: 0 };
    const s = this.learned.get(id);
    return { used: base.used + (s?.used ?? 0), success: base.success + (s?.success ?? 0) };
  }

  /** Còn được dùng: chưa đủ số lần thử, hoặc tỉ lệ thành công ≥ ngưỡng. */
  usable(id: string): boolean {
    const s = this.stats(id);
    return s.used < LINEUPS.minTries || s.success / s.used >= LINEUPS.minSuccess;
  }

  /** Các điểm ném hợp điều kiện. */
  candidates(q: LineupQuery): Lineup[] {
    const tol = q.landTol ?? 3, walk = q.maxWalk ?? Infinity;
    return this.list.filter((l) => l.side === q.side && l.type === q.type
      && (!q.site || l.site === q.site)
      && (!q.purpose || l.purpose.startsWith(q.purpose))
      && (!q.exclude || !q.exclude.has(l.purpose))
      && (!q.land || Math.hypot(l.land.x - q.land.x, l.land.z - q.land.z) <= tol)
      && (!q.near || Math.hypot(l.from.x - q.near.x, l.from.z - q.near.z) <= walk)
      && this.usable(l.id));
  }

  /** Chọn một điểm ném: mẫu Beta theo thành công/thất bại, trừ điểm theo quãng phải đi bộ. */
  pick(q: LineupQuery, rnd: () => number = Math.random): Lineup | null {
    let best: Lineup | null = null, bestScore = -Infinity;
    for (const l of this.candidates(q)) {
      const s = this.stats(l.id);
      const walk = q.near ? Math.hypot(l.from.x - q.near.x, l.from.z - q.near.z) : 0;
      const score = betaSample(1 + s.success, 1 + s.used - s.success, rnd) - walk * LINEUPS.walkCost;
      if (score > bestScore) { bestScore = score; best = l; }
    }
    return best;
  }

  /** Ghi kết quả một lần ném theo điểm ném. */
  record(id: string, success: boolean) {
    const s = this.learned.get(id) ?? { used: 0, success: 0 };
    s.used++;
    if (success) s.success++;
    this.learned.set(id, s);
    try { this.store?.setItem(this.key, JSON.stringify(Object.fromEntries(this.learned))); } catch { /* đầy bộ nhớ → bỏ qua */ }
  }

  get(id: string): Lineup | undefined { return this.list.find((l) => l.id === id); }
}

const shared = new Map<MapId, LineupDB>();
/** Kho điểm ném sinh sẵn của từng bản đồ (npm run gen:lineups -- <bản đồ>). */
const LISTS: Record<MapId, Lineup[]> = { hue: hueLineups as Lineup[], ha_noi: haNoi as Lineup[], sai_gon: saiGon as Lineup[], da_nang: daNang as Lineup[], sa_pa: [], co_lang: [], khe_vong: [], truong_ban: [] };
/**
 * Kho điểm ném của bản đồ (nạp một lần, dùng chung cho cả hai đội). Không có điểm ném hợp thì bot tự tính
 * đường ném lúc chơi.
 */
export function lineupDB(map: MapId = 'hue'): LineupDB {
  let db = shared.get(map);
  // Phố Chợ giữ khóa cũ (không mất kết quả đã học)
  if (!db) shared.set(map, db = new LineupDB(LISTS[map] ?? [], storage(), map === 'hue' ? `${KEY}.hue4` : `${KEY}.${map}`));
  return db;
}

/**
 * Lần ném theo điểm ném đang chờ kết quả (§10.4): khói rơi đúng chỗ, chớp làm lóa địch,
 * lựu nổ / lửa gây sát thương.
 */
export interface PendingLineup { lineup: Lineup; ownerId: number; thrownAt: number; ignitedAt?: number }
