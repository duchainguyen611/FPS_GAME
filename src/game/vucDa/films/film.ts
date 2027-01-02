import * as THREE from 'three';
import type { Brush, V3 } from '../art/kit';
import type { Scene } from '../cutscene';
import type { BossKind, BossView, Skill } from '../zodiac';
import { toWorld } from '../../../world/kheVong/layout';

/**
 * Phim ra mắt của 12 boss, mỗi con một tệp trong thư mục này (người dùng 2027-01-01: "cutscreen như 1 bộ phim ngắn", "từ ngoài map đi vào map", "nói gì thì khoe vậy làm vậy").
 * Một tệp phim giữ mọi thứ riêng của phim đó: máy quay, nhịp, tiếng, bài ra oai lúc nói và hiệu ứng. Bóng chỉ dành cho tay khỉ và hai đầu chó (spirit.ts); con khác tự diễn câu nói bằng thân mình. Dáng của thân nằm ở nhánh `intro` trong bosses/<boss>.ts.
 * Giờ phim: −`open` là lúc mở màn (sân còn vắng), 7,5 là hết phim; xem entrance.ts.
 */

/** Mã tiếng. m điềm báo lúc sân vắng, r hiện ra, v phóng, d đáp, k nét riêng, a và b hai cú lúc đứng nói, c đổ gục, e nét riêng lúc chết; s một bước (một nhịp cánh, một cú trườn) trên đường vào sân, t động tác mở đầu lúc nói, u cú lớn nhất lúc nói. */
export type FilmNote = 'm' | 'r' | 'v' | 'd' | 'k' | 'a' | 'b' | 'c' | 'e' | 's' | 't' | 'u';
/** Một tiếng: giờ phim, mã, độ to, nhanh chậm (dưới 1: trầm và dài hơn). */
export type FilmCue = readonly [at: number, note: FilmNote, gain?: number, rate?: number];
/** Một thế ra oai lúc nói, mượn đúng dáng ra chiêu của boss. `from`, `to`: phần của cảnh đứng nói (0…1); `hit`: lúc ra đòn, bỏ trống là chỉ giơ lên giữ thế. */
export interface Flourish { act: Skill; from: number; hit?: number; to: number }
export const show = (act: Skill, from: number, hit: number | undefined, to: number): Flourish => ({ act, from, hit, to });

/** Một cảnh của máy quay lúc boss đứng nói: bắt đầu ở phần nào của câu, góc chếch đầu và cuối (rad), máy cách mấy lần chiều cao thân, cao bằng mấy phần thân, ngắm vào mấy phần đoạn từ chân lên đầu, góc ống kính. */
export interface TalkCut { at: number; from: number; to: number; far: readonly [number, number]; up: readonly [number, number]; aim: number; fov: readonly [number, number]; /** Ép đứng về một bên của boss; bỏ trống: máy tự chọn bên thoáng, cảnh sau đổi bên. */ side?: 1 | -1 }
/** Chỉnh riêng cho máy quay lúc nói (talkCam.ts): cỡ thân tính khung hình (m), góc ống kính cộng thêm, máy cao thêm mấy phần cỡ, chừa trên khớp đầu mấy phần cỡ, chếch thêm sang bên ở từng cảnh (rad), hoặc thay hẳn các cảnh. */
export interface TalkOwn { size?: number; wide?: number; up?: number; top?: number; turn?: readonly number[]; cuts?: readonly TalkCut[] }

export interface BossFilm {
  /** Máy quay, nhịp rung, lúc hiện tên; `open`: mở màn sớm hơn giờ 0 chừng này giây; `slow`: các đoạn quay chậm. */
  scene: Pick<Scene, 'shots' | 'beats' | 'title'> & Partial<Pick<Scene, 'open' | 'slow' | 'follow'>>;
  /** Giờ phim lúc boss đã vào sân xong và đứng lại. */ stood: number;
  /** Đoạn phim boss đứng tại chỗ: suốt cảnh nói, `introT` chỉ đưa qua đưa lại trong đoạn này. */ calm: readonly [number, number];
  /** Trước giờ này thì giấu hẳn thân; bỏ trống: thân có mặt từ đầu phim. */ from?: number;
  /** Tiếng theo giờ phim; `say`: tiếng trong lúc nói, `at` là phần của câu (0…1). */ cues: readonly FilmCue[]; say?: readonly FilmCue[];
  /** Bài ra oai mượn dáng ra chiêu; để trống nếu thân tự diễn theo `b.boast` trong nhánh intro. */ boast?: readonly Flourish[];
  /** Các cú nhấn lúc nói (phần của câu): rung, bụi chân và tiếng a, b đúng lúc đó; bỏ trống thì lấy `hit` trong `boast`. */ hits?: readonly number[];
  talk?: TalkOwn;
  /** Độ tối phủ lên hình ở giờ phim `t`, 0…1. */ gloom?(t: number): number;
  /** Vật riêng dựng sẵn một lần (ví dụ trang sách có chữ); `draw` tự đặt chỗ và bật `visible`. */ extra?(): THREE.Object3D;
  /** Vẽ hiệu ứng mỗi khung, từ đầu phim tới hết phim. */ draw?(pen: Brush, r: Reel): void;
}

