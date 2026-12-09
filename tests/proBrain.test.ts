import { describe, expect, it } from 'vitest';
import { Vector3 } from 'three';
import { PRO } from '../src/ai/pro/config';
import { ProBot } from '../src/ai/pro/proBot';
import { ProTeamBrain } from '../src/ai/pro/proTeamBrain';
import { antiReadPenalty, guideWinProb, proDuelBonus, saveVerdict, type GuideWinInput } from '../src/ai/pro/rules';
import { Bot } from '../src/ai/bot';
import { TeamBrain } from '../src/ai/teamBrain';
import type { BotWorld } from '../src/ai/types';
import { Character, newWeapon } from '../src/game/character';
import { prepareMap } from '../src/world/mapAuto';

// Não bot "pro" theo cẩm nang (src/ai/pro): D2 xác suất thắng, F2 save, N3 chống bị đọc vị, D1 bổ sung,
// T-BOM-06 chuyền bom. Não cũ không đổi: TeamBrain thường vẫn tạo Bot thường.

/** Tình huống gốc: 5 đấu 5, ngang súng, chưa đặt bom, còn nhiều giờ. */
const even = (o: Partial<GuideWinInput> = {}): GuideWinInput => ({
  side: 'attack', my: 5, enemy: 5, timeLeft: 90, planted: false, bombTimeLeft: 0, defuseNeed: 10, defKit: true,
  myGun: 2700, enemyGun: 2700, utilEdge: 0, infoEdge: 0, ...o,
});

describe('D2 — xác suất thắng vòng theo bảng cẩm nang', () => {
  it('ngang nhau: 50 %', () => {
    expect(guideWinProb(even())).toBeCloseTo(PRO.winProb.base);
  });
  it('mỗi người hơn / kém ±15 %', () => {
    expect(guideWinProb(even({ my: 5, enemy: 4 }))).toBeCloseTo(PRO.winProb.base + PRO.winProb.perMan);
    expect(guideWinProb(even({ my: 3, enemy: 5 }))).toBeCloseTo(PRO.winProb.base - 2 * PRO.winProb.perMan);
  });
  it('kinh tế hơn hẳn (full buy vs eco) cộng điểm', () => {
    expect(guideWinProb(even({ myGun: 2700, enemyGun: 200 }))).toBeCloseTo(PRO.winProb.base + PRO.winProb.econBonus);
  });
  it('bom đã đặt có lợi cho Công, Thủ không kit và bom < 15 giây thì Công thêm 20 %', () => {
    const atk = guideWinProb(even({ planted: true, bombTimeLeft: 30 }));
    const def = guideWinProb(even({ side: 'defend', planted: true, bombTimeLeft: 30, defuseNeed: 8 }));
    expect(atk).toBeGreaterThan(0.5);
    expect(def).toBeLessThan(0.5);
    const noKit = guideWinProb(even({ planted: true, bombTimeLeft: 12, defKit: false }));
    const kit = guideWinProb(even({ planted: true, bombTimeLeft: 12, defKit: true }));
    expect(noKit - kit).toBeCloseTo(PRO.winProb.noKitBonus);
  });
  it('B1: Công hết giờ vào đặt bom, Thủ không kịp gỡ → gần 0', () => {
    expect(guideWinProb(even({ timeLeft: 5 }))).toBeLessThan(0.05);
    expect(guideWinProb(even({ side: 'defend', planted: true, bombTimeLeft: 6, defuseNeed: 10, my: 5, enemy: 1 }))).toBeLessThan(0.05);
  });
  it('hết người: 0 hoặc 1', () => {
    expect(guideWinProb(even({ my: 0 }))).toBe(0);
    expect(guideWinProb(even({ enemy: 0 }))).toBe(1);
  });
});

describe('F2 — khi nào save', () => {
  it('P < 20 % và có súng đáng giữ → save', () => {
    expect(saveVerdict(0.1, true, false, 'play')).toBe('save');
  });
  it('không có súng đáng giữ → chơi tiếp', () => {
    expect(saveVerdict(0.1, false, false, 'play')).toBe('play');
  });
  it('P ≥ 30 % hoặc vòng quyết định → không bao giờ save (F-SAVE-02, L6)', () => {
    expect(saveVerdict(0.35, true, false, 'save')).toBe('play');
    expect(saveVerdict(0.05, true, true, 'play')).toBe('play');
  });
  it('khoảng 20–30 %: giữ nguyên quyết định đang có', () => {
    expect(saveVerdict(0.25, true, false, 'save')).toBe('save');
    expect(saveVerdict(0.25, true, false, 'play')).toBe('play');
  });
});

