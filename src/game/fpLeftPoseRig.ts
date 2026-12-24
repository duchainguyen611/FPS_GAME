/**
 * Chạy bộ tư thế tay trái theo khoá (fpLeftPose.ts) trong góc nhìn thứ nhất.
 *
 * - LeftPoseSampler: lấy mẫu một clip ở tiến độ u (0..1): vị trí theo Catmull-Rom thời gian không đều (Hermite, tiếp tuyến
 *   0 ở hai đầu clip không lặp → vào / ra êm), lòng bàn tay slerp, ngón trộn giữa hai tư thế, trọng số w nội suy mượt.
 *   Không tạo đối tượng mới mỗi khung (mọi biến tạm cấp sẵn).
 * - LeftPoseDriver: chọn động tác theo trạng thái (nạp / rút / khoe / sau phát bắn / nghỉ), tính điểm neo từ node GLB
 *   (Magazine, Bolt, Eject, Muzzle, Slide), trộn vào / ra ~0,15 s. FpHands (fpHandRig.ts) đọc pos / quat (hệ súng)
 *   làm đích IK tay trái khi `e` > 0; không có clip → `e` = 0, rig giữ nguyên cách cũ.
 *
 * Quy ước toạ độ khoá (fpLeftPose.ts): x PHẢI, y lên, z ra trước nòng. Hệ súng của rig: +X là mặt TRÁI súng
 * (GUN_L trong fpHandRig) → x_súng = −x_khoá.
 */
import * as THREE from 'three';
import { leftClipFor, type FingerPose, type LeftAction, type LeftAnchor, type LeftClip, type LeftKey, type PalmDir } from './fpLeftPose';
import './fpLeftPoses';

/** Số khoá tối đa một clip (biến tạm cấp sẵn). */
export const MAX_KEYS = 24;
/** Thời gian trộn vào / ra (giây). */
export const LEFT_BLEND = 0.15;
/** Chu kỳ mặc định 'idle' và độ dài mặc định 'fire' (giây), theo fpLeftPose.ts. */
/** Nửa độ dài (tiến độ) ẩn băng quanh khoá đổi băng — tay đang ở thấp ngoài khung. */
export const MAG_HIDE = 0.03;
/** Tốc độ tối đa đích cổ tay trái (m/s): 3,5 cm mỗi khung 60 Hz. */
export const LEFT_VMAX = 0.035 * 60;
export const IDLE_DUR = 4, FIRE_DUR = 0.6;
/** Thở khi nghỉ (m, biên độ dọc) và quán tính cổ tay (m mỗi rad súng xoay, trần m, tốc độ tắt 1/s). */
export const IDLE_FX = { breath: 0.0012, inertia: 0.02, cap: 0.01, decay: 8 };
/**
 * Neo khác 'grip': khoá đặt ĐIỂM CHẠM của lòng bàn tay (không phải cổ tay). Điểm chạm trong hệ xương bàn tay
 * (ngón chĩa −Y, lòng bàn tay quay về −Z) — cổ tay = điểm − quat · HAND_OFF.
 */
export const HAND_OFF = new THREE.Vector3(0, -0.06, -0.02);

/** Kết quả lấy mẫu (hệ súng). */
export interface LeftSample {
  pos: THREE.Vector3;
  quat: THREE.Quaternion;
  w: number;
  /** Ngón: trộn fa → fb theo fm (0..1). */
  fa: FingerPose; fb: FingerPose; fm: number;
}
/** Đổi một khoá thành vị trí cổ tay + hướng bàn tay (hệ súng). */
export type KeyResolver = (k: LeftKey, pos: THREE.Vector3, quat: THREE.Quaternion) => void;

export const newSample = (): LeftSample => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion(), w: 0, fa: 'grip', fb: 'grip', fm: 0 });

/** Đi vòng mặt trái súng: khe ngoài hộp bao (m), chênh cao tối thiểu giữa hai khoá để coi là băng qua thân (m). */
export const AROUND = { margin: 0.03, dy: 0.05 };
/** Trần tiếp tuyến (bội vận tốc đoạn chậm hơn kề khoá). */
const TAN_CAP = 10;
const ease = (s: number) => s * s * (3 - 2 * s);

