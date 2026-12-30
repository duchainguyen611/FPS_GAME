import * as THREE from 'three';
import { rigOf } from './gunRigs';

/** Gốc xoay của lớp rút (toạ độ root ≈ camera): chỗ tay phải cầm súng, để súng xoay quanh tay chứ không quanh mắt */
export const DRAW_PIVOT = new THREE.Vector3(0.09, -0.15, -0.32);
const _e = new THREE.Euler(), _q = new THREE.Quaternion(), _q0 = new THREE.Quaternion(), _p = new THREE.Vector3();

/**
 * Lớp đè thủ tục cho động tác RÚT SÚNG góc nhìn thứ nhất, theo nhóm súng.
 * Chỉ cộng thêm vị trí/xoay lên root tay súng; không đổi thời gian rút (c.drawEnd / def.drawTime của luật chơi).
 * Clip "Draw" trong GLB vẫn chạy bên dưới (đưa súng từ dưới lên). Lớp này:
 *  1. Vào khung (0 → enterEnd): bù độ hạ của clip để thấy súng sớm, súng xoay/lật vào rồi "bắt lại" có quá đà.
 *  2. Nghiêng lên đạn (tiltFrom → rackAt): nghiêng/xoay súng sang tư thế lên đạn (khoe tay khoá / bệ trượt / ống bơm).
 *  3. Cú lên đạn (rackAt): giật mạnh, súng nảy, nhả về tư thế cầm và rung tắt dần.
 *  4. 12% cuối: mọi lệch về 0 mượt — hết rút là đúng tư thế bắn, không giật hình.
 */
export interface DrawStyle {
  /** Bù độ hạ của clip ở pha đầu (m, dương = nâng súng lên sớm) */
  lift: number;
  /** Lệch ngang/xuống khi vào khung (m) */
  side: number; drop: number;
  /** Xoay khi vào khung (rad): chúc nòng (x), quay ngang (y), lật cổ tay (z) — xoay hết về 0 ở enterEnd */
  pitch: number; yaw: number; roll: number;
  /** Hết pha vào khung (0..1) */
  enterEnd: number;
  /** Tư thế nghiêng lên đạn (rad, m): roll, pitch, yaw, dời ngang, dời lên */
  tiltRoll: number; tiltPitch: number; tiltYaw: number; tiltX: number; tiltY: number;
  /** Bắt đầu nghiêng và lúc lên đạn (0..1) */
  tiltFrom: number; rackAt: number;
  /** Cú lên đạn: lùi (m), chúc/ngóc (rad), xoay (rad) */
  rackBack: number; rackPitch: number; rackRoll: number;
  /** Quá đà khi bắt súng / sau cú lên đạn (0..1+) và rung nặng (súng máy) */
  overshoot: number; shake: number;
  /** Ổ quay (R8): mốc ngón cái phải kéo búa (0..1). rackAt ≥ 1 để tay trái KHÔNG với lên nóc súng (búa sát camera). */
  cockAt?: number;
  /** Kiểu CS2 (2026-12-23): roll chỉ là góc vào khung tĩnh, không quay vòng cổ tay. */
  noSpin?: boolean;
  /**
   * Pha DỰNG-GIỮ (CS2): súng lên tới tư thế dựng (pitch dương = NGÓC nòng, rz âm = lật nóc sang trái — đã kiểm bằng ảnh),
   * giữ trong lúc lên đạn, rồi hạ về tư thế bắn từ `to` tới settleAt (quá đà theo overshoot). rad / m; `in` = p lúc vào đủ.
   */
  hold?: { pitch: number; roll: number; yaw: number; x: number; y: number; z?: number; in: number; to: number };
  /** p lúc mọi lệch về 0 (mặc định 1): CS2 rút xong sớm hơn drawTime của luật — phần còn lại đứng yên. */
  settleAt?: number;
  /** false = không có cú lên đạn (shotgun, P90, Deagle…) — rõ ràng thay cho mẹo rackAt = 2. */
  rack?: boolean;
  /** Tay lên đạn (fpHandRig): trái (mặc định) / phải (khoá nòng súng tỉa). */
  rackHand?: 'left' | 'right';
  /**
   * Chỗ tay khoá trên súng dài (fpHandRig, GLB không có node riêng): 'right' bên phải hộp khoá (AK/Galil/SG/MG),
   * 'top-rear' chữ T đuôi nóc (M4), 'left-top' (AUG), 'under-carry' dưới quai xách (FAMAS). Không có = tay trái không với.
   */
  rackHandle?: 'over' | 'right' | 'top-rear' | 'left-top' | 'under-carry' | 'top-knob' | 'left-side';
  /** Dời chỗ đặt tay khoá (hệ súng, m) so với điểm mặc định của rackHandle. */
  rackSpot?: [number, number, number];
  /** Pha cắm hộp đạn khi rút (fpHandRig.drawMagIn, CZ75 theo CS2): khoảng p [bắt đầu, xong]. */
  magIn?: [number, number];
  /** Súng đôi: khẩu trái (WeaponSocket_L) xoay ngược chiều khẩu phải theo yaw / roll của lớp rút. */
  mirrorLeft?: boolean;
  /** Độ dài kéo tay khoá dọc trục súng (m), mặc định rackBack × 1,4. */
  rackPull?: number;
  /** Dao (2026-12-24): vào khung bằng smootherstep — vận tốc 0 ở đầu và cuối, không lật vọt ở khung đầu; vào lệch bằng smootherstep 15% đầu (vận tốc 0 ở p = 0). */
  easeIn?: boolean;
}


