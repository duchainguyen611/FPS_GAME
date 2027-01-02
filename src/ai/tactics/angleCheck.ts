import { lineOfSight, type AABB, type Vec3 } from '../../world/collision';
import { ANGLES } from '../config';
import type { DangerCorner, TacticalMap } from '../world/tacticalMap';

const DEG = Math.PI / 180;
const wrap = (a: number) => { a = (a + Math.PI) % (Math.PI * 2); if (a < 0) a += Math.PI * 2; return a - Math.PI; };
/** yaw = 0 nhìn về −Z (giống camera). */
const yawOf = (dx: number, dz: number) => Math.atan2(-dx, -dz);

/**
 * Bảng góc chung của đội (§7.2): góc nào đã được nhìn thấy trống lúc nào, góc nào đang có
 * đồng đội ngắm (để chia nhau góc, không ai nhìn trùng).
 */
export class TeamAngles {
  clearedAt = new Map<number, number>();
  claims = new Map<number, { by: number; until: number }>();
  /** Chỗ địch hay nấp / hay bắn chết người (học được): góc gần đó nguy hiểm hơn. */
  private hot: { x: number; z: number }[] = [];
  private hotCache = new Map<number, number>();

  reset(hot: { x: number; z: number }[] = this.hot) {
    this.clearedAt.clear();
    this.claims.clear();
    this.hot = hot.slice(-24);
    this.hotCache.clear();
  }

  /** Hệ số nguy hiểm học được của một góc (1 = chưa biết gì). */
  private boost(c: DangerCorner): number {
    let b = this.hotCache.get(c.id);
    if (b === undefined) {
      let n = 0;
      for (const h of this.hot) if (Math.hypot(h.x - c.x, h.z - c.z) < 4) n++;
      b = Math.min(2.5, 1 + n * 0.5);
      this.hotCache.set(c.id, b);
    }
    return b;
  }

  /** Đã nhìn thấy góc trống. */
  clear(id: number, t: number) { this.clearedAt.set(id, t); this.claims.delete(id); }

  claimedByOther(id: number, me: number, t: number) {
    const c = this.claims.get(id);
    return !!c && c.by !== me && c.until > t;
  }

  claim(id: number, me: number, t: number, dur = 1.5) { this.claims.set(id, { by: me, until: t + dur }); }

  /**
   * Xác suất địch đang nấp ở góc: độ phổ biến × địch kịp tới chưa (theo thời gian vòng)
   * × mức hồi lại kể từ lần cuối thấy trống.
   */
  prob(c: DangerCorner, t: number, elapsed: number, enemySide: 'attack' | 'defend'): number {
    const eta = c.eta[enemySide];
    const reach = elapsed + 2 >= eta ? 1 : elapsed + 8 >= eta ? 0.3 : 0.03;
    const last = this.clearedAt.get(c.id);
    const regrow = last === undefined ? 1 : Math.min(1, Math.max(0, (t - last) * ANGLES.regrow));
    return Math.min(1, (c.popularity * this.boost(c) / 2) * reach * regrow);
  }
}

export interface AngleCtx {
  t: number;
  elapsed: number;
  me: number;
  eye: Vec3;
  /** Đất dưới chân (để tính độ cao đầu ở góc). */
  groundY: number;
  /** Hướng đang nhìn và hướng đang đi. */
  yaw: number;
  moveYaw: number;
  enemySide: 'attack' | 'defend';
  /** Có phải người đi cuối nhóm (thỉnh thoảng ngoái lại sau lưng). */
  rearmost: boolean;
}

export interface AngleAim { x: number; y: number; z: number; slice: boolean }

/** Kiểm tra góc của một bot khi di chuyển: lần lượt từng góc nguy hiểm nhất chưa kiểm tra. */
export class AngleChecker {
  focus: DangerCorner | null = null;
  private focusSince = 0;
  private clearAcc = 0;
  private lastT = 0;
  private rearUntil = 0;
  private nextRear = -1;
  /** Lúc thôi ngắm góc gần nhất (để nghỉ một nhịp, không soi liên tiếp hai bên). */
  private freeAt = -10;

  reset(t: number) {
    this.focus = null;
    this.clearAcc = 0;
    this.lastT = t;
    this.rearUntil = 0;
    this.freeAt = -10;
    this.nextRear = -1;
  }

