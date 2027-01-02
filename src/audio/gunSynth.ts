/**
 * Thông số và hàm thuần cho tiếng nạp đạn và tiếng đạn trúng (tiếng súng bắn giữ bản gốc trong audio.ts) (không đụng Web Audio, test được bằng Vitest).
 * Audio3D đọc danh sách lớp ở đây rồi dựng node ngắn hạn.
 */
import type { WeaponDef } from '../game/weapons';

/** Một lớp âm: nhiễu qua bộ lọc, hoặc dao động trượt cao độ. `at` là độ trễ (giây) tính từ lúc bắn. */
export type Layer =
  | { type: 'noise'; at: number; dur: number; freq: number; q: number; gain: number; filter: BiquadFilterType }
  | { type: 'tone'; at: number; dur: number; f0: number; f1: number; gain: number; wave: OscillatorType };

/** Hàm ngẫu nhiên 0..1 (tiêm vào để test xác định). */
export type Rand = () => number;

/** Bảng hằng tinh chỉnh chung. */
export const GUN_TUNING = {
  /** Lệch cao độ / tần số mỗi tiếng ±. */
  pitchJitter: 0.06,
} as const;

const jit = (r: Rand, amt: number) => 1 + (r() * 2 - 1) * amt;

/** Kiểu nạp đạn quyết định chuỗi tiếng. */
export type ReloadStyle = 'rifle' | 'smg' | 'pistol' | 'shell' | 'bolt' | 'box' | 'topmag' | 'revolver' | 'dual';
export interface ReloadOpts { style?: ReloadStyle; duration?: number; shells?: number; shellTime?: number }

/** Thông số nạp đạn. Mốc thời gian tính theo phần của thời gian nạp (0..1). */
export const RELOAD_TUNING = {
  defaultDuration: 1.1,
  /** Không giãn quá dài để tiếng không rời rạc. */
  maxDuration: 6,
  maxShells: 8,
  /** Trễ trước viên đầu (game cộng 0,3 s cho súng nạp từng viên). */
  shellLead: 0.3,
  /** Kéo khóa nòng bằng tay của sniper bolt-action. */
  boltGuns: ['awp', 'ssg08', 'm200', 'kar98k'] as readonly string[],
  /** Súng đôi: hai băng rơi, lắp lần lượt từng khẩu (fpReloadDual.ts). */
  dualGuns: ['dual_berettas', 'kriss_dual'] as readonly string[],
  boxGuns: ['m249', 'negev', 'gatling', 'm240b', 'm240_tesla', 'forge_flame'] as readonly string[],
} as const;

/** Chọn kiểu nạp + thời gian từ định nghĩa súng. `missing` = số viên cần nạp (cho shotgun nạp từng viên). */
export function reloadOptsFor(def: Pick<WeaponDef, 'id' | 'kind' | 'reloadTime' | 'shellReload'>, missing = 1): ReloadOpts {
  if (def.shellReload) return { style: 'shell', shells: Math.max(1, missing), shellTime: def.reloadTime };
  const style: ReloadStyle = def.id === 'p90' ? 'topmag' : def.id === 'r8' ? 'revolver' : RELOAD_TUNING.dualGuns.includes(def.id) ? 'dual' : RELOAD_TUNING.boltGuns.includes(def.id) ? 'bolt'
    : RELOAD_TUNING.boxGuns.includes(def.id) ? 'box'
    : def.kind === 'pistol' ? 'pistol' : def.kind === 'smg' ? 'smg' : 'rifle';
  return { style, duration: def.reloadTime };
}

