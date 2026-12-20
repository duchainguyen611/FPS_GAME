import * as THREE from 'three';
import { characterFileOf, characterModel, type Outfit } from './assets';

/**
 * Ảnh đại diện trên thanh điểm: chụp phần đầu – vai của chính mô hình .glb nhân vật (cảnh sát / khủng bố,
 * đúng bộ đồ người đó đang mặc). Chụp một lần mỗi bộ đồ rồi giữ lại dạng ảnh PNG (data URL).
 */
const W = 68, H = 80;   // gấp đôi khung 34×40 của ảnh đại diện cho màn hình nét
const cache = new Map<string, string | null>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555048, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(0.6, 1, 1.2);
  scene.add(key);
  camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 10);
  return true;
}

/** Ảnh đại diện của bộ đồ `variant` (cùng cách chọn với nhân vật 3D), null nếu chưa có mô hình / WebGL. */
export function portraitUrl(outfit: Outfit, variant: number, deathmatch?: boolean): string | null {
  const id = characterFileOf(outfit, variant, deathmatch);
  if (!id) return null;
  if (cache.has(id)) return cache.get(id)!;
  const m = characterModel(outfit, variant, deathmatch);
  if (!m) return null;
  if (!setup()) { cache.set(id, null); return null; }
  const body = m.scene;
  scene!.add(body);
  // Tư thế đứng cầm súng lục (khung đầu tiên) cho dáng vai tự nhiên
  const idle = THREE.AnimationClip.findByName(m.animations, 'Idle_Pistol');
  if (idle) { const mx = new THREE.AnimationMixer(body); mx.clipAction(idle).play(); mx.update(0); }
  body.updateMatrixWorld(true);
  const head = body.getObjectByName('Head');
  const at = head ? head.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3(0, 1.6, 0);
  // Khung từ đỉnh đầu (kể cả mũ) xuống ngang ngực: cao ~0,62 m, mép trên chừa 3 cm
  const top = new THREE.Box3().setFromObject(body, true).max.y;
  const span = 0.62, cy = top + 0.03 - span / 2;
  const dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2));
  // Mô hình nhìn về +Z: đặt máy ảnh phía trước, hơi chếch sang phải
  camera!.position.set(at.x + dist * 0.17, cy + 0.02, at.z + dist);
  camera!.lookAt(at.x, cy, at.z);
  renderer!.render(scene!, camera!);
  const url = renderer!.domElement.toDataURL('image/png');
  scene!.remove(body);
  cache.set(id, url);
  // Chụp xong cả loạt thì giải phóng WebGL (trình duyệt giới hạn số context)
  clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => { renderer?.dispose(); renderer?.forceContextLoss(); renderer = null; scene = null; camera = null; }, 2000);
  return url;
}

/** Chuẩn bị cả trang phục Tử chiến và các chế độ 5v5 trước khi hiện menu. */
export async function warmPortraits() {
  for (const outfit of ['police', 'thief'] as const) {
    const files = new Set<string>();
    for (let variant = 0; ; variant++) {
      const file = characterFileOf(outfit, variant, true);
      if (!file || files.has(file)) break;
      files.add(file);
      portraitUrl(outfit, variant, true);
      await new Promise<void>((resolve) => setTimeout(resolve, 0));
    }
  }
}
