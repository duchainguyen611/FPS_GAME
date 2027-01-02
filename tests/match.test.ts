import { describe, expect, it } from 'vitest';
import { Match, RULES } from '../src/game/match';

const run = (m: Match, seconds: number, alive = { blue: 5, orange: 5 }) => {
  const ev: string[] = [];
  for (let t = 0; t < seconds; t += 0.1) ev.push(...m.tick(0.1, alive));
  return ev;
};

/** Chơi 1 vòng: vào vòng rồi đội winner hạ hết đối thủ. */
const playRound = (m: Match, winner: 'blue' | 'orange') => {
  run(m, RULES.freezeTime + 0.2);
  m.tick(0.1, winner === 'blue' ? { blue: 5, orange: 0 } : { blue: 0, orange: 5 });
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
  it('đội kia không có ai (chủ phòng bỏ hết bot để xem map): vòng không tính giờ, không tự hết', () => {
    const m = new Match('attack'), me = { blue: 1, orange: 0 };
    m.noteEmptyTeam([{ team: 'blue' }]);
    expect(run(m, RULES.freezeTime + 0.2, me)).toContain('live');
    const left = m.timeLeft;
    expect(run(m, RULES.roundTime * 3, me)).toEqual([]);
    expect(m).toMatchObject({ phase: 'live', timeLeft: left, untimed: true, score: { blue: 0, orange: 0 } });
    // Vẫn thử được lõi: đặt xong thì nổ đúng giờ rồi sang vòng mới có tính giờ mua đồ
    m.plant();
    expect(run(m, RULES.bombTime + RULES.endTime + 0.5, me)).toEqual(['roundEnd', 'nextRound']);
    expect(m.lastRound).toMatchObject({ winner: 'blue', reason: 'bomb' });
    expect(run(m, RULES.freezeTime + 0.2, me)).toContain('live');
    // Tự chết thì vòng hết để được sống lại
    expect(m.tick(0.1, { blue: 0, orange: 0 })).toContain('roundEnd');
  });
  it('đủ hai đội, hoặc chế độ khác, thì không có đội trống', () => {
    const m = new Match('attack'), tdm = new Match('attack', false, true, true);
    m.noteEmptyTeam([{ team: 'blue' }, { team: 'orange' }]);
    tdm.noteEmptyTeam([{ team: 'blue' }]);
    expect([m.emptyTeam, tdm.emptyTeam]).toEqual([null, null]);
  });
  it('đổi phe sau vòng 12 và thắng ở 13 vòng; chuỗi thua về 0 khi đổi phe', () => {
    const m = new Match('attack');
    let switched = false;
    for (let r = 0; r < 30 && !m.matchWinner; r++) {
      playRound(m, 'blue');
      const ev = run(m, RULES.endTime + 0.2);
      if (ev.includes('sidesSwitched')) {
        switched = true;
        expect(m.round).toBe(13);
        expect(m.sideOf.blue).toBe('defend');
        expect(m.lossStreak).toEqual({ blue: 0, orange: 0 });
        expect(m.pistolRound).toBe(true);
      }
    }
    expect(switched).toBe(true);
    expect(m.score.blue).toBe(13);
    expect(m.matchWinner).toBe('blue');
    expect(m.phase).toBe('over');
  });

  it('13–11 thắng ngay; 13–12 chưa thắng', () => {
    expect(Match.wins(13, 11)).toBe(true);
    expect(Match.wins(13, 12)).toBe(false);
    expect(Match.wins(14, 12)).toBe(true);
    expect(Match.wins(14, 13)).toBe(false);
    expect(Match.wins(16, 14)).toBe(true);
  });

  it('hòa 12–12 → hiệp phụ, đổi phe sau mỗi vòng, hơn 2 vòng mới thắng', () => {
    const m = new Match('attack');
    // 24 vòng hòa 12–12 (hai đội thắng xen kẽ)
    const events: string[] = [];
    for (let r = 0; r < 24; r++) {
      playRound(m, r % 2 ? 'blue' : 'orange');
      events.push(...run(m, RULES.endTime + 0.2));
    }
    expect(m.score).toEqual({ blue: 12, orange: 12 });
    expect(m.matchWinner).toBeNull();
    expect(events).toContain('overtime');
    expect(m.round).toBe(25);
    expect(m.overtime).toBe(true);
    expect(m.pistolRound).toBe(false);
    const side25 = m.sideOf.blue;
    // Hiệp phụ: 13–12, 13–13, 14–13 (chưa ai hơn 2) — phe đổi sau mỗi vòng
    let side = side25;
    for (const w of ['blue', 'orange', 'blue'] as const) {
      playRound(m, w);
      expect(m.matchWinner).toBeNull();
      events.push(...run(m, RULES.endTime + 0.2));
      expect(m.sideOf.blue).not.toBe(side);
      side = m.sideOf.blue;
    }
    expect(m.round).toBe(28);
    playRound(m, 'blue'); // 15–13
    expect(m.matchWinner).toBe('blue');
    expect(m.isMatchPoint('orange')).toBe(false);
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
  it('bậc tiền thua: thua +1 (tối đa 5), thắng chỉ −1 như CS:GO', () => {
    const m = live();
    const next = (blueWins: boolean) => {
      m.tick(0.1, blueWins ? { blue: 5, orange: 0 } : { blue: 0, orange: 5 });
      run(m, RULES.endTime + RULES.freezeTime + 0.4);
    };
    next(false);
    expect(m.lossStreak.blue).toBe(2);   // thua vòng súng lục: nhảy thẳng lên bậc 2 ($1.900)
    next(false);
    expect(m.lossStreak.blue).toBe(3);
    next(true);
    expect(m.lossStreak).toEqual({ blue: 2, orange: 1 });
    for (let i = 0; i < 6; i++) next(false);
    expect(m.lossStreak.blue).toBe(5);
    next(true);
    expect(m.lossStreak.blue).toBe(4); // thua tiếp vẫn nhận lại $3400
  });

  it('báo trước vòng cuối trước khi đổi phe: đúng vòng 12 và mỗi vòng hiệp phụ, đổi phe ngay sau vòng đó', () => {
    const m = new Match('attack');
    const flagged: number[] = [];
    for (let r = 1; r <= RULES.halfRounds; r++) {
      if (m.lastRoundBeforeSwitch) flagged.push(m.round);
      const before = m.sideOf.blue;
      playRound(m, r % 2 ? 'blue' : 'orange');
      run(m, RULES.endTime + 0.2);
      expect(m.sideOf.blue !== before).toBe(m.round - 1 === RULES.halfRounds);
    }
    expect(flagged).toEqual([RULES.halfRounds]);
    // Hòa 12–12 → hiệp phụ: vòng 24 chưa đổi phe, từ vòng 25 vòng nào cũng đổi
    for (let r = 1; r <= RULES.halfRounds; r++) {
      expect(m.lastRoundBeforeSwitch).toBe(false);
      playRound(m, r % 2 ? 'orange' : 'blue');
      run(m, RULES.endTime + 0.2);
    }
    expect(m.overtime).toBe(true);
    expect(m.lastRoundBeforeSwitch).toBe(true);
  });
});
