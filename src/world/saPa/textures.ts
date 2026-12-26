import * as THREE from 'three';
import { hash } from './kit';

/** Ảnh bề mặt của map Sa Pa, vẽ bằng canvas lúc dựng map (không dùng ảnh ngoài). Mọi ảnh lặp liền mép. */
export const S = 512;
/** Số mét một ảnh phủ. */
export const TILE = { planks: 2, stone: 2.4, clay: 3, tiles: 2, paving: 3.2, dirt: 5, straw: 1.2 } as const;

export type G = CanvasRenderingContext2D;
/** Ảnh vẽ bằng canvas (Di Tích Cổ dùng chung các hàm vẽ này). */
export function make(w: number, h: number, draw: (g: G) => void, repeat = true): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
/** Nhiễu nhiều tầng, lặp liền mép sau `S` điểm ảnh; `f`: số ô ở tầng đầu. */
export function fbm(x: number, y: number, f: number, seed: number, oct = 4) {
  let v = 0, a = 0.5, n = f;
  for (let o = 0; o < oct; o++) {
    const px = (x / S) * n, py = (y / S) * n, i = Math.floor(px), j = Math.floor(py), u = px - i, w = py - j;
    const s = u * u * (3 - 2 * u), t = w * w * (3 - 2 * w), h = (p: number, q: number) => hash(p % n, q % n, seed + o);
    v += a * ((h(i, j) * (1 - s) + h(i + 1, j) * s) * (1 - t) + (h(i, j + 1) * (1 - s) + h(i + 1, j + 1) * s) * t);
    a *= 0.5; n *= 2;
  }
  return v / (1 - 0.5 ** oct);
}
/** Phủ tuyết loang tự nhiên lên ảnh: chỗ nhiễu vượt `lo` bắt đầu có tuyết, từ `hi` là kín `max`. */
function dust(g: G, seed: number, f: number, lo: number, hi: number, max: number) {
  const im = g.getImageData(0, 0, S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = fbm(x, y, f, seed, 5), t = Math.min(1, Math.max(0, (n - lo) / (hi - lo))), k = t * t * (3 - 2 * t) * max, i = (y * S + x) * 4;
    d[i] += (236 - d[i]) * k; d[i + 1] += (241 - d[i + 1]) * k; d[i + 2] += (248 - d[i + 2]) * k;
  }
  g.putImageData(im, 0, 0);
}
/** Chấm loang lặp liền mép. */
export function specks(g: G, n: number, seed: number, colors: string[], r0: number, r1: number) {
  for (let i = 0; i < n; i++) {
    const x = hash(i, seed) * S, y = hash(i, seed + 1) * S, r = r0 + hash(i, seed + 2) * (r1 - r0);
    g.fillStyle = colors[Math.floor(hash(i, seed + 3) * colors.length)];
    for (const dx of [-S, 0, S]) for (const dy of [-S, 0, S]) {
      if (x + dx < -r || x + dx > S + r || y + dy < -r || y + dy > S + r) continue;
      g.beginPath(); g.ellipse(x + dx, y + dy, r, r * (0.6 + hash(i, seed + 4) * 0.4), hash(i, seed + 5) * 3, 0, 7); g.fill();
    }
  }
}
export const rgb = (r: number, g: number, b: number, k = 1) => `rgb(${Math.round(r * k)},${Math.round(g * k)},${Math.round(b * k)})`;

