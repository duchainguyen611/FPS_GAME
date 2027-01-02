import { beforeEach, describe, expect, it } from 'vitest';
import { AIM, DEFAULT_AIM, type AimConfig } from '../../../src/game/aim/config';
import { offAngle } from '../../../src/game/aim/rules';
import { AimSession, type AimHost } from '../../../src/game/aim/session';
import { Character, headCenterY, newWeapon, RADIUS, STAND_H } from '../../../src/game/character';
import { WEAPONS } from '../../../src/game/weapons';
import { BOARD, PANELS, rangeBoxes, SCREENS, stand } from '../../../src/world/aimRange/layout';
import { blockedAt, lineOfSight } from '../../../src/world/collision';

const DT = 1 / 64;
let seed = 1;
const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
beforeEach(() => { seed = 7; Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined }); });

/** Game giả vừa đủ cho một lượt tập: đồng hồ, hộp va chạm của thao trường thật, người chơi, các bia. */
function rig(over: Partial<AimConfig> = {}) {
  const player = new Character('Bạn', 'blue', true), made: Character[] = [];
  player.side = 'defend'; player.alive = true; player.slots.primary = newWeapon(over.gun ?? DEFAULT_AIM.gun); player.current = 'primary';
  const host = {
    time: 0, boxes: rangeBoxes(), player, beeps: 0, cleared: 0,
    addTarget: (n: string) => { const c = new Character(n, 'orange', false); c.side = 'attack'; made.push(c); return c; },
    placePlayer: (at: { x: number; z: number; yaw: number }) => { player.pos.set(at.x, 0, at.z); player.yaw = at.yaw; },
    clearMarks: () => { host.cleared++; }, beep: () => { host.beeps++; },
  };
  const s = new AimSession(host as unknown as AimHost, { ...DEFAULT_AIM, ...over }, rnd);
  let no = 0;
  return {
    s, host, player, made, live: () => made.filter((c) => c.alive),
    run: (sec: number, each?: () => void) => { for (let i = 0, n = Math.round(sec / DT); i < n; i++) { host.time += DT; s.tick(DT); each?.(); } },
    kill: (c: Character, head = false) => { s.shot(); s.hit(++no); c.alive = false; c.deathTime = host.time; s.down(c, head); },
  };
}

