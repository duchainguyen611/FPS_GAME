/**
 * Tính cách bot (người dùng 2026-12-19: "để game không dễ chán" — mục 1).
 * Mỗi bot nhận một tính cách; tính cách đặt khoảng cho 4 chỉ số Traits (bot.ts) và hệ số dùng lựu.
 * Vai trò trong đội (teamBrain: xạ thủ theo aim, mở đường theo aggression, rình theo patience) tự suy ra từ chỉ số,
 * nên mỗi trận đội bot có lối đánh khác nhau. Số liệu ở đây, không rải trong mã.
 */
import type { Traits } from './bot';

export type PersonalityId = 'lieu' | 'xathu' | 'rinh' | 'luu' | 'dongdoi';

export interface Personality {
  id: PersonalityId;
  /** Tên hiện trên bảng điểm. */
  label: string;
  /** Khoảng [min, max] cho từng chỉ số. */
  traits: Record<keyof Traits, [number, number]>;
  /** Nhân xác suất ném lựu (độ khó × hệ số, tối đa 1). */
  utilityMul: number;
}

export const PERSONALITIES: Record<PersonalityId, Personality> = {
  lieu: { id: 'lieu', label: 'Liều mạng', utilityMul: 0.7,
    traits: { aggression: [0.88, 1], patience: [0, 0.2], aim: [0.35, 0.8], teamwork: [0.2, 0.6] } },
  xathu: { id: 'xathu', label: 'Xạ thủ', utilityMul: 0.6,
    traits: { aggression: [0.4, 0.6], patience: [0.6, 0.9], aim: [0.88, 1], teamwork: [0.3, 0.7] } },
  rinh: { id: 'rinh', label: 'Rình rập', utilityMul: 0.8,
    traits: { aggression: [0.4, 0.55], patience: [0.85, 1], aim: [0.4, 0.8], teamwork: [0.1, 0.4] } },
  luu: { id: 'luu', label: 'Chuyên lựu', utilityMul: 1.7,
    traits: { aggression: [0.45, 0.75], patience: [0.4, 0.7], aim: [0.2, 0.6], teamwork: [0.6, 0.9] } },
  dongdoi: { id: 'dongdoi', label: 'Đồng đội', utilityMul: 1.0,
    traits: { aggression: [0.5, 0.8], patience: [0.3, 0.6], aim: [0.4, 0.7], teamwork: [0.9, 1] } },
};

const IDS = Object.keys(PERSONALITIES) as PersonalityId[];

/** Bộ chia tính cách cho một đội: xáo cả 5 rồi chia lần lượt, hết thì xáo lại — 5 bot đầu luôn khác nhau. */
export class PersonalityDeck {
  private deck: PersonalityId[] = [];
  constructor(private rand: () => number = Math.random) {}
  next(): Personality {
    if (!this.deck.length) {
      this.deck = [...IDS];
      for (let i = this.deck.length - 1; i > 0; i--) {
        const j = Math.floor(this.rand() * (i + 1));
        [this.deck[i], this.deck[j]] = [this.deck[j], this.deck[i]];
      }
    }
    return PERSONALITIES[this.deck.pop()!];
  }
}

/** Rút chỉ số trong khoảng của tính cách; aggression không thấp hơn sàn chung (COURAGE.aggressionMin). */
export function rollTraits(p: Personality, aggressionFloor: number, rand: () => number = Math.random): Traits {
  const r = ([a, b]: [number, number]) => a + rand() * (b - a);
  return {
    aggression: Math.max(aggressionFloor, r(p.traits.aggression)),
    patience: r(p.traits.patience),
    aim: r(p.traits.aim),
    teamwork: r(p.traits.teamwork),
  };
}
