import * as THREE from 'three';

/**
 * Ảnh bề mặt chụp thật của các sân Vượt ải: `public/assets/tex/vuot-ai/` (CC0 của ambientCG, đóng gói bằng
 * scripts/pack-vuot-ai-skins.py). Mỗi sân một loại đất (`dat1`…`dat13`), một loại đá vách (`da1`…`da13`); vật liệu của đồ
 * trong sân dùng chung vài ảnh. Ảnh tải nền: chưa tới thì mặt có màu xám trung tính, tới là thay, không dựng lại lưới.
 */
export type Photo = `dat${number}` | `da${number}` | 'betong' | 'daduc' | 'camthach' | 'sathach' | 'thep' | 'go' | 'bang' | 'gach';
/** Số mét một ảnh phủ. */
const TILE: Record<string, number> = {
  dat1: 3.4, dat2: 3, dat3: 3.4, dat5: 4.2, dat6: 3.6, dat7: 1.9, dat8: 2.1, dat9: 3.2, dat10: 4.6, dat11: 4, dat12: 1.7, dat13: 3.6,
  da1: 5.5, da2: 5.5, da3: 6, da4: 4.8, da5: 6.5, da6: 5.5, da7: 6, da8: 6, da9: 7.5, da10: 6, da11: 6.5, da12: 6, da13: 7,
  betong: 3.6, daduc: 2.6, camthach: 3.4, sathach: 2.8, thep: 2.6, go: 1.5, bang: 2.6, gach: 1.5,
};
export interface PhotoSkin { map: THREE.Texture; normalMap: THREE.Texture }
const store = new Map<string, PhotoSkin>(), waiting: Promise<void>[] = [], sent = new WeakMap<THREE.Texture, number>();
let turn = Promise.resolve();
let size = 1024, root = '';
/** Cạnh ảnh (điểm ảnh): máy yếu dùng 512. Gọi trước khi dựng bản đồ; ảnh đã tải giữ cỡ cũ. */
export function setPhotoSize(px: number) { size = px; }

/** Ảnh chưa gọi tải: đang ở sảnh (map ẩn sau sảnh là bãi Khởi động, dùng chung ảnh này), hoặc lần trước tải hỏng. */
let held = false, later: (() => Promise<void>)[] = [];
function request(job: () => Promise<void>) {
  if (held) { later.push(job); return; }
  waiting.push(job().catch((e) => { later.push(job); console.warn('Không tải được ảnh bề mặt', e); }));
}
/** Vào sảnh: khoan tải ảnh, đợi chế độ cần ảnh gọi {@link releasePhotos}. */
export function holdPhotos() { held = true; }
/** Tải các ảnh đang hoãn và ảnh lần trước tải hỏng. */
export function releasePhotos() { held = false; const jobs = later; later = []; jobs.forEach(request); }

const inPage = () => typeof document !== 'undefined' && typeof createImageBitmap === 'function';
/** Ảnh xám 1 × 1 đứng chỗ cho tới khi ảnh thật tới (kiểm thử ngoài trình duyệt thì giữ luôn). */
function blank(r: number, g: number, b: number) {
  if (!inPage()) { const t = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.needsUpdate = true; return t; }
  const c = document.createElement('canvas'), x = c.getContext('2d')!; c.width = c.height = 1; x.fillStyle = `rgb(${r},${g},${b})`; x.fillRect(0, 0, 1, 1);
  const t = new THREE.Texture(c); t.needsUpdate = true; return t;
}
async function fetchInto(t: THREE.Texture, file: string) {
  root ||= new URL('../assets/tex/vuot-ai/', location.href).href;
  const r = await fetch(root + file); if (!r.ok) throw new Error(`${file}: ${r.status}`);
  // Lật dọc ngay lúc giải mã: ImageBitmap không lật được khi đưa lên card, mà ảnh pháp tuyến cần trục v hướng lên
  const img = await createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none', ...(size < 1024 ? { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' as const } : {}) });
  // Ảnh tới dồn dập: mỗi khung hình chỉ thay một ảnh để không đưa cả loạt lên card cùng lúc
  await (turn = turn.then(async () => { t.dispose(); t.image = img; t.needsUpdate = true; await new Promise((ok) => setTimeout(ok, 12)); }));   // dispose: cỡ ảnh đổi, card phải cấp lại chỗ
}
/** Bộ ảnh `name`; cùng tên thì dùng chung. */
export function photo(name: Photo): PhotoSkin {
  let s = store.get(name); if (s) return s;
  const make = (file: string, color: boolean) => {
    const t = color ? blank(168, 166, 162) : blank(128, 128, 255), k = 1 / (TILE[name] ?? 3);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.flipY = false; t.repeat.set(k, k);
    if (color) t.colorSpace = THREE.SRGBColorSpace;
    if (inPage()) request(() => fetchInto(t, file));
    return t;
  };
  store.set(name, s = { map: make(`${name}.webp`, true), normalMap: make(`${name}_n.webp`, false) }); return s;
}
/** Dùng ở mọi khe: đá dăm rải nền, đá vôi của núi xa. */
const SHARED = ['dat12', 'da4'];
const yardOf = (name: string) => +(/^da(?:t)?(\d+)$/.exec(name)?.[1] ?? 0);
/** Một ảnh đã tải của các sân `yards` mà chưa đưa lên card đồ họa; null nếu hết. Gọi mỗi khung hình một lần, trước khi sang khe đó. */
export function nextUpload(yards: readonly number[]): THREE.Texture | null {
  for (const [name, s] of store) if (yards.includes(yardOf(name))) for (const t of [s.map, s.normalMap]) if (t.version > 1 && sent.get(t) !== t.version) { sent.set(t, t.version); return t; }
  return null;
}
/** Bỏ khỏi card đồ họa ảnh đất, đá của các sân ngoài `yards` (vẫn giữ trong bộ nhớ, quay lại thì đưa lên lại), kể cả ảnh lên card do được vẽ chứ không qua {@link nextUpload}. Ảnh dùng chung thì giữ. */
export function dropPhotos(yards: readonly number[]) {
  for (const [name, s] of store) { const y = yardOf(name); if (y && !SHARED.includes(name) && !yards.includes(y)) for (const t of [s.map, s.normalMap]) { sent.delete(t); t.dispose(); } }
}
/** Chờ mọi ảnh đã gọi tới tải xong (lúc nạp trận, ảnh chụp). */
export async function photosReady() { for (let n = -1; n !== waiting.length;) { n = waiting.length; await Promise.all(waiting); } }
