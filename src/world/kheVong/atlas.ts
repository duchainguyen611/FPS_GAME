import * as THREE from 'three';
import { floorOf, GORGES } from './layout';
import { field, rng, smooth } from './textures';

/** Các ảnh gộp của mỏ, vẽ bằng canvas lúc dựng map: vết trên mặt (trong suốt), biển chữ, biển tên tám sân thêm. UV trả về: [u trái, v dưới, u phải, v trên]. */
type G = CanvasRenderingContext2D;
const A = 1024, C = 256;
const canvas = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const finish = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
const uv = (x: number, y: number, w: number, h: number, p = 2) => [(x + p) / A, 1 - (y + h - p) / A, (x + w - p) / A, 1 - (y + p) / A];

// ───────────── Vết trên mặt: bánh xe, cào, dầu, nứt, gỉ, nước chảy, rêu, bụi than, mạch tấm, sứt, tối chân tường, mặt trống ─────────────
const CELLS = ['tyre', 'claw', 'oil', 'crack', 'split', 'rust', 'water', 'moss', 'smear', 'joint', 'chip', 'fade'] as const;
export type Mark = (typeof CELLS)[number] | 'drum';
/** Ô của một vết trong ảnh gộp. */
export const markUV = (m: Mark) => { if (m === 'drum') return uv(2 * C, 2 * C, 2 * C, 2 * C); const i = CELLS.indexOf(m), row = Math.floor(i / 4), x = row < 2 ? i % 4 : (i - 8) % 2, y = row < 2 ? row : 2 + Math.floor((i - 8) / 2); return uv(x * C, y * C, C, C, m === 'tyre' ? 1 : 3); };
/** Mặt trống đồng khắc trên bia: ngôi sao, vòng răng lược, vòng chim cách điệu; nét sẫm kèm mép sáng lệch cho ra vẻ khắc chìm. */
function drum(g: G, cx: number, cy: number, R: number, ink: string) {
  g.strokeStyle = g.fillStyle = ink; g.lineCap = 'round'; g.beginPath();
  for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, r = R * (i % 2 ? 0.07 : 0.22); g.lineTo(cx + Math.sin(a) * r, cy - Math.cos(a) * r); }
  g.fill();
  for (const [r, w] of [[0.26, 4], [0.29, 2], [0.4, 3], [0.43, 2], [0.68, 3], [0.71, 2], [0.83, 3], [0.86, 2], [0.97, 5]]) { g.lineWidth = w; g.beginPath(); g.arc(cx, cy, R * r, 0, 7); g.stroke(); }
  for (const [r0, r1, n] of [[0.31, 0.38, 48], [0.73, 0.81, 90], [0.88, 0.94, 72]]) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; g.lineWidth = 2; g.beginPath(); g.moveTo(cx + Math.cos(a) * R * r0, cy + Math.sin(a) * R * r0); g.lineTo(cx + Math.cos(a) * R * r1, cy + Math.sin(a) * R * r1); g.stroke(); }
  for (let i = 0; i < 10; i++) {   // chim bay ngược chiều kim đồng hồ
    g.save(); g.translate(cx, cy); g.rotate((i / 10) * Math.PI * 2); g.translate(0, -R * 0.555); g.scale(R / 250, R / 250); g.beginPath();
    g.moveTo(-44, -4); g.lineTo(-18, -8); g.quadraticCurveTo(-8, -30, 14, -24); g.quadraticCurveTo(4, -12, 8, -5); g.lineTo(44, 2); g.lineTo(34, 9); g.lineTo(8, 7); g.quadraticCurveTo(2, 26, -14, 24); g.quadraticCurveTo(-6, 10, -16, 3); g.closePath(); g.fill(); g.restore();
  }
}
let marks: THREE.CanvasTexture | null = null;
/** Ảnh gộp các vết (nền trong suốt). */
export function markTexture(): THREE.CanvasTexture {
  if (marks) return marks;
  const c = canvas(A, A), g = c.getContext('2d')!, a = field(C, 4, 4, 611, 5), b = field(C, 30, 30, 613, 3), s = field(C, 26, 2, 617, 3), im = g.createImageData(C, C), d = im.data;
  const cell = (m: Mark, f: (x: number, y: number, i: number) => [number, number, number, number]) => {
    for (let y = 0, i = 0; y < C; y++) for (let x = 0; x < C; x++, i++) { const [r, gr, bl, al] = f(x / C, y / C, i), q = i * 4; d[q] = r; d[q + 1] = gr; d[q + 2] = bl; d[q + 3] = al < 0 ? 0 : al > 1 ? 255 : al * 255; }
    const i = CELLS.indexOf(m as never), row = Math.floor(i / 4); g.putImageData(im, (row < 2 ? i % 4 : (i - 8) % 2) * C, (row < 2 ? row : 2 + Math.floor((i - 8) / 2)) * C);
  };
  const edge = (v: number, w = 0.08) => smooth(0, w, v) * smooth(1, 1 - w, v), round = (x: number, y: number) => Math.hypot(x - 0.5, y - 0.5) * 2;
  // Vệt lốp xe: hai mép hằn sẫm, gai lốp chéo; v lặp liền
  cell('tyre', (x, y, i) => { const u = Math.abs(x - 0.5) * 2, t = ((y * 8 + (x < 0.5 ? x : 1 - x) * 3) % 1 + 1) % 1, lug = t < 0.52 ? 1 : 0.35; return [34, 31, 29, smooth(0.92, 0.7, u) * (0.32 + 0.5 * lug * smooth(0.1, 0.24, u)) * (0.5 + b[i])]; });
  cell('claw', (x, y, i) => { let k = 0; for (let j = 0; j < 4; j++) { const cx = 0.2 + j * 0.2 + Math.sin(y * 5 + j * 1.7) * 0.025, w = 0.032 * smooth(0, 0.35, y) * smooth(1, 0.55, y); k = Math.max(k, smooth(w, w * 0.3, Math.abs(x - cx))); } return [26, 23, 21, k * (0.5 + b[i] * 0.6)]; });
  cell('oil', (x, y, i) => { const r = round(x, y) + (a[i] - 0.5) * 1.1; return [16, 15, 16, smooth(0.78, 0.42, r) * 0.85]; });
  cell('chip', (x, y, i) => { const r = round(x, y) + (a[i] - 0.5) * 1.5, k = smooth(0.62, 0.52, r), m = 0.55 + b[i] * 0.8; return [150 * m, 142 * m, 130 * m, k * 0.92]; });
  cell('rust', (x, y, i) => { const w = edge(x, 0.3), t = smooth(0.42, 0.66, s[i]) * (1 - y) ** 0.8 + smooth(0.14, 0, y) * 0.6; return [128 + b[i] * 40, 66 + b[i] * 20, 30, t * w * 0.85]; });
  cell('water', (x, y, i) => { const w = edge(x, 0.25); return [30, 32, 30, (smooth(0.4, 0.7, s[i]) * (1 - y) + smooth(0.1, 0, y) * 0.4) * w * 0.7]; });
  cell('moss', (x, y, i) => { const h = 1 - y, k = smooth(0.12, -0.25, h - a[i] * 1.0 + 0.12) * edge(x, 0.12); return [58 + b[i] * 34, 68 + b[i] * 34, 36, k * (0.35 + b[i] * 0.8)]; });
  cell('smear', (x, y, i) => { const r = round(x, y); return [20, 20, 22, smooth(1, 0.25, r) * smooth(0.36, 0.66, a[i] + (0.5 - r * 0.35) * 0.5) * (0.6 + b[i] * 0.7)]; });
  cell('joint', (_, y, i) => { const w = 0.1 + (a[i] - 0.5) * 0.16, u = Math.abs(y - 0.5 - (b[i] - 0.5) * 0.05); return [28, 27, 25, smooth(w + 0.05, w * 0.4, u) * (0.75 + (b[i] - 0.5))]; });
  cell('fade', (_, y, i) => [18, 17, 16, y ** 1.7 * (0.75 + (a[i] - 0.5) * 0.7)]);
  // Vết nứt: gấp khúc có nhánh
  const r = rng(631), crack = (ox: number, oy: number, x: number, y: number, an: number, l: number, w: number, depth: number) => {
    for (let i = 0; i < l; i++) { const x1 = x + Math.cos(an) * 5, y1 = y + Math.sin(an) * 5; if (x1 < 6 || y1 < 6 || x1 > C - 6 || y1 > C - 6) return; g.strokeStyle = `rgba(22,21,20,${0.85 * (1 - (i / l) * 0.5)})`; g.lineWidth = Math.max(0.7, w * (1 - i / l)); g.beginPath(); g.moveTo(ox + x, oy + y); g.lineTo(ox + x1, oy + y1); g.stroke(); x = x1; y = y1; an += (r() - 0.5) * 0.9; if (depth && r() < 0.16) crack(ox, oy, x, y, an + (r() < 0.5 ? -1 : 1) * (0.5 + r() * 0.8), l * 0.5, w * 0.6, depth - 1); }
  };
  for (let i = 0; i < 6; i++) crack(3 * C, 0, C / 2 + (r() - 0.5) * 16, C / 2 + (r() - 0.5) * 16, (i / 6) * 6.28 + r() * 0.6, 26, 3.2, 2);
  crack(0, C, 10, C * 0.45, 0, 60, 3.6, 2); crack(0, C, C - 12, C * 0.55, 3.1, 40, 2.4, 2);
  drum(g, 3 * C + 1.5, 3 * C + 2, C * 0.97, 'rgba(236,232,214,0.35)'); drum(g, 3 * C, 3 * C, C * 0.97, 'rgba(34,34,32,0.82)');
  return marks = finish(c);
}