/** Tiến độ u (0..1) của clip từ thời gian t (giây) và độ dài dur; 'idle' lặp theo clip.dur, 'fire' theo clip.dur. */
export function clipPhase(clip: LeftClip, action: LeftAction, t: number, dur?: number): number {
  const d = action === 'idle' ? clip.dur ?? IDLE_DUR : action === 'fire' ? clip.dur ?? FIRE_DUR : dur ?? 1;
  const u = t / Math.max(1e-4, d);
  if (clip.loop || action === 'idle') return u - Math.floor(u);
  return Math.min(1, Math.max(0, u));
}

/** Lấy mẫu clip theo khoá; không cấp phát mỗi lần gọi. */
export class LeftPoseSampler {
  private P = Array.from({ length: MAX_KEYS }, () => new THREE.Vector3());
  private Q = Array.from({ length: MAX_KEYS }, () => new THREE.Quaternion());
  private m0 = new THREE.Vector3();
  private m1 = new THREE.Vector3();

  /** u: tiến độ 0..1 (đã quấn vòng nếu clip lặp). */
  /**
   * Hộp bao súng (hệ súng) để tự đi vòng: hai khoá liền nhau một dưới – một trên trục súng (băng → bệ trượt) mà đường nối
   * cắt qua thân súng → đường tay phồng ra mặt TRÁI súng (+X) theo sin, khỏi xuyên. null = không vòng.
   */
  around: THREE.Box3 | null = null;

  sample(clip: LeftClip, u: number, resolve: KeyResolver, out: LeftSample): LeftSample {
    const K = clip.keys, n = Math.min(K.length, MAX_KEYS);
    if (n === 0) { out.w = 0; return out; }
    for (let i = 0; i < n; i++) resolve(K[i], this.P[i], this.Q[i]);
    if (n === 1) return this.hold(K[0], 0, out);
    const loop = !!clip.loop;
    // Clip lặp có khoá đầu ở 0 và khoá cuối ở 1: khoá cuối trùng khoá đầu → vòng gồm n−1 khoá riêng
    const closed = loop && K[0].at <= 1e-6 && K[n - 1].at >= 1 - 1e-6;
    const m = closed ? n - 1 : n;
    const T = (j: number) => { const q = Math.floor(j / m); const r = j - q * m; return K[r].at + q; };
    const I = (j: number) => ((j % m) + m) % m;
    // Tìm đoạn [j, j+1] chứa u (j theo chỉ số "duỗi" để quấn vòng)
    let j: number;
    if (!loop) {
      if (u <= K[0].at) return this.hold(K[0], 0, out);
      if (u >= K[n - 1].at) return this.hold(K[n - 1], n - 1, out);
      j = 0;
      while (j < n - 2 && u >= K[j + 1].at) j++;
    } else {
      let uu = u;
      if (uu < K[0].at) uu += 1;
      j = 0;
      while (j < m - 1 && uu >= T(j + 1)) j++;
      u = uu;
    }
    const ia = loop ? I(j) : j, ib = loop ? I(j + 1) : j + 1;
    const t0 = loop ? T(j) : K[j].at, t1 = loop ? T(j + 1) : K[j + 1].at;
    const h = Math.max(1e-6, t1 - t0);
    const s = Math.min(1, Math.max(0, (u - t0) / h));
    const A = this.P[ia], B = this.P[ib];
    if (clip.curve === false) {
      out.pos.copy(A).lerp(B, ease(s));
    } else {
      this.tangent(j, loop, n, m, T, I, this.m0);
      this.tangent(j + 1, loop, n, m, T, I, this.m1);
      const s2 = s * s, s3 = s2 * s;
      const h00 = 2 * s3 - 3 * s2 + 1, h10 = s3 - 2 * s2 + s, h01 = -2 * s3 + 3 * s2, h11 = s3 - s2;
      out.pos.copy(A).multiplyScalar(h00).addScaledVector(this.m0, h10 * h).addScaledVector(B, h01).addScaledVector(this.m1, h11 * h);
    }
    const bx = this.around;
    if (bx) {
      const cy = (bx.min.y + bx.max.y) / 2, need = bx.max.x + AROUND.margin;
      if ((A.y - cy) * (B.y - cy) < 0 && Math.abs(A.y - B.y) > AROUND.dy && Math.min(A.x, B.x) < need) {
        out.pos.x = Math.max(out.pos.x, out.pos.x + (need - Math.min(A.x, B.x)) * Math.sin(Math.PI * s));
      }
    }
    const e = ease(s);
    out.quat.copy(this.Q[ia]).slerp(this.Q[ib], e);
    out.w = (K[ia].w ?? 1) + ((K[ib].w ?? 1) - (K[ia].w ?? 1)) * e;
    out.fa = K[ia].fingers ?? 'grip'; out.fb = K[ib].fingers ?? 'grip'; out.fm = e;
    return out;
  }

