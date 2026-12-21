import * as THREE from 'three';

/**
 * Đổi tên đường / địa danh có thật trên ảnh biển hiệu của map_ha_noi*.glb, map_sai_gon*.glb sang tên hư cấu
 * (người dùng 2026-12-21). Vẽ đè lúc chạy, không sửa file .glb gốc. Bố cục ảnh: tools/map-gen/citykit.py build_atlas
 * (biển quán 512 × 128, 4 cột từ y = 0; biển tên đường 256 × 64 ở y = 1664).
 */
interface Rename {
  /** Dòng chữ nhỏ dưới biển quán, theo thứ tự ô. */
  subs?: Record<number, string>;
  /** 8 biển tên đường (null = giữ). */
  streets?: (string | null)[];
}

const RENAMES: Record<string, Rename> = {
  ha_noi: {
    subs: { 4: 'Chả cá thì là - Bún', 12: 'Trang sức bạc - Chạm tay', 19: 'Bánh cuốn nóng - Chả quế', 25: 'Giày da - Dép cói', 39: 'Gốm men lam - Bình hoa' },
    streets: ['PHỐ BẠC CHẠM', 'PHỐ ĐÈN GIẤY', 'PHỐ TƠ ĐÀO', null, null, null, 'PHỐ GAI LỤA', null],
  },
  sai_gon: {
    streets: ['ĐƯỜNG CÂY ME', 'ĐƯỜNG BẾN ĐÁ', null, 'BẾN ĐÒ CŨ', null, null, 'KÊNH LỤC BÌNH', null],
  },
};

const FONT = "'Segoe UI', Arial, sans-serif";

function paint(g: CanvasRenderingContext2D, r: Rename) {
  const text = (s: string, x: number, y: number, size: number, color: string, maxW: number) => {
    g.font = `bold ${size}px ${FONT}`;
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s, x, y, maxW);
  };
  for (const [k, s] of Object.entries(r.subs ?? {})) {
    const i = Number(k), x = (i % 4) * 512, y = Math.floor(i / 4) * 128;
    const [cr, cg, cb] = g.getImageData(x + 14, y + 14, 1, 1).data;
    g.fillStyle = `rgb(${cr},${cg},${cb})`; g.fillRect(x + 10, y + 84, 492, 34);
    text(s, x + 256, y + 102, 26, '#e6dcc8', 460);
  }
  (r.streets ?? []).forEach((s, i) => {
    if (!s) return;
    const x = i * 256, y = 1664;
    g.fillStyle = 'rgb(28,74,150)'; g.fillRect(x, y, 256, 64);
    g.strokeStyle = '#f0f0f0'; g.lineWidth = 2; g.strokeRect(x + 5, y + 5, 246, 54);
    text(s, x + 128, y + 33, 32, '#fafafa', 236);
  });
}

const cache = new WeakMap<object, THREE.Texture>();

function renamed(src: THREE.Texture, r: Rename): THREE.Texture | null {
  const img = src.image as CanvasImageSource & { width: number; height: number };
  if (!img || img.width !== 2048 || img.height !== 2048) return null;
  const hit = cache.get(img);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = c.height = 2048;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  // Ảnh có thể bị lật dọc lúc giải mã: ô đầu (trên trái) là biển màu, đáy ảnh là nền đen
  const top = g.getImageData(20, 20, 1, 1).data;
  const flipped = top[0] + top[1] + top[2] < 40;
  if (flipped) {
    const t = document.createElement('canvas');
    t.width = t.height = 2048;
    const tg = t.getContext('2d', { willReadFrequently: true })!;
    tg.translate(0, 2048); tg.scale(1, -1); tg.drawImage(c, 0, 0);
    paint(tg, r);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 2048, 2048);
    g.translate(0, 2048); g.scale(1, -1); g.drawImage(t, 0, 0);
  } else paint(g, r);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = src.flipY; tex.colorSpace = src.colorSpace;
  tex.wrapS = src.wrapS; tex.wrapT = src.wrapT;
  tex.magFilter = src.magFilter; tex.minFilter = src.minFilter;
  tex.anisotropy = 8; tex.channel = src.channel;
  cache.set(img, tex);
  return tex;
}

/** Thay ảnh biển hiệu (vật liệu 'sign' và 'decal') bằng bản đã đổi tên hư cấu. */
export function applySignRenames(mapId: string, glb: THREE.Object3D) {
  const r = RENAMES[mapId];
  if (!r) return;
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      const sm = mt as THREE.MeshStandardMaterial;
      if ((sm.name !== 'sign' && sm.name !== 'decal') || !sm.map) continue;
      const src = (sm.userData.renameSrc as THREE.Texture | undefined) ?? sm.map;
      const t = renamed(src, r);
      if (!t) continue;
      sm.userData.renameSrc = src;
      sm.map = t;
      sm.needsUpdate = true;
    }
  });
}
