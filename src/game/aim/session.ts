/**
 * Khởi động, phần chạy trong trận: dựng bia, cho bia đi, ló ra rút vào, đếm phát bắn, chấm loạt đạn, hết lượt thì ra kết quả.
 * Chỉ nói chuyện với game qua {@link AimHost}, nên chạy thử được ngoài trình duyệt (tests/unit/aim).
 */
import type { Character } from '../character';
import { headCenterY, RADIUS, STAND_H } from '../character';
import { blockedAt, lineOfSight, supportBelow, type AABB } from '../../world/collision';
import { AR, BOARD, PANELS, SCREENS, stand, type Screen } from '../../world/aimRange/layout';
import { patternAt, shotDefinition, type WeaponId } from '../weapons';
import { AIM, AIM_DRILLS, canSpray, type AimConfig } from './config';
import { bestText, guideAngles, pickSpot, recordLow, ringAt, scoreSpray, scoreText, seconds, Tally, type Spot } from './rules';
import { keepBest, recordKey } from './store';

/** Những gì bài tập cần ở game. */
export interface AimHost {
  readonly time: number;
  readonly boxes: AABB[];
  readonly player: Character;
  /** Thêm một bia (nhân vật phe kia) vào trận. */
  addTarget(name: string): Character;
  /** Đặt người chơi vào chỗ đứng của bài, đầy đạn, cầm `gun`. */
  placePlayer(at: { x: number; z: number; yaw: number }, gun: WeaponId): void;
  /** Xoá vết đạn trên cảnh. */
  clearMarks(): void;
  beep(freq: number, dur: number): void;
}
export interface AimResult { title: string; score: string; record: boolean; best: string; rows: [string, string][]; keys: string }
export interface AimView { name: string; items: [string, string][]; count: number; result: AimResult | null }

interface Target { c: Character; /** Đang dùng: sống, hoặc xác còn nằm lại. */ parked: boolean; dir: number; turnAt: number; stopTill: number }
interface Peek { t: Target; panel: Screen; hide: Spot; out: Spot; state: 'out' | 'show' | 'back'; seenAt: number }

const REFLEX_ARC = 37;
const BACK = 0.55;   // tâm người nấp cách mặt sau vách (m)

export class AimSession {
  phase: 'count' | 'run' | 'done' = 'count';
  result: AimResult | null = null;
  /** Chỗ chấm dẫn của bài ghìm súng: [góc ngang, góc dọc] (rad) nhìn từ mắt; null thì ẩn. */
  guide: [number, number] | null = null;
  private targets: Target[] = [];
  private spots: Spot[] = [];
  private tally = new Tally();
  private startAt = 0;
  private endAt = 0;
  private beeped = 0;
  private lastDown: Spot | null = null;
  private peek: Peek | null = null;
  private peekNext = 0; private peeks = 0; private missed = 0; private reactions: number[] = [];
  private spray: { x: number; y: number }[] = [];
  private spraying = false; private lastScore: ReturnType<typeof scoreSpray> | null = null; private sprays = 0; private sprayBest = 0; private sprayRecord = false;

  constructor(private host: AimHost, public cfg: AimConfig, private rnd: () => number = Math.random) {
    // Mọi chỗ bia đứng được trong sân, cách nhau 1,5 m, kể cả trên bậc
    for (let x = -AR.half + 1.2; x <= AR.half - 1.2; x += 1.5) for (let z = -AR.half + 1.2; z <= AR.half - 1.2; z += 1.5) {
      const y = supportBelow(host.boxes, x, 3, z, RADIUS, 3.2);
      if (Number.isFinite(y) && y < 2 && !blockedAt(host.boxes, x, y, z, RADIUS + 0.15, STAND_H)) this.spots.push({ x, y, z });
    }
    const most = Math.max(...Object.values(AIM.alive)) + 4;
    for (let i = 0; i < most; i++) this.targets.push({ c: host.addTarget(`Bia ${i + 1}`), parked: true, dir: 1, turnAt: 0, stopTill: 0 });
    this.restart();
  }

