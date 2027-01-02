import type { PerspectiveCamera } from 'three';

/**
 * Tầm gần và tầm xa của máy quay chính. Bộ nhớ độ sâu chia nấc theo tầm gần: tầm gần càng xa mắt thì hai mặt sát nhau ở xa càng ít
 * tranh nhau từng điểm ảnh (nhấp nháy, người dùng 2027-01-02).
 */
export const CAMERA_VIEW = {
  /** Mắt luôn cách trần, cách tường ít nhất chừng này (m, xem Character.eyeHeight): mặt cắt gần không được ra khỏi quả cầu này. */
  clear: 0.15,
  /** Tầm gần nhỏ nhất, kể cả màn hình rất rộng. */
  minNear: 0.05,
  /** Tầm xa (m): phủ hết núi ngoài map (OUTSIDE_LIGHT.end) để cảnh xa có đủ nấc độ sâu. */
  far: 2600,
} as const;

/** Tầm gần lớn nhất mà cả bốn góc của mặt cắt vẫn nằm trong {@link CAMERA_VIEW.clear} quanh mắt. */
export function nearFor(fov: number, aspect: number): number {
  const t = Math.tan((fov * Math.PI) / 360);
  return Math.max(CAMERA_VIEW.minNear, CAMERA_VIEW.clear / Math.sqrt(1 + t * t * (1 + aspect * aspect)));
}

/** Gọi sau khi đổi góc nhìn hoặc tỉ lệ khung: đặt lại tầm gần / xa rồi tính lại phép chiếu. */
export function fitView(camera: PerspectiveCamera): void {
  camera.near = nearFor(camera.fov, camera.aspect);
  camera.far = CAMERA_VIEW.far;
  camera.updateProjectionMatrix();
}