  /** Tiếp tuyến (đơn vị m / tiến độ) tại khoá j: Catmull-Rom thời gian không đều; hai đầu clip không lặp = 0. */
  private tangent(j: number, loop: boolean, n: number, m: number, T: (j: number) => number, I: (j: number) => number, out: THREE.Vector3) {
    if (!loop && (j <= 0 || j >= n - 1)) { out.set(0, 0, 0); return; }
    const a = loop ? I(j - 1) : j - 1, b = loop ? I(j + 1) : j + 1;
    const ta = loop ? T(j - 1) : this.keyAt(j - 1), tb = loop ? T(j + 1) : this.keyAt(j + 1);
    out.subVectors(this.P[b], this.P[a]).multiplyScalar(1 / Math.max(1e-6, tb - ta));
    // Giới hạn độ lớn tiếp tuyến theo đoạn chậm hơn hai bên (khoá sát nhau không làm tay vọt quá / vung xa)
    const c = loop ? I(j) : j, tc = loop ? T(j) : this.keyAt(j);
    const v = Math.min(this.P[c].distanceTo(this.P[a]) / Math.max(1e-6, tc - ta), this.P[b].distanceTo(this.P[c]) / Math.max(1e-6, tb - tc));
    const len = out.length();
    if (len > v * TAN_CAP) out.multiplyScalar((v * TAN_CAP) / len);
    void m;
  }
  private keysRef: LeftKey[] = [];
  private keyAt(j: number) { return this.keysRef[j]?.at ?? 0; }
  private hold(k: LeftKey, i: number, out: LeftSample) {
    out.pos.copy(this.P[i]); out.quat.copy(this.Q[i]); out.w = k.w ?? 1; out.fa = out.fb = k.fingers ?? 'grip'; out.fm = 0;
    return out;
  }
  /** Gọi trước sample để tiếp tuyến clip không lặp đọc được mốc thời gian. */
  bind(clip: LeftClip) { this.keysRef = clip.keys; return this; }
}