  /** Bia đang cất (không vẽ). */
  parked(c: Character) { return this.targets.some((t) => t.c === c && t.parked); }

  /** Đổi bài hoặc lựa chọn trong bảng tạm dừng: áp dụng rồi làm lại từ đầu. */
  configure(cfg: AimConfig) { this.cfg = cfg; this.restart(); }

  restart() {
    const { cfg, host } = this;
    for (const t of this.targets) this.park(t);
    this.tally = new Tally(); this.lastDown = null; this.result = null; this.guide = null;
    this.peek = null; this.peeks = this.missed = 0; this.reactions = [];
    this.spray = []; this.spraying = false; this.lastScore = null; this.sprays = 0; this.sprayBest = 0; this.sprayRecord = false;
    host.clearMarks();
    host.placePlayer(cfg.drill === 'clear' ? stand.clear : cfg.drill === 'reflex' ? stand.reflex(AIM.reflex.laneMeters[cfg.lane]) : stand.spray(Number(cfg.wall)), cfg.gun);
    this.phase = cfg.drill === 'spray' ? 'run' : 'count';
    this.startAt = host.time + (cfg.drill === 'spray' ? 0 : AIM.countdown);
    this.beeped = 0;
  }

  private park(t: Target) { t.parked = true; t.c.alive = false; t.c.vel.set(0, 0, 0); t.c.pos.set(0, -40, 0); t.c.prevPos.copy(t.c.pos); t.c.onGround = true; }

  /** Dựng một bia sống ở `at`, quay mặt về người chơi. */
  private place(t: Target, at: Spot) {
    const { c } = t, on = this.cfg.armor === 'on';
    c.prepareRound(c.side, true);
    c.armor = on ? 100 : 0; c.helmet = on;
    c.pos.set(at.x, at.y, at.z); c.prevPos.copy(c.pos); c.onGround = true;
    this.face(c);
    t.parked = false; t.dir = this.rnd() < 0.5 ? -1 : 1; t.turnAt = 0; t.stopTill = 0;
  }
  /** Lượt chạy nháp dưới màn hình tải: mọi bia đứng ngay trước mặt để được vẽ thử, kẻo hết đếm ngược chúng hiện ra cùng lúc thì khựng. */
  showAll() {
    const p = this.host.player, x = -Math.sin(p.yaw), z = -Math.cos(p.yaw);
    this.targets.forEach((t, i) => this.place(t, { x: p.pos.x + x * (4 + i), y: p.pos.y, z: p.pos.z + z * (4 + i) }));
  }
  private face(c: Character) { const p = this.host.player.pos; c.yaw = Math.atan2(-(p.x - c.pos.x), -(p.z - c.pos.z)); c.pitch = 0; }

  /** Lấy một bia rảnh; hết thì dùng lại xác nằm lâu nhất. */
  private free(): Target {
    return this.targets.find((t) => t.parked) ?? this.targets.filter((t) => !t.c.alive).sort((a, b) => a.c.deathTime - b.c.deathTime)[0] ?? this.targets[0];
  }

  private sees(s: Spot) {
    const eye = this.host.player.eye();
    return lineOfSight(this.host.boxes, eye, { x: s.x, y: s.y + 1.68, z: s.z }) && lineOfSight(this.host.boxes, eye, { x: s.x, y: s.y + 0.85, z: s.z });
  }

  private spawnClear() {
    const { cfg, host } = this, p = host.player.pos;
    const taken = this.targets.filter((t) => t.c.alive).map((t) => t.c.pos);
    // Vừa hạ xong thì con mới hiện ở chỗ khác hẳn; người chơi đi khỏi giữa sân thì cự ly tính lại theo chỗ đang đứng
    const at = pickSpot(this.spots, { eye: { x: p.x, y: p.y, z: p.z }, yaw: stand.clear.yaw, range: cfg.range, arc: cfg.arc, taken, last: this.lastDown, sees: (s) => this.sees(s), rnd: this.rnd });
    if (at) this.place(this.free(), at);
  }

  // ── Game báo về ──