describe('N3 — chống bị đọc vị', () => {
  it('lối đã dùng 2 vòng liền bị trừ nặng, vừa dùng 1 vòng trừ nhẹ, lối khác không trừ', () => {
    expect(antiReadPenalty('A-fast', ['B-default', 'A-fast', 'A-fast'])).toBe(-PRO.antiRead.repeatPenalty);
    expect(antiReadPenalty('A-fast', ['A-fast', 'B-default', 'A-fast'])).toBe(-PRO.antiRead.lastPenalty);
    expect(antiReadPenalty('B-default', ['A-fast', 'A-fast'])).toBe(0);
  });
});

describe('D1 bổ sung của não pro', () => {
  const base = { advantage: 0, hp: 100, matesAlive: 4, mustFight: false, winProb: 0.5 };
  it('L-ADV-01: hơn từ 2 người thì không liều', () => {
    expect(proDuelBonus({ ...base, advantage: 2 })).toBe(PRO.duel.aheadPenalty);
    expect(proDuelBonus({ ...base, advantage: 2, mustFight: true })).toBe(0);
  });
  it('F-SURV-04: máu thấp còn đồng đội thì để đồng đội peek trước; còn một mình thì không trừ', () => {
    expect(proDuelBonus({ ...base, hp: 30 })).toBe(PRO.duel.lowHpPenalty);
    expect(proDuelBonus({ ...base, hp: 30, matesAlive: 0 })).toBe(0);
  });
  it('Q-WIN-05: đang thua người, P thấp → cộng điểm liều', () => {
    expect(proDuelBonus({ ...base, advantage: -2, winProb: 0.2 })).toBe(PRO.duel.desperateBonus);
  });
});

const { map, nav } = prepareMap('hue');
function world(chars: Character[], extra: Partial<BotWorld> = {}): BotWorld {
  return {
    time: 30, boxes: map.boxes, nav, map, chars, sounds: [], phase: 'live', roundElapsed: 20, timeLeft: 90, bombTimeLeft: 0,
    bomb: { state: 'carried', carrier: null, pos: new Vector3(), site: null, defuser: null },
    items: [], tryFire() {}, startReload() {}, switchWeapon() {}, startAction: () => false, cancelAction() {}, pickupItem: () => false,
    throwFor() {}, flashesInAir: () => [], smokeBlocks: () => false, inFire: () => false, inBombsite: () => null,
    ...extra,
  };
}

describe('Chọn não', () => {
  it('não cũ tạo Bot thường, não pro tạo ProBot', () => {
    const c = new Character('X', 'blue', false);
    expect(new TeamBrain('blue', map).createBot(c, 'normal')).not.toBeInstanceOf(ProBot);
    expect(new TeamBrain('blue', map).createBot(c, 'normal')).toBeInstanceOf(Bot);
    expect(new ProTeamBrain('blue', map).createBot(c, 'normal')).toBeInstanceOf(ProBot);
    expect(new ProTeamBrain('blue', map).kind).toBe('pro');
  });
});

describe('T-BOM-06 — người cầm bom sắp chết chuyền bom cho đồng đội', () => {
  it('máu thấp, đang thấy địch, đồng đội ở gần → ném bom về phía đồng đội', () => {
    const brain = new ProTeamBrain('blue', map);
    const me = new Character('Mang bom', 'blue', false);
    const mate = new Character('Đồng đội', 'blue', false);
    const foe = new Character('Địch', 'orange', false);
    me.pos.set(0, 0, 0); mate.pos.set(8, 0, 0); foe.pos.set(0, 0, -15);
    me.slots.bomb = newWeapon('bom');
    me.health = 20;
    const chars = [me, mate, foe];
    const bot = brain.createBot(me, 'normal') as ProBot;
    brain.newRound('attack', [bot], null);
    let dropped: number | null = null;
    const w = world(chars, { dropBomb: (_c, yaw) => { dropped = yaw; return true; } });
    // Đang đấu súng với địch vừa thấy
    bot.target = foe;
    (bot as unknown as { targetSeenAt: number }).targetSeenAt = w.time;
    (bot as unknown as { proStep(w: BotWorld): void }).proStep(w);
    expect(dropped).not.toBeNull();
    // Hướng ném về phía đồng đội (+x): yaw = atan2(-dx, -dz) = -π/2
    expect(dropped!).toBeCloseTo(-Math.PI / 2, 3);
  });
});
