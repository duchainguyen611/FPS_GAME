import type { GrenadeId } from '../../game/weapons';
import { lineOfSight, STEP_HEIGHT, type AABB, type Vec3 } from '../../world/collision';
import type { MapData, P, SiteId } from '../../world/mapData';
import type { NavGrid } from '../../world/nav';
import { LINEUPS } from '../config';
import type { Lineup } from '../lineups';
import { simulateGrenade } from '../../game/grenadePhysics';
import { solveThrow, THROW } from '../utility';

/**
 * Sinh kho điểm ném (§8.2). Chạy một lần lúc build: `npm run gen:lineups`
 * (scripts/gen-lineups.mjs nạp file này qua Vite rồi ghi src/ai/lineups_pho_cho.json).
 *
 * Với mỗi mục tiêu: lấy mẫu chỗ đứng trên lưới 1,5 m quanh khu vực của phe ném, giữ những chỗ
 * khuất tầm nhìn các vị trí địch hay đứng, giải cách ném bằng mô phỏng vật lý thật,
 * giữ lần ném rơi trong 1,5 m quanh mục tiêu, ưu tiên ném mạnh đứng yên (dễ) và ít lộ.
 */

export interface LineupTarget {
  purpose: string;
  type: GrenadeId;
  site: SiteId;
  side: 'T' | 'CT';
  at: Vec3;
  /** Chỗ phe ném thường đứng: chỉ lấy mẫu chỗ đứng quanh các điểm này. */
  anchors: P[];
  /** Vị trí địch hay đứng: chỗ ném nhìn thấy càng ít điểm này càng tốt. */
  threats: Vec3[];
  tags: string[];
}

const EYE = 1.65;
const HEAD = 1.6;
const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');

/** Danh sách mục tiêu cần điểm ném, lấy từ dữ liệu bản đồ. */
export function lineupTargets(map: MapData): LineupTarget[] {
  const out: LineupTarget[] = [];
  for (const site of map.sites) {
    const center = map.siteCenters[site];
    const holds = map.holds[site];
    const staging = map.routes[site].map((r) => r[r.length - 1]);
    const tThreats = holds.map((h) => ({ x: h.x, y: (h.y ?? 0) + HEAD, z: h.z }));
    tThreats.push({ x: center.x, y: (center.y ?? 0) + HEAD, z: center.z });
    const ctThreats = staging.map((s) => ({ x: s.x, y: (s.y ?? 0) + HEAD, z: s.z }));
    const ctAnchors = [...holds, center];

    // ── Phe Tấn công: lựu theo bài của bản đồ ──
    for (const u of map.utility[site]) {
      const kind = u.type === 'luuKhoi' ? 'smoke' : u.type === 'luuChop' ? 'flash' : u.type === 'luuChay' ? 'molly' : 'he';
      out.push({ purpose: `${kind}_${slug(u.name)}_${site}`, type: u.type, site, side: 'T', at: { x: u.at.x, y: u.y, z: u.at.z }, anchors: staging, threats: tThreats, tags: ['execute', u.name] });
    }
    // Khói che, chớp trước mặt, lửa đốt từng vị trí giữ quen thuộc của phe Phòng thủ
    holds.forEach((h, i) => {
      const dx = center.x - h.x, dz = center.z - h.z, d = Math.hypot(dx, dz) || 1;
      const hy = h.y ?? 0;
      out.push({ purpose: `smoke_hold${i}_${site}`, type: 'luuKhoi', site, side: 'T', at: { x: h.x + (dx / d) * 2, y: hy, z: h.z + (dz / d) * 2 }, anchors: staging, threats: tThreats, tags: ['execute', 'hold'] });
      out.push({ purpose: `flash_hold${i}_${site}`, type: 'luuChop', site, side: 'T', at: { x: h.x + (dx / d) * 3, y: hy + 2.5, z: h.z + (dz / d) * 3 }, anchors: staging, threats: tThreats, tags: ['execute', 'hold'] });
      out.push({ purpose: `molly_hold${i}_${site}`, type: 'luuChay', site, side: 'T', at: { x: h.x, y: hy, z: h.z }, anchors: staging, threats: tThreats, tags: ['execute', 'hold'] });
    });

    // ── Phe Phòng thủ: chặn cửa ải, chiếm lại khu ──
    staging.forEach((s, i) => {
      const sy = s.y ?? 0;
      out.push({ purpose: `molly_choke${i}_${site}`, type: 'luuChay', site, side: 'CT', at: { x: s.x, y: sy, z: s.z }, anchors: ctAnchors, threats: ctThreats, tags: ['stall', 'choke'] });
      out.push({ purpose: `smoke_choke${i}_${site}`, type: 'luuKhoi', site, side: 'CT', at: { x: s.x, y: sy, z: s.z }, anchors: ctAnchors, threats: ctThreats, tags: ['stall', 'choke'] });
      out.push({ purpose: `he_choke${i}_${site}`, type: 'luuNo', site, side: 'CT', at: { x: s.x, y: sy + 0.5, z: s.z }, anchors: ctAnchors, threats: ctThreats, tags: ['stall', 'choke'] });
    });
    // Chiếm lại khu: khói lên các điểm đặt bom quen, chớp trên tâm khu
    const retakeAnchors = holds;
    map.plantSpots[site].forEach((p, i) => {
      out.push({ purpose: `smoke_retake${i}_${site}`, type: 'luuKhoi', site, side: 'CT', at: { x: p.x, y: p.y ?? 0, z: p.z }, anchors: retakeAnchors, threats: [], tags: ['retake'] });
      out.push({ purpose: `molly_retake${i}_${site}`, type: 'luuChay', site, side: 'CT', at: { x: p.x, y: p.y ?? 0, z: p.z }, anchors: retakeAnchors, threats: [], tags: ['retake'] });
    });
    out.push({ purpose: `flash_retake_${site}`, type: 'luuChop', site, side: 'CT', at: { x: center.x, y: (center.y ?? 0) + 2.5, z: center.z }, anchors: retakeAnchors, threats: [], tags: ['retake'] });
  }
  return out;
}

