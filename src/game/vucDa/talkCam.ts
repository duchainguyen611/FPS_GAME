import * as THREE from 'three';
import type { CamPose } from './cutscene';
import { BOSS_BODY } from './bosses/bodies';
import { FILMS } from './films';
import type { TalkCut } from './films/film';
import type { BossKind, BossView } from './zodiac';

/**
 * Máy quay lúc boss đứng nói trong phim ra mắt. Bản đầu áp sát mõm; người dùng 2027-01-01: "không cần chiếu gần mồm nói đâu, chiếu xa cũng được nhưng lúc nói làm hành động gì
 * thể hiện ngầu ngầu". Nên nửa câu đầu quay thấp, xa, thấy cả người đang ra oai; nửa sau đổi bên, từ ngực trở lên, vẫn thấy miệng nói. Máy lượn vòng đều, không đứng im.
 */
/** Hai cảnh mặc định; boss nào có bài khoe riêng thì đặt cảnh của mình trong films/<boss>.ts (`talk`). */
const CUTS: readonly TalkCut[] = [{ at: 0, from: 0.72, to: 0.3, far: [2.2, 1.95], up: [0.13, 0.2], aim: 0.6, fov: [43, 40] }, { at: 0.5, from: 0.3, to: 0.62, far: [1.8, 1.6], up: [0.34, 0.42], aim: 0.82, fov: [40, 37] }];
const /** Điểm ngắm theo đầu trễ chừng này giây. */ FOLLOW = 0.3, /** Vướng vật thì máy lại gần, nhưng không gần hơn chừng này phần khoảng cách. */ NEAR = 0.5;
/** Tên khớp hàm và đầu trong các bộ xương boss; Hắc Long không đặt tên khớp nên đọc thẳng `m.jaw`. */
const JAWS = ['jaw', 'jawM', 'hamHoi'], HEADS = ['head', 'headM', 'dauHoi'];

const NOD = new THREE.Euler();

/** Khớp hàm và khớp đầu của một boss. */
export function faceOf(view: BossView): { jaw: THREE.Object3D; head: THREE.Object3D } | null {
  const by = (l: readonly string[]) => l.map((n) => view.root.getObjectByName(n)).find(Boolean), jaw = by(JAWS) ?? (view as { m?: { jaw?: THREE.Object3D } }).m?.jaw;
  return jaw ? { jaw, head: by(HEADS) ?? jaw.parent ?? jaw } : null;
}

/** Máy lượn từ góc đang nói sang góc hiện tên không quay quá chừng này (rad): vòng rộng hơn thì dừng ở bên đang đứng. */ const SWING = 0.95;
/** Đường trơn từ độ lệch `x`, vận tốc `v` về 0 trong `D` giây, đầu và cuối đều êm. */
function settle(x: number, v: number, D: number, t: number) { if (t >= D) return 0; const c3 = -(10 * x + 6 * v * D) / D ** 3, c4 = (15 * x + 8 * v * D) / D ** 4, c5 = -(6 * x + 3 * v * D) / D ** 5; return x + v * t + t ** 3 * (c3 + t * (c4 + t * c5)); }
const near0 = (a: number) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/**
 * Nói xong thì hiện tên ngay trong cảnh đang quay, không cắt sang góc khác (người dùng 2027-01-02: "đang góc này biến thành góc kia hiện tên nó hơi kì"): máy đi tiếp từ đúng chỗ
 * đang đứng, giữ đà, vòng quanh boss sang khuôn hình của cảnh hiện tên. Chỗ đặt máy tính quanh chân boss: góc, khoảng cách, độ cao, điểm ngắm theo hướng nhìn, góc ống kính, độ nghiêng.
 */
