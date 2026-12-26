import type * as THREE from 'three';
import { fbm, make, S, specks, type G } from '../saPa/textures';

/** Bề mặt riêng của mỏ Khe Vọng, vẽ bằng canvas lúc dựng map; lặp liền mép. Số: mét một ảnh phủ. */
export const MINE_TILE = { stone: 6, dirt: 6, granite: 4 } as const;
type Mine = keyof typeof MINE_TILE;

const fill = (g: G, f: (x: number, y: number) => [number, number, number]) => {
  const im = g.createImageData(S, S), d = im.data;
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = (y * S + x) * 4; [d[i], d[i + 1], d[i + 2]] = f(x, y); d[i + 3] = 255; }
  g.putImageData(im, 0, 0);
};
const PAINT: Record<Mine, (g: G) => void> = {
  // Đá phiến: vỉa nằm ngang lượn nhẹ, khe nứt sẫm
  stone: (g) => fill(g, (x, y) => {
    const w = fbm(x, y, 4, 61, 4), v = fbm(x, y, 16, 71, 4), band = Math.sin((y / S) * Math.PI * 2 * 9 + w * 9) * 0.5 + 0.5, crack = Math.abs(fbm(x, y, 7, 81, 4) - 0.5), c = 0.78 + 0.22 * Math.min(1, crack / 0.02);
    const k = (0.62 + band * 0.22 + v * 0.42) * c; return [178 * k, 176 * k, 172 * k];
  }),
  // Đất than: bột than đen, sỏi, chỗ đọng nước sẫm mịn
  dirt: (g) => {
    fill(g, (x, y) => { const n = fbm(x, y, 5, 91, 5), v = fbm(x, y, 40, 97, 3), wet = Math.min(1, Math.max(0, (n - 0.56) / 0.07)), k = (0.6 + n * 0.45 + v * 0.35) * (1 - wet * 0.42); return [142 * k, (133 + wet * 8) * k, (122 + wet * 22) * k]; });
    specks(g, 900, 101, ['rgba(28,28,30,0.75)', 'rgba(188,180,168,0.5)', 'rgba(60,58,56,0.7)', 'rgba(150,120,92,0.45)'], 0.8, 3.4);
  },
  // Bê tông đổ khuôn: mạch ván khuôn, vệt nước rỉ, lỗ rỗ
  granite: (g) => {
    fill(g, (x, y) => { const n = fbm(x, y, 5, 111, 5), streak = fbm(x * 6, y, 6, 121, 2), k = 0.72 + n * 0.32 + streak * 0.14; return [196 * k, 194 * k, 188 * k]; });
    g.fillStyle = 'rgba(30,30,30,0.35)'; for (let i = 0; i < 2; i++) { g.fillRect(0, i * S / 2, S, 3); g.fillRect(i * S / 2, 0, 2, S); }
    specks(g, 260, 131, ['rgba(40,38,36,0.4)', 'rgba(120,84,56,0.16)'], 0.8, 4);
  },
};
const cached = new Map<Mine, THREE.CanvasTexture>();
/** Ảnh bề mặt mỏ; UV của lưới tính bằng mét. */
export function mineSurface(id: Mine): THREE.CanvasTexture {
  let t = cached.get(id);
  if (!t) { t = make(S, S, PAINT[id]); t.repeat.set(1 / MINE_TILE[id], 1 / MINE_TILE[id]); cached.set(id, t); }
  return t;
}
