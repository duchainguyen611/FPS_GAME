import { OPPONENTS } from './config';
import { debouncedSave, readJson, type KV } from './store';
import type { SiteId } from './types';

/**
 * Hồ sơ từng đối thủ: bot nhớ riêng mỗi người bên kia
 * - đứng ở đâu khi bắn hạ đồng đội mình (theo phe: Công / Thủ) → đầu vòng đội bot canh / kiểm tra góc đó trước;
 * - khi đánh (phe Công) hay vào khu nào → phe Thủ dồn thêm người về khu đó.
 * Người chơi thật được nhớ qua các trận (lưu máy, riêng từng bản đồ: toạ độ chỉ có nghĩa trên đúng bản đồ đó);
 * bot đối thủ chỉ nhớ trong trận (tính cách bot đổi mỗi trận).
 */
type Side = 'attack' | 'defend';
interface P { x: number; z: number }

/** Đối thủ theo góc nhìn hồ sơ: chỉ cần định danh. */
export interface OpponentRef { id: number; name: string; human: boolean }

interface Profile {
  spots: Record<Side, P[]>;
  sites: Partial<Record<SiteId, number>>;
  rounds: number;
}
interface Store { v: 1; p: Record<string, Profile> }

const KEY = 'diemNong.opponents.v1';
const empty = (): Profile => ({ spots: { attack: [], defend: [] }, sites: {}, rounds: 0 });

/** Một chỗ quen của đối thủ (gom các lần bắn hạ gần nhau). */
export interface Habit { name: string; at: P; count: number }

export class OpponentBook {
  private prof: Record<string, Profile>;
  private save: () => void;

  /** mapId: bản đồ đang chơi; kv: kho lưu (null = chỉ nhớ trong trận). */
  constructor(mapId: string, private kv: KV | null = null) {
    const key = `${KEY}.${mapId}`;
    const st = readJson<Store>(kv, key);
    this.prof = st && st.v === 1 ? st.p : {};
    // Chỉ lưu người chơi thật
    this.save = debouncedSave(kv, key, () => ({
      v: 1, p: Object.fromEntries(Object.entries(this.prof).filter(([k]) => k.startsWith('h:'))),
    } satisfies Store));
    this.storeKey = key;
  }
  private storeKey: string;

  private static keyOf(o: OpponentRef) { return o.human ? `h:${o.name}` : `b:${o.id}`; }
  private get(o: OpponentRef) { return this.prof[OpponentBook.keyOf(o)] ??= empty(); }

  /** Đối thủ `o` (đang chơi phe `side`) vừa bắn hạ người bên mình khi đứng ở `at`. */
  noteKill(o: OpponentRef, side: Side, at: P) {
    const list = this.get(o).spots[side];
    list.push({ x: Math.round(at.x * 10) / 10, z: Math.round(at.z * 10) / 10 });
    if (list.length > OPPONENTS.spotsMax) list.shift();
    if (o.human) this.save();
  }

  /** Cuối vòng: đối thủ `o` (phe Công) đã đánh vào khu `site` (null: không thấy vào khu nào). */
  noteAttack(o: OpponentRef, site: SiteId | null) {
    const p = this.get(o);
    p.rounds++;
    if (site) p.sites[site] = (p.sites[site] ?? 0) + 1;
    if (o.human) this.save();
  }

  /**
   * Chỗ quen của các đối thủ (khi chơi phe `side`): mỗi người lấy chỗ có ≥ 2 lần bắn hạ trong bán kính
   * OPPONENTS.clusterR, nhiều nhất trước.
   */
  habits(opps: OpponentRef[], side: Side): Habit[] {
    const out: Habit[] = [];
    for (const o of opps) {
      const pts = this.prof[OpponentBook.keyOf(o)]?.spots[side] ?? [];
      const used = new Set<number>();
      const clusters: Habit[] = [];
      pts.forEach((p, i) => {
        if (used.has(i)) return;
        const near = pts.map((q, j) => [q, j] as const).filter(([q, j]) => !used.has(j) && Math.hypot(q.x - p.x, q.z - p.z) < OPPONENTS.clusterR);
        if (near.length < 2) return;
        near.forEach(([, j]) => used.add(j));
        const at = { x: near.reduce((s, [q]) => s + q.x, 0) / near.length, z: near.reduce((s, [q]) => s + q.z, 0) / near.length };
        clusters.push({ name: o.name, at, count: near.length });
      });
      out.push(...clusters);
    }
    return out.sort((a, b) => b.count - a.count);
  }

  /**
   * Khu các đối thủ (phe Công) hay đánh: gộp số vòng của mọi người; một khu chiếm ≥ OPPONENTS.minLean
   * trong ≥ OPPONENTS.minLeanRounds vòng thì trả về khu đó, kèm tên người đánh khu đó nhiều nhất.
   */
  siteLean(opps: OpponentRef[]): { site: SiteId; share: number; name: string } | null {
    const total: Partial<Record<SiteId, number>> = {};
    let rounds = 0;
    let top: { name: string; n: number; site: SiteId } | null = null;
    for (const o of opps) {
      const p = this.prof[OpponentBook.keyOf(o)];
      if (!p) continue;
      rounds += p.rounds;
      for (const [s, n] of Object.entries(p.sites) as [SiteId, number][]) {
        total[s] = (total[s] ?? 0) + n;
        if (!top || n > top.n) top = { name: o.name, n, site: s };
      }
    }
    if (rounds < OPPONENTS.minLeanRounds) return null;
    const best = (Object.entries(total) as [SiteId, number][]).sort((a, b) => b[1] - a[1])[0];
    if (!best || best[1] / rounds < OPPONENTS.minLean) return null;
    const name = top && top.site === best[0] ? top.name : opps[0]?.name ?? '';
    return { site: best[0], share: best[1] / rounds, name };
  }

  /** Quên hết (nút xoá kinh nghiệm). */
  reset() { this.prof = {}; this.kv?.remove(this.storeKey); }
}