  /** Người chơi vừa bắn một phát. */
  shot() {
    if (this.cfg.drill === 'spray') {
      if (!this.spraying) { this.spraying = true; this.spray = []; this.host.clearMarks(); }
    } else if (this.phase === 'run') this.tally.shot();
  }
  /** Đầu ra của từng viên đạn (chỗ chạm). */
  bullet(end: Spot) {
    if (this.cfg.drill === 'spray' && this.spraying) this.spray.push({ x: end.x - BOARD.cx, y: end.y - BOARD.cy });
  }
  /** Phát này có được tính không (bài chỉ tính đầu, hoặc chưa hết đếm ngược). */
  counts(head: boolean) { return this.phase === 'run' && (head || this.cfg.headOnly === 'off'); }
  hit(shotNo: number) { if (this.phase === 'run') this.tally.hit(shotNo); }
  /** Một bia vừa ngã. */
  down(c: Character, head: boolean) {
    this.lastDown = { x: c.pos.x, y: c.pos.y, z: c.pos.z };
    if (this.phase !== 'run') return;
    this.tally.kill(head);
    if (this.cfg.drill === 'clear') {
      if (this.cfg.run === 'kills' && this.tally.kills >= AIM.runKills) this.finish(); else this.spawnClear();
    } else if (this.peek?.t.c === c) {
      this.reactions.push(Math.max(0, this.host.time - (this.peek.seenAt || this.host.time)));
      this.endPeek();
    }
  }

  // ── Mỗi nhịp ──

  tick(dt: number) {
    const { host, cfg } = this, t = host.time;
    for (const o of this.targets) if (!o.parked && !o.c.alive && t - o.c.deathTime > AIM.bodyTime) this.park(o);
    if (cfg.ammo === 'free') { const w = host.player.weapon; if (w.def.mag > 0) w.mag = w.def.mag; }
    if (this.phase === 'count') {
      const left = Math.ceil(this.startAt - t);
      if (left > 0) { if (left !== this.beeped) { this.beeped = left; host.beep(660, 0.09); } return; }
      this.phase = 'run'; host.beep(990, 0.2);
      if (cfg.drill === 'clear') for (let i = 0; i < AIM.alive[cfg.arc]; i++) this.spawnClear();
      else this.peekNext = t + 0.5;
    }
    if (cfg.drill === 'spray') { this.tickSpray(); return; }
    for (const o of this.targets) if (o.c.alive) this.face(o.c);
    if (this.phase !== 'run') return;
    if (cfg.drill === 'clear') {
      for (const o of this.targets) if (o.c.alive) this.stroll(o, dt);
      if (cfg.run === 'time' && t - this.startAt >= AIM.runSeconds) this.finish();
    } else this.tickReflex(dt);
  }