const PAINT: Record<keyof typeof TILE, (g: G) => void> = {
  // Ván gỗ pơ mu dựng đứng, bạc màu sương gió
  planks: (g) => {
    const N = 10, W = S / N;
    for (let i = 0; i < N; i++) {
      const k = 0.82 + hash(i, 1) * 0.3, x = i * W;
      g.fillStyle = rgb(196, 170, 138, k); g.fillRect(x, 0, W, S);
      for (let j = 0; j < 26; j++) {
        g.fillStyle = `rgba(${hash(i, j, 2) < 0.6 ? '84,60,38' : '232,214,184'},${0.05 + hash(i, j, 3) * 0.16})`;
        g.fillRect(x + hash(i, j, 4) * W, 0, 0.6 + hash(i, j, 5) * 1.8, S);
      }
      if (hash(i, 7) < 0.7) {   // mắt gỗ
        const y = hash(i, 8) * (S - 60) + 30, cx = x + W * (0.3 + hash(i, 9) * 0.4);
        for (let r = 9; r > 1; r -= 2) { g.strokeStyle = `rgba(70,46,28,${0.16 + (9 - r) * 0.05})`; g.lineWidth = 1.4; g.beginPath(); g.ellipse(cx, y, r * 0.7, r * 1.5, 0, 0, 7); g.stroke(); }
      }
      g.fillStyle = 'rgba(28,18,10,0.85)'; g.fillRect(x, 0, 2.4, S);
      g.fillStyle = 'rgba(255,240,214,0.25)'; g.fillRect(x + 2.4, 0, 1.4, S);
      for (const y of [22, S / 2, S - 22]) { g.fillStyle = 'rgba(40,32,28,0.8)'; g.beginPath(); g.arc(x + W / 2, y, 1.8, 0, 7); g.fill(); }
    }
  },
  // Đá hộc xếp thành hàng so le, mạch vữa sẫm
  stone: (g) => {
    g.fillStyle = '#6b665f'; g.fillRect(0, 0, S, S);
    const rows = 9, H = S / rows;
    for (let r = 0; r < rows; r++) {
      let x = -hash(r, 21) * 60;
      const cuts: number[] = [];
      while (x < S) { cuts.push(x); x += 44 + hash(r, x, 22) * 58; }
      cuts.forEach((c, i) => {
        const next = i + 1 < cuts.length ? cuts[i + 1] : cuts[0] + S;
        const w = next - c - 5, k = 0.8 + hash(r, i, 23) * 0.38, warm = hash(r, i, 24) * 14;
        for (const dx of [0, S, -S]) {
          const px = c + dx + 2, py = r * H + 2.5, h = H - 5, b = 7;
          if (px > S || px + w < 0) continue;
          g.fillStyle = rgb(176 + warm, 170 + warm * 0.5, 160, k);
          g.beginPath(); g.roundRect(px, py, w, h, b); g.fill();
          g.fillStyle = 'rgba(255,255,255,0.18)'; g.beginPath(); g.roundRect(px + 2, py + 1, w - 4, 5, 3); g.fill();
          g.fillStyle = 'rgba(30,26,24,0.25)'; g.beginPath(); g.roundRect(px + 2, py + h - 6, w - 4, 6, 3); g.fill();
        }
      });
    }
    specks(g, 900, 31, ['rgba(60,56,50,0.16)', 'rgba(230,228,220,0.14)', 'rgba(96,110,70,0.14)'], 1, 5);
  },
  // Tường trình đất vàng, lớp đầm ngang
  clay: (g) => {
    g.fillStyle = '#d8c3a0'; g.fillRect(0, 0, S, S);
    specks(g, 500, 41, ['rgba(150,120,84,0.12)', 'rgba(248,226,184,0.14)', 'rgba(120,88,54,0.08)'], 8, 40);
    for (let r = 0; r < 6; r++) {
      const y = (r * S) / 6;
      g.strokeStyle = 'rgba(96,66,36,0.35)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, y + 1);
      for (let x = 0; x <= S; x += 16) g.lineTo(x, y + 1 + (hash(x % S, r, 42) - 0.5) * 4);
      g.stroke();
    }
    specks(g, 1400, 43, ['rgba(92,66,40,0.35)', 'rgba(250,236,206,0.3)'], 0.6, 2.2);
  },
  // Ngói âm dương: v chạy dọc mái
  tiles: (g) => {
    const N = 10, W = S / N, R = 7, H = S / R;
    for (let i = 0; i < N; i++) for (let r = 0; r < R; r++) {
      const k = 0.76 + hash(i, r, 51) * 0.4, x = i * W, y = r * H;
      const gr = g.createLinearGradient(x, 0, x + W, 0);
      const c = (m: number) => rgb(150, 132, 122, k * m);
      gr.addColorStop(0, c(0.32)); gr.addColorStop(0.2, c(0.62)); gr.addColorStop(0.55, c(1.12)); gr.addColorStop(0.85, c(0.72)); gr.addColorStop(1, c(0.32));
      g.fillStyle = gr; g.fillRect(x, y, W + 0.5, H + 0.5);
      g.fillStyle = 'rgba(20,14,12,0.55)'; g.fillRect(x + 4, y + H - 5, W - 8, 5);
      g.fillStyle = 'rgba(255,240,230,0.16)'; g.fillRect(x + 12, y, W - 26, 4);
    }
    specks(g, 260, 53, ['rgba(236,240,246,0.35)', 'rgba(70,84,54,0.22)'], 2, 9);
  },
  // Đá phiến lát sân
  paving: (g) => {
    g.fillStyle = '#7d7970'; g.fillRect(0, 0, S, S);
    const N = 4, W = S / N;
    for (let r = 0; r < N; r++) for (let i = 0; i < N; i++) {
      const off = (r % 2) * W * 0.5, split = hash(i, r, 61) < 0.45;
      for (const [ox, w] of split ? [[0, W * 0.46], [W * 0.46, W * 0.54]] : [[0, W]]) for (const dx of [0, -S]) {
        const k = 0.86 + hash(i + ox, r, 62) * 0.24, x = i * W + off + ox + dx, cool = hash(i, r + ox, 63) * 10;
        g.fillStyle = rgb(186 - cool, 182, 172 + cool, k);
        g.beginPath(); g.roundRect(x + 2, r * W + 2, w - 4, W - 4, 6); g.fill();
        g.strokeStyle = 'rgba(255,255,255,0.18)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x + 8, r * W + 4); g.lineTo(x + w - 8, r * W + 4); g.stroke();
      }
    }
    specks(g, 900, 64, ['rgba(58,54,48,0.12)', 'rgba(240,242,246,0.16)'], 0.8, 3);
    dust(g, 66, 4, 0.5, 0.78, 0.6);
  },
  // Đường đất lẫn sỏi và tuyết tan
  dirt: (g) => {
    g.fillStyle = '#a08c74'; g.fillRect(0, 0, S, S);
    const im = g.getImageData(0, 0, S, S), d = im.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const k = 0.72 + 0.5 * fbm(x, y, 5, 71, 5) + (hash(x, y) - 0.5) * 0.08, i = (y * S + x) * 4;
      d[i] *= k; d[i + 1] *= k; d[i + 2] *= k;
    }
    g.putImageData(im, 0, 0);
    specks(g, 1300, 77, ['rgba(84,74,64,0.5)', 'rgba(190,184,174,0.5)', 'rgba(140,130,118,0.5)'], 0.6, 2.4);
    dust(g, 74, 4, 0.42, 0.66, 0.9);
  },
  straw: (g) => {
    g.fillStyle = '#b8a98a'; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 2600; i++) {
      const x = hash(i, 81) * S, y = hash(i, 82) * S, a = (hash(i, 83) - 0.5) * 0.7, l = 20 + hash(i, 84) * 50;
      g.strokeStyle = ['rgba(98,82,58,0.45)', 'rgba(226,212,178,0.5)', 'rgba(152,134,100,0.5)'][i % 3]; g.lineWidth = 1.6;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
  },
};
const cached = new Map<string, THREE.CanvasTexture>();
/** Ảnh bề mặt lặp; UV của lưới tính bằng mét nên chia theo số mét một ảnh phủ. */
export function surface(id: keyof typeof TILE): THREE.CanvasTexture {
  let t = cached.get(id);
  if (!t) { t = make(S, S, PAINT[id]); t.repeat.set(1 / TILE[id], 1 / TILE[id]); cached.set(id, t); }
  return t;
}