/**
 * Độ cao chỗ đứng ném tại (x, z): điểm neo có độ cao (bản đồ nhiều tầng) → mặt đứng của lưới đường đi gần
 * độ cao đó nhất (null nếu không đứng được); không thì mặt đất như cũ.
 */
function standY(boxes: AABB[], nav: NavGrid, x: number, z: number, anchorY?: number): number | null {
  if (anchorY === undefined) return nav.isFree(x, z) ? groundY(boxes, x, z) : null;
  const hs = nav.heightsAt(x, z);
  if (!hs.length || !nav.isFree(x, z)) return null;
  let best = hs[0];
  for (const h of hs) if (Math.abs(h - anchorY) < Math.abs(best - anchorY)) best = h;
  return nav.isFree(x, z, best) ? best : null;
}

/** Độ cao mặt đứng tại (x, z): hộp thấp bước lên được (≤ STEP_HEIGHT) nâng chân lên. */
function groundY(boxes: AABB[], x: number, z: number): number {
  let y = 0;
  for (const b of boxes) if (b.maxY <= STEP_HEIGHT && x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ) y = Math.max(y, b.maxY);
  return y;
}

export interface GenOptions {
  /** Khoảng cách giữa các chỗ đứng thử (m). */
  step?: number;
  /** Chỉ lấy mẫu chỗ đứng trong bán kính này quanh các điểm neo (m). */
  anchorRadius?: number;
  /** Số điểm ném giữ lại cho mỗi mục tiêu. */
  perTarget?: number;
  /** Chỉ sinh cho các mục tiêu này (để test). */
  only?: (t: LineupTarget) => boolean;
  log?: (msg: string) => void;
}

