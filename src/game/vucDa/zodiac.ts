import type * as THREE from 'three';
import type { Voice } from './mouth';

/**
 * Hợp đồng chung giữa luật và hình của Vượt ải 2.3 (KheVong_23.md mục 6, So_Quai.md): 12 boss con giáp × 3 pha, 60 loài quái.
 * Luật (boss, quái) chỉ đọc phần thân ({@link BossBody}, {@link MobBody}); hình chỉ đọc tư thế ({@link BossPose}, {@link MobPose}).
 * Hệ trục thân: gốc ở mặt đất giữa thân, yaw = 0 nhìn về −Z, +X bên phải của con vật khi nhìn từ sau lưng nó, mét.
 */
export const BOSS_IDS = ['ty_rat', 'suu', 'dan', 'mao', 'hac_long_dia_tam', 'ti_snake', 'ngo', 'mui', 'than', 'dau', 'tuat', 'thiet_giac'] as const;
export type BossKind = (typeof BOSS_IDS)[number];
/** Sáu chiêu theo thẻ; X, Y: đòn phụ dự phòng gần (chạm vuốt) và xa (ném quặng). */
export type Skill = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'X' | 'Y';
/** Hộp trong hệ trục thân: nhỏ x, y, z rồi lớn x, y, z. */
export type Box6 = [number, number, number, number, number, number];

/** Vùng trúng đạn của một pha. `parts`: thân; `weak`: điểm yếu của pha (đè lên thân, chỉ tính khi giáp mở); `locks`: chốt gắn trên thân, bắn vỡ để mở giáp. */
export interface BodyPhase { height: number; parts: [string, ...Box6][];
  /** Thân lúc lộ điểm yếu, khi tư thế gục khác hẳn lúc đứng (không có: vẫn dùng `parts`). Phải đủ các vùng như `parts`. */
  slump?: [string, ...Box6][];
  weak: Box6[]; locks?: Record<string, Box6[]> }
/** `solid`: nửa bề rộng thân chặn người (m, 0: không chặn). */
export interface BossBody { solid: number; phases: [BodyPhase, BodyPhase, BodyPhase] }

/**
 * intro: phim ra mắt; ready, recover: nghỉ; track: ngắm theo; warn: đã khoá vùng đánh, đang báo; active: đang gây sát thương;
 * solve: đứng chờ đội làm bước cuối của câu đố (mắc bẫy, choáng nhẹ); exposed: giáp mở, lộ điểm yếu; shift: biến hình qua pha (2 giây); dead.
 */
export type BossState = 'intro' | 'ready' | 'select' | 'track' | 'warn' | 'active' | 'recover' | 'solve' | 'exposed' | 'shift' | 'dead';
/** Tư thế boss, có ở cả máy chủ và máy khách. Thời gian là giây của trận (`t` truyền vào update). */
export interface BossPose {
  readonly kind: BossKind;
  x: number; y: number; z: number; yaw: number;
  /** 0, 1, 2. */ phase: number;
  state: BossState; at: number; until: number;
  /** Chiêu đang làm, '' khi không. */ action: Skill | '';
  /** Nhịp thứ mấy của chiêu (0…) và lúc nhịp đó bắt đầu báo / bắt đầu đánh / hết đánh. */
  beat: number; beatAt: number; beatFire: number; beatEnd: number;
  /** Vị trí người đang bị nhắm (hướng nhìn của đầu). */ look: { x: number; z: number } | null;
  weak: { id: string; until: number } | null;
  /** Chốt trên thân: lit đang sáng, bắn được; broken đã vỡ. Chốt không có mặt thì ẩn. */
  locks: Record<string, 'lit' | 'broken'>;
  /** Bản sao đang chạy trên sân (Dần C, Mão B): vị trí, hướng, có phải thân thật. */
  ghosts: { x: number; z: number; yaw: number; real: boolean }[];
  /** Chiều dài thật của các làn bắn thẳng ở chiêu này (vật che chặn sớm thì ngắn lại); phần hình điền trước mỗi khung. */
  lanes?: readonly number[];
  /** Giờ phim ra mắt, tới {@link INTRO}; âm là đoạn mở màn, boss chưa vào sân. */ readonly introT: number;
  /** Đang đứng nói trong phim ra mắt, đã qua mấy phần câu (0…1); bỏ trống: không nói. Xem boast.ts. */ boast?: number;
  /** Phần máu còn lại 0…1. */ readonly frac: number;
  /** Đang ra tay làm đạo cụ của mình (quăng móc, phóng lông ghim, đùn đất…), xem {@link MADE}. */ readonly making?: Making | null;
}
/** Boss đang làm ra món ở (x, y, z): `t` giây kể từ lúc ra tay, âm là đang lấy đà. */
export interface Making { t: number; x: number; y: number; z: number }
const IDLE: BossState[] = ['ready', 'select', 'recover', 'track'];
/** Việc đang làm nếu boss rảnh tay để diễn nó; đang ra chiêu, mắc kẹt hay đổi hình thái thì thế người theo việc đó. */
export const craft = (b: BossPose): Making | null => { const k = IDLE.includes(b.state) ? b.making : null; return k ?? null; };
/** Độ dài phim ra mắt chung (giây): 0–3 xuất hiện, 3–5 nhìn quanh và cận mặt, 5–6,6 gầm, 7,5 vào thế sẵn sàng. */
export const INTRO = 7.5;
/** Hình một boss. `update` chỉ đọc tư thế; `reset` khi dựng lại trận. `mouth`: chỗ phun lửa / nọc trong thế giới (nếu có). */
export interface BossView {
  root: THREE.Object3D;
  /** Cao độ bề mặt dùng khi bộ phận rơi xa gốc thân, ví dụ mão của Xà Hậu. */
  update(b: BossPose, t: number, dt: number, floorAt?: (x: number, z: number) => number, /** Đang kêu thì hàm theo tiếng, xem mouth.ts. */ voice?: Voice | null): void;
  reset(): void;
  mouth?(out: THREE.Vector3): THREE.Vector3;
}