// ───────────── Ảnh gộp: biển hiệu, cửa, cửa sổ, thổ cẩm ─────────────

const AW = 2048, AH = 2048;
/** Ô trong ảnh gộp → [u0, v0, u1, v1]. */
const uvOf = (x: number, y: number, w: number, h: number) => [(x + 2) / AW, 1 - (y + h - 2) / AH, (x + w - 2) / AW, 1 - (y + 2) / AH];
export const ATLAS = {
  door: [0, 1, 2].map((i) => uvOf(i * 256, 0, 256, 512)),
  /** Kính cửa sổ (không khung, khung dựng bằng hình): trong nhà tối, trời hắt lên, góc bám sương giá. */
  glass: [0, 1, 2].map((i) => uvOf(768 + i * 256, 0, 256, 256)),
  /** Kính cửa sổ sáng đèn. */
  glassLit: [0, 1].map((i) => uvOf(768 + i * 256, 256, 256, 256)),
  shelf: uvOf(1280, 256, 512, 256),
  /** Bắp ngô, chùm ớt (quấn quanh khối), nan tre đan, đầu gỗ cắt ngang. */
  corn: uvOf(1792, 256, 128, 128), chilli: uvOf(1920, 256, 128, 128), wicker: uvOf(1792, 384, 128, 128), ring: uvOf(1920, 384, 128, 128),
  brocade: [0, 1, 2, 3].map((i) => uvOf(0, 512 + i * 128, 1024, 128)),
  sign: (i: number) => uvOf((i % 2) * 1024, 1024 + Math.floor(i / 2) * 85, 1024, 85),
  stele: uvOf(1024, 512, 1024, 512),
};