/** Sinh toàn bộ kho điểm ném cho bản đồ. */
export function generateLineups(map: MapData, nav: NavGrid, opt: GenOptions = {}): Lineup[] {
  const step = opt.step ?? 1.5, radius = opt.anchorRadius ?? 18, keep = opt.perTarget ?? 3;
  const out: Lineup[] = [];
  const targets = lineupTargets(map).filter(opt.only ?? (() => true));
  for (const tg of targets) {
    const found: { l: Lineup; score: number }[] = [];
    const seen = new Set<string>();
    for (const a of tg.anchors) {
      for (let x = a.x - radius; x <= a.x + radius; x += step) {
        for (let z = a.z - radius; z <= a.z + radius; z += step) {
          const gx = Math.round(x / step) * step, gz = Math.round(z / step) * step;
          const key = `${gx},${gz}`;
          if (seen.has(key)) continue;
          seen.add(key);
          if (Math.hypot(gx - a.x, gz - a.z) > radius) continue;
          const d = Math.hypot(gx - tg.at.x, gz - tg.at.z);
          if (d < 6 || d > 44) continue;
          // Bản đồ nhiều tầng: đứng ở mặt cùng tầng với điểm neo (sàn cao, ban công…); bản đồ phẳng: mặt đất
          const gy = standY(map.boxes, nav, gx, gz, a.y);
          if (gy === null) continue;
          const eye = { x: gx, y: gy + EYE, z: gz };
          // Chỗ đứng lộ trước bao nhiêu vị trí địch hay đứng
          const exposed = tg.threats.filter((th) => lineOfSight(map.boxes, eye, th)).length;
          if (tg.threats.length && exposed > 2) continue;
          const sol = solveThrow(map.boxes, eye, tg.at, tg.type, LINEUPS.genTol[tg.type] ?? 1.5);
          if (!sol) continue;
          // Ném lại bằng đúng thông số sẽ ghi (đã làm tròn): điểm rơi trong kho khớp với lúc ném thật
          sol.yaw = round(sol.yaw, 4); sol.pitch = round(sol.pitch, 4); sol.strength = round(sol.strength, 4);
          const cp = Math.cos(sol.pitch), v = THROW.min + THROW.range * sol.strength;
          const dir = { x: -Math.sin(sol.yaw) * cp, y: Math.sin(sol.pitch), z: -Math.cos(sol.yaw) * cp };
          const rep = simulateGrenade(tg.type, { x: eye.x + dir.x * THROW.offset, y: eye.y + dir.y * THROW.offset, z: eye.z + dir.z * THROW.offset }, { x: dir.x * v, y: dir.y * v, z: dir.z * v }, map.boxes);
          if (!rep || Math.hypot(rep.pos.x - tg.at.x, rep.pos.z - tg.at.z) > (LINEUPS.genTol[tg.type] ?? 1.5)) continue;
          sol.land = rep.pos; sol.time = rep.time;
          const throwKind = sol.strength >= 0.7 ? 'Throw' : 'Lob';
          // Điểm: chính xác, khuất, ném mạnh (dễ lặp lại), gần điểm neo
          const near = Math.min(...tg.anchors.map((q) => Math.hypot(gx - q.x, gz - q.z)));
          const score = -sol.err * 2 - exposed * 3 - (throwKind === 'Lob' ? 0.5 : 0) - near * 0.08;
          found.push({
            score,
            l: {
              id: '', purpose: tg.purpose, type: tg.type, site: tg.site, side: tg.side,
              from: { x: gx, y: gy, z: gz }, yaw: round(sol.yaw, 4), pitch: round(sol.pitch, 4), strength: round(sol.strength, 4), throwKind,
              target: tg.at, land: { x: round(sol.land.x, 2), y: round(sol.land.y, 2), z: round(sol.land.z, 2) }, flightTime: round(sol.time, 2),
              tags: [...tg.tags, ...(exposed ? ['exposed'] : [])], stats: { used: 0, success: 0 },
            },
          });
        }
      }
    }
    // Giữ vài điểm tốt nhất, chỗ đứng cách nhau ≥ 4 m (để mỗi người có chỗ ném riêng)
    found.sort((p, q) => q.score - p.score);
    const kept: Lineup[] = [];
    for (const f of found) {
      if (kept.length >= keep) break;
      if (kept.some((k) => Math.hypot(k.from.x - f.l.from.x, k.from.z - f.l.from.z) < 4)) continue;
      kept.push(f.l);
    }
    kept.forEach((l, i) => { l.id = `${l.purpose}#${i}`; out.push(l); });
    opt.log?.(`${tg.purpose.padEnd(28)} ${kept.length}/${found.length}`);
  }
  return out;
}

const round = (x: number, n: number) => Math.round(x * 10 ** n) / 10 ** n;
