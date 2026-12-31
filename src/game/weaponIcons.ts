import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { BOX_WAIT, localBox } from '../core/localDb';
import { weaponModel } from './assets';
import type { WeaponId } from './weapons';

/**
 * Hình súng trên menu mua đồ: chụp ngang chính mô hình .glb của súng (nòng quay sang phải),
 * tô một màu sáng như hình bóng. Chụp một lần mỗi súng rồi giữ lại dạng ảnh PNG (data URL).
 */
const W = 360, H = 144;   // to gấp rưỡi chỗ hiện lớn nhất (khung thông tin bảng mua) cho khỏi mờ
const cache = new Map<WeaponId, string | null>();

// ───────── Ảnh đã chụp giữ lại trên máy (chân dung + súng) ─────────
// Bản đã cài qua launcher (/app/): ảnh chụp ở lần mở đầu tiên được cất vào IndexedDB, các lần sau lấy ra dùng ngay.
// Khóa gồm mã bản dựng (đổi khi bất kỳ file nào của game đổi) và các cờ đổi mô hình → cập nhật game là tự chụp lại.
// Trang web và bản chạy thử (dev) không dùng kho này: luôn chụp mới.
const shotBox = localBox<{ key: string; urls: [string, string][] }>('diem-nong-anh', 'anh');
const MODEL_FLAGS = ['diem-nong-gun-v2', 'diem-nong-bomb-v2', 'diem-nong-vai-tron'];
const shots = { key: '', saved: new Map<string, string>(), fresh: false };

/** Mã bản dựng đang chơi, '' nếu không phải bản đã cài. */
async function installedBuild(): Promise<string> {
  try {
    if (!location.pathname.includes('/app/g/')) return '';
    const m = await (await (await caches.open('diem-nong-meta')).match(new URL('../../current', location.href)))?.json();   // launcher ghi ở /app/current
    return typeof m?.build === 'string' ? m.build : '';
  } catch { return ''; }
}

/** Gọi trước khi chụp sẵn ảnh: lấy ảnh đã cất của đúng bản này. Lỗi hoặc quá 1,5 giây thì thôi, chụp như thường. */
export async function openShots(): Promise<void> {
  const read = (async () => {
    const build = await installedBuild();
    if (!build) return;
    const key = [build, ...MODEL_FLAGS.map((f) => localStorage.getItem(f) ?? '')].join('|');
    const rec = await shotBox.get();
    shots.key = key;
    if (rec?.key === key) shots.saved = new Map(rec.urls);
  })().catch(() => { /* không có kho: chụp như thường */ });
  await Promise.race([read, new Promise((r) => setTimeout(r, BOX_WAIT))]);
}

/** Ảnh đã cất, undefined nếu chưa có. */
export const savedShot = (id: string): string | undefined => shots.saved.get(id);

/** Ghi nhớ ảnh vừa chụp để cất (bỏ qua nếu card vừa mất ngữ cảnh: ảnh có thể trắng). */
export function keepShot(id: string, url: string, gl: { isContextLost(): boolean }) {
  if (gl.isContextLost()) return;
  shots.saved.set(id, url);
  shots.fresh = true;
}

/** Gọi sau khi chụp sẵn xong: có ảnh mới thì cất lại cả bộ. */
export async function closeShots(): Promise<void> {
  const { key, fresh, saved } = shots;
  shots.fresh = false;
  if (key && fresh) await shotBox.put({ key, urls: [...saved] }).catch(() => { /* hết chỗ: lần sau chụp lại */ });
}
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.OrthographicCamera | null = null;
let material: THREE.MeshLambertMaterial | null = null;
let backMaterial: THREE.MeshLambertMaterial | null = null;   // khẩu phía sau của súng đôi: tối hơn cho tách hình
let disposeTimer = 0;
let lights: THREE.Light[] = [];
let colorLights: THREE.Light[] = [];
/** Độ mạnh ánh phản chiếu môi trường khi chụp ảnh súng có màu. */
const COLOR_ENV = 0.9;