/** Vùng trúng đạn của một loài quái. `cut`: bộ phận ngắt chiêu (bắn đủ breakHP khi đang báo đòn thì hỏng chiêu). `fly`: độ cao bay của gốc thân (m). */
export interface MobBody { height: number; radius: number; fly?: number; parts: [string, ...Box6][]; cut: Box6;
  /** Vùng chỉ có trong lúc báo đòn, khi con vật giơ một bộ phận lớn lên (nắp hòm dựng làm khiên). */ raised?: [string, ...Box6][];
  /** Chỗ lóe sáng lúc báo đòn, hệ của con vật (x phải, −z trước); bỏ trống: trước ngực. */ spark?: [number, number, number] }
/** Tư thế một con quái. */
export interface MobPose {
  /** Giây của trận và số riêng từng con (lệch pha hoạt ảnh). */ t: number; seed: number;
  /** m/s và bước chân cộng dồn (vòng, 1 = một chu kỳ hai chân). */ speed: number; gait: number;
  /** 0…1: tiến độ báo đòn đặc biệt; 0 khi không báo. */ wind: number;
  /** Đòn đánh thường: 0…1 lấy đà và giáng (1: đúng lúc mất máu), 1…1,4 thu tay về; 0 khi không. */ swing: number;
  /** 1 → 0 trong 0,45 giây sau khi đòn nổ ra. */ strike: number;
  /** Giây từ lúc chiêu riêng nổ ra, cho chiêu có nhiều nhịp; bỏ trống: lâu rồi. */ since?: number;
  /** 1 khi đang choáng (bị ngắt chiêu), giảm về 0. */ stun: number;
  /** 0 còn sống … 1 đã đổ xuống (0,7 giây). */ dead: number;
}
export type MobNodes = Record<string, THREE.Object3D>;
/**
 * Hình một loài quái: `build` nặn khuôn một lần (các con sau dùng chung lưới), `nodes` là các khớp có tên mà `animate` điều khiển.
 * `animate` phải đặt lại mọi khớp nó dùng từ tư thế (không cộng dồn). Vị trí, hướng, độ cao bay và lúc chìm xuống đất do phần chung lo.
 */
/** Nhịp gục riêng của một loài: `secs` giây diễn xong, thân đổ từ phần `from` và chạm đất ở phần `hit` của cú gục, nằm lại `lie` giây rồi mới chìm; `on`: các khớp đỡ thân khi đã nằm. */
export interface Down { secs: number; from: number; hit: number; lie: number; on: string[];
  /** Xương của món cầm, cánh, roi, áo choàng: chạm đất thì gập theo mặt đất thay vì xuyên xuống. Khớp cha ghi trước khớp con. */ nam?: string[] }
export interface SpeciesDef { /** Bỏ trống: đổ nghiêng kiểu chung trong 0,7 giây. */ down?: Down; /** Quãng đường một chu kỳ bước (m), để chân không trượt; bỏ trống: theo cỡ thân. */ stride?: number;
  build(): { root: THREE.Group; glow: THREE.MeshBasicMaterial; nodes: MobNodes };
  animate(n: MobNodes, p: MobPose, glow: THREE.MeshBasicMaterial): void;
}
export type Role = 'N1' | 'N2' | 'V1' | 'V2' | 'E';
export const ROLES: readonly Role[] = ['N1', 'N2', 'V1', 'V2', 'E'];
