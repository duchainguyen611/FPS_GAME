/**
 * Chỗ cầm của từng vũ khí góc nhìn thứ nhất, trong hệ toạ độ của node Weapon_<tên> (glTF: +Y lên, +Z về phía nòng,
 * +X là phía TRÁI người chơi vì WeaponSocket xoay 180°). Số đo lấy từ tools/weapon-rebuild/<tên>_parts.py.
 *
 * right: tay cầm (báng súng ngắn / tay cầm nghiêng). top / bottom: hai đầu trục tay cầm; halfW: nửa bề ngang;
 *   front: khoảng cách từ trục tới mặt trước tay cầm; trigger: điểm giữa mặt trước lưỡi cò; index: khớp ngón trỏ
 *   cách đỉnh tay cầm (m, theo trục) — ngón giữa phải nằm dưới vòng cò; thumb: đốt bàn ngón cái chĩa tới điểm mặt trái
 *   tay cầm cách đỉnh `thumb` (m, mặc định 0.034).
 * left: tay đỡ NGỬA dưới ốp tay, cánh tay THẲNG (cẳng tay – cổ tay – bàn tay một đường, từ đáy màn hình chéo lên như cầm
 *   súng trong FPS 5v5 kinh điển): ốp tay nằm trên lòng bàn tay, bốn ngón quấn lên mặt phải, ngón cái áp mặt trái.
 *   at: điểm mặt lòng ở khớp gốc ngón giữa (hệ súng), đặt sát mép dưới ốp; pitch / yaw: hướng trục bàn tay = hướng cẳng tay
 *   (rad): ngóc lên khỏi hướng nòng / lệch sang phải; roll: xoay lòng bàn tay quanh trục đó từ "ngửa lên" sang phải (rad);
 *   thumb: điểm ngón cái chĩa tới (mặt trái ốp, phía trước); node: tay đỡ bám theo node con (tay bơm shotgun 'Pump');
 *   mode 'pistol': súng lục cầm hai tay — gót bàn tay trái áp mặt trái tay cầm ngay dưới vòng cò, bàn tay chéo về trước
 *   sang phải, ngón quấn NGOÀI các ngón tay phải, ngón cái dọc khung dưới bệ trượt.
 *   mode 'mag': súng trường cầm như AK thật — tay trái ôm sát ngay trước băng đạn, lòng bàn tay đỡ dưới thân súng, bốn
 *   ngón quấn lên mặt phải, ngón cái dọc mặt trái; cổ tay thẳng, cẳng tay chúc dốc xuống, khuỷu gập dưới súng về vai thật.
 * Mọi cánh tay duỗi THẲNG như tư thế bắn hai tay thẳng: vai – khuỷu – cổ tay – bàn tay một đường (fpHandRig.ts, STRAIGHT),
 *   nên trục bàn tay (pitch / yaw của tay trái, độ nghiêng tay phải trên báng) quyết định cánh tay đi về đâu.
 */