export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** Đoạn 0…1 mượt khi `v` đi từ a tới b. */
export const span = (v: number, a: number, b: number) => { const k = clamp((v - a) / (b - a)); return k * k * (3 - 2 * k); };
/** Lên trong a…b rồi xuống trong c…d. */
export const bump = (v: number, a: number, b: number, c: number, d: number) => span(v, a, b) - span(v, c, d);
/** Số giả ngẫu nhiên cố định theo hạt giống. */
export const rnd = (seed: number, i = 0) => { const v = Math.sin(seed * 12.9898 + i * 78.233 + 1.7) * 43758.5453; return v - Math.floor(v); };

/** Một khung của phim đang chiếu, đưa cho `draw`. */
export class Reel {
  /** Giờ phim. */ i = 0; /** Giờ phim của khung trước. */ was = 0;
  /** Đã nói mấy phần câu (0…1); −1: không phải lúc nói. */ say = -1; private said = -1; /** Câu nói dài mấy giây thật. */ secs = 3;
  /** Giây của trận và của khung. */ t = 0; dt = 0;
  /** Chân boss ở chỗ đứng cuối và hướng mặt. Chỗ thân đang vẽ: `r.view.root.position`. */ x = 0; y = 0; z = 0; yaw = 0; stage = 1;
  /** Tên từng người trong đội. */ names: string[] = [];
  /** Đang bật Giảm hiệu ứng. */ calm = false;
  kind: BossKind = 'than'; view!: BossView; extra: THREE.Object3D | null = null;
  /** Mặt sân ở một điểm của thế giới. */ floor: (x: number, z: number) => number = () => 0;
  /** Rung màn hình; `at`: ở đâu, bỏ trống là ngay chỗ boss đứng cuối. */ shake: (k: number, at?: { x: number; z: number }) => void = () => {};

  /** Sang khung mới. */
  turn(i: number, say: number, t: number, dt: number) {
    const fresh = i < this.was - 0.05 || i > this.i + 1;   // chiếu lại từ đầu, hoặc vào giữa phim
    this.was = fresh ? i - 1e-4 : this.i; this.said = fresh ? -1 : this.say; this.i = i; this.say = say; this.t = t; this.dt = dt;
  }
  /** Đúng khung mà giờ phim đi qua mốc này. */
  at(time: number) { return this.was < time && this.i >= time; }
  /** Đúng khung mà câu nói đi qua phần này (0…1). */
  on(part: number) { return this.say >= part && this.said < part; }
  /** Nhịp lặp mỗi `gap` giây phim từ `from` tới `to`: số thứ tự của nhịp vừa tới, −1 nếu khung này không có. */
  every(from: number, to: number, gap: number) { const n = Math.floor((Math.min(this.i, to) - from) / gap + 1e-6), m = Math.floor((this.was - from) / gap + 1e-6); return n >= 0 && n > m && from + n * gap <= to + 1e-6 ? n : -1; }
  private bones = new WeakMap<THREE.Object3D, Map<string, THREE.Object3D | null>>(); private readonly v = new THREE.Vector3();
  /** Chỗ của một khớp (theo tên, hoặc chính vật đó) trong thế giới ở khung này, lệch thêm `dx, dy, dz` trong hệ của khớp; không có khớp tên đó thì trả chân boss. */
  joint(o: string | THREE.Object3D, dx = 0, dy = 0, dz = 0): V3 {
    let b = typeof o === 'string' ? null : o; if (typeof o === 'string') { const root = this.view.root; let l = this.bones.get(root); if (!l) this.bones.set(root, (l = new Map())); if (!l.has(o)) l.set(o, root.getObjectByName(o) ?? null); b = l.get(o)!; }
    if (!b) return { x: this.x, y: this.y, z: this.z }; b.updateWorldMatrix(true, false); const p = this.v.set(dx, dy, dz).applyMatrix4(b.matrixWorld); return { x: p.x, y: p.y, z: p.z };
  }
  /** Điểm của thế giới từ toạ độ sân: x sang phải, y đi sâu vào mỏ, h độ cao. */
  yard(x: number, y: number, h: number): V3 { return toWorld(this.stage, x, y, h); }
  /** Điểm của thế giới từ toạ độ theo boss ở chỗ đứng cuối: x sang phải sân, y ra trước mặt nó, h cao hơn chân. */
  near(x: number, y: number, h: number): V3 { const s = Math.sin(this.yaw), c = Math.cos(this.yaw); return { x: this.x - s * y - c * x, y: this.y + h, z: this.z - c * y + s * x }; }
}
