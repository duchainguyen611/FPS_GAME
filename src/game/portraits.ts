import * as THREE from 'three';
import { characterKeyOf, characterModel, type Outfit } from './assets';
import { BIND_INVERSE, BONES, creatureGeometry, creatureMesh, creaturePose, isHeroForm, stretchLegs, type Bone, type FormId } from './infection/creature';
import { HERO_LOOK, ZOMBIES, type HeroId, type ZombieId } from './infection/config';
import { GRIP } from './infection/grip';
import { ROSTER_PER_OUTFIT } from './roster';
import { keepShot, savedShot } from './weaponIcons';
import { nextTask } from '../core/nextFrame';

/**
 * Ảnh đại diện trên thanh điểm: chụp phần đầu – vai của chính mô hình .glb nhân vật (cảnh sát / khủng bố,
 * đúng bộ đồ người đó đang mặc). Chụp một lần mỗi bộ đồ rồi giữ lại dạng ảnh PNG (data URL).
 */
const W = 136, H = 160;   // gấp đôi khung 34×40 của ảnh đại diện cho màn hình nét
/** Ảnh toàn thân zombie / Hero trong bảng chọn (Đại Dịch): dọc, gấp ba khung hiển thị cho nét. */
const FULL = { w: 360, h: 552 };
/** Icon hai bàn vuốt của quái vật: nằm ngang, gấp đôi khung hiển thị. */
const HAND = { w: 420, h: 200 };
/** Icon vũ khí Chiến Giáp: hiển thị bằng cỡ bàn vuốt, chụp lớn hơn cho nét mảnh khỏi răng cưa. */
const ARMS = { w: 630, h: 300 };
/**
 * Hình Đại Dịch (chân dung, toàn thân, bàn vuốt) là ảnh chụp sẵn trong assets/ui/infection/forms: khỏi dựng lại mỗi lần mở
 * game. Đổi mô hình thì chụp lại bằng `node scripts/creature-portraits.mjs` (gọi các hàm shoot… dưới đây).
 */
const FORM_ART = '../assets/ui/infection/forms/';
/** Chân dung một chủng / Hero: huy hiệu dưới màn hình, thanh điểm. */
export const creaturePortraitUrl = (form: FormId): string => `${FORM_ART}${form}.webp`;
/** Toàn thân cho bảng chọn. */
export const creatureFigureUrl = (form: FormId): string => `${FORM_ART}${form}_full.webp`;
/** Hai bàn vuốt: icon vũ khí ở góc phải dưới. */
export const creatureHandUrl = (form: ZombieId): string => `${FORM_ART}${form}_hand.webp`;
/** Vũ khí Chiến Giáp: icon ở góc phải dưới. */
export const heroWeaponUrl = (form: HeroId): string => `${FORM_ART}${form}_weapon.webp`;
const cache = new Map<string, string | null>();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;
let disposeTimer = 0;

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
  scene.add(new THREE.HemisphereLight(0xffffff, 0x555048, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 2.2);
  key.position.set(0.6, 1, 1.2);
  scene.add(key);
  camera = new THREE.PerspectiveCamera(30, W / H, 0.05, 40);
  return true;
}

/** Ảnh đại diện của bộ đồ `variant` (cùng cách chọn với nhân vật 3D), null nếu chưa có mô hình / WebGL. */
export function portraitUrl(outfit: Outfit, variant: number): string | null {
  const id = characterKeyOf(outfit, variant);
  if (!id) return null;
  if (cache.has(id)) return cache.get(id)!;
  const saved = savedShot(`nguoi:${id}`);
  if (saved) { cache.set(id, saved); return saved; }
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
  keepShot(`nguoi:${id}`, url, renderer!.getContext());
  releaseLater();
  return url;
}

/**
 * Chụp ảnh đại diện của một chủng zombie / Hero (script creature-portraits.mjs). `full`: toàn thân đúng vóc dáng của chủng
 * (bảng chọn zombie / Hero), không thì chỉ phần đầu.
 */