export interface HandGrip { top: [number, number, number]; bottom: [number, number, number]; halfW: number; front: number; trigger: [number, number, number]; index: number; thumb?: number; /** Dạng thêm gốc ngón cái (rad) khi đốt giữa còn lún vào lưng báng vài mm mà hậu kiểm không bắt được. */ thumbOpen?: number; /** Tay phải súng dài: độ chếch bàn tay riêng (rad) thay GRIP_BENT.down; âm = ngón chúc xuống về trước, cho báng liền cổ (Kar98k). */ down?: number; /** Cò bị thân súng che (AUG): lúc bắn ngón trỏ đứng yên, không bóp. */ covered?: boolean; /** Khe cò hẹp hơn ngón tay (P90): ngón trỏ cứ lách vào cò, không duỗi ra vì chạm mép khe. */ snug?: boolean }
export interface GripSpec {
  right?: HandGrip;
  left?: {
    at: [number, number, number]; pitch: number; yaw: number; roll?: number; thumb: [number, number, number]; node?: string; mode?: 'pistol' | 'mag';
    /**
     * mode 'mag': hướng cẳng tay riêng [drop, back] (rad) — từ cổ tay xuống khuỷu: chúc xuống `drop` khỏi phương ngang về phía
     * trái súng, rồi ngả về phía người chơi `back`. Như tay thật đỡ ốp AK (ảnh tham khảo): bàn tay ngửa ôm mép dưới-phải ốp,
     * hàng khớp ngón dọc thân súng, cổ tay gập ngửa / lệch về phía ngón út để khuỷu nằm dưới–sau súng. Không có: cẳng tay thẳng
     * theo trục bàn tay.
     */
    fore?: [number, number];
  };
  /** Súng đôi: tay trái cầm khẩu thứ hai (node `node`, nằm ngoài súng chính) như tay phải cầm báng, đối xứng; số đo hệ node đó. */
  leftGun?: HandGrip & { node: string };
  /**
   * Súng có tay cầm đứng phía trước (AUG): tay trái NẮM tay cầm đó như tay phải nắm báng, đối xứng qua mặt phẳng giữa súng —
   * lòng bàn tay áp mặt trái, bốn ngón (cả ngón trỏ) quấn mặt trước sang mặt phải, ngón cái vòng sau; tay gập. Số đo như
   * HandGrip trong hệ súng (trigger không dùng). down: trục bàn tay chếch lên (rad, như GRIP_BENT.down — tay cầm nằm chéo trong
   * lòng bàn tay, cổ tay thấp dưới thân súng); fore: hướng cẳng tay [drop, back] như left.fore. Có trường này thì bỏ `left`.
   */
  foregrip?: HandGrip & { down?: number; fore?: [number, number] };
  /**
   * Dao / lựu đạn: 5 ngón tay phải gập cho tới khi chạm cán dao / quả lựu (ngón trỏ không đặt lên cò).
   * grip: cầm thân lựu như cầm lon (trục thân = top → bottom, halfW = bán kính, front: khớp ngón lùi trước trục) — bàn tay
   *   chĩa về trước nên cánh tay duỗi thẳng ra sau như cầm súng; không có grip: cổ tay đúng chỗ của clip gốc (dao).
   * thumb: gập cả gốc ngón cái (ôm quanh vật) thay vì chỉ hai đốt ngoài (khi không có grip).
   * saber: dao cầm chéo kiểu kiếm — bàn tay úp, cán nằm chéo trong lòng bàn tay từ gốc ngón trỏ về gò út, lưỡi ló ra giữa
   *   ngón cái và ngón trỏ — để cánh tay duỗi thẳng mà lưỡi vẫn chĩa về trước. Hệ node vật, cán dọc +Z (về phía lưỡi).
   *   z: chỗ trục cán đi dưới gốc ngón trỏ; r: trục cán → mặt lòng (m); roll: hướng mặt lòng → trục cán, quay quanh trục
   *   cán từ +X sang +Y (rad); tilt: góc cán ↔ hàng khớp ngón (0 = nắm búa, rad); dev: cổ tay lệch về phía ngón út (rad).
   */
  hold?: { thumb?: boolean; grip?: HandGrip; saber?: { z: number; r: number; roll: number; tilt: number; dev: number } };
  /** Vai ảo riêng của khẩu (hệ Root của file fp); mặc định FP_SHOULDER. */
  shoulderL?: [number, number, number];
  shoulderR?: [number, number, number];
  /**
   * Súng dài: vai thật riêng cho tay phải gập (hệ Root của file fp) — cánh tay trên chĩa từ khuỷu về đây; mặc định
   * FP_SHOULDER.real.R. Khẩu có báng nằm sát camera (súng máy, shotgun) thì khuỷu rơi sát vai mặc định, cánh tay trên dựng
   * đứng, khuỷu gập quá (> 95°) — dời vai ra sau / xuống / sang phải cho khuỷu gập như cầm AK (~75°).
   */
  realR?: [number, number, number];
  /** Súng dài có cổ báng liền thân (báng gỗ, báng bắn tỉa): hướng cẳng tay phải trong hệ súng, từ khuỷu tới cổ tay (+x sang trái, +y lên, +z tới nòng) — khuỷu mở sang phải để ống tay không cắt qua báng. */
  foreR?: [number, number, number];
  /** Độ cao (m, hệ súng) của đỉnh phần băng đạn tay trái nắm được — bỏ dây đạn / cổ nối phía trên hộp, trống (mặc định: cả băng). */
  magTop?: number;
  /** Hộp / trống to: dời chỗ áp lòng bàn tay (m, hệ súng) để cổ tay áo không chạm mép hộp. */
  magShift?: [number, number, number];
}

