/**
 * Luyện aim (docs/SANH_GAME.md, mục Luyện aim): ba bài tập và mọi con số của chế độ.
 * Chỉ là dữ liệu: bảng chọn ở ui/aimPanel.ts, luật tính ở rules.ts, điều khiển trong trận ở session.ts.
 */
import type { WeaponId } from '../weapons';

export type DrillId = 'clear' | 'reflex' | 'spray';

export interface AimConfig {
  drill: DrillId;
  /** Súng cầm lúc vào; bấm B đổi khẩu khác thì nhớ khẩu đó. */
  gun: WeaponId;
  /** Hạ bia: bia đứng yên hay đi ngang; cự ly; cung hiện bia; hết lượt khi nào. */
  move: 'stand' | 'strafe';
  range: 'near' | 'mid' | 'far' | 'mix';
  arc: 'front' | 'half' | 'full';
  run: 'time' | 'kills' | 'free';
  /** Phản xạ: địch ló ra bao lâu, đứng cách dãy vách bao xa. */
  speed: 'slow' | 'normal' | 'fast';
  lane: 'near' | 'mid' | 'far';
  /** Ghìm súng: cách bảng bao xa, có chấm dẫn không. */
  wall: '10' | '20' | '30';
  guide: 'on' | 'off';
  /** Chung cho hai bài có bia người. */
  armor: 'on' | 'off';
  headOnly: 'on' | 'off';
  /** Băng đạn: như thật (phải nạp) hay không cần nạp. */
  ammo: 'real' | 'free';
}

export const DEFAULT_AIM: AimConfig = {
  drill: 'clear', gun: 'ak47', move: 'stand', range: 'mix', arc: 'half', run: 'time',
  speed: 'normal', lane: 'mid', wall: '20', guide: 'on', armor: 'on', headOnly: 'off', ammo: 'real',
};

export type AimOption = Exclude<keyof AimConfig, 'drill' | 'gun'>;

/** Nhãn từng lựa chọn, đúng thứ tự hiện trên bảng. */
export const AIM_OPTIONS: { [K in AimOption]: { label: string; values: [AimConfig[K], string][] } } = {
  move: { label: 'Bia', values: [['stand', 'Đứng yên'], ['strafe', 'Đi ngang']] },
  range: { label: 'Cự ly', values: [['near', 'Gần'], ['mid', 'Vừa'], ['far', 'Xa'], ['mix', 'Trộn']] },
  arc: { label: 'Bia hiện ở', values: [['front', 'Trước mặt'], ['half', 'Nửa vòng'], ['full', 'Cả vòng']] },
  run: { label: 'Mỗi lượt', values: [['time', '60 giây'], ['kills', '100 mạng'], ['free', 'Tự do']] },
  speed: { label: 'Địch ló ra', values: [['slow', 'Chậm'], ['normal', 'Vừa'], ['fast', 'Nhanh']] },
  lane: { label: 'Cự ly', values: [['near', '10 m'], ['mid', '17 m'], ['far', '24 m']] },
  wall: { label: 'Cách bảng', values: [['10', '10 m'], ['20', '20 m'], ['30', '30 m']] },
  guide: { label: 'Chấm dẫn', values: [['on', 'Hiện'], ['off', 'Ẩn']] },
  armor: { label: 'Giáp và mũ', values: [['on', 'Có'], ['off', 'Không']] },
  headOnly: { label: 'Tính trúng', values: [['off', 'Cả người'], ['on', 'Chỉ đầu']] },
  ammo: { label: 'Băng đạn', values: [['real', 'Phải nạp'], ['free', 'Vô hạn']] },
};

export const AIM_DRILLS: Record<DrillId, { name: string; desc: string; options: AimOption[] }> = {
  clear: { name: 'Hạ bia', desc: 'Bia hiện quanh sân, hạ con này thì con khác hiện ngay.', options: ['run', 'move', 'range', 'arc', 'headOnly', 'armor', 'ammo'] },
  reflex: { name: 'Phản xạ', desc: 'Địch ló ra sau vách rồi rút vào. Bắn trước khi khuất.', options: ['speed', 'lane', 'headOnly', 'armor', 'ammo'] },
  spray: { name: 'Ghìm súng', desc: 'Xả vào bảng, đưa tâm ngắm theo chấm xanh để đạn dồn vào giữa.', options: ['wall', 'guide', 'ammo'] },
};
export const DRILL_IDS = Object.keys(AIM_DRILLS) as DrillId[];

/** Số liệu của các bài (m, giây). */
export const AIM = {
  /** Đếm ngược trước khi tính giờ. */
  countdown: 3,
  /** Mắt cách bia: [gần nhất, xa nhất]. */
  ranges: { near: [8, 13], mid: [13, 20], far: [20, 28.5], mix: [8, 28.5] } as Record<AimConfig['range'], [number, number]>,
  /** Nửa góc của cung hiện bia (độ), tính từ hướng bắc. */
  arcs: { front: 38, half: 90, full: 180 } as Record<AimConfig['arc'], number>,
  /** Số bia sống cùng lúc theo cung. */
  alive: { front: 3, half: 5, full: 8 } as Record<AimConfig['arc'], number>,
  runSeconds: 60,
  runKills: 100,
  /** Hai bia sống cách nhau ít nhất (m); chỗ mới cách chỗ vừa hạ ít nhất. */
  spacing: 2.2,
  freshSpacing: 4,
  /** Xác nằm lại chừng này rồi mới dùng lại. */
  bodyTime: 1.1,
  /** Bia đi ngang: mỗi chiều đi từ .. tới .. giây, nghỉ khi đổi chiều; phần tốc độ chạy. */
  strafe: { min: 0.55, max: 1.5, stop: 0.12, speed: 0.72 },
  reflex: {
    count: 30,
    /** Thấy được bao lâu trước khi rút (giây). */
    show: { slow: 1.5, normal: 1, fast: 0.65 } as Record<AimConfig['speed'], number>,
    /** Nghỉ giữa hai lần ló, ngẫu nhiên trong khoảng. */
    gap: [0.6, 1.7] as [number, number],
    /** Phần tốc độ chạy lúc ló ra. */
    speed: 0.9,
    /** Thò ra quá mép vách bao xa (m, tính tới tâm người). */
    out: 0.62,
    laneMeters: { near: 10, mid: 17, far: 24 } as Record<AimConfig['lane'], number>,
  },
  spray: {
    /** Bán kính vòng tính trúng (m) khi đứng cách bảng 10 m; đứng xa gấp mấy thì vòng rộng gấp bấy nhiêu, vì độ tản của súng tính theo góc. */
    ring: 0.25,
    /** Ngừng bắn chừng này thì chốt loạt (giây); loạt ngắn hơn chừng này viên thì không chấm. */
    endAfter: 0.55,
    minShots: 5,
    /** Loạt dài từ chừng này viên mới được ghi kỷ lục. */
    recordShots: 15,
  },
} as const;

/** Khẩu này có giật theo đường để tập ghìm không (bắn liên thanh, một viên mỗi phát). */
export const canSpray = (d: { automatic: boolean; pellets?: number; pattern: unknown[] }) => d.automatic && (d.pellets ?? 1) === 1 && d.pattern.length > 1;