describe('Khởi động: Hạ bia', () => {
  it('đếm ngược 3 tiếng rồi mới hiện bia; bắn lúc đếm không tính', () => {
    const r = rig();
    r.run(AIM.countdown - 0.1);
    expect(r.live()).toHaveLength(0); expect(r.s.counts(true)).toBe(false); expect(r.host.beeps).toBe(3); expect(r.s.view().count).toBe(1);
    r.run(0.2);
    expect(r.live()).toHaveLength(AIM.alive.half); expect(r.s.counts(false)).toBe(true); expect(r.s.view().count).toBe(0);
  });

  it.each(['front', 'half', 'full'] as const)('cung %s: hạ liền 60 con, lúc nào cũng đủ bia, bia đứng thoáng và người chơi thấy cả người', (arc) => {
    const r = rig({ arc });
    r.run(AIM.countdown + 0.1);
    for (let i = 0; i < 60; i++) {
      const live = r.live(), eye = r.player.eye();
      expect(live).toHaveLength(AIM.alive[arc]);
      for (const c of live) {
        expect(blockedAt(r.host.boxes, c.pos.x, c.pos.y, c.pos.z, RADIUS, STAND_H)).toBe(false);
        expect(lineOfSight(r.host.boxes, eye, { x: c.pos.x, y: c.pos.y + 0.85, z: c.pos.z })).toBe(true);
        expect(offAngle(r.player.pos, c.pos, 0)).toBeLessThanOrEqual(AIM.arcs[arc] + 1e-6);
      }
      r.kill(live[i % live.length]);
      r.run(0.1);
    }
  });

  it('60 giây thì dừng, ra kết quả, bia biến mất và đồng hồ đứng yên', () => {
    const r = rig();
    r.run(AIM.countdown + 1);
    for (let i = 0; i < 10; i++) { r.kill(r.live()[0], i % 2 === 0); r.s.shot(); r.run(0.5); }
    r.run(AIM.runSeconds);
    const res = r.s.result!;
    expect(r.s.phase).toBe('done'); expect(res.score).toBe('10 mạng'); expect(Object.fromEntries(res.rows)).toMatchObject({ 'Trúng đầu': '50%', 'Bắn trúng': '50%', 'Số phát': '20' });
    expect(r.live()).toHaveLength(0); expect(r.s.counts(true)).toBe(false);
    const left = r.s.view().items[3]; r.run(5); expect(r.s.view().items[3]).toEqual(left); expect(left).toEqual(['còn lại', '0:00']);
  });

  it('100 mạng: hạ đủ là xong, không hiện thêm bia; tập tự do thì không bao giờ tự dừng', () => {
    const r = rig({ run: 'kills' });
    r.run(AIM.countdown + 0.1);
    for (let i = 0; i < AIM.runKills; i++) { expect(r.s.phase).toBe('run'); r.kill(r.live()[0]); r.run(0.05); }
    expect(r.s.phase).toBe('done'); expect(r.live()).toHaveLength(0);
    const f = rig({ run: 'free' }); f.run(AIM.countdown + AIM.runSeconds + 5); expect(f.s.phase).toBe('run');
  });

  it('chỉ tính đầu: phát vào thân không tính, phát vào đầu tính', () => {
    const r = rig({ headOnly: 'on' }); r.run(AIM.countdown + 0.1);
    expect([r.s.counts(false), r.s.counts(true)]).toEqual([false, true]);
  });

  it('bia đi ngang có đi thật, không ra khỏi sân, không kẹt vào vật; bia đứng yên thì không nhích', () => {
    const r = rig({ move: 'strafe' }); r.run(AIM.countdown + 0.1);
    const from = r.live().map((c) => c.pos.clone()), far = from.map(() => 0);
    r.run(8, () => r.live().forEach((c, i) => {
      far[i] = Math.max(far[i], Math.hypot(c.pos.x - from[i].x, c.pos.z - from[i].z));
      expect(blockedAt(r.host.boxes, c.pos.x, c.pos.y, c.pos.z, RADIUS - 0.02, STAND_H)).toBe(false);
    }));
    expect(Math.min(...far)).toBeGreaterThan(0.8);
    const still = rig(); still.run(AIM.countdown + 0.1); const p = still.live().map((c) => c.pos.clone()); still.run(4);
    still.live().forEach((c, i) => expect(c.pos.distanceTo(p[i])).toBeLessThan(0.02));
  });

  it('giáp theo lựa chọn; đổi bài giữa chừng thì làm lại từ đầu', () => {
    const r = rig({ armor: 'off' }); r.run(AIM.countdown + 0.1);
    expect(r.live().every((c) => c.armor === 0 && !c.helmet)).toBe(true);
    r.kill(r.live()[0]);
    r.s.configure({ ...DEFAULT_AIM, armor: 'on' }); expect(r.s.phase).toBe('count'); expect(r.live()).toHaveLength(0);
    r.run(AIM.countdown + 0.1); expect(r.live().every((c) => c.armor === 100 && c.helmet)).toBe(true); expect(r.s.view().items[0]).toEqual(['hạ', '0']);
  });

  it('băng vô hạn thì không vơi, băng thật thì vơi', () => {
    for (const [ammo, left] of [['free', WEAPONS.ak47.mag], ['real', 1]] as const) { const r = rig({ ammo }); r.player.weapon.mag = 1; r.run(0.1); expect(r.player.weapon.mag).toBe(left); }
  });
});

describe('Khởi động: Phản xạ', () => {
  it.each(['near', 'mid', 'far'] as const)('cự ly %s: không bắn thì 30 lượt đều ló ra thấy được rồi để lọt hết', (lane) => {
    const r = rig({ drill: 'reflex', lane }); let shown = 0, was = false;
    for (let i = 0; i < 160 && r.s.phase !== 'done'; i++) r.run(1, () => {
      const c = r.live()[0], see = !!c && lineOfSight(r.host.boxes, r.player.eye(), { x: c.pos.x, y: c.pos.y + headCenterY(c.crouchAmt), z: c.pos.z });
      if (see && !was) shown++; was = see;
    });
    expect(r.s.phase).toBe('done'); expect(shown).toBeGreaterThanOrEqual(AIM.reflex.count);
    expect(Object.fromEntries(r.s.result!.rows)['Để lọt']).toBe(String(AIM.reflex.count)); expect(r.s.result!.score).toBe('0/30 lần trúng');
  });

  it('bắn 0,3 giây sau khi thấy: trúng đủ, phản xạ ra đúng cỡ 300 ms', () => {
    const r = rig({ drill: 'reflex' }); let since = 0;
    for (let i = 0; i < 120 && r.s.phase !== 'done'; i++) r.run(1, () => {
      const c = r.live()[0], y = c && c.pos.y + headCenterY(c.crouchAmt);
      if (!c || !lineOfSight(r.host.boxes, r.player.eye(), { x: c.pos.x, y, z: c.pos.z })) { since = 0; return; }
      since += DT; if (since >= 0.3) { since = 0; r.kill(c, true); }
    });
    const row = Object.fromEntries(r.s.result!.rows);
    expect(r.s.result!.score).toBe('30/30 lần trúng'); expect(parseInt(row['Phản xạ trung bình'])).toBeGreaterThan(260); expect(parseInt(row['Phản xạ trung bình'])).toBeLessThan(420);
  });
});

