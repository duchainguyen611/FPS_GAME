/**
 * Vòng ping trên bản đồ lớn (giữ M), kiểu MOBA: giữ chuột trái rồi kéo về 1 trong 4 hướng, thả ra là ping.
 * Click nhanh không kéo = ping "Địch" như trước. Chuột phải vẫn là "đi tới đây".
 * Phần này chỉ chọn hướng và vẽ; hiệu lực của từng ping (bot làm gì, bộ đàm) do Game xử lý.
 */

/** Ping gửi từ bản đồ lớn: 4 hướng của vòng + "đi tới đây" (chuột phải). */
export type MapPingKind = 'enemy' | 'help' | 'clear' | 'plant' | 'go';
export type WheelKind = Exclude<MapPingKind, 'go'>;
type Side = 'attack' | 'defend';

/** Pixel chuột: kéo ít hơn deadzone thì coi như click (ping Địch); maxDrag: tay chỉ của vòng không đi xa hơn. */
export const PING_WHEEL = { deadzone: 26, maxDrag: 70, radius: 62 };

/** Hướng trên màn hình (y hướng xuống): lên Địch, phải Hỗ trợ tôi, xuống Site clear, trái Đặt bom. */
export const WHEEL_DIRS: { kind: WheelKind; dx: number; dy: number }[] = [
  { kind: 'enemy', dx: 0, dy: -1 },
  { kind: 'help', dx: 1, dy: 0 },
  { kind: 'clear', dx: 0, dy: 1 },
  { kind: 'plant', dx: -1, dy: 0 },
];

/** Màu theo loại ping (dấu trên màn hình, radar, bản đồ lớn). 'spot' = đánh dấu chỗ / đi tới. */
export const PING_COLOR: Record<string, string> = {
  enemy: '#ff3c32', spot: '#ffd27a', go: '#ffd27a', help: '#5ab4ff', clear: '#6bdc7a', plant: '#ff9a3c', bomb: '#ff2b2b',
};

/** Loại ping theo hướng kéo (dx, dy pixel chuột); null = chưa kéo qua vùng chết. */
export function wheelPick(dx: number, dy: number): WheelKind | null {
  if (Math.hypot(dx, dy) < PING_WHEEL.deadzone) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'help' : 'plant';
  return dy < 0 ? 'enemy' : 'clear';
}

/** Kéo tay chỉ: cộng thêm chuyển động chuột, giữ trong maxDrag. */
export function wheelDrag(w: { dx: number; dy: number }, mx: number, my: number) {
  w.dx += mx; w.dy += my;
  const d = Math.hypot(w.dx, w.dy);
  if (d > PING_WHEEL.maxDrag) { w.dx *= PING_WHEEL.maxDrag / d; w.dy *= PING_WHEEL.maxDrag / d; }
}

/** Chữ trên vòng. Phe Thủ không đặt bom: hướng trái là "Bom ở đây" (báo cả đội về giữ / retake). */
export function wheelLabel(kind: WheelKind, side: Side): string {
  switch (kind) {
    case 'enemy': return 'Địch';
    case 'help': return 'Hỗ trợ tôi';
    case 'clear': return 'Site clear';
    case 'plant': return side === 'attack' ? 'Đặt bom' : 'Bom ở đây';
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
    g.fillStyle = '#000'; g.fillText(wheelLabel(d.kind, side), lx + 1, ly + 1);
    g.fillStyle = on ? '#fff' : PING_COLOR[d.kind];
    g.fillText(wheelLabel(d.kind, side), lx, ly);
  }
  // Vùng giữa (thả ở đây = Địch) và tay chỉ
  g.strokeStyle = 'rgba(255,255,255,0.35)'; g.lineWidth = 1.5;
  g.beginPath(); g.arc(cx, cy, PING_WHEEL.deadzone * 0.6, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 2.5;
  g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + dx * 0.9, cy + dy * 0.9); g.stroke();
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx + dx * 0.9, cy + dy * 0.9, 4, 0, Math.PI * 2); g.fill();
  g.restore();
}
