/**
 * Toán vẽ radar / bản đồ lớn (giữ M): xoay theo hướng nhìn, ai được hiện biểu tượng cầm bom.
 * Tách khỏi Hud để kiểm thử được không cần canvas.
 */
import type { Character } from '../game/character';

/** Số chỉnh bản đồ lớn. */
export const MAP_VIEW = {
  /** Lề quanh vùng có nội dung khi tính cỡ bản đồ lớn (m). */
  bigMargin: 8,
  /** Các chỗ thử dời tên khu (px, theo thứ tự ưu tiên) khi tên đè lên chữ khác. */
  labelNudge: [[0, 0], [0, 16], [0, -16], [0, 30], [0, -30], [-40, 0], [40, 0], [-40, 16], [40, 16], [-40, -16], [40, -16]] as [number, number][],
  /** Khoảng hở tối thiểu giữa hai tên (px). */
  labelGap: 3,
  /** Các chỗ thử dời chữ khu bom (m, theo thứ tự ưu tiên) khi chữ đè lên vật cao (cột giữa khu C…). */
  letterNudge: [[0, 0], [0, -6], [0, 6], [-6, 0], [6, 0], [-6, -6], [6, -6], [-6, 6], [6, 6]] as [number, number][],
};

/** Hộp mặt bằng (m). */
export interface Rect2 { minX: number; minZ: number; maxX: number; maxZ: number }

/**
 * Chỗ đặt chữ khu bom (A, B, C) trên radar / bản đồ lớn: tâm khu, dời đi (MAP_VIEW.letterNudge) nếu chữ — nửa rộng
 * `hw`, nửa cao `hh` (m) — đè lên vật cao `blockers`, để chữ không che mất vật (cột giữa khu C). Không chỗ nào trống
 * thì lấy chỗ đè ít nhất.
 */
export function siteLetterSpot(c: { x: number; z: number }, blockers: Rect2[], hw: number, hh: number, nudge = MAP_VIEW.letterNudge) {
  let best = { x: c.x, z: c.z }, bestCost = Infinity;
  for (const [dx, dz] of nudge) {
    const x = c.x + dx, z = c.z + dz;
    let cost = 0;
    for (const b of blockers) {
      const ox = Math.min(x + hw, b.maxX) - Math.max(x - hw, b.minX), oz = Math.min(z + hh, b.maxZ) - Math.max(z - hh, b.minZ);
      if (ox > 0 && oz > 0) cost += ox * oz;
    }
    if (cost < bestCost) { best = { x, z }; bestCost = cost; }
    if (cost === 0) break;
  }
  return best;
}

/** Khung chữ trên canvas: tâm (x, y), rộng w, cao h. */
export interface LabelBox { x: number; y: number; w: number; h: number }

/**
 * Xếp tên khu trên bản đồ lớn không chồng nhau: mỗi tên thử lần lượt các chỗ dời trong MAP_VIEW.labelNudge, lấy
 * chỗ đầu tiên không đè lên tên đã đặt / vùng giữ chỗ (`reserved`, ví dụ chữ khu bom); không chỗ nào trống thì lấy
 * chỗ đè ít nhất. Trả về tâm mới của từng tên (cùng thứ tự).
 */
export function placeLabels(labels: LabelBox[], reserved: LabelBox[] = [], nudge = MAP_VIEW.labelNudge, gap = MAP_VIEW.labelGap): { x: number; y: number }[] {
  const placed: LabelBox[] = [...reserved];
  const overlap = (a: LabelBox, b: LabelBox) => {
    const ox = (a.w + b.w) / 2 + gap - Math.abs(a.x - b.x), oy = (a.h + b.h) / 2 + gap - Math.abs(a.y - b.y);
    return ox > 0 && oy > 0 ? ox * oy : 0;
  };
  return labels.map((l) => {
    let best = l, bestCost = Infinity;
    for (const [dx, dy] of nudge) {
      const c = { ...l, x: l.x + dx, y: l.y + dy };
      let cost = 0;
      for (const p of placed) cost += overlap(c, p);
      if (cost < bestCost) { best = c; bestCost = cost; }
      if (cost === 0) break;
    }
    placed.push(best);
    return { x: best.x, y: best.y };
  });
}

/** Hướng nhìn của nhân vật trên mặt phẳng (x, z): yaw 0 nhìn về −z. */
export const forwardXZ = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });

/** Xoay một vector (x, z) đúng như ctx.rotate(yaw) của canvas — hướng nhìn `yaw` thành hướng lên (0, −1). */
export function rotXZ(x: number, z: number, yaw: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: x * c - z * s, y: x * s + z * c };
}

