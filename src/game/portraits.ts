import * as THREE from 'three';
import { characterKeyOf, characterModel, type Outfit } from './assets';
import { BONES, creatureMesh, creaturePose, isHeroForm, type Bone, type FormId } from './infection/creature';
import { HERO_LOOK, ZOMBIES } from './infection/config';
import { ROSTER_PER_OUTFIT } from './roster';

/**
 * Ảnh đại diện trên thanh điểm: chụp phần đầu – vai của chính mô hình .glb nhân vật (cảnh sát / khủng bố,
 * đúng bộ đồ người đó đang mặc). Chụp một lần mỗi bộ đồ rồi giữ lại dạng ảnh PNG (data URL).
 */
const W = 136, H = 160;   // gấp đôi khung 34×40 của ảnh đại diện cho màn hình nét
/** Ảnh toàn thân zombie / Hero trong bảng chọn (Đại Dịch): dọc, gấp đôi khung hiển thị. */
const FULL = { w: 240, h: 368 };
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
export function portraitUrl(outfit: Outfit, variant: number): string | null {
  const id = characterKeyOf(outfit, variant);
  if (!id) return null;
  if (cache.has(id)) return cache.get(id)!;
  const m = characterModel(outfit, variant);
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
  releaseLater();
  return url;
}

/**
 * Ảnh đại diện của một chủng zombie / Hero (Đại Dịch), để đổi huy hiệu dưới màn hình khi người chơi biến đổi.
 * `look`: có thì chụp toàn thân đúng vóc dáng của chủng (bảng chọn zombie / Hero), không thì chỉ phần đầu.
 * Dựng cùng khối hình với nhân vật trong trận. Gọi sẵn lúc dựng trận (game.ts prewarmCreatures) để không khựng giữa vòng.
 */
export function creaturePortraitUrl(form: FormId, look?: { scale: readonly number[]; arm: number }): string | null {
  const id = `form:${form}${look ? ':full' : ''}`;
  if (cache.has(id)) return cache.get(id)!;
  const m = characterModel('police', 0);
  if (!m) return null;
  if (!setup()) { cache.set(id, null); return null; }
  const body = m.scene;
  body.traverse((o) => { if ((o as THREE.Mesh).isMesh) o.visible = false; });
  const idle = THREE.AnimationClip.findByName(m.animations, 'Idle_Pistol');
  if (idle) { const mx = new THREE.AnimationMixer(body); mx.clipAction(idle).play(); mx.update(0); }
  const pose = creaturePose({ form, time: 0, step: 0, run: 0, air: false, pitch: 0, swing: null, cast: 0, guard: false, seed: 1 });
  for (const b of BONES) { const r = pose[b as Bone]; if (r) body.getObjectByName(b)?.rotation.set(r[0], r[1], r[2]); }
  const mesh = creatureMesh(form, (b) => body.getObjectByName(b)!);
  body.add(mesh);
  scene!.add(body);
  if (look) {
    body.scale.set(look.scale[0], look.scale[1], look.scale[2]);
    for (const n of ['UpperArm_L', 'UpperArm_R']) body.getObjectByName(n)?.scale.setScalar(look.arm);
    body.rotation.y = 0.35;
  }
  body.updateMatrixWorld(true);
  const at = body.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
  // Đầu zombie chúi tới và có sừng / gai: khung quanh xương đầu, rộng hơn chân dung người một chút
  const span = isHeroForm(form) ? 0.66 : 0.72, cy = at.y + 0.03, dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2));
  camera!.position.set(at.x + dist * 0.2, cy + 0.04, at.z + dist + 0.1);
  camera!.lookAt(at.x, cy, at.z);
  if (look) {
    // Vừa khít cả người (kể cả sừng, gai, vuốt) trong khung dọc
    const box = new THREE.Box3().setFromObject(mesh, true), c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), tan = Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2));
    renderer!.setSize(FULL.w, FULL.h, false);
    camera!.aspect = FULL.w / FULL.h; camera!.updateProjectionMatrix();
    camera!.position.set(c.x, c.y + 0.15, c.z + z.z / 2 + (Math.max(z.y, z.x / camera!.aspect) * 0.53) / tan);
    camera!.lookAt(c);
  }
  renderer!.render(scene!, camera!);
  const url = renderer!.domElement.toDataURL('image/png');
  if (look) { renderer!.setSize(W, H, false); camera!.aspect = W / H; camera!.updateProjectionMatrix(); }
  scene!.remove(body);
  body.scale.set(1, 1, 1);
  mesh.skeleton.dispose();
  cache.set(id, url);
  releaseLater();
  return url;
}

function releaseLater() {
  // Chụp xong cả loạt thì giải phóng WebGL (trình duyệt giới hạn số context)
  clearTimeout(disposeTimer);
  disposeTimer = window.setTimeout(() => { renderer?.dispose(); renderer?.forceContextLoss(); renderer = null; scene = null; camera = null; }, 2000);
}

/** Chụp sẵn chân dung cả 16 nhân vật trước khi hiện menu. */
export async function warmPortraits() {
  for (const outfit of ['police', 'thief'] as const) for (let variant = 0; variant < ROSTER_PER_OUTFIT; variant++) {
    portraitUrl(outfit, variant);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  }
}

/** Ảnh toàn thân của một chủng zombie / Hero cho bảng chọn, đúng vóc dáng trong trận. Dựng sẵn lúc vào trận. */
export const creatureFigureUrl = (form: FormId): string | null => creaturePortraitUrl(form, isHeroForm(form) ? HERO_LOOK[form] : ZOMBIES[form].look);