  /** Bia đi ngang trước mặt người chơi, gặp vật cản hoặc sắp khuất thì đổi chiều. */
  private stroll(o: Target, dt: number) {
    const { c } = o, { host } = this, t = host.time, S = AIM.strafe;
    if (this.cfg.move === 'stand') { c.move(0, 0, false, dt, host.boxes); return; }
    const rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw);
    const open = (d: number) => {
      const x = c.pos.x + rx * d * 0.75, z = c.pos.z + rz * d * 0.75, y = supportBelow(host.boxes, x, c.pos.y + 0.75, z, RADIUS, 1.4);
      return Math.abs(x) < AR.half - 0.6 && Math.abs(z) < AR.half - 0.6 && Number.isFinite(y) && Math.abs(y - c.pos.y) < 0.45 && !blockedAt(host.boxes, x, y, z, RADIUS, STAND_H) && this.sees({ x, y, z });
    };
    if (t >= o.turnAt || !open(o.dir)) {
      if (o.turnAt) { o.dir = -o.dir; o.stopTill = t + S.stop; }
      o.turnAt = t + S.min + this.rnd() * (S.max - S.min);
    }
    const go = t >= o.stopTill && open(o.dir) ? o.dir * S.speed : 0;
    c.move(rx * go, rz * go, false, dt, host.boxes);
  }

  // ── Phản xạ ──

  private startPeek() {
    const { host } = this, p = host.player.pos, ok = PANELS.filter((s) => Math.abs(Math.atan2(s.z - p.z, SCREENS.x - p.x)) * 180 / Math.PI <= REFLEX_ARC);
    const list = ok.length ? ok : PANELS, panel = list[Math.floor(this.rnd() * list.length) % list.length], front = SCREENS.x - SCREENS.t / 2, back = SCREENS.x + SCREENS.t / 2, x = back + BACK;
    /** Đường ngắm từ người chơi qua điểm (fx, z) của vách, kéo tới chỗ người nấp. */
    const through = (fx: number, z: number) => p.z + (z - p.z) * (x - p.x) / Math.max(1, fx - p.x);
    const hide = { x, y: 0, z: through(SCREENS.x, panel.z) }, side = this.rnd() < 0.5 ? -1 : 1, edge = panel.z + side * panel.half;
    const outer = Math.abs(edge - p.z) > Math.abs(panel.z - p.z);
    const out = panel.low ? { ...hide } : { x, y: 0, z: through(outer ? front : back, edge) + side * AIM.reflex.out };
    const t = this.free();
    this.place(t, hide);
    if (panel.low) { t.c.wantCrouch = true; t.c.crouchAmt = 1; }
    this.peek = { t, panel, hide, out, state: 'out', seenAt: 0 };
    this.peeks++;
  }
  private endPeek() {
    const [a, b] = AIM.reflex.gap;
    this.peek = null;
    this.peekNext = this.host.time + a + this.rnd() * (b - a);
    if (this.peeks >= AIM.reflex.count) this.finish();
  }
  private tickReflex(dt: number) {
    const { host } = this, t = host.time, k = this.peek;
    if (!k) { if (t >= this.peekNext && this.peeks < AIM.reflex.count) this.startPeek(); return; }
    const { c } = k.t, goal = k.state === 'back' ? k.hide : k.out;
    const dz = goal.z - c.pos.z, dx = goal.x - c.pos.x, far = Math.hypot(dx, dz), slow = Math.min(1, far / 0.35);
    c.wantCrouch = k.panel.low && k.state === 'back';
    c.move(far > 0.05 ? dx / far * slow * AIM.reflex.speed : 0, far > 0.05 ? dz / far * slow * AIM.reflex.speed : 0, false, dt, host.boxes);
    const eye = host.player.eye(), y = c.pos.y + headCenterY(c.crouchAmt), sh = Math.sign(k.out.z - k.hide.z) * 0.2;
    const seen = lineOfSight(host.boxes, eye, { x: c.pos.x, y: y + (k.panel.low ? 0.12 : 0), z: c.pos.z }) || (!k.panel.low && lineOfSight(host.boxes, eye, { x: c.pos.x, y: y - 0.35, z: c.pos.z + sh }));
    if (seen && !k.seenAt) { k.seenAt = t; k.state = 'show'; }
    if (k.state === 'show' && t - k.seenAt >= AIM.reflex.show[this.cfg.speed]) k.state = 'back';
    if (k.state === 'back' && !seen && (k.panel.low ? c.crouchAmt > 0.95 : far < 0.3)) { this.missed++; this.park(k.t); this.endPeek(); }
  }

  // ── Ghìm súng ──

  private tickSpray() {
    const { host, cfg } = this, p = host.player, w = p.weapon, eye = p.eye();
    if (this.spraying && host.time - p.lastShotTime > AIM.spray.endAfter) {
      this.spraying = false;
      if (this.spray.length >= AIM.spray.minShots) {
        this.lastScore = scoreSpray(this.spray, ringAt(Number(cfg.wall))); this.sprays++;
        this.sprayBest = Math.max(this.sprayBest, this.lastScore.inside);
        // Chỉ ghi kỷ lục khi đứng đúng vạch và xả đủ dài
        const atLine = Math.abs(eye.z - BOARD.z - Number(cfg.wall)) < 1;
        this.sprayRecord = atLine && canSpray(w.def) && this.spray.length >= AIM.spray.recordShots && keepBest(recordKey(cfg), this.lastScore.inside, false);
      }
    }
    if (cfg.guide === 'off' || !canSpray(w.def) || !p.alive || eye.z <= BOARD.z + 1) { this.guide = null; return; }
    const dx = BOARD.cx - eye.x, dz = BOARD.z - eye.z, yaw = Math.atan2(-dx, -dz), pitch = Math.atan2(BOARD.cy - eye.y, Math.hypot(dx, dz));
    this.guide = guideAngles(yaw, pitch, patternAt(shotDefinition(w.def, w.suppressorOff), p.recoil));
  }

  // ── Kết quả ──

  private finish() {
    const { cfg, host } = this, { tally: T } = this, time = host.time - this.startAt, low = recordLow(cfg);
    this.phase = 'done'; this.endAt = host.time;
    for (const t of this.targets) if (t.c.alive) this.park(t);
    host.beep(880, 0.25);
    const mean = this.meanReaction(), v = cfg.drill === 'reflex' ? T.kills : cfg.run === 'kills' ? time : T.kills;
    const old = bestText(cfg), record = low !== null && v > 0 && keepBest(recordKey(cfg), v, low);
    const rows: [string, string][] = cfg.drill === 'reflex'
      ? [['Phản xạ trung bình', mean === null ? '0' : `${Math.round(mean * 1000)} ms`], ['Nhanh nhất', this.reactions.length ? `${Math.round(Math.min(...this.reactions) * 1000)} ms` : '0'], ['Để lọt', String(this.missed)], ['Trúng đầu', `${Math.round(T.headRate)}%`], ['Bắn trúng', `${Math.round(T.accuracy)}%`]]
      : [['Mỗi mạng', T.kills ? seconds(time / T.kills) : '0'], ['Trúng đầu', `${Math.round(T.headRate)}%`], ['Bắn trúng', `${Math.round(T.accuracy)}%`], ['Số phát', String(T.shots)]];
    this.result = { title: AIM_DRILLS[cfg.drill].name, score: scoreText(cfg, v), record, best: old, rows, keys: this.keys };
  }
  /** Dòng phím ở bảng kết quả (game điền theo phím người chơi đặt). */
  keys = '';
  private meanReaction() { const r = this.reactions; return r.length ? r.reduce((a, b) => a + b, 0) / r.length : null; }

  /** Số liệu cho HUD. */
  view(): AimView {
    const { cfg, host, tally: T } = this, t = this.phase === 'count' ? 0 : Math.max(0, (this.phase === 'done' ? this.endAt : host.time) - this.startAt), pc = (v: number) => `${Math.round(v)}%`;
    const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
    let items: [string, string][];
    if (cfg.drill === 'clear') {
      items = [['hạ', cfg.run === 'kills' ? `${T.kills}/${AIM.runKills}` : String(T.kills)], ['trúng đầu', pc(T.headRate)], ['bắn trúng', pc(T.accuracy)], [cfg.run === 'time' ? 'còn lại' : 'thời gian', clock(cfg.run === 'time' ? Math.max(0, Math.ceil(AIM.runSeconds - t)) : t)]];
    } else if (cfg.drill === 'reflex') {
      const m = this.meanReaction();
      items = [['lượt', `${this.peeks}/${AIM.reflex.count}`], ['trúng', String(T.kills)], ['để lọt', String(this.missed)], ['phản xạ', m === null ? '…' : `${Math.round(m * 1000)} ms`]];
    } else {
      const s = this.lastScore;
      items = [['loạt', String(this.sprays)], ['số viên', String(this.spraying ? this.spray.length : s?.shots ?? 0)], [`trong vòng ${Math.round(ringAt(Number(cfg.wall)) * 100)} cm`, s ? pc(s.inside) : '…'], ['lệch', s ? `${Math.round(s.mean * 100)} cm` : '…'], [this.sprayRecord ? 'kỷ lục mới' : 'tốt nhất', this.sprayBest ? pc(this.sprayBest) : '…']];
    }
    return { name: AIM_DRILLS[cfg.drill].name, items, count: this.phase === 'count' ? Math.max(1, Math.ceil(this.startAt - host.time)) : 0, result: this.result };
  }
}
