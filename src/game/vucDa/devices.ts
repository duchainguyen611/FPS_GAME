import type * as THREE from 'three';
import type { AABB } from '../../world/collision';

/**
 * Đạo cụ trên sân của Vượt ải 2.3: máy của các hiệp và đồ giải giáp của 36 pha boss (KheVong_23.md mục 6, 7).
 * Hợp đồng chung giữa luật (puzzles.ts, mode.ts) và hình (deviceModels.ts): luật chỉ đổi trạng thái, hình chỉ đọc.
 */
export type DeviceLook =
  | 'breaker' | 'post' | 'cover' | 'mound' | 'lever' | 'plate' | 'valve' | 'grid' | 'padlock' | 'brace' | 'lamp' | 'bellshadow' | 'mirror' | 'lamppost'
  | 'slab' | 'bronze' | 'winch' | 'vase' | 'shell' | 'railswitch' | 'sand' | 'brake' | 'bell' | 'hotvalve' | 'crystal' | 'crystalHigh' | 'heater' | 'hook' | 'belt' | 'crackbox'
  | 'scale' | 'weight' | 'feather' | 'plank' | 'latch' | 'horn' | 'rod' | 'insulator' | 'pole' | 'pillar' | 'button' | 'beacon' | 'cart';
/** use: giữ F; shoot: bắn vỡ; stand: đứng lên; bait: dụ boss đánh trúng; none: chỉ để nhìn. */
export type DeviceAct = 'use' | 'shoot' | 'stand' | 'bait' | 'none';
/**
 * off: có mặt nhưng chưa tới lượt (tối); ready: đang cần (viền sáng nhấp nháy); held: đã chốt tạm, tới `until` thì nhả (tời, tấm áp lực);
 * done: xong (sáng xanh, đã mở / đã mắc); broken: đã vỡ hoặc chọn sai.
 */
export type DeviceState = 'off' | 'ready' | 'held' | 'done' | 'broken';
export const DEVICE_STATES: readonly DeviceState[] = ['off', 'ready', 'held', 'done', 'broken'];
export const DEVICE_ACTS: readonly DeviceAct[] = ['use', 'shoot', 'stand', 'bait', 'none'];
export interface Device {
  id: number; /** Mốc trên sân: 'W1', '2A'… */ tag: string; look: DeviceLook; act: DeviceAct; label: string;
  x: number; y: number; z: number; state: DeviceState;
  /** Máu còn lại của đồ bắn vỡ, 0…1. */ hp: number; until: number; user: number;
  /** Boss bắt đầu làm ra món này lúc nào (giờ trận); bỏ trống: máy móc của sân. Xem {@link MADE}. */ born?: number;
  /** Máy móc của sân bắt đầu trồi từ nền lên lúc nào (giờ trận); bỏ trống: đồ có sẵn hoặc đồ boss làm. Xem {@link RISE}. */ up?: number;
  /** 1: đây là cái ĐÚNG và dấu hiệu đang hiện ra (mô đất rung, gương không bóng, vỏ có nhịp tim, van đúng ký hiệu); 0: không có dấu hiệu. */ tell: 0 | 1;
}
/**
 * Khối của từng đạo cụ (m). r, y0, y1: vùng trúng đạn (trụ đứng) và chỗ đứng gần; `solid`: nửa bề rộng chặn người (0: đi qua được); `wall`: treo trên cao / trên tường.
 * Hình trong deviceModels.ts phải khớp các số này.
 */