/** [phần thời gian, tần số, Q, độ to, độ dài, bộ lọc] — tiếng kim loại / nhựa của từng bước. */
type Step = [number, number, number, number, number, BiquadFilterType?];
const RELOAD_STEPS: Record<Exclude<ReloadStyle, 'shell'>, Step[]> = {
  rifle: [[0.08, 2600, 4, 0.28, 0.03], [0.12, 1300, 1.2, 0.18, 0.12], [0.5, 900, 1.5, 0.3, 0.06], [0.55, 3200, 5, 0.32, 0.03], [0.82, 2200, 4, 0.3, 0.035], [0.9, 2900, 4, 0.35, 0.04]],
  smg:   [[0.1, 3000, 4, 0.25, 0.03], [0.14, 1600, 1.2, 0.15, 0.1], [0.52, 1100, 1.5, 0.26, 0.05], [0.56, 3600, 5, 0.3, 0.03], [0.85, 3300, 4, 0.32, 0.035]],
  pistol: [[0.1, 3400, 5, 0.22, 0.025], [0.14, 1800, 1.5, 0.12, 0.07], [0.55, 1400, 2, 0.24, 0.04], [0.6, 3800, 5, 0.28, 0.025], [0.85, 4200, 5, 0.32, 0.03]],
  bolt:  [[0.06, 2000, 4, 0.3, 0.04], [0.12, 2600, 3, 0.25, 0.08], [0.45, 1000, 1.5, 0.3, 0.06], [0.5, 3000, 5, 0.3, 0.03], [0.78, 1800, 3, 0.32, 0.06], [0.84, 2400, 3, 0.25, 0.09], [0.92, 2800, 4, 0.38, 0.04]],
  // Khớp động tác fpReloadHeld.ts. P90: bật chốt, kéo băng ra, đầu băng vào, ấn khớp, vỗ
  topmag: [[0.17, 3000, 4, 0.26, 0.03], [0.22, 1500, 1.2, 0.15, 0.1], [0.6, 1200, 1.5, 0.2, 0.05], [0.65, 3400, 5, 0.32, 0.035], [0.77, 1100, 1.2, 0.26, 0.05]],
  // R8: bật ổ quay, đẩy vỏ, vỏ rơi leng keng, tra kẹp, vặn núm, đóng ổ
  revolver: [[0.09, 3400, 5, 0.24, 0.03], [0.15, 1900, 3, 0.2, 0.04], [0.25, 2300, 4, 0.24, 0.035], [0.4, 5200, 7, 0.1, 0.05], [0.44, 4600, 7, 0.08, 0.05], [0.59, 1500, 2, 0.26, 0.05], [0.62, 3800, 5, 0.22, 0.025], [0.77, 2600, 4, 0.34, 0.04]],
  // Khớp fpReloadDual.ts: hai nút nhả băng, hai băng rơi đất, rồi mỗi khẩu: băng vào miệng ổ, trượt tới đáy, vỗ khớp
  dual:  [[0.07, 3400, 5, 0.24, 0.025], [0.087, 3100, 5, 0.22, 0.025], [0.2, 1700, 2, 0.14, 0.06], [0.23, 2100, 2.5, 0.11, 0.05],
    [0.315, 1500, 2, 0.18, 0.04], [0.358, 1100, 1.5, 0.22, 0.05], [0.434, 3600, 5, 0.32, 0.03],
    [0.688, 1600, 2, 0.18, 0.04], [0.733, 1150, 1.5, 0.22, 0.05], [0.806, 3900, 5, 0.32, 0.03]],
  box:   [[0.12, 1600, 3, 0.32, 0.05], [0.2, 2200, 2, 0.2, 0.1], [0.45, 1200, 1, 0.22, 0.35, 'bandpass'], [0.72, 1500, 3, 0.4, 0.05], [0.88, 2300, 4, 0.35, 0.04]],
};

/** Chuỗi tiếng nạp đạn giãn theo thời gian nạp thật. Mặc định (không opts) như súng trường ~1,1 s. */
export function reloadLayers(rand: Rand, opts: ReloadOpts = {}): Layer[] {
  const p = () => jit(rand, GUN_TUNING.pitchJitter);
  const T = RELOAD_TUNING;
  const L: Layer[] = [];
  if (opts.style === 'shell') {
    const n = Math.min(T.maxShells, Math.max(1, opts.shells ?? 1));
    const dt = opts.shellTime ?? 0.5;
    for (let i = 0; i < n; i++) {
      const at = T.shellLead + i * dt;
      L.push({ type: 'noise', at: at - 0.06, dur: 0.05, freq: 1500 * p(), q: 1.5, gain: 0.14, filter: 'bandpass' }); // lấy đạn sột
      L.push({ type: 'noise', at, dur: 0.035, freq: 2400 * p(), q: 4, gain: 0.3, filter: 'bandpass' });              // nhét viên "tách"
    }
    const end = T.shellLead + n * dt;
    L.push({ type: 'noise', at: end, dur: 0.05, freq: 1800 * p(), q: 4, gain: 0.25, filter: 'bandpass' });            // lên đạn
    return L;
  }
  const dur = Math.min(T.maxDuration, opts.duration ?? T.defaultDuration);
  for (const [f, hz, q, g, d, filter] of RELOAD_STEPS[opts.style ?? 'rifle']) {
    L.push({ type: 'noise', at: f * dur, dur: d, freq: hz * p(), q, gain: g, filter: filter ?? 'bandpass' });
  }
  // Băng đạn chạm khe: cú "bịch" trầm (trừ súng ngắn)
  const thud = opts.style === 'dual' ? [0.434, 0.806] : opts.style === 'pistol' || opts.style === 'revolver' ? [] : [0.5];
  for (const f of thud) L.push({ type: 'tone', at: f * dur, dur: 0.06, f0: 180 * p(), f1: 90, gain: 0.18, wave: 'sine' });
  return L.sort((a, b) => a.at - b.at);
}