/**
 * Vai ảo cho IK (hệ Root của file fp ≈ hệ camera: +X phải, +Y lên, −Z trước). Vai gốc của file (trái −0.12,−0.30,−0.15)
 * làm cánh tay trái gần như duỗi thẳng, cẳng tay đi chéo từ trái che mất bàn tay. Vai ảo thấp hơn, gần giữa hơn → khuỷu
 * gập, chĩa xuống dưới súng (pole), cẳng tay đi từ dưới lên như cầm súng thật (tham khảo bố cục FPS 5v5 kinh điển).
 * Clip vẫn quyết định cổ tay ở đâu; vai ảo chỉ đổi dáng cánh tay. twist: phần vặn bàn tay chia sang cẳng tay.
 */
export const FP_SHOULDER = {
  L: [-0.02, -0.36, -0.25] as [number, number, number],
  R: [0.22, -0.32, 0] as [number, number, number],
  pole: { L: [-0.3, -1, 0.15] as [number, number, number], R: [0.7, -1, 0.3] as [number, number, number] },
  twist: 0.6,
  /** Vai thật (hệ Root): tay rảnh (tay trái khi cầm dao / lựu) duỗi thẳng từ đây tới cổ tay của clip. */
  real: { L: [-0.2, -0.34, 0.08] as [number, number, number], R: [0.2, -0.34, 0.08] as [number, number, number] },
};

/**
 * Bảng chỗ cầm, sinh bằng tools/hand-lab/gen_grips.py từ số đo lưới (scripts/fp-grip-fit.mjs, tools/hand-lab/fit.ts):
 * tay cầm = khớp tuyến tính các lát cắt ngang dưới cò; cò = mặt trước lưỡi cò ở 36 % chiều cao; ốp tay = lát cắt dọc ở z
 * theo cổ tay trái của clip gốc. Súng bắn tỉa / nova / sawedoff / P90 / AUG dựng tay phải từ mép trước tay cầm (*_parts.py).
 */