export interface LookSpec { r: number; y0: number; y1: number; solid: number }
const L = (r: number, y0: number, y1: number, solid = 0): LookSpec => ({ r, y0, y1, solid });
export const LOOKS: Record<DeviceLook, LookSpec> = {
  breaker: L(0.55, 0, 1.7, 0.6), post: L(0.45, 0, 2.6, 0.45), cover: L(1.1, 0, 0.1), mound: L(1.1, 0, 0.9), lever: L(0.45, 0, 1.4, 0.45), plate: L(1.2, 0, 0.12), valve: L(0.6, 0, 1.5, 0.6),
  grid: L(1.6, 0, 0.12), padlock: L(0.55, 0.3, 1.5, 0.4), brace: L(0.7, 0, 1.8, 0.4), lamp: L(0.55, 0, 2, 0.5), bellshadow: L(0.8, 1.2, 2.8), mirror: L(0.75, 0, 2.3, 0.6), lamppost: L(0.4, 0, 4.2, 0.35),
  slab: L(1.7, 0, 0.14), bronze: L(0.8, 0, 2.2, 0.65), winch: L(0.85, 0, 1.4, 0.8), vase: L(0.65, 0, 1.5, 0.6), shell: L(0.9, 0, 1.6, 0.7), railswitch: L(0.5, 0, 1.5, 0.45), sand: L(2.2, 0, 0.3),
  brake: L(0.6, 0, 1.6, 0.6), bell: L(0.6, 0, 2.2, 0.5), hotvalve: L(0.65, 0, 1.3, 0.55), crystal: L(0.7, 0, 1.3, 0.6), crystalHigh: L(0.7, 0, 2.6, 0.6), heater: L(0.7, 0, 1.6, 0.65), hook: L(0.6, 4.2, 5.6),
  belt: L(1.6, 0, 0.5), crackbox: L(0.9, 0, 1.6, 0.9), scale: L(0.7, 0, 1.4, 0.6), weight: L(0.65, 1.6, 3.2, 0.5), feather: L(0.5, 0.6, 2.4, 0.35), plank: L(1.5, 0, 0.14), latch: L(0.5, 0, 1.3, 0.5),
  horn: L(0.6, 0, 2.2, 0.5), rod: L(0.4, 0, 3.4, 0.4), insulator: L(0.55, 0.8, 2.6, 0.45), pole: L(0.5, 0, 2.2, 0.45), pillar: L(1, 0, 3, 0), button: L(0.5, 0.5, 1.6, 0.45), beacon: L(0.4, 0, 0.1), cart: L(1.3, 0, 1.8, 0),
};
/**
 * Đồ do boss làm ra (người dùng 2027-01-02: "nếu là vật cứng ở map thì thôi còn không thì phải để boss làm ra chứ không tự hiện"): mất bao lâu từ lúc boss ra tay
 * tới lúc món đó xong (giây). Loại không có ở đây là máy móc của sân: lúc bắn quái con chưa có, tới hình thái của nó thì trồi từ nền lên (xem {@link RISE}), rồi đứng yên tới hết trận.
 */
export const MADE: Partial<Record<DeviceLook, number>> = { mound: 1.1, bellshadow: 1, mirror: 1.25, shell: 1.15, crystal: 1.15, crystalHigh: 1.3, hook: 1.6, feather: 0.9, crackbox: 1.25, hotvalve: 1.1 };
/** Máy móc mà boss gắn thêm một phần vào: bệ đá nhận lông ghim, van bị đóng băng. Bản thân nó trồi lên trước như đồ của sân. */
export const KEPT: Partial<Record<DeviceLook, true>> = { feather: true, hotvalve: true };
/** Đồ cứng mà xong việc là thành mảnh vỡ: sang hình thái khác thì để nguyên đống vỡ, không lành lại. */
export const SHATTER: Partial<Record<DeviceLook, true>> = { vase: true, insulator: true, feather: true };
/** Máy móc của sân trồi từ nền lên mất bao lâu (giây). Người dùng 2027-01-02: "lúc bắn quái con không có thì bạn thêm hiệu ứng để nó xuất hiện nhé không xuất hiện bất thình lình". */
export const RISE = 1;
/** Món này đã đứng đó thật chưa: đồ đang trồi lên hay boss đang làm dở thì chưa chắn đường, chưa che tầm nhìn. */
export const stands = (d: Device, t: number) => (d.up === undefined || t >= d.up + RISE * 0.5) && (d.born === undefined || !!KEPT[d.look] || t >= d.born + (MADE[d.look] ?? 0) * 0.6);
/** Khối che tầm nhìn của các đạo cụ còn đứng trên sân; tấm lát, ổ cát thấp thì bỏ. Cột treo tính từ mặt sàn, móc trên cao chỉ tính phần treo. */
export function deviceBoxes(devices: readonly Device[]): AABB[] {
  return devices.filter((d) => d.state !== 'broken' && LOOKS[d.look].y1 > 0.6).map((d) => { const k = LOOKS[d.look]; return { minX: d.x - k.r, maxX: d.x + k.r, minZ: d.z - k.r, maxZ: d.z + k.r, minY: d.y + (k.y0 > 2.5 ? k.y0 : 0), maxY: d.y + k.y1, kind: 'crate' as const }; });
}
/** Hình một đạo cụ: `update` đặt mọi thứ từ trạng thái, không cộng dồn. Gốc ở mặt sàn, mặt chính nhìn về +Z (phía đội vào sân). */
export interface DeviceView { root: THREE.Object3D; /** `maker`: boss đang đứng đâu, để món nó phóng ra bay từ đó tới. */ update(d: Device, t: number, dt: number, maker?: { x: number; y: number; z: number } | null): void }
