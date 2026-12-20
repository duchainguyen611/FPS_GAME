/**
 * Vòng ping trên bản đồ lớn (giữ M), kiểu MOBA: giữ chuột trái rồi kéo về 1 trong 4 hướng, thả ra là ping.
 * Click nhanh không kéo = ping mặc định (dấu ghim + tiếng bíp). Chuột phải vẫn là "đi tới đây".
 * Phần này chỉ chọn hướng và vẽ; hiệu lực của từng ping (bot làm gì, bộ đàm) do Game xử lý.
 */

/**
 * Ping gửi từ bản đồ lớn (người dùng 2026-12-20):
 * - vòng 4 hướng: enemy = Cảnh báo / Nguy hiểm (trên), watch = Đang canh (phải), help = Cần hỗ trợ (dưới), mark = Tấn công / Điểm hẹn (trái);
 * - spot = ping mặc định (click trái không kéo); go = "đi tới đây" (chuột phải).
 */
export type MapPingKind = 'enemy' | 'watch' | 'help' | 'mark' | 'spot' | 'go';
export type WheelKind = 'enemy' | 'watch' | 'help' | 'mark';
type Side = 'attack' | 'defend';

/** Pixel chuột: kéo ít hơn deadzone thì coi như click (ping mặc định); maxDrag: tay chỉ của vòng không đi xa hơn. */
export const PING_WHEEL = { deadzone: 26, maxDrag: 70, radius: 62 };

/** Hướng trên màn hình (y hướng xuống): lên Cảnh báo, phải Đang canh, xuống Cần hỗ trợ, trái Điểm hẹn. */
export const WHEEL_DIRS: { kind: WheelKind; dx: number; dy: number }[] = [
  { kind: 'enemy', dx: 0, dy: -1 },
  { kind: 'watch', dx: 1, dy: 0 },
  { kind: 'help', dx: 0, dy: 1 },
  { kind: 'mark', dx: -1, dy: 0 },
];

/** Màu theo loại ping (dấu trên màn hình, radar, bản đồ lớn). 'spot' = ping mặc định / đi tới. */
export const PING_COLOR: Record<string, string> = {
  enemy: '#ff3c32', spot: '#ffd27a', go: '#ffd27a', watch: '#c58cff', help: '#5ab4ff', mark: '#6bdc7a', bomb: '#ff2b2b',
};

/** Loại ping theo hướng kéo (dx, dy pixel chuột); null = chưa kéo qua vùng chết. */
export function wheelPick(dx: number, dy: number): WheelKind | null {
  if (Math.hypot(dx, dy) < PING_WHEEL.deadzone) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'watch' : 'mark';
  return dy < 0 ? 'enemy' : 'help';
}

/**
 * Biểu tượng ping cỡ r (px) tại (x, y): chấm than (cảnh báo), con mắt (đang canh), lá chắn (cần hỗ trợ),
 * mũi tên vào tâm (điểm hẹn), hình thoi (mặc định / đi tới / bom).
 */