/** Bảng cấu hình theo nhóm (ghi chú: cảm giác muốn có) */
export const DRAW_STYLES: Record<string, DrawStyle> = {
  // Súng lục: lật một vòng cổ tay (360°) vào khung rồi bắt lại, nghiêng trái khoe bệ trượt, kéo-nhả bệ trượt
  pistol: { lift: 0.14, side: 0.05, drop: 0.02, pitch: -0.5, yaw: 0.4, roll: 1.4, enterEnd: 0.42,
    tiltRoll: 0.55, tiltPitch: 0.15, tiltYaw: -0.25, tiltX: -0.03, tiltY: 0.02, tiltFrom: 0.38, rackAt: 0.64,
    rackBack: 0.05, rackPitch: 0.22, rackRoll: -0.15, overshoot: 0.5, shake: 0 },
  // AK/Galil: vung từ dưới lên, nghiêng ~55° sang trái để tay phải giật tay khoá bên phải — giật mạnh, nảy
  // AK theo CS2 (dense-ak47.jpg): vào từ dưới, dựng gần đứng + lật trái khoe tay khoá phải; tay trái vòng qua nóc kéo
  // khoá dọc thân ~0,5 rồi xoè bật ra; súng ngã về tư thế 0,6–0,8; đứng yên từ 0,85.
  akStyle: { lift: 0.1, side: 0, drop: 0.04, pitch: 0.25, yaw: 0.05, roll: 0, enterEnd: 0.14, noSpin: true,
    hold: { pitch: 0.55, roll: -1.3, yaw: 0.15, x: -0.08, y: -0.06, z: -0.18, in: 0.28, to: 0.6 }, settleAt: 0.85,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.12, rackAt: 0.5,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0.05, overshoot: 0.3, shake: 0, rackHandle: 'over', rackPull: 0.07 },
  // M4/Famas/AUG/SG553: vào gọn, nghiêng phải ~35° khoe cửa nhả khoá, đập nút — cú giật ngắn và chắc
  m4Style: { lift: 0.15, side: 0.07, drop: 0.03, pitch: -0.6, yaw: 0.45, roll: 0.8, enterEnd: 0.4,
    tiltRoll: 0.6, tiltPitch: 0.12, tiltYaw: -0.2, tiltX: -0.02, tiltY: 0.02, tiltFrom: 0.36, rackAt: 0.66,
    rackBack: 0.035, rackPitch: 0.1, rackRoll: -0.25, overshoot: 0.5, shake: 0 },
  // Tiểu liên: lắc mạnh khi vào (lật nửa vòng), nghiêng trái, kéo khoá ngắn
  smg: { lift: 0.08, side: 0.06, drop: 0.02, pitch: -0.4, yaw: 0.35, roll: -0.7, enterEnd: 0.4,
    tiltRoll: -0.7, tiltPitch: 0.15, tiltYaw: 0.2, tiltX: -0.03, tiltY: 0.02, tiltFrom: 0.38, rackAt: 0.64,
    rackBack: 0.04, rackPitch: 0.14, rackRoll: 0.25, overshoot: 0.55, shake: 0 },
  // Bắn tỉa khoá nòng: vung súng dài lên từ dưới, nghiêng phải khoe khoá nòng, kéo-đẩy khoá rõ
  bolt: { lift: 0.13, side: 0.06, drop: 0.04, pitch: -0.45, yaw: 0.35, roll: 0.5, enterEnd: 0.42,
    tiltRoll: 0.7, tiltPitch: 0.1, tiltYaw: -0.08, tiltX: -0.02, tiltY: 0.03, tiltFrom: 0.38, rackAt: 0.68,
    rackBack: 0.07, rackPitch: -0.12, rackRoll: 0.3, overshoot: 0.45, shake: 0 },
  // Bắn tỉa bán tự động: vung lên, nghiêng trái kéo cần bên trái
  dmr: { lift: 0.13, side: 0.07, drop: 0.04, pitch: -0.45, yaw: 0.4, roll: -0.5, enterEnd: 0.42,
    tiltRoll: -0.75, tiltPitch: 0.12, tiltYaw: 0.25, tiltX: -0.03, tiltY: 0.03, tiltFrom: 0.38, rackAt: 0.66,
    rackBack: 0.055, rackPitch: 0.12, rackRoll: 0.3, overshoot: 0.5, shake: 0 },
  // Shotgun bơm: quăng lên (lật nửa vòng ngang), ngóc nòng rồi BƠM mạnh — giật lùi sâu, chúc nòng, nảy lại
  pump: { lift: 0.15, side: 0.08, drop: 0.03, pitch: -0.8, yaw: 0.6, roll: 1.2, enterEnd: 0.4,
    tiltRoll: 0.3, tiltPitch: 0.3, tiltYaw: -0.15, tiltX: -0.02, tiltY: 0.04, tiltFrom: 0.36, rackAt: 0.6,
    rackBack: 0.09, rackPitch: 0.35, rackRoll: 0.08, overshoot: 0.8, shake: 0 },
  // XM1014: nghiêng trái kéo cần
  autoShotgun: { lift: 0.15, side: 0.08, drop: 0.03, pitch: -0.7, yaw: 0.5, roll: -0.8, enterEnd: 0.4,
    tiltRoll: -0.8, tiltPitch: 0.15, tiltYaw: 0.2, tiltX: -0.03, tiltY: 0.03, tiltFrom: 0.36, rackAt: 0.64,
    rackBack: 0.05, rackPitch: 0.15, rackRoll: 0.3, overshoot: 0.6, shake: 0 },
  // Súng máy: nâng nặng từ dưới (chậm, quán tính), lắc mạnh rồi rung khi tì lại, kéo khoá nặng
  mg: { lift: 0.16, side: 0.1, drop: 0.06, pitch: -0.5, yaw: 0.3, roll: 0.5, enterEnd: 0.5,
    tiltRoll: -0.55, tiltPitch: 0.2, tiltYaw: 0.15, tiltX: -0.02, tiltY: 0.0, tiltFrom: 0.45, rackAt: 0.7,
    rackBack: 0.06, rackPitch: 0.2, rackRoll: 0.2, overshoot: 0.9, shake: 1 },
  // R8 ổ quay (CS2): vung từ trái-dưới vào nằm ngang (yaw −1, roll −1,5), xoay dựng lại, nghiêng phải nhẹ, ngón cái kéo búa ~0,8. Không có bệ trượt — lật cổ tay vào khung, nghiêng nhẹ khoe ổ quay, ngón cái phải kéo búa (súng nảy nhẹ).
  // rackAt = 2: fpHandRig bỏ qua động tác tay trái kẹp đuôi súng (trước đây bàn tay to giữa màn hình ở ~60%).
  revolver: { lift: 0.15, side: -0.04, drop: 0.02, pitch: 0.3, yaw: -1.0, roll: -1.5, enterEnd: 0.5, noSpin: true,
    tiltRoll: 0.2, tiltPitch: 0.04, tiltYaw: -0.1, tiltX: 0.02, tiltY: -0.01, tiltFrom: 0.5, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.3, shake: 0, cockAt: 0.8 },
  // ---- CS2 (2026-12-23, .scratch/draw-spec-*.md): không lật 360°, súng DỰNG nòng (hold) trong lúc tay lên đạn ----
  // Súng lục bệ trượt (Glock, P2000, P250, Five-SeveN): nhô từ đáy nòng dựng, tay trái kẹp kéo bệ trượt, hạ về idle êm
  pistolRack: { lift: 0.1, side: 0.02, drop: 0.04, pitch: 0.2, yaw: 0.05, roll: 0, enterEnd: 0.2, noSpin: true,
    hold: { pitch: 1.0, roll: 0, yaw: 0.1, x: -0.01, y: -0.01, z: -0.08, in: 0.32, to: 0.62 }, settleAt: 0.92,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.12, rackAt: 0.45,
    rackBack: 0.04, rackPitch: 0.06, rackRoll: 0, overshoot: 0.25, shake: 0 },
  // USP-S: nòng giảm thanh dựng gần đứng hẳn
  usp: { lift: 0.1, side: 0.02, drop: 0.04, pitch: 0.2, yaw: 0.05, roll: 0, enterEnd: 0.2, noSpin: true,
    hold: { pitch: 1.25, roll: 0, yaw: 0.1, x: -0.01, y: -0.01, z: -0.08, in: 0.32, to: 0.6 }, settleAt: 0.9,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.18, rackAt: 0.42,
    rackBack: 0.04, rackPitch: 0.06, rackRoll: 0, overshoot: 0.25, shake: 0 },
  // Tec-9: vào từ phải-dưới, dựng ~60°, lật trái nhẹ, tay trái kéo cần ở đỉnh
  tec9: { lift: 0.1, side: 0.06, drop: 0.04, pitch: 0.2, yaw: 0.05, roll: -0.3, enterEnd: 0.22, noSpin: true,
    hold: { pitch: 1.0, roll: -0.25, yaw: 0.1, x: -0.01, y: -0.01, z: -0.08, in: 0.32, to: 0.66 }, settleAt: 0.95,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.15, rackAt: 0.52,
    rackBack: 0.05, rackPitch: 0.06, rackRoll: 0, overshoot: 0.25, shake: 0 },
  // CZ75: nghiêng trái ~40° khoe báng (nạp hộp đạn — chưa có hộp đạn rời trong tay), cuối kéo bệ trượt
  cz75: { lift: 0.1, side: 0.03, drop: 0.04, pitch: 0.15, yaw: 0.05, roll: -0.4, enterEnd: 0.2, noSpin: true,
    hold: { pitch: 0.35, roll: -0.7, yaw: 0.1, x: -0.01, y: -0.01, z: -0.08, in: 0.32, to: 0.74 }, settleAt: 0.96,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.5, rackAt: 0.68,
    rackBack: 0.04, rackPitch: 0.05, rackRoll: 0, overshoot: 0.25, shake: 0 },
  // Dual Berettas: hai súng vào nằm nghiêng từ hai bên rồi cổ tay dựng lại — khẩu trái xoay ngược chiều (mirrorLeft)
  dual: { lift: 0.1, side: 0, drop: 0.05, pitch: 0.4, yaw: 0.2, roll: 0.9, enterEnd: 0.5, noSpin: true, settleAt: 0.95, mirrorLeft: true,
    hold: { pitch: 0.45, roll: 0, yaw: 0, x: 0, y: 0.02, in: 0.35, to: 0.6 },
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2, rack: false,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.3, shake: 0 },
  // Desert Eagle: không tay trái; tung dựng thẳng đứng giữ lâu, hạ chúc về với cú bắt nặng
  deagle: { lift: 0.1, side: 0.04, drop: 0.05, pitch: 0.3, yaw: 0.1, roll: 0.2, enterEnd: 0.3, noSpin: true,
    hold: { pitch: 1.3, roll: 0.25, yaw: 0.15, x: 0, y: -0.01, z: -0.08, in: 0.32, to: 0.62 }, settleAt: 0.95,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2, rack: false,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.55, shake: 0 },
  // Galil: như AK, dựng ít hơn (~50°), lật ~40°, nhanh hơn
  galilStyle: { lift: 0.1, side: 0, drop: 0.04, pitch: 0.25, yaw: 0.05, roll: 0, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.5, roll: -0.8, yaw: 0.12, x: -0.04, y: -0.06, z: -0.15, in: 0.12, to: 0.52 }, settleAt: 0.78, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.42,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'over', rackPull: 0.07 },
  // M4A4: dựng ~70°, gần như không lật, tay trái kéo chữ T đuôi nóc xuống dọc trục
  m4Draw: { lift: 0.1, side: 0, drop: 0.04, pitch: 0.25, yaw: 0.05, roll: 0.05, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.9, roll: 0.1, yaw: 0.05, x: -0.01, y: 0.04, in: 0.12, to: 0.55 }, settleAt: 0.78, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.42,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'top-rear', rackSpot: [0, 0, -0.03], rackPull: 0.06 },
  // M4A1-S: như M4A4, dựng hơn, lật phải ~15° (ống giảm thanh dài — giới hạn 1,2 rad)
  m4sDraw: { lift: 0.1, side: 0, drop: 0.04, pitch: 0.25, yaw: 0.05, roll: 0.1, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.95, roll: 0.25, yaw: 0.05, x: -0.01, y: 0.03, in: 0.12, to: 0.6 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.48,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'top-rear', rackSpot: [0, 0, -0.03], rackPull: 0.06 },
  // FAMAS: vào gần tư thế từ mép dưới, ngóc nhẹ, tay trái kéo-vỗ tay khoá dưới quai xách
  famasDraw: { lift: 0.1, side: 0, drop: 0.05, pitch: 0.25, yaw: 0, roll: 0, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.45, roll: -0.1, yaw: 0.05, x: 0, y: 0.02, in: 0.12, to: 0.55 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.12, rackAt: 0.36,
    rackBack: 0.015, rackPitch: 0.04, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'under-carry', rackSpot: [0, -0.05, 0], rackPull: 0.05 },
  // AUG: vào nghiêng (ngóc ~35°, lật trái, quay ngang), tay trái kéo tay khoá trái phía trên
  augDraw: { lift: 0.1, side: 0.02, drop: 0.04, pitch: 0.3, yaw: 0.3, roll: -0.3, enterEnd: 0.14, noSpin: true,
    hold: { pitch: 0.6, roll: -0.35, yaw: 0.35, x: -0.02, y: 0.03, in: 0.14, to: 0.62 }, settleAt: 0.82, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.15, rackAt: 0.5,
    rackBack: 0.015, rackPitch: 0.04, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'left-top', rackSpot: [-0.03, 0.02, 0], rackPull: 0.06 },
  // SG553: dựng gắt nhất (giới hạn 1,3 rad tránh chạm camera), lật trái ~30°, tay úp tay khoá phải phía trước
  sgDraw: { lift: 0.1, side: 0, drop: 0.04, pitch: 0.3, yaw: 0.05, roll: 0, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.65, roll: -0.6, yaw: 0.1, x: -0.04, y: -0.06, z: -0.15, in: 0.12, to: 0.5 }, settleAt: 0.75, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.38,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'over', rackSpot: [0, 0, 0.04], rackPull: 0.06 },
  // Negev/M249: vào gần nằm ngang từ phải, lật trái ~30°, tay vươn qua nắm tay khoá phải, tì có rung nặng
  mgDraw: { lift: 0.12, side: 0.08, drop: 0.03, pitch: 0.1, yaw: -0.6, roll: -0.4, enterEnd: 0.18, noSpin: true,
    hold: { pitch: 0.3, roll: -0.55, yaw: -0.3, x: -0.01, y: 0.02, in: 0.15, to: 0.55 }, settleAt: 0.9, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.12, rackAt: 0.35,
    rackBack: 0.02, rackPitch: 0.08, rackRoll: 0, overshoot: 0.8, shake: 1, rackHandle: 'right', rackPull: 0.08 },
  // MP9 / Bizon: dựng ngóc nòng, tay trái úp nóc kéo cần ở đuôi
  smgRear: { lift: 0.1, side: 0.04, drop: 0.03, pitch: 0.3, yaw: 0.3, roll: -0.2, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 1.1, roll: -0.3, yaw: 0.3, x: 0.02, y: 0.03, in: 0.12, to: 0.45 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.25,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.35, shake: 0, rackHandle: 'top-rear', rackSpot: [0, 0.02, -0.08], rackPull: 0.05 },
  // PP-Bizon: dựng đứng ~70°, tay trái trùm nóc kéo cần bên phải
  bizonDraw: { lift: 0.1, side: 0, drop: 0.03, pitch: 0.3, yaw: 0.05, roll: -0.15, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 1.1, roll: -0.25, yaw: 0.1, x: -0.02, y: 0.03, in: 0.12, to: 0.4 }, settleAt: 0.7, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.32,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.35, shake: 0, rackHandle: 'right', rackSpot: [0, 0, 0.04], rackPull: 0.05 },
  // MP7: dựng ~60°, lật trái, tay trái nắm chữ T đuôi kéo; nhanh (xong ~0,5)
  mp7Draw: { lift: 0.1, side: 0, drop: 0.01, pitch: 0.3, yaw: 0.05, roll: -0.3, enterEnd: 0.1, noSpin: true,
    hold: { pitch: 1.0, roll: -0.5, yaw: 0.1, x: -0.02, y: 0.03, in: 0.1, to: 0.4 }, settleAt: 0.65, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.06, rackAt: 0.2,
    rackBack: 0.015, rackPitch: 0.05, rackRoll: 0, overshoot: 0.25, shake: 0, rackHandle: 'top-rear', rackPull: 0.05 },
  // MAC-10: lăn ngang ~80° phải, tay trái úp kéo núm trên nóc
  mac10Draw: { lift: 0.1, side: -0.02, drop: 0.03, pitch: 0.15, yaw: 0.3, roll: 0.6, enterEnd: 0.1, noSpin: true,
    hold: { pitch: 0.2, roll: 0.5, yaw: 0.3, x: 0.02, y: -0.02, in: 0.1, to: 0.5 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.08, rackAt: 0.35,
    rackBack: 0.015, rackPitch: 0.04, rackRoll: 0, overshoot: 0.4, shake: 0, rackHandle: 'top-knob', rackPull: 0.04 },
  // MP5-SD / UMP-45: nằm chéo nòng chĩa trái, tay trái vỗ / kéo cần phía trước bên trái
  smgHK: { lift: 0.1, side: 0.04, drop: 0.03, pitch: 0.3, yaw: 0.5, roll: -0.1, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.45, roll: -0.2, yaw: 0.6, x: -0.02, y: 0.02, in: 0.12, to: 0.45 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.32,
    rackBack: 0.015, rackPitch: -0.09, rackRoll: 0, overshoot: 0.4, shake: 0, rackHandle: 'left-top', rackSpot: [0, 0, 0.12], rackPull: 0.03 },
  // UMP-45 (2026-12-23): như smgHK nhưng tay trái tới cần muộn hơn và cao hơn — tránh lòng bàn tay xuyên thân súng ở ~0,1 s
  umpDraw: { lift: 0.1, side: 0.04, drop: 0.03, pitch: 0.3, yaw: 0.5, roll: -0.1, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.45, roll: -0.2, yaw: 0.6, x: -0.06, y: 0.0, in: 0.12, to: 0.45 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.34,
    rackBack: 0.015, rackPitch: -0.09, rackRoll: 0, overshoot: 0.4, shake: 0, rackHandle: 'left-side', rackPull: 0.03 },
  // P90 / Nova / XM1014: trồi lên ngóc nòng, không lên đạn, không bơm
  simpleRaise: { lift: 0.1, side: 0.03, drop: 0.05, pitch: 0.4, yaw: 0.1, roll: -0.15, enterEnd: 0.15, noSpin: true,
    hold: { pitch: 0.5, roll: -0.1, yaw: 0.05, x: 0, y: 0.02, in: 0.12, to: 0.32 }, settleAt: 0.62, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.3, shake: 0, rack: false },
  // Nova / XM1014 (2026-12-23 theo draw-review): như simpleRaise nhưng ít tụt, giữ cao hơn
  shotgunRaise: { lift: 0.17, side: 0.03, drop: 0.02, pitch: 0.4, yaw: 0.1, roll: -0.15, enterEnd: 0.15, noSpin: true,
    hold: { pitch: 0.5, roll: -0.1, yaw: 0.05, x: 0, y: 0.04, in: 0.12, to: 0.45 }, settleAt: 0.72, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.3, shake: 0, rack: false },
  // MAG-7: vào ngang từ trái nòng chĩa trái, quay về thẳng, không bơm
  mag7Draw: { lift: 0.17, side: -0.2, drop: 0.0, pitch: 0.1, yaw: 1.1, roll: -0.2, enterEnd: 0.32, noSpin: true,
    hold: { pitch: 0.05, roll: -0.15, yaw: 0.9, x: -0.16, y: 0.03, in: 0.26, to: 0.45 }, settleAt: 0.7, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.35, shake: 0, rack: false },
  // Sawed-off: vung từ trên — dựng đứng rồi chúc vào tư thế quanh cổ tay, nảy rõ
  sawedSpin: { lift: 0.2, side: 0.03, drop: -0.25, pitch: 1.4, yaw: 0.1, roll: 0, enterEnd: 0.3, noSpin: true,
    hold: { pitch: 0.9, roll: 0, yaw: 0, x: -0.04, y: 0.02, in: 0.15, to: 0.42 }, settleAt: 0.68, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.8, shake: 0, rack: false },
  // SSG08: trồi lên từ dưới-phải, nòng ngóc nhẹ, gần như không lật (tay phải làm khoá — chưa có tay phải lên đạn)
  ssgBolt: { lift: 0.13, side: 0.05, drop: 0.05, pitch: 0.26, yaw: 0.08, roll: 0.17, enterEnd: 0.18, noSpin: true,
    hold: { pitch: 0.15, roll: 0.1, yaw: 0, x: 0, y: 0.03, in: 0.15, to: 0.4 }, settleAt: 0.6, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.15, rackAt: 0.35,
    rackBack: 0.06, rackPitch: -0.04, rackRoll: 0, overshoot: 0.25, shake: 0, rackHand: 'right' },
  // G3SG1: ngóc nòng mạnh ~35°, tay trái giơ cao vỗ cần phía trước nóc hộp khoá
  hkSlap: { lift: 0.13, side: 0.05, drop: 0.04, pitch: 0.4, yaw: 0.15, roll: -0.2, enterEnd: 0.12, noSpin: true,
    hold: { pitch: 0.6, roll: -0.25, yaw: 0.15, x: -0.02, y: 0.01, z: -0.06, in: 0.12, to: 0.42 }, settleAt: 0.75, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.1, rackAt: 0.3,
    rackBack: 0.02, rackPitch: -0.08, rackRoll: 0, overshoot: 0.4, shake: 0, rackHandle: 'left-top', rackSpot: [0, -0.03, 0.12], rackPull: 0.03 },
  // SCAR-20: vào từ dưới ngóc ~20°, không nghiêng; tay trái kéo cần lên đạn bên trái về sau
  scarDmr: { lift: 0.13, side: 0.03, drop: 0.05, pitch: 0.35, yaw: 0.05, roll: 0, enterEnd: 0.15, noSpin: true,
    hold: { pitch: 0.35, roll: -0.05, yaw: 0.05, x: 0, y: 0.02, in: 0.15, to: 0.55 }, settleAt: 0.8, tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 0.15, rackAt: 0.4,
    rackBack: 0.02, rackPitch: 0.05, rackRoll: 0, overshoot: 0.3, shake: 0, rackHandle: 'left-top', rackPull: 0.05 },
  // Dao (2026-12-24, kiểu CS2): trồi từ dưới-phải, chúc mũi + lật cổ tay ~50° rồi dựng về, smootherstep không giật khung đầu
  knife: { lift: 0.1, side: 0.05, drop: 0.12, pitch: -0.35, yaw: 0.3, roll: 0.9, enterEnd: 0.55,
    tiltRoll: 0, tiltPitch: 0, tiltYaw: 0, tiltX: 0, tiltY: 0, tiltFrom: 2, rackAt: 2,
    rackBack: 0, rackPitch: 0, rackRoll: 0, overshoot: 0.4, shake: 0, easeIn: true },
};

