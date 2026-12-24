/**
 * Bộ tư thế tay trái góc nhìn thứ nhất, học theo video CS2 (xem .scratch/VIDEO-MOC.md).
 *
 * Thay cho cách cũ (IK tự nối đích → tay đi thẳng xuyên súng / vung sát camera), mỗi động tác
 * (rút, nạp, khoe) của mỗi khẩu là một chuỗi khoá tư thế tay trái do người làm đặt theo khung video.
 * Tay đi theo đường cong qua các khoá (Catmull-Rom + easing), không nối thẳng.
 *
 * File này chỉ khai báo kiểu dữ liệu và bảng đăng ký; phần nội suy và gắn vào rig nằm ở
 * fpLeftPoseRig.ts (agent hạ tầng làm). Dữ liệu từng nhóm súng nằm ở src/game/fpLeftPoses/<nhóm>.ts.
 */

/** Điểm neo trên súng để đặt tay; toạ độ khoá tính trong hệ súng, lấy neo làm gốc. */
export type LeftAnchor =
  | 'grip'      // chỗ cầm tay trái lúc nghỉ (ốp / băng / báng phụ) — mặc định
  | 'mag'       // băng đạn (đi theo băng khi băng được tháo/cắm)
  | 'magwell'   // miệng ổ băng
  | 'bolt'      // tay khoá / núm lên đạn (node Bolt/Eject nếu có)
  | 'slide'     // bệ trượt súng lục
  | 'top'       // nóc hộp khoá
  | 'muzzle'    // đầu nòng
  | 'gun';      // gốc súng

/** Hướng lòng bàn tay so với súng. */
export type PalmDir = 'side' | 'down' | 'up' | 'in' | 'out';

/** Tư thế ngón: chuyển dần giữa các khoá, không bật trong 1 khung. */
export type FingerPose = 'grip' | 'open' | 'pinch' | 'flat' | 'cup' | 'relax';

export interface LeftKey {
  /** Thời điểm trong động tác, 0..1. */
  at: number;
  anchor?: LeftAnchor;
  /** Lệch so với neo, mét, hệ súng (x phải, y lên, z ra trước nòng). */
  pos: [number, number, number];
  palm?: PalmDir;
  fingers?: FingerPose;
  /** 0 = tay trái thả khỏi màn hình/để IK cũ quyết, 1 = bám đúng khoá. Mặc định 1. */
  w?: number;
  /**
   * (thêm 2026-12-24, tuỳ chọn) Vật trong tay trái TỪ khoá này: 'mag' băng đạn, 'shell' viên đạn shotgun, 'none' tay trống
   * (băng đã cắm / thả). Không khai báo ở mọi khoá → rig tự suy từ neo (xem LeftPoseDriver.magWindows).
   */
  hold?: 'mag' | 'shell' | 'none';
  /** Ghi chú: mốc video tương ứng (giây), để người sau đối chiếu. */
  ref?: string;
}

/**
 * (thêm 2026-12-24) 'idle': tư thế cầm nghỉ lặp vòng (thở nhẹ), chạy khi không làm gì khác.
 * 'fire': sau mỗi phát bắn (bơm shotgun / kéo khoá súng tỉa), dài `dur` giây kể từ phát bắn.
 * Nạp từng viên: 'reload' được rig chạy lại từ 0 mỗi viên (thời gian nạp của game tính theo viên).
 */
export type LeftAction = 'draw' | 'reload' | 'inspect' | 'idle' | 'fire';

export interface LeftClip {
  keys: LeftKey[];
  /** Tay trái đi qua các khoá theo đường cong (mặc định true). */
  curve?: boolean;
  /** (thêm 2026-12-24) Lặp vòng: khoá cuối nối về khoá đầu (dùng cho 'idle'). */
  loop?: boolean;
  /** (thêm 2026-12-24) Giây: chu kỳ của 'idle' (mặc định 4) hoặc độ dài 'fire' (mặc định 0,6). Động tác khác theo thời gian game. */
  dur?: number;
}

/** gunId → động tác → clip. */
export type LeftPoseTable = Partial<Record<string, Partial<Record<LeftAction, LeftClip>>>>;

const REGISTRY: LeftPoseTable = {};

/** Mỗi file nhóm súng gọi hàm này để đăng ký dữ liệu của mình. */
export function registerLeftPoses(table: LeftPoseTable): void {
  for (const [gun, acts] of Object.entries(table)) {
    REGISTRY[gun] = { ...(REGISTRY[gun] ?? {}), ...acts };
  }
}

/** Clip tay trái cho súng + động tác, hoặc undefined nếu chưa có (rig dùng cách cũ). */
export function leftClipFor(gun: string, action: LeftAction): LeftClip | undefined {
  return REGISTRY[gun]?.[action];
}
