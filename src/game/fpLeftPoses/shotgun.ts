/**
 * Tay trái nhóm SHOTGUN (nova, xm1014, sawedoff, mag7) — spec: .scratch/lefthand-shotgun.md.
 * Mốc `ref` là giây thật trong video YTSave…mp4, đo lại 2026-12-24 từ tờ khung
 * .scratch/shotgun-frames/{nova0,sawed,mag7,mag7reload,xm2}.jpg (mốc trong VIDEO-MOC.md lệch ~8 s).
 *   Nova     rút 310.0–311.0 · khoe 312–316.5 · bơm sau bắn 317.5 · nạp từng viên 325.0–329.5
 *   Sawed-Off rút 330.0–331.0 · khoe 331.5–334 · bơm 336.5–341.5 · nạp viên 343–347
 *   MAG-7    rút 347.5–348.5 · khoe 349–352 · bơm 352.5–356.5 · thay hộp 356.8–358.3
 *   XM1014   rút 359.5–360.5 (không bơm) · khoe 361–364.5 · nạp viên 368–373
 */
import { registerLeftPoses, type LeftClip, type LeftKey } from '../fpLeftPose';

const REST: [number, number, number] = [0, 0, 0];
const f = (t: number) => t.toFixed(1);

/** Rút: tay từ dưới-trái lên, lòng ngửa, chụp ốp; súng bơm thì kéo bơm nhẹ. */
export function draw(t0: number, pump: boolean): LeftClip {
  const k: LeftKey[] = [
    { at: 0, pos: [-0.06, -0.15, -0.08], palm: 'up', fingers: 'relax', w: 0, ref: `${f(t0)} tay dưới khung` },
    { at: 0.35, pos: [-0.03, -0.06, -0.03], palm: 'up', fingers: 'open', ref: `${f(t0 + 0.5)} tay lên dưới ốp` },
    { at: 0.6, pos: REST, palm: 'side', fingers: 'grip', ref: `${f(t0 + 0.8)} chụp ốp` },
  ];
  if (pump) k.push(
    { at: 0.76, pos: [0, 0, -0.055], fingers: 'grip', ref: `${f(t0 + 1.0)} kéo bơm` },
    { at: 0.9, pos: [0, 0, 0.004], fingers: 'grip' },
  );
  k.push({ at: 1, pos: REST, palm: 'side', fingers: 'grip' });
  return { keys: k };
}

/**
 * Nạp MỘT viên (rig chạy lại clip mỗi viên): nhịp 1 xuống dưới-trái lấy viên (video: tay hạ thấp,
 * lòng ngửa, viên đỏ trong tay), nhịp 2 đẩy lên vào cửa nạp. Đầu/cuối ở ốp để nối viên sau mượt.
 */
export function shellReload(t: number, s = 1): LeftClip {
  return { keys: [
    { at: 0, pos: REST, palm: 'side', fingers: 'grip', ref: `${f(t)}` },
    { at: 0.25, anchor: 'magwell', pos: [-0.025 * s, -0.055 * s, 0.02 * s], palm: 'up', fingers: 'pinch', ref: `${f(t + 0.5)} hạ tay lấy viên` },
    { at: 0.43, anchor: 'magwell', pos: [-0.005 * s, -0.035 * s, 0.01 * s], palm: 'up', fingers: 'pinch', ref: `${f(t + 1.0)} đưa viên tới cửa` },
    { at: 0.53, anchor: 'magwell', pos: [0, -0.008, -0.005], palm: 'up', fingers: 'pinch', ref: 'đẩy viên vào' },
    { at: 0.75, pos: [-0.012 * s, -0.025 * s, -0.005 * s], palm: 'side', fingers: 'open' },
    { at: 1, pos: REST, palm: 'side', fingers: 'grip' },
  ] };
}

/** Khoe: súng xoay ngang, tay trái rời ốp ngửa dưới thân rồi về ốp. */
export function inspect(t: number, span: number): LeftClip {
  return { keys: [
    { at: 0, pos: REST, palm: 'side', fingers: 'grip', ref: `${f(t)}` },
    { at: 0.2, pos: [-0.03, -0.05, -0.02], palm: 'up', fingers: 'flat', ref: `${f(t + span * 0.2)} ngửa dưới thân` },
    { at: 0.45, pos: [-0.02, -0.04, 0.0], palm: 'up', fingers: 'cup' },
    { at: 0.65, pos: REST, palm: 'side', fingers: 'grip', ref: `${f(t + span * 0.65)} về ốp` },
    { at: 1, pos: REST, palm: 'side', fingers: 'grip' },
  ] };
}

/** Bơm sau phát bắn (video: ốp lùi rồi đẩy lại, tay không rời ốp). */
function pumpFire(t: number): LeftClip {
  return { dur: 0.55, keys: [
    { at: 0, pos: REST, palm: 'side', fingers: 'grip', ref: `${f(t)}` },
    { at: 0.15, pos: REST, palm: 'side', fingers: 'grip' },
    { at: 0.45, pos: [0, -0.004, -0.06], palm: 'side', fingers: 'grip', ref: 'kéo bơm' },
    { at: 0.75, pos: [0, 0, 0.004], palm: 'side', fingers: 'grip', ref: 'đẩy bơm' },
    { at: 1, pos: REST, palm: 'side', fingers: 'grip' },
  ] };
}

/** MAG-7 thay hộp (356.8–358.3): kéo hộp cũ xuống, hộp mới lên, đẩy vào, vỗ, về ốp. Hộp trong tay vẫn thấy. */
export const magReload: LeftClip = { keys: [
  { at: 0, pos: REST, palm: 'side', fingers: 'grip', ref: '356.5' },
  { at: 0.14, anchor: 'mag', pos: [0, -0.02, 0], palm: 'in', fingers: 'grip', ref: '356.8 nắm hộp' },
  { at: 0.28, anchor: 'mag', pos: [-0.04, -0.11, 0], palm: 'in', fingers: 'grip', ref: '357.0 kéo hộp xuống' },
  { at: 0.44, anchor: 'magwell', pos: [-0.03, -0.12, 0], palm: 'in', fingers: 'grip', ref: '357.3 hộp mới dưới' },
  { at: 0.58, anchor: 'mag', pos: [0, 0, 0], palm: 'in', fingers: 'flat', ref: '357.5 đẩy vào' },
  { at: 0.72, pos: [-0.03, -0.05, -0.02], palm: 'side', fingers: 'open', ref: '358.0 tay mở' },
  { at: 0.84, pos: REST, palm: 'side', fingers: 'grip', ref: '358.3 về ốp' },
  { at: 0.92, pos: [0, 0, -0.05], fingers: 'grip', ref: 'bơm' },
  { at: 1, pos: REST, palm: 'side', fingers: 'grip' },
] };

registerLeftPoses({
  // 2026-12-24: draw/reload/inspect đo xấu hơn cách cũ (đỉnh 22–61 điểm, cách cũ 0) → tạm giữ cách cũ,
  // chỉ dùng bơm sau bắn (đã xem, sạch). draw/shellReload/inspect/magReload để lại cho lần sau.
  nova: { fire: pumpFire(317.5) },
  sawedoff: { fire: pumpFire(336.5) },
  mag7: { fire: pumpFire(352.5) },
});