export const FP_GRIPS: Record<string, GripSpec> = {
  ak47: {
    right: { top: [0, 0.0121, -0.0083], bottom: [0, -0.0771, -0.0409], halfW: 0.016, front: 0.017, trigger: [0, -0.0119, 0.0316], index: 0.0138 },
    left: { at: [-0.0173, 0.0061, 0.29], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0322, 0.03, 0.35], mode: 'mag', fore: [0.955, 0.284] },
  },
  m4a4: {
    right: { top: [0, 0.0081, -0.0062], bottom: [0, -0.0816, -0.0375], halfW: 0.0155, front: 0.0163, trigger: [0, -0.0159, 0.0276], index: 0.0138 },
    left: { at: [-0.0176, 0.0341, 0.26], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.058, 0.32], mode: 'mag', fore: [0.955, 0.284] },
  },
  m4a1s: {
    right: { top: [0, 0.0081, -0.0062], bottom: [0, -0.0816, -0.0375], halfW: 0.0155, front: 0.0163, trigger: [0, -0.0159, 0.0276], index: 0.0138 },
    left: { at: [-0.0176, 0.0341, 0.26], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.058, 0.32], mode: 'mag', fore: [0.955, 0.284] },
  },
  galil: {
    right: { top: [0, 0.0129, -0.0084], bottom: [0, -0.0774, -0.0378], halfW: 0.016, front: 0.017, trigger: [0, -0.0111, 0.0316], index: 0.0167 },
    left: { at: [-0.0189, 0.0041, 0.295], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.028, 0.355], mode: 'mag', fore: [0.955, 0.284] },
  },
  famas: {
    right: { top: [0, 0.0091, -0.0099], bottom: [0, -0.0822, -0.0361], halfW: 0.016, front: 0.017, trigger: [0, -0.0149, 0.0266], index: 0.0195 },
    left: { at: [-0.0202, 0.0076, 0.222], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.0315, 0.282], mode: 'mag', fore: [0.955, 0.284] },
    foreR: [0.45, 0.7, 0.55],
  },
  sg553: {
    right: { top: [0, 0.0145, -0.0083], bottom: [0, -0.0768, -0.0345], halfW: 0.016, front: 0.017, trigger: [0, -0.0095, 0.0266], index: 0.0165 },
    left: { at: [-0.0186, 0.0091, 0.2901], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.033, 0.3501], mode: 'mag', fore: [0.955, 0.284] },
  },
  aug: {
    right: { top: [0, -0.0009, 0.038], bottom: [0, -0.0959, 0.034], halfW: 0.026, front: 0.017, trigger: [0, -0.0249, 0.0717], index: 0.025, covered: true },
    foregrip: { top: [0, 0.033, 0.1912], bottom: [0, -0.0584, 0.1651], halfW: 0.015, front: 0.015, trigger: [0, 0.0103, 0.2034], index: 0.065, thumb: 0.045, down: 0.3, fore: [1.2, 0.7] },
    foreR: [0.45, 0.7, 0.55],
  },
  glock18: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  usp_s: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  p250: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  cz75: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  p2000: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  five_seven: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257 },
    left: { at: [-0.0147, -0.0582, 0.0184], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.022, 0.0043, 0.0796], mode: 'pistol' },
  },
  dual_berettas: {
    right: { top: [0, 0.0153, -0.0049], bottom: [0, -0.0751, -0.034], halfW: 0.014, front: 0.0178, trigger: [0, -0.0087, 0.0256], index: 0.0257, thumbOpen: 0.15 },
    leftGun: { top: [0, 0.0153, -0.0078], bottom: [0, -0.0761, -0.0336], halfW: 0.0149, front: 0.0174, trigger: [0, -0.0087, 0.0256], index: 0.0255, thumbOpen: 0.15, node: 'Weapon_dual_berettas_L' },
  },
  deagle: {
    right: { top: [0, 0.017, -0.0044], bottom: [0, -0.0736, -0.033], halfW: 0.017, front: 0.0208, trigger: [0, -0.007, 0.0256], index: 0.0256 },
    left: { at: [-0.0117, -0.0565, 0.0225], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.025, 0.006, 0.0796], mode: 'pistol' },
  },
  r8: {
    right: { top: [0, 0.0196, -0.0009], bottom: [0, -0.067, -0.0399], halfW: 0.016, front: 0.0164, trigger: [0, -0.0044, 0.0259], index: 0.0263 },
    left: { at: [-0.0127, -0.0539, 0.0119], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.024, 0.0086, 0.0799], mode: 'pistol' },
  },
  tec9: {
    right: { top: [0, 0.0196, -0.0026], bottom: [0, -0.0705, -0.0328], halfW: 0.015, front: 0.0159, trigger: [0, -0.0044, 0.0259], index: 0.0137 },
    left: { at: [-0.0137, -0.0539, 0.0175], pitch: 0.12, yaw: 0.55, roll: 1.5, thumb: [0.023, 0.0086, 0.0799], mode: 'pistol' },
  },
  ump45: {
    right: { top: [0, 0.017, -0.0067], bottom: [0, -0.0739, -0.0341], halfW: 0.016, front: 0.0162, trigger: [0, -0.007, 0.0256], index: 0.0226 },
    left: { at: [-0.0186, -0.0009, 0.255], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.035, 0.023, 0.315], mode: 'mag', fore: [0.955, 0.284] },
  },
  mp7: {
    right: { top: [0, 0.017, -0.0076], bottom: [0, -0.0743, -0.034], halfW: 0.016, front: 0.015, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0171, 0.125], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0342, 0.041, 0.185], mode: 'mag', fore: [0.955, 0.284] },
  },
  bizon: {
    right: { top: [0, 0.017, -0.0083], bottom: [0, -0.0732, -0.038], halfW: 0.016, front: 0.0182, trigger: [0, -0.007, 0.0306], index: 0.0197 },
    left: { at: [-0.0158, -0.0289, 0.225], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0379, -0.009, 0.285], mode: 'mag', fore: [0.955, 0.284] },
  },
  p90: {
    right: { top: [0, -0.012, -0.04], bottom: [0, -0.104, -0.058], halfW: 0.026, front: 0.017, trigger: [0, -0.0294, 0.0075], index: 0.022, snug: true },
    left: { at: [-0.0201, -0.0809, 0.09], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, -0.057, 0.12], mode: 'mag', fore: [0.955, 0.284] },
    foreR: [0.45, 0.7, 0.55],
  },
  mp9: {
    right: { top: [0, 0.017, -0.0074], bottom: [0, -0.0742, -0.0339], halfW: 0.016, front: 0.0152, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.0164, 0.0181, 0.135], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.031, 0.042, 0.195], mode: 'mag', fore: [0.955, 0.284] },
  },
  mac10: {
    right: { top: [0, 0.0143, -0.0109], bottom: [0, -0.0802, -0.0203], halfW: 0.0182, front: 0.0168, trigger: [0, -0.0097, 0.0256], index: 0.0131 },
    left: { at: [-0.0181, 0.0121, 0.145], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0342, 0.036, 0.175], mode: 'mag', fore: [0.955, 0.284] },
  },
  mp5sd: {
    right: { top: [0, 0.0091, -0.0332], bottom: [0, -0.0812, -0.0626], halfW: 0.019, front: 0.0184, trigger: [0, -0.0149, 0.01], index: 0.0167 },
    left: { at: [-0.0178, -0.0129, 0.235], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0362, 0.017, 0.295], mode: 'mag', fore: [0.955, 0.284] },
  },
  ssg08: {
    right: { top: [0, -0.0045, -0.0428], bottom: [0, -0.0835, -0.0955], halfW: 0.019, front: 0.019, trigger: [0, -0.003, 0.0288], index: 0.01 },
    left: { at: [-0.0154, -0.0009, 0.255], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0315, 0.023, 0.315], mode: 'mag', fore: [0.955, 0.284] },
    foreR: [0.45, 0.7, 0.55],
  },
  awp: {
    right: { top: [0, -0.0072, -0.0525], bottom: [0, -0.0814, -0.1118], halfW: 0.022, front: 0.021, trigger: [0, -0.003, 0.0288], index: 0.01 },
    left: { at: [-0.0178, -0.0009, 0.273], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0345, 0.023, 0.333], mode: 'mag', fore: [0.955, 0.284] },
    foreR: [0.45, 0.7, 0.55],
  },
  g3sg1: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.0181, 0.0381, 0.265], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.033, 0.062, 0.325], mode: 'mag', fore: [0.955, 0.284] },
  },
  scar20: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.0181, 0.0241, 0.265], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.033, 0.048, 0.325], mode: 'mag', fore: [0.955, 0.284] },
  },
  nova: {
    right: { top: [0, 0.0236, -0.0332], bottom: [0, -0.0334, -0.1092], halfW: 0.02, front: 0.019, trigger: [0, -0.0101, 0.0256], index: -0.022, down: -0.39 },
    left: { at: [-0.0186, 0.0061, 0.375], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.03, 0.435], mode: 'mag', fore: [0.955, 0.284], node: 'Pump' },
    realR: [0.21, -0.37, 0.1],
    foreR: [0.9, 0.4, 0.2],
  },
  xm1014: {
    right: { top: [0, 0.0139, -0.0083], bottom: [0, -0.0773, -0.0348], halfW: 0.016, front: 0.017, trigger: [0, -0.0101, 0.0256], index: 0.0195 },
    left: { at: [-0.0192, 0.0091, 0.355], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.033, 0.415], mode: 'mag', fore: [0.955, 0.284] },
  },
  sawedoff: {
    right: { top: [0, -0.0215, -0.0528], bottom: [0, -0.0825, -0.1257], halfW: 0.018, front: 0.018, trigger: [0, -0.0101, 0.0256], index: -0.041 },
    left: { at: [-0.0195, 0.0016, 0.31], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.0255, 0.355], mode: 'mag', fore: [0.955, 0.284], node: 'Pump' },
    realR: [0.21, -0.37, 0.1],
    foreR: [0.62, 0.6, 0.5],
  },
  mag7: {
    right: { top: [0, 0.0139, 0.0014], bottom: [0, -0.0784, -0.0209], halfW: 0.016, front: 0.0216, trigger: [0, -0.0101, 0.0376], index: 0.0164 },
    left: { at: [-0.0186, -0.0239, 0.28], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.036, 0.0, 0.32], mode: 'mag', fore: [0.955, 0.284], node: 'Pump' },
    foreR: [0.62, 0.6, 0.5],
  },
  m249: {
    right: { top: [0, 0.0139, -0.0081], bottom: [0, -0.0773, -0.0348], halfW: 0.017, front: 0.0165, trigger: [0, -0.0101, 0.0256], index: 0.0165 },
    left: { at: [-0.0135, -0.0059, 0.29], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.0404, 0.014, 0.35], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.23, -0.4, 0.13],
  },
  negev: {
    right: { top: [0, 0.0139, -0.0082], bottom: [0, -0.0773, -0.0348], halfW: 0.017, front: 0.0167, trigger: [0, -0.0101, 0.0256], index: 0.0165 },
    // Hộp đạn to nằm ngay sau chỗ đỡ ốp: đỡ ốp thì ống tay lún vào hộp 3 cm → tay trái nắm hẳn tay cầm đứng phía trước như AUG
    foregrip: { top: [0, 0.008, 0.3185], bottom: [0, -0.064, 0.299], halfW: 0.0158, front: 0.0185, trigger: [0, 0.008, 0.3185], index: 0.012, down: 0.35, fore: [0.7, 0] },
    realR: [0.3, -0.4, 0.25],
  },
  // Súng chỉ có ở chế độ giải trí (gunRigs.ts), số đo từ tools/weapon-rebuild/cf_guns.py
  barrett: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0215, thumbOpen: 0.15 },
    left: { at: [-0.018, 0.0111, 0.29], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0351, 0.35], mode: 'mag', fore: [0.955, 0.284] },
  },
  m200: {
    right: { top: [0, -0.0072, -0.0525], bottom: [0, -0.0814, -0.1118], halfW: 0.022, front: 0.021, trigger: [0, -0.014, -0.012], index: 0.01 },
    left: { at: [-0.0178, 0.0031, 0.29], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.35], mode: 'mag', fore: [0.955, 0.284] },
  },
  kar98k: {
    right: { top: [0, 0.0236, -0.0452], bottom: [0, -0.0334, -0.1212], halfW: 0.02, front: 0.019, trigger: [0, -0.014, 0.008], index: -0.013, down: -0.39 },
    left: { at: [-0.0165, 0.0031, 0.28], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.34], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.21, -0.37, 0.1],
    foreR: [0.9, 0.4, 0.2],
  },
  vsk94: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0125, thumbOpen: 0.15 },
    left: { at: [-0.018, 0.0031, 0.215], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.275], mode: 'mag', fore: [0.955, 0.284] },
  },
  scar_l: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0251, 0.265], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0491, 0.325], mode: 'mag', fore: [0.955, 0.284] },
  },
  scar_h: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    // Tay nắm đứng dưới ốp (cf_guns.py): tay trái nắm hẳn vào đó như AUG
    foregrip: { top: [0, 0.024, 0.3245], bottom: [0, -0.046, 0.307], halfW: 0.0135, front: 0.0175, trigger: [0, 0.024, 0.3245], index: 0.014, down: 0.35, fore: [0.9, 0.5] },
  },
  xm8: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0051, 0.265], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0291, 0.325], mode: 'mag', fore: [0.955, 0.284] },
  },
  ktr08: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0056, 0.3], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0296, 0.36], mode: 'mag', fore: [0.955, 0.284] },
  },
  ar70: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0171, 0.29], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0411, 0.35], mode: 'mag', fore: [0.955, 0.284] },
  },
  kriss: {
    magTop: -0.056,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, -0.0029, 0.215], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0211, 0.275], mode: 'mag', fore: [0.955, 0.284] },
  },
  kriss_mk5: {
    magTop: -0.042,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0031, 0.225], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.285], mode: 'mag', fore: [0.955, 0.284] },
  },
  kriss_dual: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.034, thumbOpen: 0.15 },
    leftGun: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.034, thumbOpen: 0.15, node: 'Weapon_kriss_dual_L' },
  },
  thompson: {
    magTop: 0.004,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    // Tay nắm đứng dưới nòng (cf_guns.py), cẳng tay chúc thẳng xuống cho khỏi chạm băng trống
    foregrip: { top: [0, 0.018, 0.2865], bottom: [0, -0.050, 0.2775], halfW: 0.0142, front: 0.0185, trigger: [0, 0.018, 0.2865], index: 0.014, down: 0.35, fore: [0.8, 0.1] },
  },
  gatling: {
    magTop: 0.028, magShift: [0, -0.02, 0.025],
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, -0.0029, 0.25], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0211, 0.31], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.23, -0.4, 0.13],
  },
  m240b: {
    magTop: 0.03,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0051, 0.32], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0291, 0.38], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.23, -0.4, 0.13],
  },
  m240_tesla: {
    magTop: 0.022,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0051, 0.32], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0291, 0.38], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.23, -0.4, 0.13],
  },
  rpk: {
    magTop: -0.026,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0031, 0.3], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.36], mode: 'mag', fore: [0.955, 0.284] },
  },
  // Súng lò rèn của Vượt ải (forge_guns.py)
  forge_crossbow: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0111, 0.25], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0351, 0.31], mode: 'mag', fore: [0.955, 0.284] },
  },
  forge_cannon: {
    magTop: -0.028, magShift: [-0.006, 0, 0],
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0031, 0.285], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.345], mode: 'mag', fore: [0.955, 0.284] },
  },
  forge_flame: {
    magTop: 0.016,
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0016, 0.3], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0271, 0.36], mode: 'mag', fore: [0.955, 0.284] },
    realR: [0.23, -0.4, 0.13],
  },
  forge_drum: {
    magTop: -0.036, magShift: [0, -0.01, 0.012],
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0309, 0.3], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0549, 0.36], mode: 'mag', fore: [0.955, 0.284] },
  },
  forge_ray: {
    right: { top: [0, 0.017, -0.0077], bottom: [0, -0.0743, -0.0339], halfW: 0.016, front: 0.0171, trigger: [0, -0.007, 0.0256], index: 0.0195 },
    left: { at: [-0.018, 0.0111, 0.265], pitch: 0.9, yaw: 1.1, roll: 0.0, thumb: [0.034, 0.0351, 0.325], mode: 'mag', fore: [0.955, 0.284] },
  },
  dao: { hold: { thumb: true, saber: { z: -0.012, r: 0.016, roll: -1.458, tilt: 0.869, dev: 0.26 } } },
  luu_no: { hold: { grip: { top: [0, 0.06, 0], bottom: [0, -0.04, 0], halfW: 0.0345, front: 0.018, trigger: [0, 0.06, 0.02], index: 0.023 } } },
  luu_chop: { hold: { grip: { top: [0, 0.06, 0], bottom: [0, -0.04, 0], halfW: 0.032, front: 0.018, trigger: [0, 0.06, 0.02], index: 0.031 } } },
  luu_khoi: { hold: { grip: { top: [0, 0.06, 0], bottom: [0, -0.04, 0], halfW: 0.032, front: 0.018, trigger: [0, 0.06, 0.02], index: 0.031 } } },
  luu_chay: { hold: { grip: { top: [0, 0.06, 0], bottom: [0, -0.04, 0], halfW: 0.032, front: 0.018, trigger: [0, 0.06, 0.02], index: 0.031 } } },
  luu_moi: { hold: { grip: { top: [0, 0.06, 0], bottom: [0, -0.04, 0], halfW: 0.032, front: 0.018, trigger: [0, 0.06, 0.02], index: 0.031 } } },
};