export class Glide {
  private last: number[] | null = null; private readonly v = new Array<number>(8).fill(0); private off: number[] | null = null; /** Phần không lượn tới: góc, khoảng cách, độ cao giữ như lúc nói. */ private stay = [0, 0, 0];
  reset() { this.last = this.off = null; this.v.fill(0); }
  private polar(p: CamPose, b: { x: number; y: number; z: number }) {
    const dx = p.x - b.x, dz = p.z - b.z, a = Math.atan2(dx, dz), s = Math.sin(a), c = Math.cos(a), lx = p.lx - b.x, lz = p.lz - b.z; return [a, Math.hypot(dx, dz), p.y - b.y, lx * c - lz * s, p.ly - b.y, lx * s + lz * c, p.fov, p.roll ?? 0];
  }
  /** Đang nói: nhớ chỗ máy và vận tốc. */
  note(p: CamPose, b: { x: number; y: number; z: number }, dt: number) {
    const now = this.polar(p, b), was = this.last; this.off = null; if (was && dt > 0.001) for (let i = 0; i < 8; i++) { const d = (i ? now[i] - was[i] : near0(now[0] - was[0])) / dt, cut = i < 3 && Math.abs(d) > 12; this.v[i] = cut ? 0 : this.v[i] + (d - this.v[i]) * Math.min(1, dt * 12); } this.last = now;
  }
  /** Nói xong `t` giây; `p`: khuôn hình của cảnh hiện tên lúc này; lượn tới đó trong `D` giây. `near`: dựng phép thử một điểm có thoáng không, chỉ gọi một lần: đường lượn vướng vật thì vòng ít lại. */
  ease(p: CamPose, b: { x: number; y: number; z: number }, t: number, D: number, near: () => (x: number, y: number, z: number) => boolean): CamPose {
    if (!this.last) return p; const to = this.polar(p, b);
    if (!this.off) {
      const all = this.last.map((v, i) => (i ? v - to[i] : near0(v - to[0]))), most = Math.min(1, SWING / Math.max(0.01, Math.abs(all[0]))), clear = near(); let go = 0;
      /** Đi `k` phần đường tới khuôn hình mới mà suốt đường không lọt vào vật, từ máy nhìn vào thân cũng không bị che. */
      const free = (k: number) => { for (let i = 1; i <= 8; i++) { const u = (i / 8) * k, a = to[0] + all[0] * (1 - u), d = to[1] + all[1] * (1 - u), h = to[2] + all[2] * (1 - u); for (let r = 1.03; r > 0.4; r -= 0.07) if (!clear(b.x + Math.sin(a) * d * r, b.y + h * r + 2.2 * (1 - r), b.z + Math.cos(a) * d * r)) return false; } return true; };
      for (const k of [1, 0.75, 0.5, 0.3, 0.15]) if (free(k * most)) { go = k * most; break; }
      this.stay = [0, 1, 2].map((i) => all[i] * (1 - go)); this.off = all.map((v, i) => (i < 3 ? v * go : v));
    }
    const o = this.off.map((x, i) => to[i] + settle(x, this.v[i], D, t) + (this.stay[i] ?? 0)), s = Math.sin(o[0]), c = Math.cos(o[0]);
    return { x: b.x + s * o[1], y: b.y + o[2], z: b.z + c * o[1], lx: b.x + o[3] * c + o[5] * s, ly: b.y + o[4], lz: b.z - o[3] * s + o[5] * c, fov: o[6], shake: p.shake, roll: o[7] };
  }
}

export class TalkCam {
  private face: ReturnType<typeof faceOf> = null;
  private view: BossView | null = null;
  /** Đầu boss, theo trễ. */ private readonly head = new THREE.Vector3();
  private clear: (x: number, y: number, z: number) => boolean = () => true;
  private readonly p = new THREE.Vector3();
  private cut = -1;
  /** Máy đang ở bao nhiêu phần khoảng cách đã định. */ private arm = 1;
  private side = 1;
  private tall = 6;