function setup() {
  if (renderer) return true;
  try {
    renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
  } catch { return false; }
  renderer.setSize(W, H, false);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  scene = new THREE.Scene();
  const key = new THREE.DirectionalLight(0xffffff, 1.3);
  key.position.set(-1, 1.2, 0.3);
  lights = [new THREE.AmbientLight(0xffffff, 1.9), key];
  // Ảnh có màu: đèn dịu hơn, phần còn lại do ánh phản chiếu phòng sáng (COLOR_ENV)
  const ckey = new THREE.DirectionalLight(0xffffff, 1.6);
  ckey.position.set(-1, 1.4, 0.5);
  colorLights = [new THREE.HemisphereLight(0xffffff, 0x8a8478, 1.1), ckey];
  scene.add(...lights, ...colorLights);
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

const colorCache = new Map<WeaponId, string | null>();
let envTex: THREE.Texture | null = null;

/** Ảnh hình súng một màu (bảng hạ gục, HUD), null nếu chưa tải mô hình (gọi lại sau) hoặc máy không có WebGL. */
export function weaponIconUrl(id: WeaponId): string | null { return snap(id, false); }

/**
 * Ảnh súng đúng màu súng cầm tay (menu mua đồ): chụp chính mô hình đã sơn và có hoa văn (gunPaint.ts),
 * giữ vật liệu gốc, thêm ánh phản chiếu phòng sáng để kim loại không tối đen như khi thiếu môi trường.
 */
export function colorIconUrl(id: WeaponId): string | null { return snap(id, true); }

/** Ánh phản chiếu phòng sáng cho ảnh có màu (dựng một lần). */
function light() {
  if (envTex) return;
  const pm = new THREE.PMREMGenerator(renderer!);
  envTex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
}
/** Đèn của ảnh có màu / ảnh một màu. */
function setLights(colored: boolean) {
  scene!.environment = colored ? envTex : null;
  scene!.environmentIntensity = colored ? COLOR_ENV : 1;
  for (const l of lights) l.visible = !colored;
  for (const l of colorLights) l.visible = colored;
}

function snap(id: WeaponId, colored: boolean): string | null {
  const store = colored ? colorCache : cache;
  if (store.has(id)) return store.get(id)!;
  const shotId = `${colored ? 'mau' : 'sung'}:${id}`, saved = savedShot(shotId);
  if (saved) { store.set(id, saved); return saved; }
  const obj = weaponModel(id);
  if (!obj) return null;                       // chưa tải xong: không lưu, lần sau thử lại
  if (!setup()) { store.set(id, null); return null; }
  if (colored) light();
  // Súng đôi: khẩu tay trái (LeftGun) nằm ngay cạnh khẩu chính nên nhìn ngang bị che khuất hẳn.
  // Dời nó ra sau và xuống dưới một chút, tô tối hơn: icon thấy rõ 2 khẩu chồng lên nhau.
  const left = obj.getObjectByName('LeftGun');
  if (left) left.position.set(left.position.x, left.position.y - 0.05, left.position.z - 0.09);
  if (!colored) obj.traverse((o) => {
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
  setLights(colored);
  renderer!.render(scene!, cam);
  const url = trimmed(renderer!.domElement);
  scene!.remove(obj);
  store.set(id, url);
  keepShot(shotId, url, renderer!.getContext());
  clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => {
    material?.dispose(); backMaterial?.dispose(); envTex?.dispose(); renderer?.dispose(); renderer?.forceContextLoss();
    renderer = null; scene = null; camera = null; material = null; backMaterial = null; envTex = null;
  }, 2000);
  return url;
}

/**
 * Vẽ sẵn hình mọi súng một lần lúc màn hình chờ còn hiện (~3 ms mỗi khẩu). Mỗi khẩu có hoa văn riêng là một shader riêng: giao cả
 * loạt cho card dịch song song trước, vẽ sau, không thì trình duyệt chờ từng cái một (đo 2026-12-31: 4,2 giây).
 * Không vẽ sẵn thì lần đầu ai đó bị hạ bằng một khẩu, bảng hạ gục phải vẽ ngay giữa nhịp game → giật khung hình.
 */
export async function warmWeaponIcons(ids: WeaponId[], colored: WeaponId[] = []) {
  const fresh = colored.filter((id) => !colorCache.has(id) && !savedShot(`mau:${id}`));
  if (fresh.length && setup()) {
    light();
    const all = new THREE.Group();
    for (const id of fresh) { const m = weaponModel(id); if (m) all.add(m); }
    setLights(true);
    scene!.add(all);
    await renderer!.compileAsync(scene!, camera!).catch(() => { /* card không báo được: vẽ thẳng, chậm hơn chút */ });
    scene!.remove(all);
  }
  for (const id of ids) weaponIconUrl(id);
  for (const id of colored) colorIconUrl(id);   // ảnh có màu cho menu mua (biên dịch shader hoa văn trước khi vào trận)
}

/** Hình vẽ tay cho giáp, mũ, bộ gỡ bom và các loại lựu (đồ không có mô hình 3D hợp để chụp). */
export const GEAR_SVG: Record<string, string> = {
  vest: '<svg viewBox="0 0 60 40"><path d="M20 4 L26 4 L30 9 L34 4 L40 4 L44 12 L43 36 L17 36 L16 12 Z" fill="#c9dcf5"/><path d="M22 16 H38 M22 24 H38" stroke="#5d6b80" stroke-width="2"/></svg>',
  // Áo giáp y hệt `vest`, thêm cái mũ bên trái (người dùng 2026-12-30)
  vestHelmet: '<svg viewBox="0 0 60 40"><path d="M3 26 Q3 10 15 10 Q27 10 27 26 Z" fill="#c9dcf5"/><path d="M1 26 H29" stroke="#c9dcf5" stroke-width="3"/><g transform="translate(15.5 0)"><path d="M20 4 L26 4 L30 9 L34 4 L40 4 L44 12 L43 36 L17 36 L16 12 Z" fill="#c9dcf5"/><path d="M22 16 H38 M22 24 H38" stroke="#5d6b80" stroke-width="2"/></g></svg>',
  kit: '<svg viewBox="0 0 60 40"><path d="M14 30 L34 14 M14 14 L34 30" stroke="#c9dcf5" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="10" r="5" fill="none" stroke="#c9dcf5" stroke-width="3"/><circle cx="40" cy="34" r="5" fill="none" stroke="#c9dcf5" stroke-width="3"/></svg>',
  // Lựu: mỗi loại một màu thân + một ký hiệu riêng để nhìn nhỏ (thẻ đồng đội) vẫn phân biệt được
  luuNo: '<svg viewBox="0 0 40 40"><rect x="15" y="4" width="10" height="6" rx="1" fill="#9aa07a"/><path d="M25 6 L31 9 L31 20" stroke="#9aa07a" stroke-width="2.5" fill="none"/><circle cx="12" cy="7" r="3" fill="none" stroke="#9aa07a" stroke-width="2"/><ellipse cx="20" cy="24" rx="11" ry="13" fill="#7f9440"/><path d="M9 20 H31 M9 28 H31 M15 12 V36 M25 12 V36" stroke="#4d5a22" stroke-width="2"/></svg>',
  luuKhoi: '<svg viewBox="0 0 40 40"><rect x="11" y="10" width="15" height="27" rx="2" fill="#9aa1aa"/><rect x="11" y="17" width="15" height="4" fill="#5d636b"/><rect x="13" y="5" width="11" height="6" rx="1" fill="#c3c8ce"/><circle cx="29" cy="10" r="5" fill="#e3e6ea"/><circle cx="34" cy="16" r="4" fill="#d0d4d9"/><circle cx="32" cy="4" r="3.5" fill="#eef0f2"/></svg>',
  luuChop: '<svg viewBox="0 0 40 40"><rect x="11" y="10" width="15" height="27" rx="2" fill="#eef1f4"/><rect x="11" y="15" width="15" height="4" fill="#ffd23f"/><rect x="13" y="5" width="11" height="6" rx="1" fill="#b9bec4"/><path d="M21 21 L15 29 H19 L17 35 L23 27 H19 Z" fill="#ffb800"/><path d="M30 4 L32 9 M36 8 L32 11 M37 15 L32 14" stroke="#ffd23f" stroke-width="2.4" stroke-linecap="round"/></svg>',
  luuChay: '<svg viewBox="0 0 40 40"><rect x="11" y="13" width="15" height="24" rx="2" fill="#c2621f"/><rect x="11" y="19" width="15" height="4" fill="#7a3a12"/><rect x="13" y="8" width="11" height="6" rx="1" fill="#8a5a3a"/><path d="M18 9 C14 4 19 2 18.5 0 C24 3 26 6 22 9 C24 7 24 5 23 4 C27 6 27 10 23 11 Z" fill="#ff7a1a"/><path d="M19 10 C18 7 20 6 20 5 C22 7 22 9 21 10 Z" fill="#ffd23f"/><path d="M14 27 C14 24 17 23 17 21 C21 24 22 29 18 32 C16 32 14 30 14 27 Z" fill="#ffb23a"/></svg>',
  luuMoi: '<svg viewBox="0 0 40 40"><rect x="9" y="10" width="15" height="27" rx="2" fill="#d6b47a"/><rect x="9" y="16" width="15" height="4" fill="#8a6a3a"/><rect x="11" y="5" width="11" height="6" rx="1" fill="#a88b5c"/><path d="M27 17 Q30 22 27 27 M31 13 Q36 22 31 31 M35 9 Q41 22 35 35" stroke="#ffe7b0" stroke-width="2.4" fill="none" stroke-linecap="round"/></svg>',
};