// ───────────── Biển chữ ─────────────
const F = '"Be Vietnam Pro", "Segoe UI", sans-serif';
/** Ô biển chữ: tên → [x, y, rộng, cao] trong ảnh gộp. */
const BOARD: Record<string, [number, number, number, number]> = {
  ...Object.fromEntries(GORGES[0].rooms.map((r, i) => [`san${r.id}`, [0, i * 88, 1024, 88]])),
  bang1: [0, 440, 1024, 88], bang2: [0, 528, 1024, 88],
  mu: [0, 616, 256, 224], da: [256, 616, 256, 224], dien: [512, 616, 256, 224], noiquy: [768, 616, 256, 224],
  can1: [0, 840, 200, 60], can2: [200, 840, 200, 60], can3: [0, 900, 200, 60], can4: [200, 900, 200, 60],
  lua: [400, 840, 184, 184], bom: [584, 840, 260, 92], tai: [584, 932, 260, 92], so: [0, 960, 400, 64], kinh: [844, 840, 180, 110], dan: [844, 950, 180, 74],
};
/** Ảnh gộp thứ hai: biển tên sân của hai khe sau (bảng đầu đã kín, giữ nguyên để UV năm sân gốc không lệch). */
const BOARD2: Record<string, [number, number, number, number]> = {
  ...Object.fromEntries(GORGES.slice(1).flatMap((g) => g.rooms).map((r, i) => [`san${r.id}`, [0, i * 88, 1024, 88]])),
};
/** Biển này nằm ở ảnh gộp thứ hai ({@link signTexture}). */
export const onSigns = (id: string) => id in BOARD2;
export const boardUV = (id: string) => uv(...(BOARD[id] ?? BOARD2[id]));
/** Tỉ lệ rộng / cao của một biển. */
export const boardAspect = (id: string) => { const b = BOARD[id] ?? BOARD2[id]; return b[2] / b[3]; };
let boards: THREE.CanvasTexture | null = null, signs: THREE.CanvasTexture | null = null;
type Box4 = [number, number, number, number];
const plateOn = (g: G, [x, y, W, H]: Box4, bg: string, rim: string, w: number) => { g.fillStyle = bg; g.fillRect(x, y, W, H); if (w) { g.strokeStyle = rim; g.lineWidth = w; g.strokeRect(x + w + 2, y + w + 2, W - w * 2 - 4, H - w * 2 - 4); } return { x: x + W / 2, y: y + H / 2, W, H, x0: x, y0: y }; };
const textOn = (g: G, s: string, x: number, y: number, px: number, color: string, max: number, weight = 700) => { g.fillStyle = color; g.font = `${weight} ${px}px ${F}`; g.fillText(s, x, y + px * 0.05, max); };
/** Bạc màu, bẩn, gỉ loang từ mép. */
function weather(g: G) {
  const im = g.getImageData(0, 0, A, A), d = im.data, n = 512, a = field(n, 6, 6, 641, 5), s = field(n, 60, 5, 643, 3);
  for (let y = 0; y < A; y++) for (let x = 0; x < A; x++) { const q = (y * A + x) * 4, i = (y >> 1) * n + (x >> 1), v = a[i], k = 0.72 + v * 0.28 + (s[i] - 0.5) * 0.36, o = smooth(0.64, 0.74, v) * 0.7; d[q] = d[q] * k * (1 - o) + 104 * o; d[q + 1] = d[q + 1] * k * (1 - o) + 62 * o; d[q + 2] = d[q + 2] * k * (1 - o) + 38 * o; }
  g.putImageData(im, 0, 0);
}
/** Biển tên các sân của hai khe sau. */
export function signTexture(): THREE.CanvasTexture {
  if (signs) return signs;
  const c = canvas(A, A), g = c.getContext('2d', { willReadFrequently: true })!; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const r of GORGES.slice(1).flatMap((q) => q.rooms)) { const p = plateOn(g, BOARD2[`san${r.id}`], '#1c2b33', '#d8a63a', 5); textOn(g, `ẢI ${floorOf(r.id)} · ${r.name.toUpperCase()}`, p.x, p.y, 52, '#f0e3c2', p.W - 60); }
  weather(g);
  return signs = finish(c);
}
/** Ảnh gộp các biển (chữ Việt đủ dấu, sơn bạc, mép gỉ). */
export function boardTexture(): THREE.CanvasTexture {
  if (boards) return boards;
  const c = canvas(A, A), g = c.getContext('2d', { willReadFrequently: true })!; g.textAlign = 'center'; g.textBaseline = 'middle';
  const plate = (id: string, bg: string, rim: string, w = 6) => plateOn(g, BOARD[id], bg, rim, w), text = (s: string, x: number, y: number, px: number, color: string, max: number, weight = 700) => textOn(g, s, x, y, px, color, max, weight);
  GORGES[0].rooms.forEach((r) => { const p = plate(`san${r.id}`, '#1c2b33', '#d8a63a', 5); text(`ẢI ${floorOf(r.id)} · ${r.name.toUpperCase()}`, p.x, p.y, 52, '#f0e3c2', p.W - 60); });
  for (const [id, s] of [['bang1', 'AN TOÀN ĐỂ SẢN XUẤT — SẢN XUẤT PHẢI AN TOÀN'], ['bang2', 'AN TOÀN LÀ BẠN — TAI NẠN LÀ THÙ']] as const) { const p = plate(id, '#a3231c', '#e0b64a', 4); text(s, p.x, p.y, 46, '#f7dc8c', p.W - 50, 800); }
  { const p = plate('mu', '#e9e4d2', '#1f5c86', 8); g.fillStyle = '#1f5c86'; g.beginPath(); g.arc(p.x, p.y0 + 78, 50, 0, 7); g.fill(); g.fillStyle = '#e9e4d2'; g.beginPath(); g.arc(p.x, p.y0 + 84, 30, Math.PI, 0); g.fill(); g.fillRect(p.x - 40, p.y0 + 82, 80, 9); g.fillRect(p.x - 6, p.y0 + 48, 12, 16); text('ĐỘI MŨ TRƯỚC', p.x, p.y0 + 154, 30, '#1b3850', 226, 800); text('KHI VÀO MỎ', p.x, p.y0 + 188, 30, '#1b3850', 226, 800); }
  for (const [id, a, b] of [['da', 'COI CHỪNG', 'ĐÁ RƠI'], ['dien', 'ĐIỆN CAO THẾ', 'NGUY HIỂM CHẾT NGƯỜI']] as const) {
    const p = plate(id, '#e0ab2c', '#201d18', 7); g.fillStyle = '#201d18'; g.beginPath(); g.moveTo(p.x, p.y0 + 24); g.lineTo(p.x + 62, p.y0 + 128); g.lineTo(p.x - 62, p.y0 + 128); g.closePath(); g.fill(); g.fillStyle = '#e8b63c'; g.beginPath(); g.moveTo(p.x, p.y0 + 44); g.lineTo(p.x + 45, p.y0 + 118); g.lineTo(p.x - 45, p.y0 + 118); g.closePath(); g.fill(); g.fillStyle = '#201d18';
    if (id === 'da') { for (const [x, y, r] of [[-12, 98, 11], [12, 104, 8], [4, 76, 7], [-4, 60, 4]]) { g.beginPath(); g.arc(p.x + x, p.y0 + y, r, 0, 7); g.fill(); } } else { g.beginPath(); g.moveTo(p.x + 8, p.y0 + 56); g.lineTo(p.x - 15, p.y0 + 92); g.lineTo(p.x - 1, p.y0 + 92); g.lineTo(p.x - 9, p.y0 + 116); g.lineTo(p.x + 17, p.y0 + 82); g.lineTo(p.x + 3, p.y0 + 82); g.closePath(); g.fill(); }
    text(a, p.x, p.y0 + 156, 32, '#201d18', 226, 800); text(b, p.x, p.y0 + 190, id === 'da' ? 32 : 21, '#201d18', 226, 800);
  }
  { const p = plate('noiquy', '#24463f', '#b9a26a', 6); text('NỘI QUY RA VÀO MỎ', p.x, p.y0 + 32, 23, '#f1e2b0', 226, 800); g.textAlign = 'left'; ['1. Đội mũ, đeo đèn lò.', '2. Không mang lửa vào lò.', '3. Báo tên trước khi xuống ca.', '4. Đi đúng lối, tránh đường goòng.', '5. Nghe kẻng: rời khai trường.'].forEach((s, i) => text(s, p.x0 + 20, p.y0 + 66 + i * 29, 16, '#e6e2cc', 218, 600)); g.textAlign = 'center'; }
  for (let i = 1; i <= 4; i++) { const p = plate(`can${i}`, '#e4dcc4', '#8d2a20', 4); text(`NHÀ CÂN SỐ ${i}`, p.x, p.y, 25, '#8d2a20', p.W - 26, 800); }
  { const p = plate('lua', '#ddd6c2', '#ddd6c2', 0); g.strokeStyle = '#b3261c'; g.lineWidth = 15; g.fillStyle = '#f0ead8'; g.beginPath(); g.arc(p.x, p.y - 16, 62, 0, 7); g.fill(); g.stroke(); g.fillStyle = '#23201c'; g.beginPath(); g.moveTo(p.x, p.y + 24); g.quadraticCurveTo(p.x - 36, p.y + 8, p.x - 10, p.y - 24); g.quadraticCurveTo(p.x - 6, p.y - 8, p.x + 2, p.y - 52); g.quadraticCurveTo(p.x + 40, p.y - 6, p.x, p.y + 24); g.fill(); g.beginPath(); g.moveTo(p.x - 44, p.y - 60); g.lineTo(p.x + 44, p.y + 28); g.stroke(); text('CẤM LỬA', p.x, p.y + 72, 27, '#8d1f18', 170, 800); }
  { const p = plate('bom', '#24505e', '#d8cfae', 4); text('TRẠM BƠM SỐ 6', p.x, p.y, 28, '#f0e6c8', p.W - 30, 800); }
  { const p = plate('tai', '#e4dcc4', '#201d18', 4); text('TẢI TRỌNG 30 TẤN', p.x, p.y, 25, '#201d18', p.W - 30, 800); }
  { const p = plate('so', '#1f2a2e', '#c9b472', 4); text('SỐ NGÀY AN TOÀN:  0 0 0', p.x, p.y, 27, '#f2d676', p.W - 30, 800); }
  { const p = plate('dan', '#2f5a3e', '#e0b64a', 4); text('TIẾP ĐẠN', p.x, p.y, 29, '#f7dc8c', p.W - 26, 800); }
  // Kính bẩn hắt đèn: chỗ sáng chỗ tối, vệt lau tay, mạng nhện góc
  { const [x, y, W, H] = BOARD.kinh, gr = g.createRadialGradient(x + W * 0.55, y + H * 0.62, 8, x + W / 2, y + H / 2, W * 0.75); gr.addColorStop(0, '#ffdf9c'); gr.addColorStop(0.45, '#d9974a'); gr.addColorStop(1, '#5c3c20'); g.fillStyle = gr; g.fillRect(x, y, W, H); }
  weather(g);
  return boards = finish(c);
}
