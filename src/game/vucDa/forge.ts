import * as THREE from 'three';
import { hash } from '../../world/saPa/kit';

/**
 * Xưởng đúc đồ động của mỏ (cổng, thùng đạn, xe goòng, máy): mọi món dùng chung một vật liệu và một ảnh ghép 4 × 4 ô
 * vẽ bằng canvas (sơn tróc, gỉ, gỗ, than, chữ "ĐẠN"…), nên cả chế độ chỉ thêm một shader và không tải ảnh ngoài.
 */
export type P3 = [number, number, number];
/** Ô trong ảnh ghép. Bốn ô cuối (dan, panel, danger, plate) là mặt có chữ / đồng hồ, dùng nguyên ô bằng {@link Forge.plate}. */
export const CELLS = ['paint', 'rust', 'iron', 'green', 'yellow', 'red', 'wood', 'coal', 'dan', 'hazard', 'brass', 'cable', 'panel', 'danger', 'teal', 'plate'] as const;
export type Cell = (typeof CELLS)[number];

const SIZE = 1024, Q = 256, PAD = 5;
type G2 = CanvasRenderingContext2D;

// ───────────────────────── Ảnh ghép ─────────────────────────

/** Vẽ một ô: `a` màu, `h` độ cao (xám), `r` độ nhám (kênh G) và độ kim loại (kênh B). */
interface Brush { a: G2; h: G2; r: G2; R: () => number }
const rough = (rg: number, metal: number) => `rgb(0,${Math.round(rg * 255)},${Math.round(metal * 255)})`;
const blob = (g: G2, x: number, y: number, r: number, n: number, R: () => number, css: string) => {
  g.fillStyle = css; g.beginPath();
  for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, k = r * (0.55 + R() * 0.75); g.lineTo(x + Math.cos(a) * k * 1.2, y + Math.sin(a) * k); }
  g.closePath(); g.fill();
};
const base = (b: Brush, css: string, rg: number, metal: number) => { b.a.fillStyle = css; b.a.fillRect(0, 0, Q, Q); b.h.fillStyle = '#808080'; b.h.fillRect(0, 0, Q, Q); b.r.fillStyle = rough(rg, metal); b.r.fillRect(0, 0, Q, Q); };
/** Mảng sáng tối loang rộng cho đỡ phẳng màu. */
function mottle(b: Brush, n: number, dark: string, light: string, k = 0.1) {
  for (let i = 0; i < n; i++) {
    const x = b.R() * Q, y = b.R() * Q, r = 14 + b.R() * 60, c = b.R() < 0.55 ? dark : light, gr = b.a.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(${c},${k * (0.5 + b.R())})`); gr.addColorStop(1, `rgba(${c},0)`); b.a.fillStyle = gr; b.a.fillRect(x - r, y - r, r * 2, r * 2);
  }
}
const grit = (b: Brush, n: number, colors: string[], s = 1.6) => { for (let i = 0; i < n; i++) { b.a.fillStyle = colors[Math.floor(b.R() * colors.length)]; const k = 0.5 + b.R() * s; b.a.fillRect(b.R() * Q, b.R() * Q, k, k); } };
/** Vệt nước mưa và gỉ chảy dọc. */
const drip = (b: Brush, n: number, css: string) => { for (let i = 0; i < n; i++) { const x = b.R() * Q, y = b.R() * Q * 0.6, l = 40 + b.R() * 150, g = b.a.createLinearGradient(0, y, 0, y + l); g.addColorStop(0, `rgba(${css},${0.12 + b.R() * 0.2})`); g.addColorStop(1, `rgba(${css},0)`); b.a.fillStyle = g; b.a.fillRect(x, y, 1.5 + b.R() * 5, l); } };
/** Sơn tróc lộ thép gỉ: viền sơn lót sáng, lòng nâu sẫm, thấp hơn mặt sơn. */
function chips(b: Brush, n: number, size: number) {
  for (let i = 0; i < n; i++) {
    const edge = b.R() < 0.55, x = edge ? (b.R() < 0.5 ? b.R() * 26 : Q - b.R() * 26) : b.R() * Q, y = b.R() * Q, r = size * (0.25 + b.R() ** 2), c = 7 + Math.floor(b.R() * 5), seed = b.R() * 1e6;
    const again = () => { let s = seed; return () => { s = (s * 16807 + 11) % 2147483647; return s / 2147483647; }; };
    blob(b.a, x, y, r * 1.22, c, again(), 'rgba(196,180,156,0.5)'); blob(b.a, x, y, r, c, again(), ['#4a3225', '#5c3b28', '#3a2c26'][i % 3]);
    blob(b.h, x, y, r, c, again(), '#5c5c5c'); blob(b.r, x, y, r, c, again(), rough(0.92, 0.25));
    if (r > 4) blob(b.a, x + r * 0.2, y + r * 0.15, r * 0.5, 6, b.R, 'rgba(134,82,48,0.6)');
  }
}
const scratch = (b: Brush, n: number, css: string) => { for (let i = 0; i < n; i++) { const x = b.R() * Q, y = b.R() * Q, a = b.R() * 6.3, l = 8 + b.R() * 50; for (const [g, c, w] of [[b.a, css, 0.9], [b.h, '#6a6a6a', 1.2]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke(); } } };
/** Mặt sơn cũ: nền, loang, vệt nước, tróc. */
const painted = (b: Brush, css: string, n = 26, size = 9) => { base(b, css, 0.56, 0.05); mottle(b, 26, '20,18,16', '255,250,236', 0.12); drip(b, 14, '64,38,22'); chips(b, n, size); scratch(b, 16, 'rgba(235,230,215,0.28)'); grit(b, 260, ['rgba(20,18,16,0.35)', 'rgba(240,232,214,0.16)']); };
const FONT = '"Be Vietnam Pro", "Segoe UI", sans-serif';

const DRAW: Record<Cell, (b: Brush) => void> = {
  paint: (b) => painted(b, '#6d7678'),
  green: (b) => painted(b, '#4c5a3e', 22, 8),
  yellow: (b) => painted(b, '#c79a34', 30, 9),
  red: (b) => painted(b, '#94382a', 24, 8),
  teal: (b) => painted(b, '#54706f', 24, 8),
  rust: (b) => {
    base(b, '#66483a', 0.9, 0.2); mottle(b, 60, '40,26,20', '156,98,60', 0.26); for (let i = 0; i < 70; i++) { const x = b.R() * Q, y = b.R() * Q, r = 2 + b.R() * 9; blob(b.a, x, y, r, 9, b.R, ['rgba(146,88,52,0.45)', 'rgba(58,38,30,0.5)', 'rgba(112,76,58,0.5)'][i % 3]); blob(b.h, x, y, r * 0.8, 8, b.R, i % 2 ? 'rgba(170,170,170,0.5)' : 'rgba(90,90,90,0.5)'); }
    drip(b, 18, '38,24,18'); grit(b, 900, ['rgba(30,20,16,0.5)', 'rgba(176,112,66,0.4)', 'rgba(90,60,46,0.5)'], 2);
  },
  iron: (b) => { base(b, '#4c5054', 0.46, 0.7); mottle(b, 34, '16,16,18', '190,196,200', 0.14); scratch(b, 60, 'rgba(214,220,224,0.32)'); for (let i = 0; i < 16; i++) blob(b.a, b.R() * Q, b.R() * Q, 2 + b.R() * 7, 8, b.R, 'rgba(110,68,44,0.4)'); grit(b, 400, ['rgba(12,12,14,0.5)', 'rgba(200,204,208,0.25)']); },
  cable: (b) => { base(b, '#5a5550', 0.5, 0.6); for (let i = -Q; i < Q; i += 16) for (const [g, c, w] of [[b.a, 'rgba(18,16,15,0.75)', 5], [b.a, 'rgba(196,190,180,0.35)', 2], [b.h, '#3c3c3c', 6]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(i + (w === 2 ? 7 : 0), 0); g.lineTo(i + Q + (w === 2 ? 7 : 0), Q); g.stroke(); } },
  brass: (b) => { base(b, '#b28a45', 0.34, 0.85); mottle(b, 24, '64,40,14', '255,232,170', 0.2); scratch(b, 20, 'rgba(255,240,196,0.35)'); grit(b, 200, ['rgba(60,40,18,0.5)']); },
  wood: (b) => {
    base(b, '#7a6248', 0.86, 0);
    for (let p = 0; p < 4; p++) {
      const y = p * 64, k = b.R() * 0.3; b.a.fillStyle = `rgba(${b.R() < 0.5 ? '46,34,24' : '176,148,112'},${k})`; b.a.fillRect(0, y, Q, 64);
      for (let i = 0; i < 22; i++) { const yy = y + b.R() * 64, w = 0.6 + b.R() * 1.8, c = b.R() < 0.65 ? `rgba(48,34,24,${0.15 + b.R() * 0.35})` : `rgba(206,178,138,${0.1 + b.R() * 0.2})`; for (const [g, q] of [[b.a, c], [b.h, 'rgba(96,96,96,0.5)']] as const) { g.strokeStyle = q; g.lineWidth = w; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(80, yy + (b.R() - 0.5) * 9, 170, yy + (b.R() - 0.5) * 9, Q, yy); g.stroke(); } }
      b.a.fillStyle = 'rgba(18,13,10,0.9)'; b.a.fillRect(0, y, Q, 3.5); b.h.fillStyle = '#2a2a2a'; b.h.fillRect(0, y, Q, 4);
      for (const x of [14, Q - 18]) for (const d of [18, 46]) { b.a.fillStyle = '#3a3330'; b.a.beginPath(); b.a.arc(x, y + d, 2.6, 0, 7); b.a.fill(); drip(b, 1, '40,28,20'); }
    }
    mottle(b, 16, '24,18,14', '200,180,150', 0.1);
  },
  coal: (b) => {
    base(b, '#1c1e22', 0.5, 0.05);
    for (let i = 0; i < 150; i++) { const x = b.R() * Q, y = b.R() * Q, r = 7 + b.R() * 19, v = Math.floor(16 + b.R() ** 2 * 58), s = b.R(); blob(b.a, x, y, r, 6, b.R, `rgb(${v},${v + 1},${v + 5})`); b.h.globalAlpha = 0.8; blob(b.h, x, y, r, 6, b.R, `rgb(${70 + s * 120},${70 + s * 120},${70 + s * 120})`); b.h.globalAlpha = 1; blob(b.r, x, y, r, 6, b.R, rough(0.28 + s * 0.6, 0.05)); }
    scratch(b, 26, 'rgba(150,158,172,0.35)');
  },
  hazard: (b) => { base(b, '#c99a30', 0.6, 0.05); b.a.fillStyle = '#22211f'; for (let i = -1; i < 4; i++) { b.a.beginPath(); b.a.moveTo(i * 128, Q); b.a.lineTo(i * 128 + 64, Q); b.a.lineTo(i * 128 + 64 + Q, 0); b.a.lineTo(i * 128 + Q, 0); b.a.fill(); b.a.beginPath(); b.a.moveTo((i - 2) * 128, Q); b.a.lineTo((i - 2) * 128 + 64, Q); b.a.lineTo((i - 2) * 128 + 64 + Q, 0); b.a.lineTo((i - 2) * 128 + Q, 0); b.a.fill(); } mottle(b, 22, '30,24,18', '230,214,180', 0.14); drip(b, 12, '64,38,22'); chips(b, 34, 9); },
  // Nắp và mặt thùng đạn: chữ phun khuôn, đọc được từ xa
  dan: (b) => {
    painted(b, '#4c5a3e', 14, 6); const g = b.a; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#ead9a4'; g.font = `800 96px ${FONT}`; g.fillText('ĐẠN', Q / 2, 72, 226); g.fillStyle = 'rgba(76,90,62,0.9)'; for (const x of [70, 128, 186]) g.fillRect(x, 24, 3.5, 100);   // khe khuôn phun
    g.strokeStyle = '#ead9a4'; g.lineWidth = 6; g.strokeRect(9, 9, Q - 18, 118);
    g.fillStyle = '#ead9a4'; g.font = `700 30px ${FONT}`; g.fillText('HÒM TIẾP ĐẠN', Q / 2, 166, 220); g.font = `600 22px ${FONT}`; g.fillText('MỎ KHE VỌNG · 1985', Q / 2, 202, 220); chips(b, 10, 5);
  },
  // Mặt tủ điện: hai đồng hồ, hàng nút, khe thoáng
  panel: (b) => {
    painted(b, '#5a6c6c', 12, 6); const g = b.a, seam = (x: number, y: number, w: number, h: number) => { g.strokeStyle = 'rgba(16,18,20,0.85)'; g.lineWidth = 3; g.strokeRect(x, y, w, h); b.h.strokeStyle = '#303030'; b.h.lineWidth = 4; b.h.strokeRect(x, y, w, h); };
    seam(10, 10, Q - 20, Q - 20); seam(20, 104, Q - 40, 66);
    for (const x of [74, 182]) { g.fillStyle = '#16191b'; g.beginPath(); g.arc(x, 58, 35, 0, 7); g.fill(); g.fillStyle = '#d9d2ba'; g.beginPath(); g.arc(x, 58, 29, 0, 7); g.fill(); g.strokeStyle = '#2a2a28'; g.lineWidth = 2; for (let i = 0; i < 9; i++) { const t = Math.PI * (0.85 + i * 0.16); g.beginPath(); g.moveTo(x + Math.cos(t) * 22, 62 + Math.sin(t) * 22); g.lineTo(x + Math.cos(t) * 27, 62 + Math.sin(t) * 27); g.stroke(); } g.strokeStyle = '#a02a1c'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, 62); g.lineTo(x + (x < 100 ? 16 : -9), 42); g.stroke(); b.r.fillStyle = rough(0.12, 0); b.r.beginPath(); b.r.arc(x, 58, 32, 0, 7); b.r.fill(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#15181a'; g.beginPath(); g.arc(46 + i * 41, 137, 13, 0, 7); g.fill(); g.fillStyle = ['#a83426', '#c79a34', '#4c7a4a', '#c9c4b4', '#a83426'][i]; g.beginPath(); g.arc(45 + i * 41, 135, 9, 0, 7); g.fill(); b.h.fillStyle = '#c8c8c8'; b.h.beginPath(); b.h.arc(46 + i * 41, 137, 11, 0, 7); b.h.fill(); }
    for (let i = 0; i < 5; i++) { g.fillStyle = '#121416'; g.fillRect(34, 184 + i * 10, Q - 68, 5); b.h.fillStyle = '#383838'; b.h.fillRect(34, 184 + i * 10, Q - 68, 5); }
  },
  danger: (b) => {
    base(b, '#d0a63a', 0.55, 0.05); const g = b.a; g.strokeStyle = '#1d1c1a'; g.lineWidth = 9; g.strokeRect(8, 8, Q - 16, Q - 16); g.fillStyle = '#1d1c1a'; g.beginPath(); g.moveTo(128, 28); g.lineTo(206, 158); g.lineTo(50, 158); g.fill();
    g.fillStyle = '#e8c04a'; g.beginPath(); for (const [x, y] of [[136, 60], [104, 112], [125, 112], [114, 148], [152, 98], [131, 98]]) g.lineTo(x, y); g.fill();
    g.fillStyle = '#1d1c1a'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 34px ${FONT}`; g.fillText('NGUY HIỂM', 128, 190, 226); g.font = `700 25px ${FONT}`; g.fillText('CÓ ĐIỆN', 128, 224, 220); mottle(b, 14, '40,28,16', '255,240,200', 0.12); drip(b, 8, '64,38,22'); chips(b, 12, 6);
  },
  // Thành xe goòng: số xe
  plate: (b) => { DRAW.rust(b); const g = b.a; g.fillStyle = 'rgba(222,208,172,0.86)'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 104px ${FONT}`; g.fillText('KV·06', Q / 2, 78, 230); g.font = `700 34px ${FONT}`; g.fillText('TẢI 3 TẤN', Q / 2, 162, 220); for (let i = 0; i < 60; i++) blob(g, b.R() * Q, b.R() * 190, 2 + b.R() * 6, 8, b.R, 'rgba(98,64,46,0.8)'); },
};

let shared: THREE.MeshStandardMaterial | null = null;
/** Vật liệu chung của đồ động: màu, pháp tuyến và độ nhám đều từ ảnh ghép; dựng một lần cho cả phiên. */
export function forgeMaterial(): THREE.MeshStandardMaterial {
  if (shared) return shared;
  const [a, h, r] = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = SIZE; return c.getContext('2d', { willReadFrequently: true })!; });
  CELLS.forEach((id, i) => {
    let s = 1234567 + i * 7919; const R = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
    for (const g of [a, h, r]) { g.save(); g.translate((i % 4) * Q, Math.floor(i / 4) * Q); g.beginPath(); g.rect(0, 0, Q, Q); g.clip(); }
    DRAW[id]({ a, h, r, R });
    for (const g of [a, h, r]) g.restore();
  });
  // Độ cao → pháp tuyến
  const src = h.getImageData(0, 0, SIZE, SIZE).data, out = h.createImageData(SIZE, SIZE), d = out.data, H = (x: number, y: number) => src[(((y + SIZE) % SIZE) * SIZE + ((x + SIZE) % SIZE)) * 4];
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { const i = (y * SIZE + x) * 4, dx = (H(x - 1, y) - H(x + 1, y)) / 90, dy = (H(x, y + 1) - H(x, y - 1)) / 90, l = 127 / Math.sqrt(dx * dx + dy * dy + 1); d[i] = 128 + dx * l; d[i + 1] = 128 + dy * l; d[i + 2] = 128 + l; d[i + 3] = 255; }
  h.putImageData(out, 0, 0);
  const tex = (g: G2, srgb: boolean) => { const t = new THREE.CanvasTexture(g.canvas); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = srgb ? 8 : 4; return t; }, map = tex(a, true), orm = tex(r, false);
  shared = new THREE.MeshStandardMaterial({ map, normalMap: tex(h, false), roughnessMap: orm, metalnessMap: orm, roughness: 1, metalness: 1, vertexColors: true, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.035 });
  shared.name = 'vucda-forge'; shared.userData.surface = -1;
  return shared;
}

// ───────────────────────── Bộ dựng hình ─────────────────────────

const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _v = new THREE.Vector3(), _s = new THREE.Vector3(1, 1, 1), _c = new THREE.Color();
export interface Opt { /** Nhân màu. */ tint?: number; /** Vát cạnh (m). */ bevel?: number; /** Một ô ảnh phủ bao nhiêu mét. */ size?: number; /** Tối dần xuống chân (1: không). */ ao?: number }

/** Gom khối của một món đồ thành một lưới; UV trỏ vào ảnh ghép, cỡ vân tính theo mét. */
export class Forge {
  private p: number[] = []; private n: number[] = []; private u: number[] = []; private c: number[] = [];
  private id = 0;
  private place(at: P3, rot?: P3) { return _m.compose(_v.set(...at), _q.setFromEuler(_e.set(...(rot ?? [0, 0, 0]))), _s); }
  /** Đỉnh trong hệ toạ độ của khối (ma trận đang đặt ở _m). */
  private vert(x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, k: number) {
    _v.set(x, y, z).applyMatrix4(_m); this.p.push(_v.x, _v.y, _v.z); _v.set(nx, ny, nz).transformDirection(_m); this.n.push(_v.x, _v.y, _v.z); this.u.push(u, v); this.c.push(_c.r * k, _c.g * k, _c.b * k);
  }
  /** Ô ảnh: (s, t) 0..1 trong ô → UV của ảnh ghép. */
  private static uv(cell: Cell, s: number, t: number): [number, number] {
    const i = CELLS.indexOf(cell), w = (Q - PAD * 2) / SIZE; return [((i % 4) * Q + PAD) / SIZE + s * w, 1 - (Math.floor(i / 4) * Q + Q - PAD) / SIZE + t * w];
  }
  /** Mặt chữ nhật: gốc o, cạnh a (ngang) và b (đứng), chia thành ô nhỏ để vân không bị kéo dãn. */
  private face(cell: Cell, o: P3, a: P3, b: P3, size: number, ao: number, sub?: [number, number, number, number]) {
    const la = Math.hypot(...a), lb = Math.hypot(...b); if (la < 1e-4 || lb < 1e-4) return;
    const nx = a[1] * b[2] - a[2] * b[1], ny = a[2] * b[0] - a[0] * b[2], nz = a[0] * b[1] - a[1] * b[0], l = Math.hypot(nx, ny, nz) || 1, id = this.id++;
    const A = sub ? 1 : Math.max(1, Math.ceil(la / size - 0.02)), B = sub ? 1 : Math.max(1, Math.ceil(lb / size - 0.02)), fa = Math.min(1, la / A / size), fb = Math.min(1, lb / B / size), at = (i: number, j: number) => [0, 1, 2].map((k) => o[k] + (a[k] * i) / A + (b[k] * j) / B) as P3;
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) {
      const s0 = sub ? sub[0] : hash(id, i, 1) * (1 - fa), t0 = sub ? sub[1] : hash(id, j, 2) * (1 - fb), s1 = sub ? sub[2] : s0 + fa, t1 = sub ? sub[3] : t0 + fb, q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], uv = [[s0, t0], [s1, t0], [s1, t1], [s0, t1]], k = [j / B, j / B, (j + 1) / B, (j + 1) / B];
      for (const e of [0, 1, 2, 0, 2, 3]) this.vert(q[e][0], q[e][1], q[e][2], nx / l, ny / l, nz / l, ...Forge.uv(cell, uv[e][0], uv[e][1]), b[1] > 0.01 ? ao + (1 - ao) * k[e] : ny < -0.5 * l ? ao : 1);
    }
  }
  /** Hộp; `bevel` vát cạnh để bắt sáng như thép dập. */
  box(cell: Cell, w: number, h: number, d: number, at: P3, rot?: P3, o: Opt = {}): this {
    this.place(at, rot); _c.setHex(o.tint ?? 0xffffff);
    const x = w / 2, y = h / 2, z = d / 2, b = Math.min(o.bevel ?? 0, x * 0.9, y * 0.9, z * 0.9), s = o.size ?? 1, ao = o.ao ?? 1, X = x - b, Y = y - b, Z = z - b;
    this.face(cell, [-X, -Y, z], [2 * X, 0, 0], [0, 2 * Y, 0], s, ao); this.face(cell, [X, -Y, -z], [-2 * X, 0, 0], [0, 2 * Y, 0], s, ao);
    this.face(cell, [x, -Y, Z], [0, 0, -2 * Z], [0, 2 * Y, 0], s, ao); this.face(cell, [-x, -Y, -Z], [0, 0, 2 * Z], [0, 2 * Y, 0], s, ao);
    this.face(cell, [-X, y, Z], [2 * X, 0, 0], [0, 0, -2 * Z], s, ao); this.face(cell, [-X, -y, -Z], [2 * X, 0, 0], [0, 0, 2 * Z], s, ao);
    if (b > 0) {
      const lit = _c.clone(); _c.multiplyScalar(1.18);   // mép mòn sáng hơn
      for (const i of [-1, 1]) for (const j of [-1, 1]) {
        this.strip(cell, [i * X, j * y, -Z], [i * x, j * Y, -Z], [0, 0, 2 * Z], [i, j, 0], s, ao); this.strip(cell, [i * X, -Y, j * z], [i * x, -Y, j * Z], [0, 2 * Y, 0], [i, 0, j], s, ao); this.strip(cell, [-X, i * Y, j * z], [-X, i * y, j * Z], [2 * X, 0, 0], [0, i, j], s, ao);
        for (const k of [-1, 1]) { const T: P3[] = [[i * x, j * Y, k * Z], [i * X, j * y, k * Z], [i * X, j * Y, k * z]], r = i * j * k > 0 ? [0, 1, 2] : [0, 2, 1], uv = Forge.uv(cell, 0.5, 0.5), n = 0.577; for (const e of r) this.vert(...T[e], i * n, j * n, k * n, ...uv, 1); }
      }
      _c.copy(lit);
    }
    return this;
  }
  /** Dải vát giữa hai mép p, q chạy dọc `along`, pháp tuyến hướng ra `out`. */
  private strip(cell: Cell, p: P3, q: P3, along: P3, out: P3, s: number, ao: number) {
    const a: P3 = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], n = [a[1] * along[2] - a[2] * along[1], a[2] * along[0] - a[0] * along[2], a[0] * along[1] - a[1] * along[0]], ok = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] > 0;
    if (ok) this.face(cell, p, a, along, s, ao); else this.face(cell, q, [-a[0], -a[1], -a[2]], along, s, ao);
  }
  /** Trụ dọc trục Y; r0 đáy, r1 đỉnh. */
  cyl(cell: Cell, r0: number, r1: number, h: number, at: P3, rot?: P3, seg = 12, o: Opt & { open?: boolean } = {}): this {
    this.place(at, rot); _c.setHex(o.tint ?? 0xffffff);
    const s = o.size ?? 1, around = Math.max(1, Math.round((Math.PI * 2 * Math.max(r0, r1)) / s)), per = seg / around, rows = Math.max(1, Math.ceil(h / s - 0.02)), fv = Math.min(1, h / rows / s), id = this.id++, slope = (r0 - r1) / h, fu = Math.min(1, (Math.PI * 2 * Math.max(r0, r1)) / around / s), u0 = hash(id, 5) * (1 - fu), v0 = hash(id, 6) * (1 - fv);
    for (let j = 0; j < rows; j++) for (let i = 0; i < seg; i++) {
      const A = (i / seg) * Math.PI * 2, B = ((i + 1) / seg) * Math.PI * 2, ra = r0 + ((r1 - r0) * j) / rows, rb = r0 + ((r1 - r0) * (j + 1)) / rows, ya = -h / 2 + (h * j) / rows, yb = ya + h / rows, f = (i % per) / per, g = f + 1 / per, U = (t: number) => u0 + Math.min(1, t) * fu;
      for (const [t, r, y, u, v] of [[A, ra, ya, f, 0], [B, ra, ya, g, 0], [B, rb, yb, g, 1], [A, ra, ya, f, 0], [B, rb, yb, g, 1], [A, rb, yb, f, 1]]) this.vert(Math.sin(t) * r, y, Math.cos(t) * r, Math.sin(t), slope, Math.cos(t), ...Forge.uv(cell, U(u), v0 + v * fv), 1);
    }
    if (!o.open) for (const [r, y, n] of [[r1, h / 2, 1], [r0, -h / 2, -1]]) if (r > 0.004) for (let i = 0; i < seg; i++) { const A = (i / seg) * Math.PI * 2 * n, B = ((i + 1) / seg) * Math.PI * 2 * n, k = Math.min(0.5, r / s), P = (t: number) => Forge.uv(cell, 0.5 + Math.sin(t) * k, 0.5 + Math.cos(t) * k); this.vert(0, y, 0, 0, n, 0, ...Forge.uv(cell, 0.5, 0.5), 1); this.vert(Math.sin(A) * r, y, Math.cos(A) * r, 0, n, 0, ...P(A), 1); this.vert(Math.sin(B) * r, y, Math.cos(B) * r, 0, n, 0, ...P(B), 1); }
    return this;
  }
  /** Thanh tròn nối hai điểm. */
  rod(cell: Cell, a: P3, b: P3, r: number, seg = 8, o: Opt = {}): this {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), l = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.divideScalar(l || 1)));
    return this.cyl(cell, r, r, l, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], [e.x, e.y, e.z], seg, o);
  }
  /** Vành xuyến nằm trong mặt phẳng XY; `arc`: một phần vòng. */
  ring(cell: Cell, R: number, r: number, at: P3, rot?: P3, seg = 18, tube = 6, o: Opt & { arc?: number; from?: number; sy?: number } = {}): this {
    this.place(at, rot); _c.setHex(o.tint ?? 0xffffff); const arc = o.arc ?? Math.PI * 2, from = o.from ?? 0, sy = o.sy ?? 1, id = this.id++;
    const P = (i: number, j: number) => { const a = from + (i / seg) * arc, b = (j / tube) * Math.PI * 2, q = R + Math.cos(b) * r; return [Math.cos(a) * q, Math.sin(a) * q * sy, Math.sin(b) * r, Math.cos(a) * Math.cos(b), Math.sin(a) * Math.cos(b), Math.sin(b), ...Forge.uv(cell, (hash(id, 1) * 0.5 + (i / seg) * 0.5), j / tube * 0.3)] as const; };
    for (let i = 0; i < seg; i++) for (let j = 0; j < tube; j++) { const q = [P(i, j), P(i + 1, j), P(i + 1, j + 1), P(i, j + 1)]; for (const e of [0, 1, 2, 0, 2, 3]) this.vert(q[e][0], q[e][1], q[e][2], q[e][3], q[e][4], q[e][5], q[e][6], q[e][7], 1); }
    return this;
  }
  /** Mắt xích nối nhau dọc đoạn a → b, võng xuống `sag`. */
  chain(cell: Cell, a: P3, b: P3, link = 0.11, sag = 0, o: Opt = {}): this {
    const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.max(2, Math.round(l / (link * 0.78))), P = (t: number) => new THREE.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - Math.sin(Math.PI * t) * sag, a[2] + (b[2] - a[2]) * t);
    for (let i = 0; i < n; i++) {
      const p = P((i + 0.5) / n), d = P((i + 1) / n).sub(P(i / n)).normalize(), q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); if (i % 2) q.multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2));
      const e = new THREE.Euler().setFromQuaternion(q); this.ring(cell, link * 0.3, link * 0.095, [p.x, p.y, p.z], [e.x, e.y, e.z], 8, 4, { ...o, sy: 1.75 });
    }
    return this;
  }
  /** Cục than / đá: khối 20 mặt méo nhẹ, mỗi mặt lấy một mẩu ảnh. */
  lump(cell: Cell, at: P3, s: P3, rot?: P3, o: Opt = {}): this {
    this.place(at, rot); _c.setHex(o.tint ?? 0xffffff); const g = new THREE.IcosahedronGeometry(1, 0), p = g.attributes.position, id = this.id++, a = new THREE.Vector3(), b = new THREE.Vector3(), n = new THREE.Vector3(), V = [0, 1, 2].map(() => new THREE.Vector3());
    for (let f = 0; f < p.count; f += 3) {
      for (let k = 0; k < 3; k++) { const v = V[k].fromBufferAttribute(p, f + k), q = 0.78 + hash(Math.round(v.x * 40), Math.round(v.y * 40), Math.round(v.z * 40) + id) * 0.42; v.set(v.x * s[0] * q, v.y * s[1] * q, v.z * s[2] * q); }
      n.crossVectors(a.subVectors(V[1], V[0]), b.subVectors(V[2], V[0])).normalize(); const u = hash(id, f, 1) * 0.6, w = hash(id, f, 2) * 0.6, sh = 0.8 + hash(id, f, 3) * 0.45; [[0, 0], [0.38, 0], [0.18, 0.36]].forEach(([x, y], k) => this.vert(V[k].x, V[k].y, V[k].z, n.x, n.y, n.z, ...Forge.uv(cell, u + x, w + y), sh));
    }
    g.dispose(); return this;
  }
  /** Tấm bốn góc bất kỳ (ngược chiều kim đồng hồ nhìn từ trước), dùng cho thành nghiêng. */
  quad(cell: Cell, a: P3, b: P3, c: P3, d: P3, o: Opt & { sub?: [number, number, number, number] } = {}): this {
    this.place([0, 0, 0]); _c.setHex(o.tint ?? 0xffffff); const id = this.id++, la = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), lb = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), s = o.size ?? 1, A = o.sub ? 1 : Math.max(1, Math.ceil(la / s - 0.02)), B = o.sub ? 1 : Math.max(1, Math.ceil(lb / s - 0.02)), fa = Math.min(1, la / A / s), fb = Math.min(1, lb / B / s);
    const P = (i: number, j: number) => [0, 1, 2].map((k) => { const u = i / A, v = j / B; return (a[k] * (1 - u) + b[k] * u) * (1 - v) + (d[k] * (1 - u) + c[k] * u) * v; }) as P3, e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = e1.cross(new THREE.Vector3(d[0] - a[0], d[1] - a[1], d[2] - a[2])).normalize().clone(), ao = o.ao ?? 1;
    for (let i = 0; i < A; i++) for (let j = 0; j < B; j++) { const u = o.sub ? o.sub[0] : hash(id, i, 1) * (1 - fa), v = o.sub ? o.sub[1] : hash(id, j, 2) * (1 - fb), U = o.sub ? o.sub[2] : u + fa, W = o.sub ? o.sub[3] : v + fb, q: [P3, number, number, number][] = [[P(i, j), u, v, j], [P(i + 1, j), U, v, j], [P(i + 1, j + 1), U, W, j + 1], [P(i, j + 1), u, W, j + 1]]; for (const e of [0, 1, 2, 0, 2, 3]) this.vert(...q[e][0], n.x, n.y, n.z, ...Forge.uv(cell, q[e][1], q[e][2]), ao + (1 - ao) * (q[e][3] / B)); }
    return this;
  }
  /** Tấm có chữ / mặt đồng hồ quay ra +Z; `sub`: phần ô ảnh dùng [trái, dưới, phải, trên]. */
  plate(cell: Cell, w: number, h: number, at: P3, rot?: P3, sub: [number, number, number, number] = [0, 0, 1, 1]): this {
    this.place(at, rot); _c.setHex(0xffffff); this.face(cell, [-w / 2, -h / 2, 0], [w, 0, 0], [0, h, 0], 9, 1, sub); return this;
  }
  /** Dời mọi khối đã thêm từ mốc `from` (để ghép nhiều bản của một món vào một lưới). */
  get mark() { return this.p.length; }
  move(from: number, x: number, y: number, z: number, yaw = 0): this {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    for (let i = from; i < this.p.length; i += 3) { const a = this.p[i], b = this.p[i + 2]; this.p[i] = a * c + b * s + x; this.p[i + 1] += y; this.p[i + 2] = b * c - a * s + z; const n = this.n[i], m = this.n[i + 2]; this.n[i] = n * c + m * s; this.n[i + 2] = m * c - n * s; }
    return this;
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    g.computeBoundingSphere(); return g;
  }
  mesh(g = this.geometry()): THREE.Mesh { const m = new THREE.Mesh(g, forgeMaterial()); m.castShadow = m.receiveShadow = true; m.userData.noBulletHoles = true; return m; }
}