const BY_ID: Record<string, string> = {
  ak47: 'akStyle', galil: 'galilStyle', m4a4: 'm4Draw', m4a1s: 'm4sDraw', famas: 'famasDraw', aug: 'augDraw', sg553: 'sgDraw',
  // AWP: giữ nguyên kiểu 'bolt' (người dùng: giữ AWP như hiện tại)
  awp: 'bolt', ssg08: 'ssgBolt', g3sg1: 'hkSlap', scar20: 'scarDmr',
  mp9: 'smgRear', bizon: 'bizonDraw', mp7: 'mp7Draw', mac10: 'mac10Draw', mp5sd: 'smgHK', ump45: 'umpDraw', p90: 'simpleRaise',
  nova: 'shotgunRaise', xm1014: 'shotgunRaise', mag7: 'mag7Draw', sawedoff: 'sawedSpin',
  m249: 'mgDraw', negev: 'mgDraw', r8: 'revolver',
  glock18: 'pistolRack', p2000: 'pistolRack', p250: 'pistolRack', five_seven: 'pistolRack', usp_s: 'usp',
  tec9: 'tec9', cz75: 'cz75', dual_berettas: 'dual', deagle: 'deagle',
};

/** Chọn kiểu rút theo id súng, rơi về theo loại (kind); null = không đè (lựu, bom...) */
export function drawStyleFor(id: string, kind: string): DrawStyle | null {
  const k = BY_ID[id] ?? BY_ID[rigOf(id)] ?? (kind === 'pistol' || kind === 'smg' || kind === 'knife' ? kind
    : kind === 'rifle' ? 'm4Style' : kind === 'shotgun' ? 'pump' : kind === 'sniper' ? 'bolt' : null);
  return k ? DRAW_STYLES[k] : null;
}