  /** Rời cảnh nói: lần sau xếp lại từ đầu. */
  reset() { this.view = this.face = null; this.cut = -1; }
  private nodded: THREE.Object3D | null = null;
  private readonly nod = new THREE.Quaternion();
  private beat = 0;
  /** Đứng nói vẫn sống: đầu đưa nhẹ, chúi theo từng tiếng. `open`: miệng đang há bao nhiêu (0…1), null: thôi. Gọi sau khi đặt dáng; `still` gỡ phần thêm này trước khi đặt dáng khung sau. */
  alive(view: BossView, t: number, dt: number, open: number | null) {
    this.beat += ((open ?? 0) - this.beat) * (1 - Math.exp(-dt / 0.09)); const f = open === null ? null : faceOf(view); if (!f) return;
    this.nodded = f.head; f.head.quaternion.multiply(this.nod.setFromEuler(NOD.set(0.035 * Math.sin(t * 1.9) - 0.075 * this.beat, 0.05 * Math.sin(t * 1.25), 0.035 * Math.sin(t * 0.9 + 1))));
  }
  still() { this.nodded?.quaternion.multiply(this.nod.invert()); this.nodded = null; }
  /** Máy quay lúc cảnh đứng nói đã qua `k` phần (0…1). `near`: dựng phép thử một điểm có thoáng không, chỉ gọi lúc bắt đầu câu; `b`: chân và hướng của boss. null: bộ hình không có khớp hàm. */
  pose(kind: BossKind, view: BossView, k: number, dt: number, b: { x: number; y: number; z: number; yaw: number }, near: () => (x: number, y: number, z: number) => boolean): CamPose | null {
    const fresh = this.view !== view; if (fresh) { this.view = view; this.face = faceOf(view); this.cut = -1; }
    const f = this.face; if (!f) return null;
    f.head.updateWorldMatrix(true, false);
    const own = FILMS[kind].talk, cuts = own?.cuts ?? CUTS, n = Math.max(0, cuts.filter((v) => v.at <= k).length - 1), cut = n !== this.cut, c = cuts[n], u = Math.min(1, Math.max(0, (k - c.at) / ((cuts[n + 1]?.at ?? 1) - c.at)));
    this.head.lerp(f.head.getWorldPosition(this.p), cut ? 1 : 1 - Math.exp(-dt / FOLLOW));
    // Đứng thẳng dậy ra oai thì cao hơn thân lúc chờ: cỡ khung hình theo đầu đang ở đâu
    const tall = own?.size ?? Math.max(BOSS_BODY[kind].phases[0].height, this.head.y - b.y + 2); this.tall += (tall - this.tall) * (fresh ? 1 : 1 - Math.exp(-dt / 0.6)); const size = this.tall;
    // Ngắm giữa chân và đầu; thân dài thì đầu nhô ra trước chân nên ngang cũng lấy điểm giữa
    const h = this.head, at = { x: b.x + (h.x - b.x) * 0.6, y: b.y + (h.y - b.y) * c.aim, z: b.z + (h.z - b.z) * 0.6 }, mix = (v: readonly [number, number], e: number) => v[0] + (v[1] - v[0]) * e;
    const spot = (side: number, e: number) => { const a = b.yaw + side * (c.from + (c.to - c.from) * e + (own?.turn?.[n] ?? 0)), d = size * mix(c.far, e); return { x: at.x - Math.sin(a) * d, y: b.y + Math.max(0.5, size * (mix(c.up, e) + (own?.up ?? 0))), z: at.z - Math.cos(a) * d }; };
    /** Đi từ thân ra máy được bao nhiêu phần đường thì vướng. */
    const reach = (s: { x: number; y: number; z: number }) => { for (let i = 3; i <= 13; i++) { const r = i / 12; if (!this.clear(at.x + (s.x - at.x) * r, at.y + (s.y - at.y) * r, at.z + (s.z - at.z) * r)) return r - 0.13; } return 1; };
    if (cut) {   // mỗi cảnh chọn bên ít vướng hơn; nửa sau ưu tiên đổi bên
      if (fresh) this.clear = near();
      const cost = (side: number) => { let bad = 0; for (const v of [0, 0.5, 1]) bad += 1 - reach(spot(side, v)); return bad; };
      const first = n ? -this.side : this.side; this.side = c.side ?? (cost(first) <= cost(-first) + 0.05 ? first : -first); this.cut = n;
    }
    const s = spot(this.side, u), r = Math.min(1, Math.max(NEAR, reach(s))); this.arm = cut ? r : this.arm + (r - this.arm) * (1 - Math.exp(-dt / (r < this.arm ? 0.25 : 0.8)));
    for (const a of ['x', 'y', 'z'] as const) s[a] = at[a] + (s[a] - at[a]) * this.arm;
    // Chồm lên, ngửa cổ thì đỉnh đầu vẫn phải nằm trong khung (dải đen ăn mất hai phần mười chiều cao): thiếu bao nhiêu thì ngước máy bấy nhiêu
    const fov = mix(c.fov, u) + (own?.wide ?? 0), half = Math.atan(Math.tan((fov * Math.PI) / 360) * 0.78) * 0.9, flat = Math.hypot(at.x - s.x, at.z - s.z), top = Math.atan2(h.y + (own?.top ?? 0.17) * size - s.y, Math.max(1, Math.hypot(h.x - s.x, h.z - s.z)));
    return { ...s, lx: at.x, ly: Math.max(at.y, s.y + flat * Math.tan(top - half)), lz: at.z, fov, shake: 0 };
  }
}
