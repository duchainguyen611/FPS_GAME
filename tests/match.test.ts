import { describe, expect, it } from 'vitest';
import { Match, RULES } from '../src/game/match';

const run = (m: Match, seconds: number, alive = { blue: 5, orange: 5 }) => {
  const ev: string[] = [];
  for (let t = 0; t < seconds; t += 0.1) ev.push(...m.tick(0.1, alive));
  return ev;
};

describe('luật trận', () => {
  it('hết thời gian mua đồ thì vào vòng', () => {
    const m = new Match('attack');
    expect(RULES.freezeTime).toBe(15);
    expect(run(m, RULES.freezeTime + 0.2)).toContain('live');
    expect(m.phase).toBe('live');
  });
  it('phe Tấn công bị hạ hết trước khi đặt bom → Phòng thủ thắng', () => {
    const m = new Match('attack');
    run(m, RULES.freezeTime + 0.2);
    m.tick(0.1, { blue: 0, orange: 3 });
    expect(m.lastRound).toMatchObject({ winner: 'orange', reason: 'elimination', winnerSide: 'defend' });
  });
  it('hết giờ mà bom chưa đặt → Phòng thủ thắng', () => {
    const m = new Match('defend');
    run(m, RULES.freezeTime + RULES.roundTime + 0.5);
    expect(m.lastRound).toMatchObject({ winner: 'blue', reason: 'time' });
  });
  it('đổi phe sau vòng 6 và thắng ở 7 vòng; chuỗi thua về 0 khi đổi phe', () => {
    const m = new Match('attack');
    let switched = false;
    for (let r = 0; r < 13 && !m.matchWinner; r++) {
      run(m, RULES.freezeTime + 0.2);
      m.tick(0.1, { blue: 5, orange: 0 });  // Xanh luôn thắng
      const ev = run(m, RULES.endTime + 0.2);
      if (ev.includes('sidesSwitched')) {
        switched = true;
        expect(m.round).toBe(7);
        expect(m.sideOf.blue).toBe('defend');
        expect(m.lossStreak).toEqual({ blue: 0, orange: 0 });
        expect(m.pistolRound).toBe(true);
      }
    }
    expect(switched).toBe(true);
    expect(m.score.blue).toBe(7);
    expect(m.matchWinner).toBe('blue');
    expect(m.phase).toBe('over');
  });
});

describe('đặt bom / gỡ bom', () => {
  const live = () => { const m = new Match('attack'); run(m, RULES.freezeTime + 0.2); return m; };

  it('bom nổ sau 40 giây → Tấn công thắng, kể cả khi hết giờ vòng', () => {
    const m = live();
    run(m, RULES.roundTime - 10);
    expect(m.plant()).toBe(true);
    expect(m.bombTimeLeft).toBe(RULES.bombTime);
    run(m, 20); // đồng hồ vòng đã hết nhưng bom vẫn chạy
    expect(m.phase).toBe('live');
    run(m, RULES.bombTime - 20 + 0.3);
    expect(m.lastRound).toMatchObject({ winner: 'blue', reason: 'bomb', bombPlanted: true });
  });
  it('phe Tấn công chết hết sau khi đặt bom thì vòng chưa kết thúc', () => {
    const m = live();
    m.plant();
    run(m, 2, { blue: 0, orange: 4 });
    expect(m.phase).toBe('live');
  });
  it('gỡ bom → Phòng thủ thắng', () => {
    const m = live();
    m.plant();
    const ev: string[] = [];
    expect(m.defuse(ev)).toBe(true);
    expect(ev).toContain('roundEnd');
    expect(m.lastRound).toMatchObject({ winner: 'orange', reason: 'defuse' });
  });
  it('hạ hết Phòng thủ sau khi đặt bom → Tấn công thắng', () => {
    const m = live();
    m.plant();
    m.tick(0.1, { blue: 2, orange: 0 });
    expect(m.lastRound).toMatchObject({ winner: 'blue', reason: 'elimination' });
  });
  it('không gỡ được khi chưa đặt, không đặt được lúc mua đồ', () => {
    const m = new Match('attack');
    expect(m.plant()).toBe(false);
    run(m, RULES.freezeTime + 0.2);
    expect(m.defuse()).toBe(false);
  });
  it('chuỗi thua tăng dần, thắng thì về 0', () => {
    const m = live();
    m.tick(0.1, { blue: 0, orange: 5 });
    expect(m.lossStreak.blue).toBe(1);
    run(m, RULES.endTime + RULES.freezeTime + 0.4);
    m.tick(0.1, { blue: 0, orange: 5 });
    expect(m.lossStreak.blue).toBe(2);
    run(m, RULES.endTime + RULES.freezeTime + 0.4);
    m.tick(0.1, { blue: 5, orange: 0 });
    expect(m.lossStreak).toEqual({ blue: 0, orange: 1 });
  });
});