/** Nhóm vật liệu tiếng đạn trúng. */
export type ImpactMat = 'metal' | 'wood' | 'stone' | 'ground' | 'foliage' | 'default';

/** BoxKind / loại bề mặt của game → nhóm tiếng. */
export const IMPACT_MATERIAL: Record<string, ImpactMat> = {
  car: 'metal', truck: 'metal', moto: 'metal', metal: 'metal',
  wood: 'wood', stall: 'wood', crate: 'wood',
  wall: 'stone', planter: 'stone', boundary: 'stone',
  floor: 'ground', foliage: 'foliage',
};

export function impactLayers(material: string | undefined, rand: Rand): Layer[] {
  const p = () => jit(rand, GUN_TUNING.pitchJitter);
  const m = (material && IMPACT_MATERIAL[material]) || 'default';
  switch (m) {
    case 'metal': {
      const f = 2400 * p();
      return [
        { type: 'noise', at: 0, dur: 0.03, freq: 4500 * p(), q: 2, gain: 0.25, filter: 'bandpass' },
        { type: 'tone', at: 0, dur: 0.28, f0: f, f1: f * 0.97, gain: 0.07, wave: 'triangle' },   // ngân
        { type: 'tone', at: 0, dur: 0.18, f0: f * 1.53, f1: f * 1.5, gain: 0.035, wave: 'sine' },
      ];
    }
    case 'wood': return [
      { type: 'noise', at: 0, dur: 0.05, freq: 900 * p(), q: 2.5, gain: 0.3, filter: 'bandpass' },   // "cộc"
      { type: 'tone', at: 0, dur: 0.05, f0: 320 * p(), f1: 180, gain: 0.12, wave: 'sine' },
      { type: 'noise', at: 0.01, dur: 0.06, freq: 2600 * p(), q: 1.5, gain: 0.1, filter: 'bandpass' }, // dằm vụn
    ];
    case 'stone': return [
      { type: 'noise', at: 0, dur: 0.035, freq: 3200 * p(), q: 1.2, gain: 0.28, filter: 'bandpass' }, // "chát"
      { type: 'noise', at: 0.02, dur: 0.12, freq: 1800 * p(), q: 0.8, gain: 0.08, filter: 'highpass' }, // vụn rơi
    ];
    case 'ground': return [
      { type: 'noise', at: 0, dur: 0.07, freq: 600 * p(), q: 0.8, gain: 0.3, filter: 'lowpass' },      // "phụp"
      { type: 'noise', at: 0.02, dur: 0.1, freq: 1500 * p(), q: 1, gain: 0.07, filter: 'bandpass' },  // đất văng
    ];
    case 'foliage': return [
      { type: 'noise', at: 0, dur: 0.09, freq: 3500 * p(), q: 0.7, gain: 0.14, filter: 'bandpass' },  // lá xào
    ];
    default: return [{ type: 'noise', at: 0, dur: 0.05, freq: 2200, q: 2, gain: 0.25, filter: 'bandpass' }];
  }
}

/** Số node Web Audio một danh sách lớp sẽ tạo (noise = nguồn+lọc+gain, tone = dao động+gain). */
export const layerNodeCount = (L: Layer[]) => L.reduce((n, l) => n + (l.type === 'noise' ? 3 : 2), 0);

// ───────────── Tiếng bắn riêng từng khẩu ─────────────
// Dựng trên đúng công thức tiếng cũ (thân bandpass + tiếng nổ đầu highpass + nện trầm sin), độ to ngang hoặc hơn bản cũ;
// mỗi khẩu lệch thân tiếng 30–60 %, súng cỡ lớn thêm lớp "ùng" < 80 Hz, đuôi dài ngắn khác nhau, chi tiết nhận dạng
// (khóa nòng, ngân kim loại, lạch cạch…) to 0,35–0,45 để không bị tiếng nổ che. Lần 1 lệch 10–15 % nghe không ra khác.
// AK-47 và M4A1-S không có ở đây → giữ nguyên tiếng cũ (người dùng chọn 2026-12-19).

const N = (at: number, dur: number, freq: number, q: number, gain: number, filter: BiquadFilterType = 'bandpass'): Layer =>
  ({ type: 'noise', at, dur, freq, q, gain, filter });