export function shootCreature(form: FormId, full = false): string | null {
  const look = !full ? undefined : isHeroForm(form) ? HERO_LOOK[form] : ZOMBIES[form].look;
  const m = characterModel('police', 0);
  if (!m) return null;
  if (!setup()) return null;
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
  stretchLegs(form, (b) => body.getObjectByName(b));
  body.updateMatrixWorld(true);
  const at = body.getObjectByName('Head')!.getWorldPosition(new THREE.Vector3());
  // Đầu zombie chúi tới và có sừng / gai: khung quanh xương đầu, rộng hơn chân dung người một chút
  const span = isHeroForm(form) ? 0.66 : 0.72, cy = at.y + 0.03, dist = span / 2 / Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2));
  camera!.position.set(at.x + dist * 0.2, cy + 0.04, at.z + dist + 0.1);
  camera!.lookAt(at.x, cy, at.z);
  if (look) {
    // Vừa khít cả người (kể cả sừng, gai, vuốt) trong khung dọc; cánh Quái Trùm được tràn ra ngoài cho thân đủ lớn
    const box = new THREE.Box3().setFromObject(mesh, true), c = box.getCenter(new THREE.Vector3()), z = box.getSize(new THREE.Vector3()), tan = Math.tan(THREE.MathUtils.degToRad(camera!.fov / 2));
    renderer!.setSize(FULL.w, FULL.h, false);
    camera!.aspect = FULL.w / FULL.h; camera!.updateProjectionMatrix();
    camera!.position.set(c.x, c.y + 0.15, c.z + z.z / 2 + (Math.max(z.y, (z.x * (form === 'boss' ? 0.66 : 0.94)) / camera!.aspect) * 0.53) / tan);
    camera!.lookAt(c);
  }
  renderer!.render(scene!, camera!);
  const url = renderer!.domElement.toDataURL('image/png');
  if (look) { renderer!.setSize(W, H, false); camera!.aspect = W / H; camera!.updateProjectionMatrix(); }
  scene!.remove(body);
  body.scale.set(1, 1, 1);
  stretchLegs(null, (b) => body.getObjectByName(b));
  mesh.skeleton.dispose();
  releaseLater();
  return url;
}

/** Một bản chép của khối trong icon nét phát sáng: chỗ đứng, độ rõ (1 = rõ hẳn), góc nghiêng (rad). */
type Copy = readonly [x: number, y: number, z: number, k: number, tilt?: number];
/**
 * Icon vũ khí ở góc phải dưới (Đại Dịch), theo kiểu Đột Kích (ảnh người dùng gửi 2026-12-25): khối nằm ngang, nền tối và nét
 * phát sáng một màu. `out`: các tam giác trong mặt phẳng ảnh (x ngang, y dọc). `pen`: nét dày gấp mấy lần (vật dài thì thu nhỏ nhiều hơn). Dùng chung cho bàn vuốt quái vật và vũ khí Chiến Giáp.
 */
function shootGlow(out: number[], color: number, copies: readonly Copy[], pen = 1, frame = HAND): string {
  const root = new THREE.Group(), glow = new THREE.Color(color), white = new THREE.Color(0xffffff), trash: { dispose(): void }[] = [];
  const body = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(out, 3)), edges = new THREE.EdgesGeometry(body, 32);
  trash.push(body, edges);
  const mat = <M extends THREE.Material>(m: M) => { trash.push(m); return m; };
  for (const [x, y, z, k, tilt = 0] of copies) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.z = tilt;
    const rim = mat(new THREE.MeshBasicMaterial({ color: glow.clone().lerp(white, 0.45).multiplyScalar(k), side: THREE.DoubleSide }));
    for (let i = 0; i < 8; i++) { const o = new THREE.Mesh(body, rim), t = (i * Math.PI) / 4; o.position.set(Math.cos(t) * 0.0032 * pen, Math.sin(t) * 0.0032 * pen, -0.15); g.add(o); }
    g.add(new THREE.Mesh(body, mat(new THREE.MeshBasicMaterial({ color: glow.clone().multiplyScalar(0.13 * k), side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }))));
    const line = mat(new THREE.LineBasicMaterial({ color: glow.clone().lerp(white, 0.15).multiplyScalar(0.8 * k) }));
    for (const d of [0, 0.0009 * pen]) { const o = new THREE.LineSegments(edges, line); o.position.set(d, d, 0.001); g.add(o); }
    root.add(g);
  }
  const url = shootFlat(root, frame.w, frame.h);
  for (const t of trash) t.dispose();
  return url;
}

/** Chụp thẳng góc từ phía trước (z+), vừa khít `root` trong khung w × h. */
function shootFlat(root: THREE.Object3D, w: number, h: number): string {
  scene!.add(root);
  root.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(root, true), c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3()), hy = Math.max(size.y, (size.x * h) / w) * 0.53, hx = (hy * w) / h;
  const cam = new THREE.OrthographicCamera(-hx, hx, hy, -hy, 0.01, 5);
  cam.position.set(c.x, c.y, 2);
  renderer!.setSize(w, h, false);
  renderer!.render(scene!, cam);
  const url = renderer!.domElement.toDataURL('image/png');
  renderer!.setSize(W, H, false);
  scene!.remove(root);
  releaseLater();
  return url;
}