  /** Chọn điểm cần ngắm (hoặc null: nhìn theo hướng đi). Gọi mỗi nhịp suy nghĩ (10 Hz). */
  update(tm: TacticalMap, team: TeamAngles, boxes: AABB[], ctx: AngleCtx): AngleAim | null {
    const { t, eye } = ctx;
    const dt = Math.min(0.25, Math.max(0, t - this.lastT));
    this.lastT = t;

    // Ngoái lại sau lưng (người đi cuối). Hẹn giờ từ nhịp đầu của vòng: trước đây tính từ giây 0 của cả trận nên vòng nào cũng ngoái ngay lúc xuất phát
    if (this.nextRear < 0) this.nextRear = t + ANGLES.rearCheckEvery[0];
    if (ctx.rearmost && t >= this.nextRear) {
      this.rearUntil = t + 0.7;
      const [a, b] = ANGLES.rearCheckEvery;
      this.nextRear = t + a + Math.random() * (b - a);
    }
    if (t < this.rearUntil) {
      const back = ctx.moveYaw + Math.PI;
      return { x: eye.x - Math.sin(back) * 10, y: eye.y, z: eye.z - Math.cos(back) * 10, slice: false };
    }

    const near = tm.near(eye.x, eye.z, ANGLES.range);
    // Góc nằm giữa tầm nhìn và không bị che → coi như đã thấy trống (tối đa vài tia mỗi nhịp)
    let rays = 0;
    for (const c of near) {
      if (rays >= 6) break;
      if (c === this.focus) continue;
      const off = Math.abs(wrap(yawOf(c.x - eye.x, c.z - eye.z) - ctx.yaw));
      if (off > 25 * DEG) continue;
      const last = team.clearedAt.get(c.id);
      if (last !== undefined && t - last < 2) continue;
      rays++;
      if (lineOfSight(boxes, eye, { x: c.x, y: ctx.groundY + c.headY, z: c.z })) team.clear(c.id, t);
    }

    // Góc đang ngắm: đủ lâu trong tâm và nhìn thấy → đã kiểm tra
    if (this.focus) {
      const c = this.focus;
      const head = { x: c.x, y: ctx.groundY + c.headY, z: c.z };
      const off = Math.abs(wrap(yawOf(c.x - eye.x, c.z - eye.z) - ctx.yaw));
      const moveOff = Math.abs(wrap(yawOf(c.x - eye.x, c.z - eye.z) - ctx.moveYaw));
      const dist = Math.hypot(c.x - eye.x, c.z - eye.z);
      const visible = lineOfSight(boxes, eye, head);
      if (visible && off < ANGLES.clearDeg * DEG) this.clearAcc += dt;
      if (this.clearAcc >= ANGLES.clearTime) { team.clear(c.id, t); this.focus = null; }
      else if (dist > ANGLES.range || moveOff > ANGLES.maxOffDeg * DEG || t - this.focusSince > ANGLES.dwell * 2.5) this.focus = null;
      else if (!visible && t - this.focusSince > ANGLES.dwell) this.focus = null;
      if (!this.focus) this.freeAt = t;
    }

    if (!this.focus) {
      // Góc nguy hiểm nhất chưa kiểm tra, không ai trong đội đang ngắm, nằm phía trước
      const cands: { c: DangerCorner; p: number }[] = [];
      for (const c of near) {
        const dist = Math.hypot(c.x - eye.x, c.z - eye.z);
        if (dist < 2) continue;
        if (team.claimedByOther(c.id, ctx.me, t)) continue;
        const moveOff = Math.abs(wrap(yawOf(c.x - eye.x, c.z - eye.z) - ctx.moveYaw));
        if (moveOff > ANGLES.maxOffDeg * DEG) continue;
        // Vừa soi xong: chỉ soi tiếp góc nằm gần hướng đang nhìn, không quật sang phía kia
        const turn = Math.abs(wrap(yawOf(c.x - eye.x, c.z - eye.z) - ctx.yaw)) / DEG;
        if (t - this.freeAt < ANGLES.rest && turn > ANGLES.restFreeDeg) continue;
        const p = team.prob(c, t, ctx.elapsed, ctx.enemySide);
        if (p < ANGLES.minProb * (1 + turn / ANGLES.turnCost)) continue;
        // Gần hơn thì nguy hiểm hơn một chút
        cands.push({ c, p: p * (1.2 - dist / (ANGLES.range * 2)) });
      }
      cands.sort((a, b) => b.p - a.p);
      for (let i = 0; i < Math.min(4, cands.length); i++) {
        const c = cands[i].c;
        if (!lineOfSight(boxes, eye, { x: c.x, y: ctx.groundY + c.headY, z: c.z })) continue;
        this.focus = c;
        this.focusSince = t;
        this.clearAcc = 0;
        break;
      }
    }
    if (!this.focus) return null;
    const c = this.focus;
    team.claim(c.id, ctx.me, t);
    const dist = Math.hypot(c.x - eye.x, c.z - eye.z);
    const slice = dist < ANGLES.sliceDist && team.prob(c, t, ctx.elapsed, ctx.enemySide) >= ANGLES.sliceMinProb;
    return { x: c.x, y: ctx.groundY + c.headY, z: c.z, slice };
  }
}