/** Ngược của rotXZ: độ dời trên màn hình → độ dời trong thế giới (dùng cho con trỏ chuột trên bản đồ lớn đã xoay). */
export function unrotXZ(dx: number, dy: number, yaw: number) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return { x: dx * c + dy * s, z: -dx * s + dy * c };
}

/**
 * Khung nhìn bản đồ lớn xoay theo `yaw`: tâm là giữa vùng có nội dung, cỡ cố định sao cho vòng tròn bao vùng đó
 * vừa khung W × W ở mọi góc xoay (bản đồ không phóng / thu khi đổi hướng).
 */
export function bigMapView(pts: { x: number; z: number }[], yaw: number, W: number, margin = MAP_VIEW.bigMargin) {
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const p of pts) { x0 = Math.min(x0, p.x); z0 = Math.min(z0, p.z); x1 = Math.max(x1, p.x); z1 = Math.max(z1, p.z); }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  const r = Math.hypot(x1 - x0, z1 - z0) / 2 + margin;
  const scale = (W / 2) / r;
  return {
    cx, cz, scale, yaw,
    /** Thế giới → điểm trên canvas. */
    P(x: number, z: number) {
      const q = rotXZ((x - cx) * scale, (z - cz) * scale, yaw);
      return { x: W / 2 + q.x, y: W / 2 + q.y };
    },
    /** Pixel canvas dời trên màn hình → mét dời trong thế giới. */
    unmove(dx: number, dy: number) {
      const w = unrotXZ(dx, dy, yaw);
      return { x: w.x / scale, z: w.z / scale };
    },
  };
}

/**
 * Hiện biểu tượng cầm bom cho người này không: chỉ đồng đội còn sống (phe Phòng thủ không được biết ai cầm bom,
 * giống quy tắc bom trên radar — Phòng thủ chỉ thấy bom khi đã đặt).
 */
export const showBombCarrier = (c: Character, me: Character) => c.alive && c.hasBomb && c.team === me.team;

/**
 * Biểu tượng bom C4 (khối thuốc nổ màu đất sét, màn hình xanh, đèn đỏ) tâm tại (x, y); `r` là nửa chiều cao.
 * `led`: màu đèn (bom đã đặt thì nháy đỏ / tối). `angle`: góc xoay của bản đồ, để khối bom xoay cùng bản đồ.
 */
/** Hòm đạn trên radar / bản đồ lớn (Đại Dịch): ô vàng viền tối có ba viên đạn, luôn đứng thẳng. `far`: ở ngoài khung, vẽ mờ ở mép. */
export function drawCrateIcon(g: CanvasRenderingContext2D, x: number, y: number, r: number, far = false) {
  g.save();
  g.translate(x, y);
  g.globalAlpha = far ? 0.55 : 1;
  g.fillStyle = '#ffc93c'; g.strokeStyle = '#1b1405'; g.lineWidth = Math.max(1.2, r * 0.28);
  g.beginPath(); g.rect(-r, -r * 0.8, r * 2, r * 1.6); g.fill(); g.stroke();
  g.fillStyle = '#1b1405';
  for (const i of [-1, 0, 1]) g.fillRect(i * r * 0.55 - r * 0.14, -r * 0.45, r * 0.28, r * 0.9);
  g.restore();
}
export function drawBombIcon(g: CanvasRenderingContext2D, x: number, y: number, r: number, led = '#ff3b1f', angle = 0) {
  g.save();
  g.translate(x, y); g.rotate(angle);
  const w = r * 2.9, h = r * 2, x0 = -w / 2, y0 = -h / 2, lw = Math.max(1, r * 0.28);
  // Thân khối C4
  g.fillStyle = '#c8c09c'; g.strokeStyle = '#000'; g.lineWidth = lw;
  g.beginPath(); g.roundRect(x0, y0, w, h, r * 0.3); g.fill(); g.stroke();
  // Băng dính quấn ngang hai đầu
  g.fillStyle = '#6f6a55';
  g.fillRect(x0 + w * 0.08, y0 + lw / 2, w * 0.12, h - lw); g.fillRect(x0 + w * 0.8, y0 + lw / 2, w * 0.12, h - lw);
  // Khung đen + màn hình xanh
  g.fillStyle = '#111'; g.fillRect(x0 + w * 0.28, y0 + h * 0.2, w * 0.44, h * 0.6);
  g.fillStyle = '#3fd8b4'; g.fillRect(x0 + w * 0.33, y0 + h * 0.3, w * 0.34, h * 0.3);
  // Đèn
  g.fillStyle = led;
  g.beginPath(); g.arc(x0 + w * 0.62, y0 + h * 0.7, Math.max(0.8, r * 0.14), 0, Math.PI * 2); g.fill();
  g.restore();
}
