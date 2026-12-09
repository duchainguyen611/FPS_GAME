import type { Vector3 } from 'three';
import { yawTo } from '../../core/math';
import type { Character } from '../../game/character';
import type { GrenadeId } from '../../game/weapons';
import { Bot } from '../bot';
import { duelVerdict, type DuelVerdict } from '../tactics/duelScore';
import type { BotWorld } from '../types';
import { PRO } from './config';
import { proDuelBonus } from './rules';

/** Những gì ProBot cần từ não đội pro (khai báo riêng để không vòng import). */
interface ProTeamView {
  /** P(thắng) của đội theo D2 (cập nhật 2 lần/giây). */
  winProb: number;
  /** Pha trình diễn Q8 đã dùng trong hiệp này chưa. */
  showboatUsed: boolean;
}

/**
 * Bot cá nhân của não pro: giữ toàn bộ kỹ năng của bot cũ (nhìn, nghe, ngắm, đi, ném lựu), thay đổi phần quyết định
 * theo cẩm nang:
 * - D1 có thêm điểm theo tình thế đội (L-ADV-01 hơn người thì không liều, F-SURV-04, Q-WIN-05).
 * - G-UTIL-01: không chết khi còn nguyên lựu sát thương.
 * - T-BOM-06: người cầm bom sắp chết ném bom về phía đồng đội.
 * - Q8: pha trình diễn dao hiếm, chỉ khi vòng đã chắc thắng.
 */
export class ProBot extends Bot {
  private nextPro = 0;
  /** Đã xả lựu (G-UTIL-01) / đã chuyền bom (T-BOM-06) trong mạng này. */
  private dumped = false;
  private passed = false;

  private get team(): ProTeamView { return this.brain as unknown as ProTeamView; }

  override newRound() {
    super.newRound();
    this.nextPro = 0;
    this.dumped = false;
    this.passed = false;
  }

  protected override duelCheck(w: BotWorld, p: Vector3, e: Character | null): { verdict: DuelVerdict; star: boolean; score: number } {
    const r = super.duelCheck(w, p, e);
    const extra = proDuelBonus({
      advantage: this.brain.advantage,
      hp: this.c.health,
      matesAlive: this.matesAlive(w),
      mustFight: this.committed(w),
      winProb: this.team.winProb,
    });
    if (!extra) return r;
    const score = r.score + extra;
    const verdict = duelVerdict(score);
    return { score, verdict, star: r.star && verdict === 'fight' };
  }

  override update(w: BotWorld, dt: number) {
    super.update(w, dt);
    if (!this.c.alive || w.phase !== 'live' || w.time < this.nextPro) return;
    this.nextPro = w.time + PRO.thinkEvery;
    this.proStep(w);
  }

  /** Các quyết định thêm khi đang đấu súng (chạy PRO.thinkEvery giây một lần). */
  private proStep(w: BotWorld) {
    const e = this.target;
    if (!e || !e.alive || w.time - this.targetSeenAt > PRO.utilDump.seenWithin) return;
    this.passBomb(w);
    this.dumpUtility(w, e);
    this.showboat(w, e);
  }

  /** G-UTIL-01: máu thấp đang đấu súng → ném lựu nổ / lửa vào địch trước khi chết. */
  private dumpUtility(w: BotWorld, e: Character) {
    const c = this.c, k = PRO.utilDump;
    if (this.dumped || c.health >= k.hp || c.action || this.busyThrowing) return;
    const d = e.pos.distanceTo(c.pos);
    if (d < k.minDist || d > k.maxDist) return;
    const type = (['luuNo', 'luuChay'] as GrenadeId[]).find((g) => this.hasNade(g));
    if (!type) return;
    if (this.queueThrow(type, e.pos, w.time + 1.5, type === 'luuNo' ? 'Nade out, finish him!' : 'Molly on him!', true)) this.dumped = true;
  }

  /** T-BOM-06: mang bom, máu thấp, đang bị bắn → ném bom về đồng đội gần nhất (không để bom chết theo mình). */
  private passBomb(w: BotWorld) {
    const c = this.c, k = PRO.bombPass;
    if (this.passed || !this.isCarrier || c.health >= k.hp || c.action || !w.dropBomb) return;
    let mate: Character | null = null, best = Infinity;
    for (const m of w.chars) {
      if (m === c || !m.alive || m.team !== c.team) continue;
      const d = m.pos.distanceTo(c.pos);
      if (d >= k.mateMinDist && d <= k.mateMaxDist && d < best) { best = d; mate = m; }
    }
    if (!mate) return;
    if (w.dropBomb(c, yawTo(mate.pos.x - c.pos.x, mate.pos.z - c.pos.z))) {
      this.passed = true;
      this.brain.say(c, `Bomb to you, ${mate.name}!`);
    }
  }

  /** Q8: dao kết liễu — rating ≥ 0,8, 1 lần mỗi hiệp, địch còn 1 người yếu máu sát bên, đội hơn hẳn. */
  private showboat(w: BotWorld, e: Character) {
    const c = this.c, k = PRO.showboat;
    if (!this.star || this.star.rating < k.minRating || this.team.showboatUsed || c.current === 'knife' || c.action) return;
    if (c.health < k.minHp || this.brain.advantage < k.minAdvantage) return;
    let enemies = 0;
    for (const ch of w.chars) if (ch.alive && ch.team !== c.team) enemies++;
    if (enemies !== 1 || e.pos.distanceTo(c.pos) > k.maxDist) return;
    // Máu địch chỉ biết qua sát thương chính mình gây (C-FAIR-02)
    if ((e.damageThisRound.get(c.id) ?? 0) < k.enemyDmg) return;
    this.team.showboatUsed = true;
    w.switchWeapon(c, 'knife');
    this.brain.say(c, 'Knife time!');
  }
}
