import type * as THREE from 'three';
import type { HandPose } from './fpHand';

/**
 * Giao diện chung cho hoạt ảnh nạp đạn thủ tục theo loại súng (kiểu CS2), đè lên clip Reload gốc trong GLB.
 * Mỗi module (súng trường / súng lục + tiểu liên / shotgun + bắn tỉa + súng máy) đăng ký một ReloadStyle cho các khẩu của nó.
 * FpHands (fpHandRig.ts) gọi sample() mỗi khung khi đang nạp và trộn kết quả vào IK hai tay + tư thế ngón.
 */
/** Bộ phận / vật do style tự đặt mỗi khung (băng, ổ quay, kẹp đạn): node con của súng tên `name`. */
export interface ReloadPart {
  name: string;
  /** Vị trí theo kịch bản, hệ súng. */
  m: THREE.Matrix4;
  /** Vị trí trong hệ xương bàn tay trái khi đang cầm; k = 1 bám hẳn vào tay thật (sau IK), 0 theo `m`. */
  inHand?: THREE.Matrix4; k: number;
  visible: boolean;
}

export interface ReloadSample {
  /** Dời / xoay thêm cả súng (hệ camera, m / rad): nghiêng súng khi rút băng, giật khi kéo khoá. */
  gunOffset?: THREE.Vector3; gunRot?: THREE.Euler;
  /** Mục tiêu cổ tay trái / phải trong hệ SÚNG (null = theo clip / chỗ cầm), trọng số 0..1. */
  leftTarget?: { pos: THREE.Vector3; quat?: THREE.Quaternion; w: number } | null;
  rightTarget?: { pos: THREE.Vector3; quat?: THREE.Quaternion; w: number } | null;
  /** Tư thế ngón: 'grip' nắm chỗ cầm, 'mag' nắm băng, 'pinch' kẹp viên đạn / tay khoá, 'open', 'press' (ngón cái bấm nút). */
  leftHand?: 'grip' | 'mag' | 'pinch' | 'open' | 'press';
  rightHand?: 'grip' | 'pinch' | 'open' | 'press';
  /** Vị trí / ẩn băng đạn (hệ súng) nếu style tự điều khiển băng; null = để clip gốc. */
  magPos?: THREE.Vector3 | null; magVisible?: boolean;
  /** Tư thế ngón tay trái riêng (đè leftHand; leftPoseW: trọng số, mặc định theo leftTarget.w), hướng cẳng tay trái (khuỷu → cổ tay, hệ súng), các vật style tự đặt. */
  leftPose?: HandPose; leftPoseW?: number;
  /** Mức bốn ngón trái duỗi ra từ chính tư thế đang nắm (0..1) trước khi theo leftPose: tay rời / về chỗ cầm mà ngón không cào qua súng. */
  leftFree?: number;
  leftFore?: THREE.Vector3; parts?: ReloadPart[];
}

export interface ReloadStyle {
  /** Các khẩu (id vũ khí, không có _vN) dùng style này. */
  weapons: string[];
  /** true = luôn dùng thay clip Reload gốc (fpReloadHeld.ts); không có = chỉ khi bật __vmNewDR. */
  held?: boolean;
  /** t: giây kể từ lúc bắt đầu nạp; dur: tổng thời gian nạp của luật chơi (không được đổi). */
  sample(weapon: string, t: number, dur: number, gun: THREE.Object3D): ReloadSample;
}

const styles = new Map<string, ReloadStyle>();
/** Đăng ký style cho các khẩu của nó (gọi khi nạp module). */
export function registerReloadStyle(s: ReloadStyle) { for (const w of s.weapons) styles.set(w, s); }
/** Style nạp đạn của khẩu (undefined = dùng clip gốc). */
export function reloadStyleOf(weapon: string): ReloadStyle | undefined { return styles.get(weapon); }