const smooth = (t: number) => t * t * (3 - 2 * t);
const cl = (t: number) => (t < 0 ? 0 : t > 1 ? 1 : t);
/** Ease-out có quá đà (back): vượt qua đích rồi về */
const backOut = (t: number, k: number) => { const u = t - 1; return 1 + (k + 1) * u * u * u + k * u * u; };

/** Phần dùng chung để test: tổng lệch tại p (0 khi p ≥ 1) */
export function drawOffset(s: DrawStyle, p: number) {
  const o = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0 };
  if (p >= 1 || p < 0) return o;
  // 1. Vào khung: rest đi từ 1 về 0 có quá đà
  const e = cl(p / s.enterEnd);
  const sm5 = e * e * e * (e * (6 * e - 15) + 10);
  // easeIn (dao): từ tư thế lệch đủ (dưới, nghiêng, lật cổ tay một phần) về 0 bằng smootherstep — vận tốc 0 ở đầu và cuối
  const rest = s.easeIn ? 1 - sm5 : 1 - backOut(e, 1.2 * s.overshoot + 0.4);
  const spin = s.easeIn ? rest : s.noSpin ? rest : 1 - backOut(e, 0.8);              // vòng lật cổ tay
  const settle = s.settleAt ?? 1;
  const rackOn = s.rack !== false && s.rackAt < 1;
  // Nâng bù: giữ súng trong khung khi clip gốc còn để súng dưới mép màn hình, nhả dần tới lúc lên đạn
  const lift = s.lift * smooth(cl(p / (s.noSpin || s.easeIn ? 0.22 : 0.1))) * (1 - (s.hold ? smooth(cl((p - s.hold.to) / Math.max(0.01, settle - s.hold.to))) : smooth(cl((p - 0.2) / (Math.min(s.rackAt, settle) - 0.15)))));
  o.x += s.side * rest; o.y += -s.drop * rest + lift;
  o.rx += s.pitch * rest; o.ry += s.yaw * rest; o.rz += s.roll * spin;
  // 2. Nghiêng lên đạn: vào dần tới rackAt, giữ thêm chút rồi nhả về sau cú lên đạn
  const tin = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.rackAt - s.tiltFrom)));
  const tout = smooth(cl((p - s.rackAt - 0.05) / 0.17));
  const tilt = tin * (1 - tout);
  o.rz += s.tiltRoll * tilt; o.rx += s.tiltPitch * tilt; o.ry += s.tiltYaw * tilt;
  o.x += s.tiltX * tilt; o.y += s.tiltY * tilt;
  // 3. Cú lên đạn: xung nhanh (5% tiến độ), hồi chậm, rồi nảy tắt dần
  // 2b. Dựng-giữ (CS2): lên tới hold.in, giữ tới hold.to, hạ về 0 ở settleAt có quá đà
  if (s.hold) {
    const h = s.hold, up = smooth(cl(p / Math.max(0.22, h.in)));   // ≥ 0,22: dựng nòng dần, không vọt ở 60 Hz
    const dn = cl((p - h.to) / Math.max(0.01, settle - h.to - 0.04));
    // Hạ về bằng ease-in-out (vận tốc 0 ở hai đầu) + nảy nhẹ khi dừng (hết đúng 0 ở dn = 1) — không giật hướng
    const k = up * (1 - smooth(dn) - 0.12 * s.overshoot * Math.sin(Math.PI * dn) * smooth(dn));
    o.rx += h.pitch * k; o.rz += h.roll * k; o.ry += h.yaw * k; o.x += h.x * k; o.y += h.y * k; o.z += (h.z ?? 0) * k;
  }
  const r = rackOn ? (p - s.rackAt) / 0.2 : -1;
  if (r >= 0 && r <= 1) {
    const ra = s.noSpin ? 0.3 : 0.18;   // CS2: cú lên đạn vào trong ≥ 3 khung ở 60 Hz, không giật 1 khung
    const hit = r < ra ? smooth(r / ra) : 1 - smooth((r - ra) / (1 - ra));
    const bounce = Math.sin(r * Math.PI * 3) * (1 - r) * 0.35 * s.overshoot;
    o.z += s.rackBack * hit; o.y -= s.rackBack * 0.3 * hit;
    o.rx += s.rackPitch * (hit + bounce); o.rz += s.rackRoll * (hit - bounce);
  }
  // Ổ quay: nghiêng giữ tới cockAt rồi nhả; cú kéo búa = ngóc nòng nhẹ + lùi 1 cm, nảy tắt dần
  if (s.cockAt !== undefined) {
    const out = smooth(cl((p - s.cockAt - 0.06) / 0.18));
    const tilt = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.cockAt - s.tiltFrom))) * (1 - out);
    const tOld = smooth(cl((p - s.tiltFrom) / Math.max(0.01, s.rackAt - s.tiltFrom)));
    const d = tilt - tOld;
    o.rz += s.tiltRoll * d; o.rx += s.tiltPitch * d; o.ry += s.tiltYaw * d; o.x += s.tiltX * d; o.y += s.tiltY * d;
    const r = (p - s.cockAt) / 0.16;
    if (r >= 0 && r <= 1) {
      const hit = r < 0.25 ? smooth(r / 0.25) : 1 - smooth((r - 0.25) / 0.75);
      o.rx += 0.1 * hit + Math.sin(r * Math.PI * 3) * (1 - r) * 0.03; o.z += 0.01 * hit;
    }
  }
  // Rung nặng (súng máy) khi tì súng lại sau pha nâng
  if (s.shake > 0) {
    const a = cl((p - s.enterEnd * 0.8) / 0.4);
    const amp = s.shake * Math.sin(a * Math.PI) * 0.025;
    o.rx += Math.sin(p * 90) * amp; o.rz += Math.sin(p * 70 + 1) * amp; o.y += Math.sin(p * 80) * amp * 0.15;
  }
  // 4. Vào mượt ở 6% đầu (không lật tay giữa khung ngay khung đầu) và về 0 mượt ở 12% cuối
  // Kiểu CS2 (noSpin): vào dần 18% để súng không xoay vọt trong 2 khung đầu
  const fi = cl(p / 0.15);
  const f = (s.easeIn ? fi * fi * fi * (fi * (6 * fi - 15) + 10) : smooth(cl(p / (s.noSpin ? 0.18 : 0.06)))) * (1 - smooth(cl((p - (settle - 0.12)) / 0.12)));
  for (const k of Object.keys(o) as (keyof typeof o)[]) o[k] *= f;
  return o;
}