function drawAtlas(g: G, signs: string[]) {
  g.fillStyle = '#7a6248'; g.fillRect(0, 0, AW, AH);
  // Cửa gỗ hai cánh
  const doors = [['#6b4327', '#8a5a36'], ['#2f5a58', '#417673'], ['#7a2f24', '#98443a']];
  doors.forEach(([body, panel], i) => {
    const x = i * 256;
    g.fillStyle = '#3a2718'; g.fillRect(x, 0, 256, 512);
    for (const sx of [x + 12, x + 130]) {
      g.fillStyle = body; g.fillRect(sx, 12, 114, 500);
      for (let k = 0; k < 5; k++) { g.fillStyle = `rgba(0,0,0,${0.12 + hash(i, k) * 0.1})`; g.fillRect(sx + k * 23, 12, 2, 500); }
      for (const [y, h] of [[34, 170], [230, 80], [336, 150]]) {
        g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(sx + 14, y, 88, h);
        g.fillStyle = panel; g.fillRect(sx + 18, y + 5, 82, h - 7);
        g.fillStyle = 'rgba(255,240,210,0.16)'; g.fillRect(sx + 18, y + h - 6, 82, 3);
      }
    }
    g.fillStyle = '#c8a24a'; for (const sx of [x + 112, x + 144]) { g.beginPath(); g.arc(sx, 270, 8, 0, 7); g.fill(); }
  });
  // Kính cửa sổ: trong nhà tối có rèm, trời hắt lên phía trên, sương giá bám góc
  const pane = (x: number, y: number, lit: boolean, kind: number) => {
    g.save(); g.beginPath(); g.rect(x, y, 256, 256); g.clip();
    const gr = g.createLinearGradient(0, y, 0, y + 256);
    if (lit) { gr.addColorStop(0, '#f2b45c'); gr.addColorStop(0.55, '#dc8c3c'); gr.addColorStop(1, '#9a5626'); } else { gr.addColorStop(0, '#5c6d7a'); gr.addColorStop(0.45, '#2e3840'); gr.addColorStop(1, '#1b2024'); }
    g.fillStyle = gr; g.fillRect(x, y, 256, 256);
    if (lit) { const b = g.createRadialGradient(x + 150, y + 96, 4, x + 150, y + 96, 120); b.addColorStop(0, 'rgba(255,246,210,0.95)'); b.addColorStop(0.18, 'rgba(255,214,130,0.6)'); b.addColorStop(1, 'rgba(255,180,80,0)'); g.fillStyle = b; g.fillRect(x, y, 256, 256); }
    // Rèm vải hai bên, nếp gấp dọc
    const C = lit ? [[150, 66, 40], [172, 104, 52]][kind % 2] : [[92, 84, 78], [70, 82, 88], [104, 72, 62]][kind % 3];
    for (const s of [0, 1]) for (let i = 0; i < 12; i++) { const w = 7, q = s ? x + 256 - (i + 1) * w : x + i * w, v = 0.55 + 0.45 * Math.abs(Math.sin(i * 1.3 + kind)) * (1 - i / 22); g.fillStyle = `rgb(${C[0] * v | 0},${C[1] * v | 0},${C[2] * v | 0})`; g.beginPath(); g.moveTo(q, y); g.lineTo(q + w + 0.6, y); g.lineTo(q + (s ? 1 : -1) * i * 1.2 + w + 0.6, y + 256); g.lineTo(q + (s ? 1 : -1) * i * 1.2, y + 256); g.fill(); }
    if (lit) { g.fillStyle = 'rgba(52,26,14,0.85)'; g.fillRect(x + 78, y + 196, 104, 60); g.fillRect(x + 92, y + 168, 12, 30); g.beginPath(); g.arc(x + 150, y + 186, 13, 0, 7); g.fill(); }
    // Trời và núi phản chiếu mờ
    const sky = g.createLinearGradient(x, y, x + 200, y + 230); sky.addColorStop(0, `rgba(206,222,238,${lit ? 0.16 : 0.5})`); sky.addColorStop(0.42, `rgba(190,208,226,${lit ? 0.05 : 0.2})`); sky.addColorStop(0.44, 'rgba(120,140,160,0.04)'); sky.addColorStop(1, 'rgba(120,140,160,0)'); g.fillStyle = sky; g.fillRect(x, y, 256, 256);
    // Sương giá: tua băng mọc từ mép vào
    for (let i = 0; i < 420; i++) { const e = Math.floor(hash(i, kind, 3) * 4), t = hash(i, kind, 4), d = hash(i, kind, 5) ** 2.4 * 74 * (0.35 + Math.abs(t - 0.5) * 1.6), px = e < 2 ? t * 256 : e === 2 ? d : 256 - d, py = e < 2 ? (e ? d * 0.6 : 256 - d * 1.3) : t * 256; g.fillStyle = `rgba(${lit ? '255,232,206' : '224,236,246'},${0.05 + 0.12 * (1 - d / 74)})`; g.beginPath(); g.ellipse(x + px, y + py, 3 + hash(i, 6) * 9, 1 + hash(i, 7) * 3, hash(i, 8) * 3, 0, 7); g.fill(); }
    g.restore();
  };
  pane(768, 0, false, 0); pane(1024, 0, false, 1); pane(1280, 0, false, 2); pane(768, 256, true, 0); pane(1024, 256, true, 1);
  g.fillStyle = '#ffffff'; g.fillRect(1536, 0, 512, 256);   // ô trắng cho hình phát sáng (WHITE trong kit.ts)
  // Kệ hàng quán chợ
  g.fillStyle = '#2c2018'; g.fillRect(1280, 256, 512, 256);
  for (let r = 0; r < 3; r++) {
    g.fillStyle = '#74502f'; g.fillRect(1286, 330 + r * 80, 500, 9);
    for (let i = 0; i < 17; i++) {
      const c = ['#c8452f', '#e0a53a', '#4f7f45', '#d9cdb0', '#7a3f6a', '#3d6f8a'][Math.floor(hash(i, r, 91) * 6)], h = 26 + hash(i, r, 92) * 30, x = 1294 + i * 29;
      g.fillStyle = c; g.beginPath(); g.roundRect(x, 330 + r * 80 - h, 23, h, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.25)'; g.fillRect(x + 4, 330 + r * 80 - h + 6, 4, h - 10);
    }
  }
  // Bắp ngô: hàng hạt; ớt khô: quả đỏ chồng nhau; nan tre đan lóng mốt; đầu gỗ có vân năm và vết nứt
  g.fillStyle = '#7a4c14'; g.fillRect(1792, 256, 128, 128);
  for (let r = 0; r < 14; r++) for (let c = -1; c < 11; c++) { const v = 0.78 + hash(r, (c + 11) % 11, 201) * 0.36, x = 1792 + c * 11.7 + (r % 2) * 5.8, y = 256 + r * 9.2; g.fillStyle = rgb(232, 164, 48, Math.min(1.05, v)); g.beginPath(); g.roundRect(Math.max(1792, x), y, Math.min(10.6, 1920 - x), 8.2, 3); g.fill(); g.fillStyle = 'rgba(255,244,200,0.4)'; if (x > 1792) g.fillRect(x + 2.4, y + 1.6, 3.4, 2); }
  g.fillStyle = '#3c0f0c'; g.fillRect(1920, 256, 128, 128);
  for (let i = 0; i < 90; i++) { const x = 1926 + hash(i, 211) * 112, y = 258 + hash(i, 212) * 96, l = 20 + hash(i, 213) * 14, a = (hash(i, 214) - 0.5) * 0.8, v = 0.55 + (i / 90) * 0.5; g.save(); g.beginPath(); g.rect(1920, 256, 128, 128); g.clip(); g.translate(x, y); g.rotate(a); g.fillStyle = rgb(196, 34, 24, v); g.beginPath(); g.moveTo(-3.6, 0); g.quadraticCurveTo(-3.4, l * 0.7, 0.6, l); g.quadraticCurveTo(4.2, l * 0.6, 3.6, 0); g.fill(); g.fillStyle = 'rgba(255,190,160,0.45)'; g.fillRect(-1.4, 3, 1.2, l * 0.45); g.fillStyle = '#6a6030'; g.fillRect(-1.2, -4, 2.4, 5); g.restore(); }
  g.fillStyle = '#4c371c'; g.fillRect(1792, 384, 128, 128);
  for (let r = 0; r < 16; r++) for (let c = 0; c < 16; c++) { const v = 0.74 + hash(r, c, 221) * 0.36, x = 1792 + c * 8, y = 384 + r * 8; g.fillStyle = rgb(204, 166, 108, v * ((r + c) % 2 ? 1 : 0.8)); if ((r + c) % 2) g.fillRect(x - 0.5, y + 1.2, 9, 5.8); else g.fillRect(x + 1.2, y - 0.5, 5.8, 9); }
  g.save(); g.beginPath(); g.rect(1920, 384, 128, 128); g.clip(); g.fillStyle = '#4a3626'; g.fillRect(1920, 384, 128, 128); g.translate(1984, 448);
  for (let r = 60; r > 1; r -= 2.3) { const v = 0.86 + hash(r, 231) * 0.26; g.fillStyle = rgb(198, 172, 138, (0.94 + (v - 0.99) * 0.6) * (r > 54 ? 0.6 : 1)); g.beginPath(); for (let i = 0; i <= 26; i++) { const a = (i / 26) * 6.2832, R = r * (1 + 0.035 * Math.sin(a * 3 + 1) + 0.02 * Math.sin(a * 5)); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); } g.fill(); }
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + hash(i, 232), l = 22 + hash(i, 233) * 36; g.strokeStyle = 'rgba(58,42,30,0.5)'; g.lineWidth = 0.8 + hash(i, 234) * 1; g.beginPath(); g.moveTo(Math.cos(a) * 3, Math.sin(a) * 3); g.lineTo(Math.cos(a + 0.05) * l, Math.sin(a + 0.05) * l); g.stroke(); }
  g.restore();
  // Thổ cẩm: hoa văn hình học
  const sets = [['#8d1f2c', '#f0c24a', '#1f3a68', '#f4efe2'], ['#1f2b4d', '#d8442f', '#e9b93f', '#5fa08a'], ['#24201f', '#c9304a', '#f0d9a0', '#3f86a8'], ['#5c1f4a', '#ef8f3c', '#f4e6c8', '#2f6b57']];
  sets.forEach((c, i) => {
    const y = 512 + i * 128;
    g.fillStyle = c[0]; g.fillRect(0, y, 1024, 128);
    for (const [dy, h, k] of [[6, 5, 1], [16, 3, 2], [109, 3, 2], [117, 5, 1], [36, 2, 3], [90, 2, 3]]) { g.fillStyle = c[k]; g.fillRect(0, y + dy, 1024, h); }
    for (let x = 0; x < 1024; x += 64) {
      g.fillStyle = c[1]; g.beginPath(); g.moveTo(x + 32, y + 40); g.lineTo(x + 58, y + 64); g.lineTo(x + 32, y + 88); g.lineTo(x + 6, y + 64); g.fill();
      g.fillStyle = c[2]; g.beginPath(); g.moveTo(x + 32, y + 49); g.lineTo(x + 48, y + 64); g.lineTo(x + 32, y + 79); g.lineTo(x + 16, y + 64); g.fill();
      g.fillStyle = c[3]; g.fillRect(x + 27, y + 59, 10, 10);
      for (let k = 0; k < 4; k++) { g.beginPath(); g.moveTo(x + k * 16, y + 34); g.lineTo(x + k * 16 + 8, y + 24); g.lineTo(x + k * 16 + 16, y + 34); g.fill(); g.beginPath(); g.moveTo(x + k * 16, y + 94); g.lineTo(x + k * 16 + 8, y + 104); g.lineTo(x + k * 16 + 16, y + 94); g.fill(); }
    }
  });
  // Sợi dệt nổi, vải bạc và sờn
  for (let y = 512; y < 1024; y += 3) { g.fillStyle = `rgba(0,0,0,${0.1 + hash(y, 241) * 0.1})`; g.fillRect(0, y, 1024, 1.1); }
  for (let x = 0; x < 1024; x += 4) { g.fillStyle = `rgba(${hash(x, 242) < 0.5 ? '255,240,220' : '20,12,10'},${0.05 + hash(x, 243) * 0.06})`; g.fillRect(x, 512, 1.6, 512); }
  for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(${hash(i, 244) < 0.6 ? '188,176,160' : '40,28,24'},0.05)`; g.beginPath(); g.ellipse(hash(i, 245) * 1024, 512 + hash(i, 246) * 512, 12 + hash(i, 247) * 46, 8 + hash(i, 248) * 24, 0, 0, 7); g.save(); g.clip(); g.fillRect(0, 512, 1024, 512); g.restore(); }
  // Bình phong: chữ khắc nền đá sẫm
  g.fillStyle = '#5d5a55'; g.fillRect(1024, 512, 1024, 512);
  for (let i = 0; i < 700; i++) { g.fillStyle = `rgba(${hash(i, 99) < 0.5 ? '30,28,26' : '220,218,210'},0.1)`; g.beginPath(); g.arc(1024 + hash(i, 100) * 1024, 512 + hash(i, 101) * 512, 1 + hash(i, 102) * 8, 0, 7); g.fill(); }
  g.strokeStyle = '#c9a75a'; g.lineWidth = 8; g.strokeRect(1056, 544, 960, 448); g.lineWidth = 3; g.strokeRect(1072, 560, 928, 416);
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#ecd08a';
  g.font = '700 150px Georgia, "Times New Roman", serif'; g.fillText('CHỢ PHIÊN', 1536, 700);
  g.font = '700 118px Georgia, "Times New Roman", serif'; g.fillText('BẢN MÂY', 1536, 860);
  // Bóng trong nét khắc, nhũ vàng tróc, rêu và vệt nước trên đá
  g.save(); g.beginPath(); g.rect(1024, 512, 1024, 512); g.clip();
  for (let i = 0; i < 2600; i++) { const v = hash(i, 251); g.fillStyle = v < 0.45 ? 'rgba(74,71,66,0.42)' : v < 0.8 ? 'rgba(40,38,36,0.22)' : 'rgba(214,210,200,0.16)'; g.beginPath(); g.ellipse(1024 + hash(i, 252) * 1024, 512 + hash(i, 253) * 512, 0.8 + hash(i, 254) * 3.4, 0.8 + hash(i, 255) * 2.4, hash(i, 256) * 3, 0, 7); g.fill(); }
  for (let i = 0; i < 26; i++) { const x = 1024 + hash(i, 257) * 1024, w = 5 + hash(i, 258) * 26, l = 90 + hash(i, 259) * 330, gr = g.createLinearGradient(0, 512, 0, 512 + l); gr.addColorStop(0, 'rgba(26,28,26,0.36)'); gr.addColorStop(1, 'rgba(26,28,26,0)'); g.fillStyle = gr; g.fillRect(x, 512, w, l); }
  g.restore();
  // Biển gỗ
  signs.forEach((text, i) => {
    const x = (i % 2) * 1024, y = 1024 + Math.floor(i / 2) * 85, [bg, fg] = [['#5b3620', '#ffe2a6'], ['#1f4b48', '#f6ecd2'], ['#7a2419', '#ffe9bf'], ['#ead9b4', '#5a2414']][i % 4];
    g.fillStyle = bg; g.fillRect(x, y, 1024, 85);
    for (let k = 0; k < 14; k++) { g.fillStyle = `rgba(0,0,0,${0.03 + hash(i, k, 7) * 0.07})`; g.fillRect(x, y + hash(i, k, 8) * 85, 1024, 2); }
    g.strokeStyle = fg; g.lineWidth = 3; g.strokeRect(x + 7, y + 7, 1010, 71);
    g.fillStyle = fg; g.font = '700 54px "Segoe UI", system-ui, sans-serif';
    // Biển thật rộng `w` m, cao 0,55 m: bù méo theo tỉ lệ ô ảnh (xem SIGN_H trong build.ts)
    g.save(); g.translate(x + 512, y + 45); g.scale(signScale[i] ?? 1, 1); g.fillText(text, 0, 0, 970 / (signScale[i] ?? 1)); g.restore();
    // Sơn tróc theo thớ gỗ, mép sẫm, vệt nước: chữ vẫn đọc rõ
    g.save(); g.beginPath(); g.rect(x, y, 1024, 85); g.clip();
    for (let k = 0; k < 90; k++) { const v = hash(i, k, 21); g.fillStyle = v < 0.5 ? 'rgba(122,98,74,0.5)' : v < 0.8 ? 'rgba(30,20,14,0.3)' : 'rgba(236,226,206,0.16)'; const l = 8 + hash(i, k, 22) ** 2 * 90; g.fillRect(x + hash(i, k, 23) * 1024, y + hash(i, k, 24) * 85, l, 0.8 + hash(i, k, 25) * 1.5); }
    for (const q of [28, 57]) { g.fillStyle = 'rgba(14,9,6,0.55)'; g.fillRect(x, y + q, 1024, 1.6); }
    const e = g.createLinearGradient(0, y, 0, y + 85); e.addColorStop(0, 'rgba(12,8,6,0.4)'); e.addColorStop(0.16, 'rgba(12,8,6,0)'); e.addColorStop(0.8, 'rgba(12,8,6,0)'); e.addColorStop(1, 'rgba(12,8,6,0.42)'); g.fillStyle = e; g.fillRect(x, y, 1024, 85);
    g.restore();
  });
}
const signScale: number[] = [];
/** Ảnh gộp cho các biển hiệu `signs` (chữ, bề ngang / cao của biển thật). */
export function atlas(signs: { text: string; ratio: number }[]): THREE.CanvasTexture {
  let t = cached.get('atlas');
  if (!t) {
    signs.forEach((s, i) => { signScale[i] = (1024 / 85) / s.ratio; });
    cached.set('atlas', t = make(AW, AH, (g) => drawAtlas(g, signs.map((s) => s.text)), false));
  }
  return t;
}
