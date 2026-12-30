import * as THREE from 'three';

/**
 * Đổi tên đường / địa danh có thật trên ảnh biển hiệu của map_ha_noi*.glb, map_sai_gon*.glb, map_da_nang*.glb sang
 * tên hư cấu (người dùng 2026-12-21, 2026-12-26: không còn tên thật nào trong map). Vẽ đè lúc chạy, không sửa file .glb
 * gốc. Bố cục ảnh Hà Nội / Sài Gòn: tools/map-gen/citykit.py build_atlas (biển quán 512 × 128, 4 cột từ y = 0; biển chợ
 * 1024 × 256 ở y = 1408, băng rôn 1024 × 128 bên phải; biển tên đường 256 × 64 ở y = 1664). Đà Nẵng: 4 × 8 ô 512 × 128.
 */
interface Rename {
  /** Cỡ ảnh (px) và tên vật liệu của biển. */
  height: number;
  mats: string[];
  /** Chữ lớn của biển quán, theo thứ tự ô; màu chữ tuỳ chọn. Ô không có dòng nhỏ (Đà Nẵng) thì chữ nằm giữa ô. */
  bigs?: Record<number, [string, string?]>;
  /** Ô chỉ có một dòng chữ (Đà Nẵng). */
  single?: boolean;
  /** Biển chợ lớn: chữ lớn, dòng nhỏ. */
  market?: [string, string];
  /** Băng rôn đỏ bên phải biển chợ, và băng rôn đen ngay dưới nó. */
  banner?: string;
  banner2?: string;
  /** Dòng chữ nhỏ dưới biển quán, theo thứ tự ô. */
  subs?: Record<number, string>;
  /** 8 biển tên đường (null = giữ). */
  streets?: (string | null)[];
}

const RENAMES: Record<string, Rename> = {
  ha_noi: {
    height: 2048, mats: ['sign', 'decal'],
    bigs: { 11: ['ĐỒ GIẤY'] },
    market: ['CHỢ PHỐ CỔ', 'Họp từ 5 giờ sáng'], banner: 'CHÀO MỪNG ĐẾN PHỐ CỔ', banner2: 'PHỐ RAY CŨ - CHÚ Ý TÀU QUA',
    subs: { 3: 'Bia hơi mát lạnh - Lạc rang', 4: 'Chả cá thì là - Bún', 12: 'Trang sức bạc - Chạm tay', 19: 'Bánh cuốn nóng - Chả quế', 25: 'Giày da - Dép cói', 39: 'Gốm men lam - Bình hoa' },
    streets: ['PHỐ BẠC CHẠM', 'PHỐ ĐÈN GIẤY', 'PHỐ TƠ ĐÀO', null, 'PHỐ RAY CŨ', null, 'PHỐ GAI LỤA', null],
  },
  sai_gon: {
    height: 2048, mats: ['sign', 'decal'],
    bigs: { 0: ['HỦ TIẾU KHÔ', '#ffffff'], 10: ['BÚN BÒ'] },
    subs: { 0: 'Hủ tiếu nước - Mì xá xíu', 4: 'Bánh xèo tôm thịt', 7: 'Chè đậu - Chè khúc bạch', 20: 'Trái cây vườn' },
    market: ['CHỢ THÀNH PHỐ', 'Mở cửa 5 giờ - 19 giờ hằng ngày'], banner: 'THÀNH PHỐ KHÔNG NGỦ',
    streets: ['ĐƯỜNG CÂY ME', 'ĐƯỜNG BẾN ĐÁ', null, 'BẾN ĐÒ CŨ', null, null, 'KÊNH LỤC BÌNH', null],
  },
  // Tên khớp với tên vị trí trên radar (mapData.ts LABELS)
  da_nang: {
    height: 1024, mats: ['signs'], single: true,
    bigs: {
      0: ['MÌ GÀ', '#f0d23c'], 12: ['ĐÁ MỸ NGHỆ', '#22366e'], 16: ['CHỢ SÔNG', '#f0d23c'], 17: ['CẦU KỲ LÂN', '#f0f0f0'],
      18: ['PHỐ BẾN THUYỀN', '#f0f0f0'], 20: ['PHỐ ĐÈN LỒNG', '#f0f0f0'], 26: ['KÊNH ĐÁ', '#f0f0f0'],
    },
  },
};