/** Cộng lớp rút súng lên root. p = tiến độ rút 0..1 (1 = xong). */
export function applyDraw(root: THREE.Object3D, s: DrawStyle, p: number): void {
  // QA: globalThis.__noDrawFx = true để chụp ảnh "trước" (chỉ clip gốc)
  if ((globalThis as { __noDrawFx?: boolean }).__noDrawFx) return;
  const o = drawOffset(s, p);
  // Xoay quanh DRAW_PIVOT: pos += R0·(P − Rd·P)
  _q0.copy(root.quaternion);
  _q.setFromEuler(_e.set(o.rx, o.ry, o.rz));
  _p.copy(DRAW_PIVOT).applyQuaternion(_q).negate().add(DRAW_PIVOT).applyQuaternion(_q0);
  root.position.add(_p);
  root.position.x += o.x; root.position.y += o.y; root.position.z += o.z;
  root.quaternion.multiply(_q);
  // Súng đôi: khẩu trái xoay ngược chiều (yaw, roll đổi dấu so với khẩu phải). Gốc xoay khẩu trái lưu ở userData; lệch về 0
  // khi rút xong (drawOffset = 0 ở p ≥ 1) nên khẩu trái về đúng tư thế nghỉ.
  if (s.mirrorLeft) {
    const L = root.getObjectByName('WeaponSocket_L');
    if (L) {
      const base = (L.userData.drawBase ??= L.quaternion.clone()) as THREE.Quaternion;
      L.quaternion.copy(base).multiply(_q.setFromEuler(_e.set(0, -2 * o.ry, -2 * o.rz)));
    }
  }
}
