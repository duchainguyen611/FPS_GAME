import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RULES } from '../../src/game/vucDa/config';
import { LADDER_DOWN, REST, restSpot, seatsFor } from '../../src/game/vucDa/rest';
import { claimRun, recordRun, savedRuns } from '../../src/game/vucDa/save';
import { CAVES, followOf, LINK, overHole, room, ROUTE, toRoom } from '../../src/world/kheVong/layout';
import { bench, idle } from './drive';

/** Đưa trận tới ngay sau khi hạ boss ải `floor`, thang dây đã thả xong, người đầu tiên đứng cạnh thang. */
function rested(floor = 2, people = 1, tier: 'de' | 'thuong' | 'kho' = 'thuong') {
  const b = bench(tier, 7, people), m = b.mode; m.jump(floor); m.run.seals = floor; m['reward'](); idle(b, LADDER_DOWN + 0.05);
  const l = m.ladder!, c = b.chars[0]; c.pos.set(l.x + 1.2, l.y, l.z); c.prevPos.copy(c.pos);
  return { b, m, c, l };
}
const heard = (m: { host: { vucFx?: unknown } } | any) => { const out: any[] = [], old = m.fx.bind(m); m.fx = (e: any) => { out.push(e); old(e); }; return out; };

describe('Vượt ải · thang dây lưu game', () => {
  let data: Map<string, string>;
  beforeEach(() => { data = new Map(); vi.stubGlobal('localStorage', { get length() { return data.size; }, key: (i: number) => [...data.keys()][i], getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => data.set(k, v) }); });
  afterEach(() => { vi.unstubAllGlobals(); });

  it.each(ROUTE.slice(0, -1))('sân %i: thang thả ở nền trống cạnh cổng ra, vòng bấm F2 không lấn vào cổng, không sát miệng hang', (stage) => {
    const w = restSpot(stage), p = toRoom(stage, w.x, w.z), r = room(stage), { m } = rested(1);
    expect(Math.abs(p.x - r.width / 2) - REST.reach).toBeGreaterThan(LINK.half + 0.5); expect(p.y + REST.reach).toBeLessThan(r.depth);
    expect(overHole(w.x, w.z)).toBe(false); expect(m.fits(w.x, m.floorAt(w.x, w.z), w.z)).toBe(true); expect(followOf(stage)).not.toBeNull();
    for (const c of CAVES) if (c.stage === stage) expect(Math.hypot(c.mouth.x - w.x, c.mouth.z - w.z)).toBeGreaterThanOrEqual(4.5);
    let free = 0; for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, x = w.x + Math.sin(a) * 1.4, z = w.z + Math.cos(a) * 1.4; if (m.fits(x, m.floorAt(x, z), z)) free++; } expect(free).toBeGreaterThanOrEqual(6);
  });

  it('chỉ có sau khi hạ boss, tự thả xong trước lúc chọn ấn, tắt khi sang ải mới', () => {
    const b = bench('thuong', 7, 1), m = b.mode; expect(m.ladder).toBeNull(); m['startWave'](0); expect(m.ladder).toBeNull();
    m.jump(2, undefined, 'boss'); expect(m.ladder).toBeNull(); expect(LADDER_DOWN).toBeLessThan(RULES.hint);
    m.jump(2); m['reward'](); expect(m.phase).toBe('hint'); expect(m.ladder!.t).toBeCloseTo(0, 1); idle(b, 2); expect(m.ladder!.t).toBeCloseTo(2, 1);
    idle(b, RULES.hint - 1.8); expect(m.phase).toBe('gift'); expect(m.ladder!.t).toBe(LADDER_DOWN);
    m['takeGifts'](); expect(m.phase).toBe('march'); expect(m.ladder).not.toBeNull();
    m['arrive']('floor'); expect(m.phase).toBe('prep'); expect(m.ladder).toBeNull();
  });

  it('đứng xa, thang chưa thả xong hoặc đang đánh thì F2 không lưu, chỉ nhắc', () => {
    const { m, c, l } = rested(), said = heard(m); m.onSave = recordRun;
    c.pos.set(l.x + REST.reach + 0.5, l.y, l.z); expect(m.request(c, 'save', null)).toBe(false); expect(said.at(-1)).toMatchObject({ k: 'saveFar', c: c.id });
    const q = bench('thuong', 7, 1).mode, o = q.host.chars[0]; q.onSave = recordRun; q.jump(2); q['reward'](); o.pos.set(q.ladder!.x, 0, q.ladder!.z); expect(q.byLadder(o)).toBe(false); expect(q.request(o, 'save', null)).toBe(false);
    const b = bench('thuong', 7, 1); b.mode.onSave = recordRun; b.mode['startWave'](0); expect(b.mode.request(b.chars[0], 'save', null)).toBe(false);
    expect(savedRuns()).toHaveLength(0);
  });

  it('lại gần bấm F2 thì lưu và khép phiên để về sảnh', () => {
    const { b, m, c } = rested(), said = heard(m); m.onSave = recordRun;
    expect(m.request(c, 'save', null)).toBe(true); expect(m.ended).toBe('suspended'); expect(m.phase).toBe('over'); expect(m.ladder).toBeNull();
    expect(said.find((e) => e.k === 'saved')).toMatchObject({ c: c.id, f: 2 }); expect(savedRuns()).toHaveLength(1); expect(savedRuns()[0].snap.phase).toBe('hint');
    expect(m.request(c, 'save', null)).toBe(false); idle(b, 1); expect(savedRuns()).toHaveLength(1);
  });

  it('bot và máy khách không tự lưu; ghi lỗi thì báo và trận đi tiếp', () => {
    const { m, b, c, l } = rested(), said = heard(m); const bot = b.chars[1]; bot.pos.set(l.x, l.y, l.z + 1); expect(m.request(bot, 'save', null)).toBe(false);
    m.onSave = () => false; expect(m.request(c, 'save', null)).toBe(false); expect(said.at(-1).k).toBe('saveFail'); expect(m.ended).toBe(''); expect(m.phase).toBe('hint'); expect(m.run.status).toBe('active');
  });

  it('chơi tiếp đúng chỗ đã lưu; thoát giữa chừng thì bản lưu vẫn còn', async () => {
    const { m, c } = rested(3, 1, 'kho'); m.onSave = recordRun; m.slot(c).took = ['ward']; m.request(c, 'save', null);
    const [e] = savedRuns(), { id, revision } = e.run; expect(e.snap.floor).toBe(3);
    expect(await claimRun(id, revision - 1)).toBeNull(); const snap = await claimRun(id, revision); expect(snap).not.toBeNull();
    expect(await claimRun(id, revision)).toBeNull();   // phiên thứ hai cầm danh sách cũ
    const next = bench('de', 88, 1), v = next.mode; v.resume(snap!); v.onSave = recordRun;
    expect([v.tier, v.floor, v.phase, v.run.order]).toEqual(['kho', 3, 'hint', m.run.order]); expect(v.slot(next.chars[0]).took).toEqual(['ward']);
    const t = v.time; idle(next, 2.5); expect(v.time).toBeCloseTo(t); idle(next, 0.7); expect(v.frozen).toBe(false);
    expect(savedRuns()).toHaveLength(1);
    // Vào lại thì trực thăng tới lần nữa; phiên mới lưu đè được, phiên cũ thì không
    expect(v.ladder!.t).toBeLessThan(1.5); idle(next, LADDER_DOWN); const l = v.ladder!; next.chars[0].pos.set(l.x + 1, l.y, l.z); expect(v.request(next.chars[0], 'save', null)).toBe(true);
    expect(recordRun({ ...e.run }, e.snap)).toBe(false);
  });

  it('chơi tiếp online: người cũ nhận lại đúng chỗ dù vào khác thứ tự, thiếu người thì bot thế chỗ', () => {
    const P = (name: string, human = true) => ({ name, human }), old = [P('An'), P('Bảo'), P('Chi'), P('Sơn', false), P('Bình', false)];
    expect(seatsFor(old, [P('An'), P('Chi'), P('Bảo'), P('Sơn', false), P('Bình', false)])).toEqual([0, 2, 1, 3, 4]);
    expect(seatsFor(old, [P('An'), P('Chi'), P('Sơn', false), P('Bình', false), P('Khải', false)])).toEqual([0, 4, 1, 2, 3]);   // Bảo vắng: bot mới cầm chỗ của Bảo
    expect(seatsFor(old, [P('An'), P('Dũng'), P('Sơn', false), P('Bình', false), P('Khải', false)])).toEqual([0, 1, 4, 2, 3]);   // Dũng mới vào: thế người vắng, không thế bot
    expect(seatsFor(old, [P('Tên khác')])).toEqual([0, -1, -1, -1, -1]);   // chủ phòng đổi tên, chơi một mình không bot
    expect(seatsFor([P('An')], [P('An'), P('Bảo')])).toEqual([0]);
  });

  it('chơi tiếp với bạn vào khác thứ tự: ấn theo đúng người', async () => {
    const { b, m, c } = rested(3, 3); m.onSave = recordRun; b.chars.slice(0, 3).forEach((o, i) => { o.name = m.slot(o).name = ['An', 'Bảo', 'Chi'][i]; m.slot(o).took = [['ward'], ['light_sun'], ['sealbreaker']][i]; });
    m.request(c, 'save', null); const [e] = savedRuns(), snap = (await claimRun(e.run.id, e.run.revision))!, next = bench('thuong', 5, 3), v = next.mode;
    ['An', 'Chi', 'Bảo'].forEach((n, i) => { next.chars[i].name = n; }); v.resume(snap);
    expect(next.chars.slice(0, 3).map((o) => v.slot(o).took[0])).toEqual(['ward', 'sealbreaker', 'light_sun']);
  });

  it('vào lại rồi cả đội gục là thua luôn và mất bản lưu', async () => {
    const { m, c } = rested(); m.onSave = recordRun; m.request(c, 'save', null); const [e] = savedRuns(), snap = (await claimRun(e.run.id, e.run.revision))!;
    const next = bench('thuong', 9, 1), v = next.mode; v.resume(snap); v.onSave = recordRun; idle(next, 3.2); expect(savedRuns()).toHaveLength(1);
    v.jump(3); v['startWave'](0); for (const o of next.chars) { v.slot(o).guard = v.slot(o).big = 0; v.hurt(o, 9999, 'fall', o.pos); } next.step();
    expect(v.ended).toBe('failed'); expect(savedRuns()).toHaveLength(0); expect(await claimRun(e.run.id, e.run.revision + 1)).toBeNull(); expect(recordRun(e.run, e.snap)).toBe(false);
  });

  it('máy khách thấy thang đúng chỗ, đúng lúc', () => {
    const { m } = rested(4), guest = bench('thuong', 3).mode; guest.applyNet(JSON.parse(JSON.stringify(m.net()))); expect(guest.ladder).toMatchObject({ x: m.ladder!.x, z: m.ladder!.z, stage: m.ladder!.stage }); expect(guest.ladder!.t).toBeCloseTo(m.ladder!.t, 1);
  });
});