export function drawPingIcon(g: CanvasRenderingContext2D, x: number, y: number, r: number, kind: string, fill = PING_COLOR[kind] ?? PING_COLOR.spot) {
  g.save();
  g.translate(x, y);
  g.lineJoin = 'round';
  g.strokeStyle = '#000'; g.lineWidth = Math.max(1.5, r * 0.18);
  g.fillStyle = fill;
  const path = () => { g.fill(); g.stroke(); };
  switch (kind) {
    case 'enemy': {   // tam giác cảnh báo + chấm than
      g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.95, r * 0.75); g.lineTo(-r * 0.95, r * 0.75); g.closePath(); path();
      g.fillStyle = '#000';
      g.fillRect(-r * 0.1, -r * 0.45, r * 0.2, r * 0.7);
      g.beginPath(); g.arc(0, r * 0.5, r * 0.12, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'watch': {   // con mắt
      g.beginPath(); g.moveTo(-r, 0); g.quadraticCurveTo(0, -r * 1.1, r, 0); g.quadraticCurveTo(0, r * 1.1, -r, 0); g.closePath(); path();
      g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, r * 0.32, 0, Math.PI * 2); g.fill();
      break;
    }
    case 'help': {    // lá chắn
      g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.85, -r * 0.6); g.lineTo(r * 0.7, r * 0.3); g.lineTo(0, r); g.lineTo(-r * 0.7, r * 0.3); g.lineTo(-r * 0.85, -r * 0.6); g.closePath(); path();
      g.fillStyle = '#000'; g.fillRect(-r * 0.08, -r * 0.5, r * 0.16, r * 0.9); g.fillRect(-r * 0.4, -r * 0.13, r * 0.8, r * 0.16);
      break;
    }
    case 'mark': {    // vòng mục tiêu + mũi tên chỉ xuống tâm
      g.beginPath(); g.arc(0, 0, r * 0.85, 0, Math.PI * 2); path();
      g.strokeStyle = '#000'; g.lineWidth = Math.max(1.2, r * 0.14);
      g.beginPath(); g.arc(0, 0, r * 0.45, 0, Math.PI * 2); g.stroke();
      g.fillStyle = '#000'; g.beginPath(); g.arc(0, 0, r * 0.15, 0, Math.PI * 2); g.fill();
      break;
    }
    default: {        // hình thoi
      g.beginPath(); g.moveTo(0, -r); g.lineTo(r, 0); g.lineTo(0, r); g.lineTo(-r, 0); g.closePath(); path();
    }
  }
  g.restore();
}

/** Kéo tay chỉ: cộng thêm chuyển động chuột, giữ trong maxDrag. */
export function wheelDrag(w: { dx: number; dy: number }, mx: number, my: number) {
  w.dx += mx; w.dy += my;
  const d = Math.hypot(w.dx, w.dy);
  if (d > PING_WHEEL.maxDrag) { w.dx *= PING_WHEEL.maxDrag / d; w.dy *= PING_WHEEL.maxDrag / d; }
}

/** Chữ trên vòng. */
export function wheelLabel(kind: WheelKind, _side?: Side): string {
  switch (kind) {
    case 'enemy': return 'Cảnh báo';
    case 'watch': return 'Đang canh';
    case 'help': return 'Cần hỗ trợ';
    case 'mark': return 'Điểm hẹn';
  }
}

/** Vẽ vòng ping tại (cx, cy) trên canvas bản đồ lớn; tô sáng hướng đang chọn. */
export function drawWheel(g: CanvasRenderingContext2D, cx: number, cy: number, dx: number, dy: number, side: Side) {
  const R = PING_WHEEL.radius, pick = wheelPick(dx, dy);
  g.save();
  g.fillStyle = 'rgba(0,0,0,0.55)';
  g.beginPath(); g.arc(cx, cy, R + 18, 0, Math.PI * 2); g.fill();
  g.font = '700 13px system-ui, sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const d of WHEEL_DIRS) {
    const on = d.kind === pick;
    const ang = Math.atan2(d.dy, d.dx);
    // Cánh quạt 90° quanh hướng
    g.fillStyle = on ? PING_COLOR[d.kind] : 'rgba(255,255,255,0.08)';
    g.globalAlpha = on ? 0.55 : 1;
    g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, R + 14, ang - Math.PI / 4 + 0.04, ang + Math.PI / 4 - 0.04); g.closePath(); g.fill();
    g.globalAlpha = 1;
    const lx = cx + d.dx * R * 0.72, ly = cy + d.dy * R * 0.72;
    drawPingIcon(g, lx, ly - 8, 9, d.kind, on ? '#fff' : PING_COLOR[d.kind]);
    g.fillStyle = '#000'; g.fillText(wheelLabel(d.kind, side), lx + 1, ly + 11);
    g.fillStyle = on ? '#fff' : PING_COLOR[d.kind];
    g.fillText(wheelLabel(d.kind, side), lx, ly + 10);
  }
  // Vùng giữa (thả ở đây = ping mặc định) và tay chỉ
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, PING_WHEEL.deadzone * 0.6, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * 0.9, cy + dy * 0.9); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + dx * 0.9, cy + dy * 0.9, 4, 0, Math.PI * 2); g.fill();
  g.restore();
}