const T = (at: number, dur: number, f0: number, f1: number, gain: number, wave: OscillatorType = 'sine'): Layer =>
  ({ type: 'tone', at, dur, f0, f1, gain, wave });
/** Lõi tiếng súng như bản cũ: thân, tiếng nổ đầu, nện trầm. */
const core = (bodyHz: number, bodyQ: number, len: number, bodyGain: number, crackHz: number, crackDur: number, crackGain: number,
  f0: number, f1: number, thumpDur: number, thumpGain: number): Layer[] =>
  [N(0, len, bodyHz, bodyQ, bodyGain), N(0, crackDur, crackHz, 0.7, crackGain, 'highpass'), T(0, thumpDur, f0, f1, thumpGain)];
/** Lớp "ùng" rất trầm cho súng cỡ lớn. */
const boom = (dur: number, f0: number, gain: number): Layer => T(0, dur, f0, f0 * 0.45, gain);
/** Lõi giảm thanh như bản cũ: tiếng phụt + nốt trầm ngắn. */
const hush = (hz: number, q: number, gain: number, f0: number, f1: number, tg: number): Layer[] =>
  [N(0, 0.07, hz, q, gain), T(0, 0.05, f0, f1, tg)];

/**
 * Khoá: mã súng; thêm `:s` khi đang gắn ống giảm thanh (tiếng 'silenced').
 * Khẩu / trạng thái không có ở đây (ak47, m4a1s, dao…) dùng tiếng cũ theo kiểu ShotSound.
 */
