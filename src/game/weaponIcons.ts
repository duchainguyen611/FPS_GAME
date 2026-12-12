import * as THREE from 'three';
import { weaponModel } from './assets';
import type { WeaponId } from './weapons';

/**
 * Hình súng trên menu mua đồ: chụp ngang chính mô hình .glb của súng (nòng quay sang phải),
 * tô một màu sáng như hình bóng. Chụp một lần mỗi súng rồi giữ lại dạng ảnh PNG (data URL).
 */
const W = 360, H = 144;   // to gấp rưỡi chỗ hiện lớn nhất (khung thông tin bảng mua) cho khỏi mờ
const cache = new Map<WeaponId, string | null>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.OrthographicCamera | null = null;
let material: THREE.MeshLambertMaterial | null = null;
let backMaterial: THREE.MeshLambertMaterial | null = null;   // khẩu phía sau của súng đôi: tối hơn cho tách hình
let disposeTimer = 0;

function setup() {
  if (renderer) return true;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  } catch { return false; }
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  scene.add(new THREE.AmbientLight(0xffffff, 1.9));
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(-1, 1.2, 0.3);
  scene.add(key);
  material = new THREE.MeshLambertMaterial({ color: 0xc9dcf5 });
  backMaterial = new THREE.MeshLambertMaterial({ color: 0x7d90aa });
  camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 50);
  return true;
}

/** Cắt bỏ phần trong suốt quanh hình (chừa 2 px) để ảnh co giãn đúng kích cỡ súng, lựu nhỏ cũng rõ. */
function trimmed(src: HTMLCanvasElement): string {
  const cv = document.createElement('canvas');
  cv.width = src.width; cv.height = src.height;
  const ctx = cv.getContext('2d');
  if (!ctx) return src.toDataURL('image/png');
  ctx.drawImage(src, 0, 0);
  const { data } = ctx.getImageData(0, 0, cv.width, cv.height);
  let x0 = cv.width, y0 = cv.height, x1 = -1, y1 = -1;
  for (let y = 0; y < cv.height; y++) for (let x = 0; x < cv.width; x++) {
    if (data[(y * cv.width + x) * 4 + 3] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < 0) return src.toDataURL('image/png');
  const pad = 2;
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(cv.width - 1, x1 + pad); y1 = Math.min(cv.height - 1, y1 + pad);
  const out = document.createElement('canvas');
  out.width = x1 - x0 + 1; out.height = y1 - y0 + 1;
  out.getContext('2d')!.drawImage(cv, x0, y0, out.width, out.height, 0, 0, out.width, out.height);
  return out.toDataURL('image/png');
}

/** Ảnh hình súng, null nếu chưa tải mô hình (gọi lại sau) hoặc máy không có WebGL. */
export function weaponIconUrl(id: WeaponId): string | null {
  if (cache.has(id)) return cache.get(id)!;
  const obj = weaponModel(id);
  if (!obj) return null;                       // chưa tải xong: không lưu, lần sau thử lại
  if (!setup()) { cache.set(id, null); return null; }
  // Súng đôi: khẩu tay trái (LeftGun) nằm ngay cạnh khẩu chính nên nhìn ngang bị che khuất hẳn.
  // Dời nó ra sau và xuống dưới một chút, tô tối hơn: icon thấy rõ 2 khẩu chồng lên nhau.
  const left = obj.getObjectByName('LeftGun');
  if (left) left.position.set(left.position.x, left.position.y - 0.05, left.position.z - 0.09);
  obj.traverse((o) => {
    if (!(o as THREE.Mesh).isMesh) return;
    let back = false;
    for (let p: THREE.Object3D | null = o; p && p !== obj; p = p.parent) if (p === left) back = true;
    (o as THREE.Mesh).material = back ? backMaterial! : material!;
  });
  scene!.add(obj);
  obj.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(obj, true);
  const c = box.getCenter(new THREE.Vector3()), s = box.getSize(new THREE.Vector3());
  // Nhìn từ phía -X sang: trục +Z (nòng) nằm ngang hướng sang phải
  const half = Math.max(s.z / 2, (s.y / 2) * (W / H)) * 1.06 || 0.5;
  const cam = camera!;
  cam.left = -half; cam.right = half; cam.top = half * (H / W); cam.bottom = -half * (H / W);
  cam.position.set(c.x - 10, c.y, c.z);
  cam.up.set(0, 1, 0);
  cam.lookAt(c);
  cam.updateProjectionMatrix();
  renderer!.render(scene!, cam);
  const url = trimmed(renderer!.domElement);
  scene!.remove(obj);
  cache.set(id, url);
  clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => {
    material?.dispose(); backMaterial?.dispose(); renderer?.dispose(); renderer?.forceContextLoss();
    renderer = null; scene = null; camera = null; material = null; backMaterial = null;
  }, 2000);
  return url;
}

/**
 * Vẽ sẵn hình mọi súng một lần lúc màn hình chờ còn hiện (~3 ms mỗi khẩu).
 * Không vẽ sẵn thì lần đầu ai đó bị hạ bằng một khẩu, bảng hạ gục phải vẽ ngay giữa nhịp game → giật khung hình.
 */
export function warmWeaponIcons(ids: WeaponId[]) {
  for (const id of ids) weaponIconUrl(id);
}

/** Hình cho đồ không có mô hình 3D (giáp, mũ, bộ gỡ bom). */
export const GEAR_SVG: Record<string, string> = {
  vest: '<svg viewBox="0 0 60 40"><path d="M20 4 L26 4 L30 9 L34 4 L40 4 L44 12 L43 36 L17 36 L16 12 Z" fill="#c9dcf5"/><path d="M22 16 H38 M22 24 H38" stroke="#5d6b80" stroke-width="2"/></svg>',
  vestHelmet: '<svg viewBox="0 0 60 40"><path d="M8 26 Q8 10 20 10 Q32 10 32 26 Z" fill="#c9dcf5"/><path d="M6 26 H34" stroke="#c9dcf5" stroke-width="3"/><path d="M36 8 L40 8 L43 12 L46 8 L50 8 L53 14 L52 36 L34 36 L33 14 Z" fill="#c9dcf5"/></svg>',
  kit: '<svg viewBox="0 0 60 40"><path d="M14 30 L34 14 M14 14 L34 30" stroke="#c9dcf5" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="10" r="5" fill="none" stroke="#c9dcf5" stroke-width="3"/><circle cx="40" cy="34" r="5" fill="none" stroke="#c9dcf5" stroke-width="3"/></svg>',
};