/** Hướng bàn tay trái (hệ súng) theo PalmDir; 'in' / 'side' dùng hướng lúc cầm nghỉ (rest). */
const FINGER_DIR = new THREE.Vector3(-0.3, 0.2, 1).normalize();
const _n = new THREE.Vector3(), _f = new THREE.Vector3(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _mb = new THREE.Matrix4();
const PALM_N: Record<Exclude<PalmDir, 'in' | 'side'>, [number, number, number]> = { up: [0, 1, 0], down: [0, -1, 0], out: [1, 0, 0] };
const PALM_Q: Partial<Record<PalmDir, THREE.Quaternion>> = {};
for (const k of Object.keys(PALM_N) as (keyof typeof PALM_N)[]) {
  _n.fromArray(PALM_N[k]);
  _f.copy(FINGER_DIR).addScaledVector(_n, -FINGER_DIR.dot(_n)).normalize();
  _y.copy(_f).negate(); _z.copy(_n).negate(); _x.crossVectors(_y, _z);
  PALM_Q[k] = new THREE.Quaternion().setFromRotationMatrix(_mb.makeBasis(_x, _y, _z));
}
/** Quaternion bàn tay trái hệ súng cho PalmDir (rest cho 'in' / 'side' / không khai báo). */
export function palmQuat(p: PalmDir | undefined, rest: THREE.Quaternion, out: THREE.Quaternion) {
  const q = p ? PALM_Q[p] : undefined;
  return q ? out.copy(q) : out.copy(rest);
}

/** Trạng thái khung (cùng nguồn với HandState của fpHandRig). */
export interface LeftDriveState {
  dt: number;
  fire: number;
  reload?: { t: number; dur: number };
  draw?: { p: number };
  /** Tiến độ khoe súng 0..1. */
  inspect?: number;
}
/** Phần rig cung cấp cho driver (hệ súng). */
export interface LeftDriverCtx {
  gun: THREE.Object3D;
  box: THREE.Box3 | null;
  /** Cổ tay trái lúc cầm nghỉ (hệ súng) ngay khung này. */
  restGrip(pos: THREE.Vector3, quat: THREE.Quaternion): void;
  /** Tâm băng đạn (hệ súng) theo băng đang chạy; false nếu không có băng. */
  magAnchor(out: THREE.Vector3): boolean;
  /** Miệng ổ băng (hệ súng): băng lúc nằm yên; false nếu không có. */
  magwell(out: THREE.Vector3): boolean;
}

const _gi = new THREE.Matrix4(), _gq = new THREE.Quaternion(), _gqi = new THREE.Quaternion(), _dq = new THREE.Quaternion();
const _rp = new THREE.Vector3(), _rq = new THREE.Quaternion(), _ho = new THREE.Vector3(), _ap = new THREE.Vector3();

/** Chọn clip, trộn vào / ra, tính đích cổ tay trái (hệ súng). */
export class LeftPoseDriver {
  /** Trọng số hiệu dụng khung này (trộn × w của khoá); 0 = rig dùng cách cũ. */
  e = 0;
  readonly out = newSample();
  /** Động tác đang chạy (null = không có clip). */
  action: LeftAction | null = null;
  /** Khoảng đích – cổ tay cầm nghỉ (m), hệ súng. */
  away = 0;
  /** Khẩu có ít nhất một clip. */
  readonly any: boolean;
  private blend = 0;
  private sampler = new LeftPoseSampler();
  private nodes: Partial<Record<LeftAnchor, THREE.Object3D>> = {};
  private stat: Partial<Record<LeftAnchor, THREE.Vector3>> = {};
  private fireT = Infinity;
  private lastFire = 0;
  private idleT = 0;
  private prevQ = new THREE.Quaternion();
  private hasPrev = false;
  private inertia = new THREE.Vector3();
  private resolve: KeyResolver;
  /**
   * Nhịp băng trong tay theo chính clip nạp (thay MAG_SWAP): 0 băng trong ổ, 1 băng cũ trong tay, 2 băng mới trong tay;
   * magHide = đang đổi băng ngoài khung (ẩn). Chỉ có nghĩa khi action === 'reload'.
   */
  magState = 0;
  magHide = false;

  constructor(private weapon: string, private ctx: LeftDriverCtx) {
    const acts: LeftAction[] = ['draw', 'reload', 'inspect', 'idle', 'fire'];
    this.any = acts.some((a) => !!leftClipFor(weapon, a));
    const g = ctx.gun, find = (re: RegExp) => { let r: THREE.Object3D | undefined; g.traverse((o) => { if (!r && re.test(o.name)) r = o; }); return r; };
    const bolt = g.getObjectByName('Bolt') ?? g.getObjectByName('Eject');
    if (bolt) this.nodes.bolt = bolt;
    const mz = g.getObjectByName('Muzzle') ?? find(/muzzle/i);
    if (mz) this.nodes.muzzle = mz;
    const sl = find(/^slide/i);
    if (sl) this.nodes.slide = sl;
    const b = ctx.box;
    this.sampler.around = ctx.box;
    if (b) {
      const cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
      this.stat.top = new THREE.Vector3(cx, b.max.y, cz);
      this.stat.slide = new THREE.Vector3(cx, b.max.y, b.min.z + 0.03);
      this.stat.bolt = new THREE.Vector3(b.min.x, b.max.y - 0.02, cz);
      this.stat.muzzle = new THREE.Vector3(cx, cy, b.max.z);
      this.stat.magwell = new THREE.Vector3(cx, b.min.y, cz);
    }
    this.resolve = (k, pos, quat) => {
      this.ctx.restGrip(_rp, _rq);
      const an = k.anchor ?? 'grip';
      this.anchorPos(an, _ap);
      palmQuat(k.palm, _rq, quat);
      pos.set(-k.pos[0], k.pos[1], k.pos[2]).add(_ap);
      if (an !== 'grip') pos.sub(_ho.copy(HAND_OFF).applyQuaternion(quat));
    };
  }

  private anchorPos(a: LeftAnchor, out: THREE.Vector3) {
    if (a === 'grip') { out.copy(_rp); return; }
    if (a === 'gun') { out.set(0, 0, 0); return; }
    if (a === 'mag') { if (this.ctx.magAnchor(out)) return; a = 'magwell'; }
    if (a === 'magwell') { if (this.ctx.magwell(out)) return; }
    const node = this.nodes[a];
    if (node) { out.setFromMatrixPosition(node.matrixWorld).applyMatrix4(_gi); return; }
    const s = this.stat[a];
    if (s) out.copy(s); else out.copy(_rp);
  }

  /** Cổ tay cầm nghỉ (toạ độ thế giới). */
  restWorld(out: THREE.Vector3) { this.ctx.restGrip(out, _rq); return out.applyMatrix4(this.ctx.gun.matrixWorld); }
  /** Đích đã giới hạn tốc độ (hệ súng) khung trước; false = chưa có. */
  private lastPos = new THREE.Vector3();
  private hasLast = false;

  /** Mỗi khung, sau mixer, trước IK. */
  update(s: LeftDriveState) {
    if (!this.any) { this.e = 0; this.action = null; return; }
    const g = this.ctx.gun;
    g.updateWorldMatrix(true, true);
    _gi.copy(g.matrixWorld).invert();
    // Phát bắn mới (cạnh lên của fire)
    if (s.fire > 0 && this.lastFire <= 0) this.fireT = 0; else this.fireT += s.dt;
    this.lastFire = s.fire;
    let act: LeftAction | null = null, u = 0, clip: LeftClip | undefined;
    const pick = (a: LeftAction, uu: number) => { const c = leftClipFor(this.weapon, a); if (c && !clip) { clip = c; act = a; u = uu; } };
    if (s.reload) pick('reload', s.reload.t / Math.max(1e-3, s.reload.dur));
    else if (s.draw) pick('draw', s.draw.p);
    else if (s.inspect !== undefined && s.inspect >= 0) pick('inspect', s.inspect);
    if (!clip) {
      const fc = leftClipFor(this.weapon, 'fire');
      if (fc && this.fireT < (fc.dur ?? FIRE_DUR)) pick('fire', clipPhase(fc, 'fire', this.fireT));
    }
    if (!clip && !s.reload && !s.draw) {
      const ic = leftClipFor(this.weapon, 'idle');
      if (ic) { this.idleT += s.dt; pick('idle', clipPhase(ic, 'idle', this.idleT)); }
    }
    if (act !== 'idle') this.idleT = 0;
    this.blend = clip ? Math.min(1, this.blend + s.dt / LEFT_BLEND) : Math.max(0, this.blend - s.dt / LEFT_BLEND);
    this.action = act;
    if (clip) {
      u = Math.min(1, Math.max(0, u));
      if (act === 'reload') this.magWindows(clip, u); else { this.magState = 0; this.magHide = false; }
      this.sampler.bind(clip).sample(clip, act === 'idle' || clip.loop ? u % 1 : u, this.resolve, this.out);
      if (act === 'idle') this.idleFx(u, s.dt);
    } else if (this.blend > 0) {
      // Trộn ra: giữ đích cuối, kéo dần về chỗ cầm nghỉ
      this.ctx.restGrip(_rp, _rq);
      const k = Math.min(1, s.dt / LEFT_BLEND);
      this.out.pos.lerp(_rp, k); this.out.quat.slerp(_rq, k);
    }
    // Giới hạn tốc độ đích cổ tay (hệ súng): dữ liệu có khoá giật / đổi neo đột ngột cũng không vọt quá LEFT_VMAX
    if (this.blend > 0) {
      if (this.hasLast) {
        _ap.subVectors(this.out.pos, this.lastPos);
        const max = LEFT_VMAX * Math.max(1e-3, s.dt), l = _ap.length();
        if (l > max) this.out.pos.copy(this.lastPos).addScaledVector(_ap, max / l);
      }
      this.lastPos.copy(this.out.pos); this.hasLast = true;
    } else this.hasLast = false;
    this.e = this.blend * this.out.w;
    if (this.e > 0) { this.ctx.restGrip(_rp, _rq); this.away = this.out.pos.distanceTo(_rp); } else this.away = 0;
  }

  /**
   * Cửa sổ băng trong tay suy từ khoá: khoá có `hold` thì theo đó ('mag' = băng trong tay từ khoá này, null/'none' = thả).
   * Không khai báo: nắm từ khoá neo 'mag' đầu tiên, đổi băng (ẩn ngắn) ở khoá thấp nhất sau đó (tay ngoài khung, w < 1
   * hoặc y thấp nhất), cắm khớp ở khoá neo 'magwell'/'mag' cuối cùng sau điểm đổi.
   */
  private magWindows(clip: LeftClip, u: number) {
    const K = clip.keys;
    let grab = -1, swap = -1, seat = -1;
    const explicit = K.some((k) => k.hold !== undefined);
    if (explicit) {
      let st = 0, start = -1;
      for (let i = 0; i < K.length && K[i].at <= u; i++) {
        const h = K[i].hold;
        if (h === 'mag' || h === 'shell') { if (st === 0) start = K[i].at; st = 1; } else if (h !== undefined) st = 0;
      }
      this.magState = st; void start;
      this.magHide = false;
      return;
    }
    for (let i = 0; i < K.length; i++) if (K[i].anchor === 'mag') { grab = i; break; }
    if (grab < 0) { this.magState = 0; this.magHide = false; return; }
    let low = Infinity;
    for (let i = grab + 1; i < K.length; i++) {
      const a = K[i].anchor ?? 'grip';
      if (a === 'magwell' || (a === 'mag' && swap >= 0)) { if (swap >= 0) seat = i; continue; }
      if (seat >= 0) break;
      const y = K[i].pos[1] - (K[i].w !== undefined && K[i].w! < 1 ? 1 : 0);
      if (a !== 'mag' && y < low) { low = y; swap = i; }
    }
    if (swap < 0 || seat < 0) { this.magState = u >= K[grab].at && (swap < 0 || u < K[swap].at) ? 1 : 0; this.magHide = false; return; }
    const tg = K[grab].at, ts = K[swap].at, te = K[seat].at;
    this.magState = u < tg ? 0 : u < ts ? 1 : u < te ? 2 : 0;
    this.magHide = Math.abs(u - ts) < MAG_HIDE;
  }

  /** Nghỉ: thở nhẹ theo chu kỳ + quán tính cổ tay khi súng xoay (hệ súng). */
  private idleFx(u: number, dt: number) {
    const g = this.ctx.gun;
    g.getWorldQuaternion(_gq);
    if (this.hasPrev) {
      _dq.copy(_gqi.copy(this.prevQ).invert()).multiply(_gq);   // xoay khung này, hệ súng
      const x = _dq.x * 2, y = _dq.y * 2;
      this.inertia.x += y * IDLE_FX.inertia; this.inertia.y -= x * IDLE_FX.inertia;
    }
    this.prevQ.copy(_gq); this.hasPrev = true;
    this.inertia.multiplyScalar(Math.exp(-IDLE_FX.decay * dt)).clampLength(0, IDLE_FX.cap);
    this.out.pos.add(this.inertia);
    this.out.pos.y += IDLE_FX.breath * Math.sin(u * Math.PI * 2);
  }
}