export const WEAPON_SHOTS: Record<string, Layer[]> = {
  // ── Súng trường ──
  /** Sáng, chát, khóa nòng rõ. */
  m4a4:   [...core(1500, 1.2, 0.16, 1.0, 6000, 0.05, 0.7, 180, 60, 0.09, 0.8), N(0.04, 0.03, 3500, 5, 0.4)],
  /** Tối, nặng, đuôi dài, có "ùng" trầm. */
  galil:  [...core(600, 0.6, 0.3, 1.1, 3000, 0.08, 0.5, 110, 35, 0.18, 1.0), boom(0.35, 70, 0.5), N(0, 0.45, 350, 0.7, 0.45, 'lowpass')],
  /** Nhanh, mỏng, chát cao. */
  famas:  [...core(1800, 1.4, 0.11, 0.95, 7000, 0.04, 0.7, 230, 80, 0.07, 0.8), N(0.025, 0.02, 4500, 7, 0.45)],
  /** Kim loại, có tiếng ngân. */
  sg553:  [...core(900, 2.0, 0.22, 1.0, 4000, 0.07, 0.55, 140, 45, 0.14, 0.95), T(0, 0.2, 1300, 1100, 0.25, 'triangle')],
  /** Bullpup: đục, bí, đuôi trầm. */
  aug:    [...core(700, 1.0, 0.2, 1.1, 2500, 0.06, 0.45, 125, 40, 0.15, 1.0), boom(0.3, 75, 0.35), N(0, 0.5, 450, 0.7, 0.5, 'lowpass')],
  // ── Tiểu liên ──
  /** Rất cao, "rít" ngắn. */
  mp7:    [...core(2600, 1.5, 0.08, 0.9, 8000, 0.03, 0.7, 260, 90, 0.06, 0.7), T(0, 0.04, 3500, 2500, 0.25, 'triangle')],
  /** Gọn, khóa nòng lách cách. */
  mp9:    [...core(2000, 1.0, 0.1, 0.9, 6500, 0.04, 0.6, 220, 70, 0.08, 0.8), N(0.025, 0.02, 4200, 6, 0.4)],
  /** Rè, dồn, lạch cạch trầm. */
  mac10:  [...core(900, 0.5, 0.12, 1.0, 3200, 0.05, 0.5, 160, 50, 0.1, 0.9), N(0.02, 0.06, 1800, 2, 0.45)],
  /** Tròn, đuôi vừa. */
  bizon:  [...core(1200, 0.7, 0.2, 0.95, 4500, 0.05, 0.5, 170, 50, 0.13, 0.9), N(0, 0.3, 600, 0.7, 0.35, 'lowpass')],
  /** Giảm thanh trầm hơn, phụt dày + khóa nòng. */
  'mp5sd:s': [...hush(1600, 0.8, 0.45, 300, 110, 0.3), N(0.03, 0.035, 3000, 5, 0.35)],
  /** Đạn .45: "bụp" trầm. */
  ump45:  [...core(700, 0.6, 0.18, 1.05, 3000, 0.05, 0.4, 120, 40, 0.14, 1.0), boom(0.2, 80, 0.3)],
  /** Cao, mảnh, có tiếng rít. */
  p90:    [...core(2200, 2.0, 0.1, 0.85, 7500, 0.04, 0.65, 250, 80, 0.07, 0.75), T(0, 0.08, 3000, 2000, 0.2, 'triangle')],
  // ── Shotgun ──
  /** Bơm: nổ sâu, "ùng" dài, tiếng bơm rõ. */
  nova:     [N(0, 0.45, 450, 0.5, 1.3), N(0, 0.1, 2800, 0.7, 0.6, 'highpass'), T(0, 0.3, 90, 28, 1.1), boom(0.4, 60, 0.5), N(0.5, 0.05, 1700, 4, 0.4), N(0.65, 0.05, 1300, 4, 0.4)],
  /** Nòng cưa: nổ toác rộng, gắt. */
  sawedoff: [N(0, 0.4, 350, 0.4, 1.4), N(0, 0.12, 2500, 0.7, 0.8, 'highpass'), T(0, 0.28, 80, 25, 1.2), N(0.4, 0.05, 2000, 4, 0.4), N(0.55, 0.05, 1500, 4, 0.4)],
  /** Băng đạn: gọn, sáng, tiếng lắp băng. */
  mag7:     [N(0, 0.25, 900, 0.9, 1.2), N(0, 0.07, 4500, 0.7, 0.6, 'highpass'), T(0, 0.16, 140, 45, 1.0), N(0.35, 0.04, 2500, 5, 0.4), N(0.5, 0.05, 1600, 4, 0.35)],
  /** Bán tự động: không bơm, khóa nòng bật ngay. */
  xm1014:   [N(0, 0.28, 650, 0.6, 1.15), N(0, 0.08, 3800, 0.7, 0.6, 'highpass'), T(0, 0.18, 115, 38, 1.05), N(0.05, 0.03, 2800, 5, 0.4)],
  // ── Súng máy ──
  /** Nặng, dây đạn lạch cạch. */
  m249:   [...core(750, 0.7, 0.3, 1.05, 3500, 0.06, 0.5, 120, 38, 0.16, 1.1), boom(0.25, 75, 0.3), N(0.04, 0.05, 2200, 3, 0.4)],
  /** Sáng hơn, rè. */
  negev:  [...core(1100, 1.0, 0.2, 1.0, 4800, 0.06, 0.55, 160, 50, 0.1, 1.05), N(0.03, 0.06, 1500, 2, 0.45)],
  // ── Bắn tỉa ──
  /** Rất to, "ùng" dài, kéo khóa nòng 2 nhịp. */
  awp:    [N(0, 0.6, 500, 0.5, 1.4), N(0, 0.1, 6000, 0.7, 0.8, 'highpass'), T(0, 0.4, 95, 25, 1.3), boom(0.6, 55, 0.6), N(0.75, 0.05, 2200, 5, 0.4), N(0.85, 0.05, 1800, 5, 0.35)],
  /** Nhẹ, giòn, sắc. */
  ssg08:  [N(0, 0.3, 1100, 0.8, 1.2), N(0, 0.06, 7000, 0.7, 0.8, 'highpass'), T(0, 0.2, 150, 45, 1.0), N(0.55, 0.05, 2800, 5, 0.4)],
  /** Bán tự động nặng: trầm, khóa nòng bật ngay. */
  g3sg1:  [N(0, 0.45, 650, 0.6, 1.3), N(0, 0.09, 4500, 0.7, 0.65, 'highpass'), T(0, 0.3, 110, 30, 1.15), boom(0.4, 65, 0.4), N(0.05, 0.03, 2400, 4, 0.4)],
  /** Bán tự động: sáng hơn G3, đuôi dài. */
  scar20: [N(0, 0.4, 850, 0.8, 1.25), N(0, 0.08, 5200, 0.7, 0.7, 'highpass'), T(0, 0.28, 125, 35, 1.1), N(0.045, 0.03, 3200, 5, 0.4), N(0, 0.5, 500, 0.7, 0.35, 'lowpass')],
  // ── Súng chỉ có ở chế độ giải trí ──
  // Dựng theo súng thật: đạn 5,56 và 7,62 bay nhanh hơn tiếng động nên có tiếng xé gió chát ở đầu; đạn .45 và 9×39 bay chậm nên chỉ
  // "bụp" trầm; nòng dài thì đầm, nòng ngắn thì gắt; rồi tới tiếng khoá nòng riêng. Đo độ khác nhau bằng scripts/gun-sounds.mjs.
  /**
   * Barrett, đạn 12,7 mm: tiếng lửa bùng dự phòng, chỉ dùng khi file barrett_fire (gunClips.ts) chưa tải xong. Toàn nhiễu, không
   * có nốt trầm trượt cao độ: nốt đó nghe ra tiếng trống (người dùng 2026-12-31).
   */
  barrett: [
    N(0, 0.6, 300, 0.4, 1.5), N(0, 0.05, 2000, 0.7, 0.6, 'highpass'), N(0, 0.9, 130, 0.5, 1.8), N(0, 0.8, 420, 0.7, 1.6, 'lowpass'),
  ],
  /** M200 gắn giảm thanh (nâng to ngày 2026-12-31 vì người dùng chê bé): "phụp" trầm, đạn vẫn xé gió "tách" rất cao, dội xa, rồi kéo khoá nòng êm. */
  'm200:s': [N(0, 0.15, 430, 0.7, 1.4), T(0, 0.12, 120, 42, 1.1), N(0, 0.045, 2300, 0.8, 0.95), N(0.012, 0.035, 7600, 0.7, 0.5, 'highpass'), N(0.05, 0.5, 520, 0.7, 0.42, 'lowpass'), N(0.68, 0.05, 2500, 5, 0.36), N(0.78, 0.05, 2000, 5, 0.33)],
  /** Kar98k, súng gỗ cổ: "ĐOÀNG" (người dùng 2026-12-30): nổ đanh, lòng nòng ngân dài quanh 330 và 560 Hz, vọng lại hai lần, rồi khoá nòng thép lách cách. */
  kar98k:  [
    N(0, 0.4, 800, 0.5, 1.15), N(0, 0.08, 3200, 0.7, 0.85, 'highpass'), T(0, 0.3, 150, 42, 1.0),
    N(0, 1.2, 330, 5, 2.4), N(0, 1.0, 560, 5, 1.6),
    N(0.07, 1.0, 620, 0.8, 2.3), N(0.3, 1.0, 430, 0.8, 1.8),
    N(0.5, 0.035, 3600, 9, 0.42), N(0.57, 0.05, 1700, 5, 0.3), N(0.68, 0.05, 2100, 5, 0.3), N(0.75, 0.035, 3100, 9, 0.42),
  ],
  /** VSK-94, đạn 9×39 bay chậm có giảm thanh: "phụp" đục, tiếng khoá nòng to hơn cả tiếng nổ. */
  'vsk94:s': [N(0, 0.07, 480, 0.8, 1.7), T(0, 0.065, 155, 62, 1.2), N(0, 0.03, 2900, 0.9, 0.8), N(0.034, 0.045, 1750, 5, 1.2), N(0.078, 0.03, 2700, 7, 0.7)],
  /** SCAR nhẹ, 5,56: "tách" ngắn gọn, ngay sau là khoá nòng nặng đóng "cộp". */
  scar_l:  [...core(2050, 0.9, 0.075, 1.05, 6800, 0.035, 0.85, 185, 70, 0.07, 0.8), N(0.058, 0.045, 1150, 4, 0.75), T(0.058, 0.06, 265, 150, 0.5)],
  /** SCAR nặng, 7,62: "đùng" dội hai lần, đanh ở đầu, khoá nòng trầm. */
  scar_h:  [...core(430, 0.7, 0.2, 1.35, 4800, 0.05, 0.9, 98, 34, 0.2, 1.2), N(0.12, 0.3, 360, 0.8, 0.75), N(0.07, 0.04, 1500, 5, 0.5)],
  /** XM8, vỏ nhựa rỗng: tiếng khô như gõ ống, gần như không có đuôi. */
  xm8:     [...core(1150, 3.2, 0.1, 1.5, 5600, 0.03, 0.6, 210, 85, 0.06, 0.7), T(0, 0.085, 690, 590, 0.55, 'triangle')],
  /** KTR-08, AK nòng ngắn loa hãm giật: "chát" xoè gắt nhất nhóm, khoá nòng AK lạch cạch. */
  ktr08:   [...core(1250, 0.45, 0.13, 1.1, 3300, 0.12, 1.05, 150, 58, 0.09, 0.95), N(0.05, 0.03, 2700, 7, 0.6), N(0.088, 0.025, 1900, 7, 0.42)],
  /** AR-70, thân thép dập: tiếng nổ gọn rồi ngân "keng" như gõ kim loại. */
  ar70:    [...core(1000, 1.0, 0.12, 1.0, 5200, 0.045, 0.6, 165, 58, 0.09, 0.85), T(0, 0.26, 2150, 2090, 0.34, 'triangle'), T(0, 0.17, 3340, 3270, 0.16)],
  /** Kriss, đạn .45 xả rất nhanh: "bụp bụp" lì, ngắn cụt, không xé gió, khoá nòng tí tách. */
  kriss:   [...core(620, 0.9, 0.05, 1.35, 2600, 0.014, 0.3, 175, 88, 0.045, 0.95), N(0.02, 0.013, 5600, 9, 0.42)],
  /** Kriss MK5: lõi Kriss sáng hơn, mỗi phát kèm tiếng "chíu" điện tử vút lên. */
  kriss_mk5: [...core(1500, 1.4, 0.05, 1.0, 4600, 0.02, 0.4, 230, 115, 0.045, 0.85), T(0, 0.05, 1500, 3600, 0.42, 'triangle')],
  /** Hai khẩu: phát sau cao hơn chồng ngay phát trước, nghe như hai tay đánh trống rung. */
  kriss_dual: [...core(560, 0.8, 0.05, 1.1, 2800, 0.016, 0.3, 150, 72, 0.045, 0.9), N(0.026, 0.045, 1650, 0.9, 1.0), T(0.026, 0.04, 260, 130, 0.65)],
  /** Thompson, đạn .45 khoá nòng hở: "cụp" trầm chậm rãi, khối khoá nòng nện, lách cách như gõ máy chữ. */
  thompson: [...core(390, 0.9, 0.11, 1.3, 2300, 0.03, 0.4, 128, 50, 0.11, 1.15), N(0.05, 0.035, 980, 4, 0.7), N(0.078, 0.02, 3500, 9, 0.5)],
  /** Sáu nòng: từng phát ngắn và dày nối thành tiếng gầm, kèm tiếng mô-tơ quay nòng. */
  gatling: [...core(900, 0.4, 0.06, 1.35, 2700, 0.03, 0.45, 96, 60, 0.055, 1.35), T(0, 0.06, 312, 306, 0.36, 'sawtooth')],
  /** M240B, 7,62 dây: "thình" chậm chắc rất trầm, dây đạn leng keng sau mỗi phát. */
  m240b:   [...core(300, 0.6, 0.24, 1.35, 2100, 0.06, 0.45, 88, 32, 0.2, 1.4), N(0.055, 0.022, 3700, 9, 0.62), N(0.09, 0.02, 4700, 9, 0.5), N(0.12, 0.022, 3200, 9, 0.4)],
  /** M240 phóng điện: thân súng máy chìm dưới tiếng điện xẹt xuống và tiếng "è è" của biến áp. */
  m240_tesla: [...core(700, 0.8, 0.12, 1.0, 5200, 0.05, 0.5, 120, 45, 0.12, 1.0), T(0, 0.17, 3600, 380, 0.42, 'sawtooth'), N(0.01, 0.17, 7200, 3, 0.75), T(0.02, 0.14, 122, 118, 0.3, 'square')],
  /** RPK, AK nòng dài: "đoành" ấm và ngân dài hơn AK, băng trống rỗng kêu theo. */
  rpk:     [...core(880, 1.7, 0.3, 1.35, 3600, 0.05, 0.5, 150, 62, 0.16, 0.95), T(0.02, 0.15, 430, 385, 0.45, 'triangle'), N(0.05, 0.03, 2500, 7, 0.4)],
  // ── Súng lò rèn của Vượt ải ──
  /** Nỏ Năm Tên: dây nỏ bật "phựt", ngân ngắn, năm mũi tên rít qua. */
  'forge_crossbow:s': [N(0, 0.07, 1250, 0.9, 0.5), T(0, 0.09, 210, 85, 0.5), T(0, 0.17, 396, 318, 0.24, 'triangle'), N(0.012, 0.13, 3100, 2.2, 0.2), N(0.055, 0.03, 1900, 4, 0.2)],
  /** Pháo Rung Núi: "uỳnh" rất sâu, nòng dày ngân, đuôi dài. */
  forge_cannon: [N(0, 0.6, 330, 0.5, 1.5), N(0, 0.09, 2600, 0.7, 0.55, 'highpass'), T(0, 0.45, 92, 24, 1.45), boom(0.7, 50, 0.7), T(0.01, 0.4, 233, 226, 0.16, 'triangle'), N(0.05, 0.8, 260, 0.7, 0.4, 'lowpass')],
  /** Họng Lửa: "phù" dày và trầm, có tiếng gầm trong họng, gần như không có tiếng nổ đầu. */
  forge_flame: [N(0, 0.24, 420, 0.5, 1.45), N(0, 0.2, 1500, 0.6, 0.45), T(0, 0.2, 104, 62, 0.6), N(0.02, 0.26, 700, 0.7, 0.4, 'lowpass'), N(0.03, 0.12, 3400, 1.2, 0.12)],
  /** Rền Vang: "tùng" có cao độ, màng loa ngân. */
  forge_drum: [...core(560, 1.2, 0.18, 0.95, 3200, 0.035, 0.4, 176, 98, 0.24, 1.25), T(0, 0.34, 98, 92, 0.5), T(0.004, 0.3, 523, 516, 0.17, 'triangle'), T(0.004, 0.2, 831, 822, 0.08, 'triangle')],
  /** Tia Xuyên Mây: tia vút xuống giọng, pha lê ngân cao. */
  forge_ray: [...core(1150, 1.6, 0.13, 0.95, 6000, 0.04, 0.45, 240, 70, 0.12, 0.95), T(0, 0.16, 1760, 587, 0.26), T(0.006, 0.26, 2349, 2330, 0.09), T(0.006, 0.2, 3136, 3112, 0.05), N(0.01, 0.14, 4600, 2.5, 0.16)],
  // ── Súng ngắn ──
  /** Cao, chát, khóa trượt lách cách. */
  glock18: [...core(2100, 1.1, 0.09, 1.0, 6500, 0.04, 0.6, 230, 70, 0.07, 0.8), N(0.025, 0.02, 4500, 7, 0.4)],
  /** Tháo ống: tròn, trầm hơn Glock. */
  usp_s:   [...core(1200, 0.7, 0.16, 1.0, 4000, 0.06, 0.5, 160, 50, 0.13, 0.95), N(0, 0.2, 700, 0.7, 0.3, 'lowpass')],
  /** Giảm thanh: "tách" nhỏ, cao + khóa trượt. */
  'usp_s:s': [...hush(3400, 2.0, 0.4, 520, 220, 0.25), N(0.03, 0.025, 4200, 7, 0.35)],
  /** Có tiếng ngân nhẹ. */
  p2000:   [...core(1600, 1.6, 0.13, 1.0, 5500, 0.05, 0.5, 190, 55, 0.11, 0.9), T(0, 0.07, 2200, 2000, 0.15, 'triangle')],
  /** Đục, "bụp", đuôi trầm. */
  p250:    [...core(1000, 0.6, 0.17, 1.05, 3500, 0.06, 0.5, 140, 45, 0.15, 1.0), N(0, 0.25, 600, 0.7, 0.3, 'lowpass')],
  /** Rất cao, rè lạch cạch. */
  tec9:    [...core(2400, 1.3, 0.08, 0.95, 7000, 0.03, 0.6, 260, 80, 0.06, 0.8), N(0.02, 0.05, 2000, 2, 0.45)],
  /** Kim loại, ngân dài. */
  cz75:    [...core(1800, 2.0, 0.12, 1.0, 6000, 0.04, 0.55, 210, 60, 0.09, 0.85), T(0, 0.12, 1900, 1700, 0.2, 'triangle')],
  /** Hai khẩu: hai tiếng nổ sát nhau. */
  dual_berettas: [...core(1500, 0.9, 0.12, 1.0, 5000, 0.05, 0.5, 190, 50, 0.1, 0.9), N(0.07, 0.12, 1400, 0.9, 0.7), T(0.07, 0.1, 180, 50, 0.6)],
  /** Rất cao, rít mảnh. */
  five_seven: [...core(2800, 2.0, 0.09, 0.9, 9000, 0.03, 0.7, 280, 100, 0.06, 0.75), T(0, 0.05, 4000, 3000, 0.18, 'triangle')],
  /** To, nặng, "ùng" + ngân kim loại. */
  deagle:  [...core(600, 0.6, 0.35, 1.2, 3000, 0.08, 0.7, 100, 32, 0.22, 1.3), boom(0.3, 70, 0.4), T(0, 0.25, 1100, 900, 0.2, 'triangle')],
  /** Ổ quay: nặng nhất, xoay ổ đạn sau phát bắn. */
  r8:      [...core(520, 0.5, 0.4, 1.2, 2700, 0.1, 0.6, 90, 30, 0.25, 1.3), boom(0.35, 65, 0.45), N(0.3, 0.04, 3000, 6, 0.4)],
};

/** Các lớp tiếng bắn riêng của khẩu gunId; undefined = dùng tiếng cũ theo kiểu (ak47, m4a1s, khẩu chưa có). */
export function weaponShot(gunId: string | undefined, silenced: boolean): Layer[] | undefined {
  return gunId ? WEAPON_SHOTS[silenced ? `${gunId}:s` : gunId] : undefined;
}