/** Hai bàn vuốt của một chủng nằm ngang, chồng lệch nhau; dựng từ đúng khối tay góc nhìn thứ nhất. */
export function shootCreatureHand(form: ZombieId): string | null {
  if (!setup()) return null;
  const src = creatureGeometry(form, 'fp'), flat = src.index ? src.toNonIndexed() : src, pos = flat.getAttribute('position'), skin = flat.getAttribute('skinIndex');
  const lower = new THREE.Object3D(), hand = new THREE.Object3D(), v = new THREE.Vector3();
  lower.add(hand);
  lower.rotation.set(0.35, 0, -Math.PI / 2 + 0.08, 'ZYX');
  hand.position.y = -0.235; hand.rotation.set(-0.5, 0, 0.06); hand.scale.setScalar(1.3);
  lower.updateMatrixWorld(true);
  const li = BONES.indexOf('LowerArm_R'), hi = BONES.indexOf('Hand_R'), out: number[] = [];
  // Lấy hoặc bỏ cả tam giác: ở lưới bo mịn, ba đỉnh của một mặt có thể bám ba xương khác nhau
  for (let t = 0; t + 2 < pos.count; t += 3) {
    let own = 0;
    for (let i = t; i < t + 3; i++) if (skin.getX(i) === li || skin.getX(i) === hi) own++;
    if (own < 2) continue;
    for (let i = t; i < t + 3; i++) {
      const bone = skin.getX(i) === hi ? hi : li;
      v.fromBufferAttribute(pos, i).applyMatrix4(BIND_INVERSE[bone]).applyMatrix4((bone === hi ? hand : lower).matrixWorld);   // tư thế tạc → hệ xương → dáng nằm ngang
      out.push(v.x, v.y, v.z);
    }
  }
  if (flat !== src) flat.dispose();
  // Tay sau chếch lên và mờ hơn, tay trước rõ
  return shootGlow(out, ZOMBIES[form].look.glow, [[0.03, 0.062, -0.4, 0.62], [0, -0.05, 0, 1]]);
}

/**
 * Riêng vũ khí tay phải của Chiến Giáp, tách khỏi bàn tay đang nắm: mô hình ghép từ nhiều khối rời, khối nào nằm trước nắm tay,
 * sau nắm tay hoặc xuyên đúng trục cán là vũ khí. Trả về các tam giác nằm ngang: mũi sang trái, lưỡi rìu / sống đao quay xuống.
 */
function heroWeapon(form: HeroId): number[] {
  const src = creatureGeometry(form, 'fp'), flat = src.index ? src.toNonIndexed() : src.clone(), pos = flat.getAttribute('position'), skin = flat.getAttribute('skinIndex'), hi = BONES.indexOf('Hand_R');
  // Gộp đỉnh trùng chỗ rồi nối theo tam giác: mỗi nhóm là một khối rời
  const at = new Map<string, number>(), up: number[] = [], root = (i: number): number => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  const id = Array.from({ length: pos.count }, (_, i) => { const k = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((x) => Math.round(x * 1e4)).join(); let n = at.get(k); if (n === undefined) { at.set(k, n = up.length); up.push(n); } return n; });
  for (let i = 0; i < id.length; i += 3) { up[root(id[i])] = root(id[i + 1]); up[root(id[i + 1])] = root(id[i + 2]); }
  const boxes = new Map<number, THREE.Box3>(), v = new THREE.Vector3(), c = new THREE.Vector3(), toHand = BIND_INVERSE[hi];
  for (let i = 0; i < pos.count; i++) if (skin.getX(i) === hi) { const r = root(id[i]); if (!boxes.has(r)) boxes.set(r, new THREE.Box3()); boxes.get(r)!.expandByPoint(v.fromBufferAttribute(pos, i).applyMatrix4(toHand)); }
  const weapon = new Set([...boxes].filter(([, b]) => { b.getCenter(c); return c.z > 0.1 || c.z < -0.075 || Math.hypot(c.x, c.y + GRIP.palm) < 0.006; }).map(([r]) => r));
  const keep: number[] = [];
  for (let i = 0; i < pos.count; i++) if (skin.getX(i) === hi && weapon.has(root(id[i]))) keep.push(i);
  // Hệ xương: z+ là mũi, y− là phía lưỡi. Nhìn dọc trục x nên bản lưỡi hiện đủ rộng
  const turn = new THREE.Matrix4().makeRotationY(-Math.PI / 2).multiply(toHand), out = keep.flatMap((i) => v.fromBufferAttribute(pos, i).applyMatrix4(turn).toArray());
  flat.dispose();
  return out;
}
/** Đại kiếm một thanh, song kiếm / song rìu hai chiếc chồng lệch: chiếc sau mờ hơn (như hai bàn vuốt). */
const WEAPON_COPIES: Record<HeroId, readonly Copy[]> = {
  guardian: [[0, 0, 0, 1, 0.3]], blade: [[0.05, 0.13, -0.4, 0.62, 0.1], [0, -0.05, 0, 1, 0.1]], thunder: [[0.3, 0.12, -0.4, 0.62, 0.1], [0, -0.05, 0, 1, 0.1]],
};
/** Icon vũ khí của Chiến Giáp ở góc phải dưới, cùng kiểu nét phát sáng với bàn vuốt quái vật. */
export function shootHeroWeapon(form: HeroId): string | null {
  if (!setup()) return null;
  return shootGlow(heroWeapon(form), HERO_LOOK[form].glow, WEAPON_COPIES[form], 3, ARMS);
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
    await nextTask();
  }
}