describe('Khởi động: Ghìm súng', () => {
  it('chấm một loạt sau khi ngừng bắn, loạt ngắn thì bỏ, loạt mới xoá vết cũ', () => {
    const r = rig({ drill: 'spray', wall: '20' }), P = r.player;
    const burst = (n: number, off: number) => { for (let i = 0; i < n; i++) { P.lastShotTime = r.host.time; r.s.shot(); r.s.bullet({ x: BOARD.cx + off, y: BOARD.cy, z: BOARD.z }); r.run(0.1); } r.run(AIM.spray.endAfter + 0.1); };
    expect(r.s.phase).toBe('run');
    const before = r.host.cleared;
    burst(20, 0.1); expect(r.s.view().items.slice(0, 4)).toEqual([['loạt', '1'], ['số viên', '20'], ['trong vòng 50 cm', '100%'], ['lệch', '10 cm']]);
    burst(3, 2); expect(r.s.view().items[0]).toEqual(['loạt', '1']);
    burst(10, 2); expect(r.s.view().items[2][1]).toBe('0%'); expect(r.s.view().items[4]).toEqual(['tốt nhất', '100%']);
    expect(r.host.cleared - before).toBe(3);
  });

  it('chấm dẫn: đứng yên thì ở đúng tâm bảng, đang giật thì kéo xuống dưới; súng ngắm hoặc chọn Ẩn thì không có', () => {
    const r = rig({ drill: 'spray' }); r.run(0.05);
    const eye = r.player.eye(), pitch = Math.atan2(BOARD.cy - eye.y, eye.z - BOARD.z);
    r.player.recoil = 0; r.run(0.05); expect(r.s.guide![0]).toBeCloseTo(0, 5); expect(r.s.guide![1]).toBeCloseTo(pitch, 2);
    r.player.recoil = 12; r.run(0.05); expect(r.s.guide![1]).toBeLessThan(pitch - 0.02);
    for (const o of [{ guide: 'off' }, { gun: 'awp' }] as Partial<AimConfig>[]) { const q = rig({ drill: 'spray', ...o }); q.run(0.1); expect(q.s.guide).toBeNull(); }
  });
});

describe('Thao trường', () => {
  const boxes = rangeBoxes();
  it('chỗ đứng cả ba bài không kẹt vào vật nào', () => {
    for (const p of [stand.clear, ...[10, 20, 30].map(stand.spray), ...Object.values(AIM.reflex.laneMeters).map(stand.reflex)]) expect(blockedAt(boxes, p.x, 0, p.z, RADIUS, STAND_H), JSON.stringify(p)).toBe(false);
  });
  it('đứng ở vạch nào cũng nhìn thẳng tới tâm bảng ghìm súng, không vướng bao cát', () => {
    for (const m of [10, 20, 30]) { const p = stand.spray(m); expect(p.z - BOARD.z).toBe(m); expect(lineOfSight(boxes, { x: p.x, y: 1.62, z: p.z }, { x: BOARD.cx, y: BOARD.cy, z: BOARD.z + 0.05 })).toBe(true); }
  });
  it('vách thấp che kín người ngồi, để lộ đầu người đứng; vách cao che kín người đứng', () => {
    const head = headCenterY(0), crouched = headCenterY(1);
    for (const p of PANELS) { if (p.low) { expect(p.h).toBeGreaterThan(crouched + 0.14); expect(p.h).toBeLessThan(head); } else expect(p.h).toBeGreaterThan(STAND_H + 0.2); }
    expect(SCREENS.x).toBeLessThan(29);
  });
  it('mặc định cầm khẩu có thật', () => expect(WEAPONS[DEFAULT_AIM.gun]).toBeTruthy());
});