const FONT = "'Segoe UI', Arial, sans-serif";

function paint(g: CanvasRenderingContext2D, r: Rename) {
  const text = (s: string, x: number, y: number, size: number, color: string, maxW: number) => {
    g.font = `bold ${size}px ${FONT}`;
    g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(s, x, y, maxW);
  };
  for (const [k, [s, color]] of Object.entries(r.bigs ?? {})) {
    const i = Number(k), x = (i % 4) * 512, y = Math.floor(i / 4) * 128;
    const [cr, cg, cb] = g.getImageData(x + 18, y + 18, 1, 1).data;
    g.fillStyle = `rgb(${cr},${cg},${cb})`;
    if (r.single) { g.fillRect(x + 13, y + 13, 486, 102); text(s, x + 256, y + 67, 64, color ?? '#ffffff', 450); }
    else { g.fillRect(x + 10, y + 10, 492, 74); text(s, x + 256, y + 49, 60, color ?? '#f5e8be', 470); }
  }
  if (r.market) {
    const [cr, cg, cb] = g.getImageData(30, 1440, 1, 1).data;
    g.fillStyle = `rgb(${cr},${cg},${cb})`; g.fillRect(18, 1426, 988, 220);
    text(r.market[0], 512, 1515, 130, '#f0c850', 900);
    text(r.market[1], 512, 1624, 32, '#f2dcc0', 900);
  }
  if (r.banner) {
    const [cr, cg, cb] = g.getImageData(1034, 1418, 1, 1).data;
    g.fillStyle = `rgb(${cr},${cg},${cb})`; g.fillRect(1024, 1408, 1024, 128);
    text(r.banner, 1536, 1460, 56, '#f5d750', 960);
  }
  if (r.banner2) {
    const [cr, cg, cb] = g.getImageData(1034, 1546, 1, 1).data;
    g.fillStyle = `rgb(${cr},${cg},${cb})`; g.fillRect(1024, 1536, 1024, 128);
    text(r.banner2, 1536, 1588, 56, '#f5d750', 960);
  }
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
  if (!img || img.width !== 2048 || img.height !== r.height) return null;
  const hit = cache.get(img);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = 2048; c.height = r.height;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.drawImage(img, 0, 0);
  // Ảnh có thể bị lật dọc lúc giải mã: ô đầu (trên trái) là biển màu, đáy ảnh là nền đen (Đà Nẵng: ô đầu đỏ, đáy xanh)
  const top = g.getImageData(20, 20, 1, 1).data;
  const flipped = r.single ? top[2] > top[0] : top[0] + top[1] + top[2] < 40;
  if (flipped) {
    const t = document.createElement('canvas');
    t.width = 2048; t.height = r.height;
    const tg = t.getContext('2d', { willReadFrequently: true })!;
    tg.translate(0, r.height); tg.scale(1, -1); tg.drawImage(c, 0, 0);
    paint(tg, r);
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, 2048, r.height);
    g.translate(0, r.height); g.scale(1, -1); g.drawImage(t, 0, 0);
  } else paint(g, r);
  const tex = new THREE.CanvasTexture(c);
  tex.flipY = src.flipY; tex.colorSpace = src.colorSpace;
  tex.wrapS = src.wrapS; tex.wrapT = src.wrapT;
  tex.magFilter = src.magFilter; tex.minFilter = src.minFilter;
  tex.anisotropy = 8; tex.channel = src.channel;
  cache.set(img, tex);
  return tex;
}

/** Thay ảnh biển hiệu (vật liệu `Rename.mats`) bằng bản đã đổi tên hư cấu. */
export function applySignRenames(mapId: string, glb: THREE.Object3D) {
  const r = RENAMES[mapId];
  if (!r) return;
  glb.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
      const sm = mt as THREE.MeshStandardMaterial;
      if (!r.mats.includes(sm.name) || !sm.map) continue;
      const src = (sm.userData.renameSrc as THREE.Texture | undefined) ?? sm.map;
      const t = renamed(src, r);
      if (!t) continue;
      sm.userData.renameSrc = src;
      // Biển Đà Nẵng tự sáng bằng chính ảnh biển: không đổi thì chữ cũ sáng chồng lên chữ mới
      if (sm.emissiveMap) sm.emissiveMap = t;
      sm.map = t;
      sm.needsUpdate = true;
    }
  });
}
