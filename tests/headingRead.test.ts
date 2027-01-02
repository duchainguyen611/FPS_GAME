import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import { headingSite } from '../src/ai/headingRead';
import type { BotWorld } from '../src/ai/types';
import { Character } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';
import type { MapId, SiteId } from '../src/world/mapData';

// Người dùng 2026-12-12: bot 3 map thông minh như nhau. Trước đây chỉ Huế có luật viết tay đọc sớm hướng
// người chơi (x < −32 → B, x > 12 → A); Hà Nội, Sài Gòn phải đợi người chơi tới cách khu dưới 40 m.
const MAPS: MapId[] = ['hue', 'ha_noi', 'sai_gon', 'da_nang'];
/** "Còn xa khu": xa hơn ngưỡng luật cũ (40 m) thêm một đoạn. */
const FAR = 45;

const centroid = (ps: { x: number; z: number }[]) => ({ x: ps.reduce((a, p) => a + p.x, 0) / ps.length, z: ps.reduce((a, p) => a + p.z, 0) / ps.length });

describe('đọc hướng người chơi phe Công', () => {
  for (const id of MAPS) {
    const { map, nav } = prepareMap(id);
    const sites = Object.keys(map.siteCenters) as SiteId[];
    const distTo = (s: SiteId, p: { x: number; z: number }) => Math.hypot(p.x - map.siteCenters[s]!.x, p.z - map.siteCenters[s]!.z);
    /** Các chỗ dọc tuyến, cách nhau ~1 m (người chơi đi liên tục, không nhảy cóc giữa các góc của tuyến). */
    const along = (r: { x: number; z: number; y?: number }[]) => r.flatMap((q, i) => {
      if (!i) return [q];
      const a = r[i - 1], n = Math.max(1, Math.ceil(Math.hypot(q.x - a.x, q.z - a.z)));
      return Array.from({ length: n }, (_, k) => ({ x: a.x + (q.x - a.x) * (k + 1) / n, z: a.z + (q.z - a.z) * (k + 1) / n, y: q.y }));
    });
    /** Chỗ đầu tiên trên các tuyến đánh khu s mà luật đọc ra s khi còn cách khu ≥ FAR (đưa cả độ cao như trong trận: có chỗ cầu đi trên lối thấp). */
    const earlyPoint = (s: SiteId) => map.routes[s]!.flatMap(along).find((p) => distTo(s, p) >= FAR && headingSite(nav, map, p.x, p.z, p.y) === s);

    it(`${id}: ở bãi xuất phát chưa đọc ra khu nào`, () => {
      const sp = centroid(map.spawns.attack);
      expect(headingSite(nav, map, sp.x, sp.z)).toBeNull();
    });

    it(`${id}: đi tuyến ngắn nhất tới một khu không bị đọc nhầm sang khu khác`, () => {
      for (const s of sites) for (const p of map.routes[s]![0]) {
        const r = headingSite(nav, map, p.x, p.z, p.y);
        expect(r === null || r === s, `${s} tại (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) đọc ra ${r}`).toBe(true);
      }
    });

    it(`${id}: khu A và B đều đọc ra được khi người chơi còn xa khu`, () => {
      for (const s of ['A', 'B'] as SiteId[]) expect(earlyPoint(s), `khu ${s}`).toBeDefined();
    });

    it(`${id}: cả đội đổi sang khu người chơi đang đi tới, không đợi tới sát khu`, () => {
      for (const s of ['A', 'B'] as SiteId[]) {
        const at = earlyPoint(s)!;
        const brain = new TeamBrain('blue', map);
        const mk = (i: number) => { const c = new Character(`b${i}`, 'blue', false, 100 + i); c.prepareRound('attack', i === 0); return c; };
        const team = [0, 1, 2, 3].map(mk);
        const bots = team.map((c) => new Bot(c, 'normal', brain));
        const player = new Character('p', 'blue', true, 1);
        player.prepareRound('attack', false);
        const sp = centroid(map.spawns.attack);
        team.forEach((c) => c.pos.set(sp.x, 0, sp.z));
        brain.newRound('attack', bots, player);
        const other = sites.find((q) => q !== s)!;
        brain.plan = other;
        player.pos.set(at.x, at.y ?? 0, at.z);
        const w = {
          time: 40, boxes: map.boxes, nav, map, chars: [...team, player], sounds: [], phase: 'live', roundElapsed: 7, timeLeft: 80, bombTimeLeft: 0,
          bomb: { state: 'carried', carrier: team[0], pos: new Vector3(), site: null, defuser: null },
          items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
          throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
        } as unknown as BotWorld;
        brain.update(w, bots, player);
        expect(brain.plan, `${id}: người chơi ở (${at.x.toFixed(1)}, ${at.z.toFixed(1)}), cách khu ${s} ${distTo(s, at).toFixed(0)} m`).toBe(s);
      }
    });
  }
});
