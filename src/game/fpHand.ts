import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Bàn tay 5 ngón góc nhìn thứ nhất (thay khối "găng" liền của fp/<phe>/<vũ khí>.glb).
 *
 * Hệ toạ độ = hệ xương Hand_R / Hand_L của file fp: ngón duỗi theo −Y, lòng bàn tay quay về −Z, ngón cái tay phải
 * ở phía +X (tay trái: −X). Mỗi ngón 3 khớp (gốc, giữa, đầu), ngón cái 3 khớp (bàn ngón, gốc, đầu); mỗi đốt là một
 * khối hộp gắn vào khớp của nó nên ngón gập được thật. Khối tay cũ (gắn cứng vào Hand_*) bị ẩn, cánh tay / cổ tay vẫn
 * do clip có sẵn điều khiển; ngón chỉ là một lớp tư thế đè lên sau AnimationMixer.
 */
export type Side = 'R' | 'L';

/**
 * Tư thế bàn tay (số đo cho tay phải; tay trái tự lật dấu).
 * t: ngón cái [gập về lòng, xoay đối, dạng ra, cong gốc, cong đầu].
 * f[i] (trỏ, giữa, áp út, út): [xoè, cong gốc, cong giữa, cong đầu]. Góc radian; cong dương = gập về phía lòng.
 */
export interface HandPose { t: number[]; f: number[][] }

/** Khớp đã dựng: j[ngón][khớp], ngón 0 = cái, 1 trỏ, 2 giữa, 3 áp út, 4 út. */
export interface FingerHand { side: Side; root: THREE.Group; j: THREE.Group[][] }

/**
 * Kích thước (m) theo tay người lớn thật (nam trung bình, găng mỏng): dài cổ tay → đầu ngón giữa ≈ 19 cm
 * (lòng 9 cm + ngón giữa 9,8 cm tính từ khớp gốc), ngang lòng 8,4 cm, dày lòng 2,8 cm; ngón rộng 1,6–1,95 cm.
 * Ngón cái: đốt bàn ngón (4,2 cm) nằm trong gò cái, chỉ lộ phần cuối; đốt gốc 3,1 cm, đốt đầu 2,6 cm, ngang ~1,9 cm.
 */
export const HAND = {
  palmW: 0.084, palmL: 0.09, palmT: 0.028,
  /** x gốc ngón (tay phải, từ trỏ đến út), y khớp gốc ngón, bề rộng ngón, độ dày ngón, 3 đốt mỗi ngón (khớp → khớp). */
  knuckleX: [0.0295, 0.0098, -0.0098, -0.0285],
  knuckleY: [-0.089, -0.091, -0.088, -0.081],
  fingerW: [0.019, 0.0195, 0.018, 0.016],
  fingerT: 0.017,
  seg: [[0.042, 0.025, 0.022], [0.046, 0.029, 0.023], [0.043, 0.028, 0.022], [0.034, 0.021, 0.019]],
  /** Ngón cái: khớp gốc (cổ tay – bàn ngón, trong gò cái), 3 đốt (khớp → khớp), bề ngang / dày từng đốt. */
  thumbAt: new THREE.Vector3(0.027, -0.014, -0.005),
  thumbSeg: [0.042, 0.031, 0.026], thumbW: [0.021, 0.019, 0.0172], thumbT: [0.019, 0.0165, 0.015],
  /** Phần đốt bàn ngón cái giấu trong lòng bàn tay (không vẽ). */
  thumbHidden: 0.014,
};

/** Tư thế mẫu. Duỗi tự nhiên / mở / nắm hờ / nắm chặt. */
export const POSES = {
  relaxed: { t: [0.25, 0.7, 0.55, 0.2, 0.25], f: [[0.06, 0.3, 0.35, 0.2], [0.02, 0.35, 0.4, 0.22], [-0.02, 0.42, 0.45, 0.25], [-0.07, 0.5, 0.5, 0.28]] },
  open: { t: [0.05, 0.4, 0.8, 0.05, 0.05], f: [[0.1, 0.05, 0.05, 0.03], [0.03, 0.05, 0.05, 0.03], [-0.04, 0.06, 0.06, 0.04], [-0.12, 0.08, 0.08, 0.05]] },
  /** Cầm băng đạn / vật cỡ vừa. */
  grab: { t: [0.6, 0.85, 0.3, 0.35, 0.4], f: [[0.03, 0.8, 0.9, 0.5], [0.0, 0.85, 0.95, 0.55], [-0.03, 0.9, 1.0, 0.55], [-0.07, 0.95, 1.0, 0.55]] },
  fist: { t: [0.85, 0.9, 0.2, 0.5, 0.6], f: [[0.02, 1.5, 1.6, 1.0], [0, 1.5, 1.65, 1.0], [-0.02, 1.5, 1.65, 1.0], [-0.05, 1.45, 1.6, 1.0]] },
} satisfies Record<string, HandPose>;

/** Giới hạn khớp (giải phẫu): gốc ngón, khớp giữa, khớp đầu không gập ngược, không quá ~95°. */
export const LIMIT = { c: [[-0.3, 1.65], [0, 1.85], [0, 1.4]], spread: 0.4 };

const _box = (w: number, l: number, t: number, color: THREE.Color, padColor: THREE.Color | null, padSide = -1): THREE.BufferGeometry => {
  const g = new THREE.BoxGeometry(w, l, t);
  g.translate(0, -l / 2, 0);
  const n = g.getAttribute('position').count, nor = g.getAttribute('normal');
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    // Mặt phía lòng (pháp tuyến −Z) dùng màu đệm găng nếu có
    const c = padColor && nor.getZ(i) * padSide > 0.5 ? padColor : color;
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
};

/**
 * Dựng bàn tay `side` (con của xương tay). `color` màu găng / da, `pad` màu đệm lòng (null = cùng màu).
 * Tên node: Finger_<side>_<ngón>_<khớp> để tìm lại sau khi nhân bản cảnh (cloneSkinned).
 */
export function buildHand(side: Side, material: THREE.Material, color: THREE.Color, pad: THREE.Color | null): FingerHand {
  const s = side === 'R' ? 1 : -1;
  const root = new THREE.Group();
  root.name = 'FingerHand_' + side;
  const mesh = (geo: THREE.BufferGeometry, parent: THREE.Object3D, name: string) => {
    const m = new THREE.Mesh(geo, material);
    m.name = 'fp_arms_' + name;   // tiền tố fp_arms: applySwatArms đổi găng đặc nhiệm cho cả bàn tay mới
    m.castShadow = false; m.receiveShadow = true; m.frustumCulled = false;
    parent.add(m);
    return m;
  };
  // Lòng bàn tay: khối chính hơi thu ở cổ tay, đệm lòng, gò ngón cái
  const H = HAND;
  const palm = mesh(_box(H.palmW, H.palmL, H.palmT, color, pad), root, 'palm');
  palm.position.set(0, 0, 0.002);
  const heel = mesh(_box(H.palmW * 0.82, 0.022, H.palmT * 0.9, color, pad), root, 'wrist');
  heel.position.set(0, 0.016, 0.002);
  // Gò ngón cái: khối thịt phía lòng ở góc cổ tay bên ngón cái (nối lòng bàn tay với đốt bàn ngón cái)
  const thenar = mesh(_box(0.032, 0.05, 0.012, pad ?? color, null), root, 'thenar');
  thenar.position.set(s * 0.024, -0.006, -0.016);
  const j: THREE.Group[][] = [];
  // Ngón cái
  {
    const chain: THREE.Group[] = [];
    let parent: THREE.Object3D = root;
    H.thumbSeg.forEach((len, k) => {
      const g = new THREE.Group();
      g.name = `Finger_${side}_0_${k}`;
      if (k === 0) { g.position.set(s * H.thumbAt.x, H.thumbAt.y, H.thumbAt.z); g.rotation.order = 'XZY'; }
      else g.position.set(0, -H.thumbSeg[k - 1], 0);
      // Đốt bàn ngón: bỏ đoạn đầu nằm trong lòng bàn tay; đốt gốc dài thêm 3 mm che khe khớp
      const hide = k === 0 ? H.thumbHidden : 0;
      const m = mesh(_box(H.thumbW[k], len - hide + (k === 1 ? 0.003 : 0), H.thumbT[k], color, pad), g, `thumb${k}`);
      m.position.y = -hide;
      parent.add(g);
      chain.push(g);
      parent = g;
    });
    j.push(chain);
  }
  // Bốn ngón
  for (let f = 0; f < 4; f++) {
    const chain: THREE.Group[] = [];
    let parent: THREE.Object3D = root;
    H.seg[f].forEach((len, k) => {
      const g = new THREE.Group();
      g.name = `Finger_${side}_${f + 1}_${k}`;
      if (k === 0) g.position.set(s * H.knuckleX[f], H.knuckleY[f], 0.002);
      else g.position.set(0, -H.seg[f][k - 1], 0);
      const w = H.fingerW[f] * (k === 2 ? 0.88 : k === 1 ? 0.94 : 1);
      mesh(_box(w, len + (k < 2 ? 0.003 : 0), H.fingerT * (k === 2 ? 0.9 : 1), color, pad), g, `f${f + 1}${k}`);
      parent.add(g);
      chain.push(g);
      parent = g;
    });
    j.push(chain);
  }
  return { side, root, j };
}

/** Tìm lại bàn tay (đã dựng trước khi nhân bản) trong cảnh. */
export function findHand(scene: THREE.Object3D, side: Side): FingerHand | null {
  const root = scene.getObjectByName('FingerHand_' + side) as THREE.Group | undefined;
  if (!root) return null;
  const j: THREE.Group[][] = [];
  for (let f = 0; f < 5; f++) {
    const chain: THREE.Group[] = [];
    for (let k = 0; k < 3; k++) {
      const g = root.getObjectByName(`Finger_${side}_${f}_${k}`) as THREE.Group | undefined;
      if (!g) return null;
      chain.push(g);
    }
    j.push(chain);
  }
  return { side, root, j };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Đặt tư thế cho bàn tay (có giới hạn khớp). */
export function setPose(h: FingerHand, p: HandPose) {
  const s = h.side === 'R' ? 1 : -1;
  const [flex, opp, abd, c1, c2] = p.t;
  h.j[0][0].rotation.set(flex, s * opp, s * abd, 'XZY');
  h.j[0][1].rotation.set(clamp(c1, -0.2, 1.1), 0, 0);
  h.j[0][2].rotation.set(clamp(c2, -0.3, 1.3), 0, 0);
  for (let f = 0; f < 4; f++) {
    const [sp, a, b, c] = p.f[f];
    const ch = h.j[f + 1];
    // Thứ tự ZYX: gập quanh trục của chính ngón sau khi xoè (mặt phẳng gập xoay theo độ xoè)
    ch[0].rotation.set(clamp(a, LIMIT.c[0][0], LIMIT.c[0][1]), 0, s * clamp(sp, -LIMIT.spread, LIMIT.spread), 'ZYX');
    ch[1].rotation.set(clamp(b, LIMIT.c[1][0], LIMIT.c[1][1]), 0, 0);
    ch[2].rotation.set(clamp(c, LIMIT.c[2][0], LIMIT.c[2][1]), 0, 0);
  }
}

/** Trộn hai tư thế (w = 0 → a, 1 → b), ghi vào out. */
export function mixPose(a: HandPose, b: HandPose, w: number, out: HandPose): HandPose {
  for (let i = 0; i < 5; i++) out.t[i] = a.t[i] + (b.t[i] - a.t[i]) * w;
  for (let f = 0; f < 4; f++) for (let i = 0; i < 4; i++) out.f[f][i] = a.f[f][i] + (b.f[f][i] - a.f[f][i]) * w;
  return out;
}

export const clonePose = (p: HandPose): HandPose => ({ t: [...p.t], f: p.f.map((x) => [...x]) });

/**
 * Ẩn khối tay cũ trong mesh găng (mọi đỉnh gắn vào Hand_R / Hand_L): dồn về một điểm (tam giác suy biến, không vẽ).
 * Trả về màu găng chính và màu đệm lòng đọc từ đỉnh cũ (cảnh sát: găng xám đen; khủng bố: tay trần màu da).
 */
export function hideBlockHands(mesh: THREE.SkinnedMesh): { color: THREE.Color; pad: THREE.Color | null } | null {
  const geo = mesh.geometry;
  const pos = geo.getAttribute('position'), J = geo.getAttribute('skinIndex'), W = geo.getAttribute('skinWeight');
  const col = geo.getAttribute('color');
  if (!pos || !J || !W) return null;
  const hands = new Set(mesh.skeleton.bones.map((b, i) => (/^Hand_[LR]$/.test(b.name) ? i : -1)).filter((i) => i >= 0));
  const tally = new Map<string, { n: number; c: THREE.Color; padZ: number }>();
  const inv = new THREE.Matrix4();
  let hidden = 0;
  const v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    let best = 0;
    for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, best)) best = k;
    const bi = J.getComponent(i, best);
    if (!hands.has(bi)) continue;
    if (col) {
      // Màu theo khối; đệm lòng là khối nằm phía lòng (z âm trong hệ xương tay)
      inv.copy(mesh.skeleton.boneInverses[bi]);
      v.fromBufferAttribute(pos, i).applyMatrix4(inv);
      const key = [col.getX(i), col.getY(i), col.getZ(i)].map((x) => x.toFixed(3)).join();
      const t = tally.get(key) ?? { n: 0, c: new THREE.Color(col.getX(i), col.getY(i), col.getZ(i)), padZ: 0 };
      t.n++; t.padZ += v.z;
      tally.set(key, t);
    }
    pos.setXYZ(i, 0, 0, 0);
    hidden++;
  }
  if (!hidden) return null;
  pos.needsUpdate = true;
  geo.computeBoundingSphere();
  const list = [...tally.values()].sort((a, b) => b.n - a.n);
  const color = list[0]?.c ?? new THREE.Color(0.1, 0.1, 0.1);
  // Màu thứ hai có trung bình z âm (phía lòng) → đệm lòng
  const pad = list.slice(1).find((t) => t.padZ / t.n < -0.01)?.c ?? null;
  return { color, pad };
}

/**
 * Cẳng tay thon về cổ tay: khối cẳng tay / cổ găng cũ vuông 9–9,6 cm suốt tới cổ tay (dày gấp ba bàn tay 5 ngón,
 * che mất bàn tay khi nhìn từ mắt). Thu bề ngang (x) và bề dày (z, phía lòng – mu) theo khoảng cách tới khuỷu.
 * Sửa trên hình khối đã nạp (không đụng file .glb); chạy một lần cho mỗi hình khối.
 */
export const FOREARM_TAPER = { x: 0.88, z: 0.78, len: 0.32 };
/** Cánh tay nhìn to, khoẻ như tay lính (kiểu CS2): phóng bề ngang / bề dày cánh tay trên và cẳng tay quanh trục xương. */
export const ARM_BULK = 1.14;
/** Vật liệu tay: độ nhám tối thiểu (bớt loá) và hệ số tối màu. */
export const ARM_LOOK = { roughness: 0.9, dim: 0.6 };
export function taperForearms(scene: THREE.Object3D) {
  const done = new Set<THREE.BufferGeometry>();
  const v = new THREE.Vector3(), bind = new THREE.Matrix4();
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (!m.isSkinnedMesh || !m.name.startsWith('fp_arms') || m.userData.handSkin || done.has(m.geometry)) return;
    done.add(m.geometry);
    const pos = m.geometry.getAttribute('position'), J = m.geometry.getAttribute('skinIndex'), W = m.geometry.getAttribute('skinWeight');
    if (!pos || !J || !W) return;
    const lower = new Set(m.skeleton.bones.map((b, i) => (/^LowerArm_[LR]$/.test(b.name) ? i : -1)).filter((i) => i >= 0));
    const upper = new Set(m.skeleton.bones.map((b, i) => (/^UpperArm_[LR]$/.test(b.name) ? i : -1)).filter((i) => i >= 0));
    for (let i = 0; i < pos.count; i++) {
      let best = 0;
      for (let k = 1; k < 4; k++) if (W.getComponent(i, k) > W.getComponent(i, best)) best = k;
      const bi = J.getComponent(i, best);
      if (!lower.has(bi) && !upper.has(bi)) continue;
      v.fromBufferAttribute(pos, i).applyMatrix4(m.skeleton.boneInverses[bi]);
      const t = lower.has(bi) ? Math.min(1, Math.max(0, -v.y / FOREARM_TAPER.len)) ** 1.3 : 0;
      v.x *= ARM_BULK * (1 + (FOREARM_TAPER.x - 1) * t);
      v.z *= ARM_BULK * (1 + (FOREARM_TAPER.z - 1) * t);
      v.applyMatrix4(bind.copy(m.skeleton.boneInverses[bi]).invert());
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    pos.needsUpdate = true;
    m.geometry.computeVertexNormals();
  });
}

/**
 * Thay khối tay cũ bằng bàn tay 5 ngón trong cảnh fp (gọi một lần khi tải; bản nhân bản mang theo).
 * Trả false nếu file không có mesh găng / xương tay.
 */
export function fitFingerHands(scene: THREE.Object3D): boolean {
  let gear: THREE.SkinnedMesh | null = null;
  scene.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.isSkinnedMesh && m.name.startsWith('fp_arms') && !m.userData.handSkin && (m.material as THREE.Material).name === 'gear') gear = m;
  });
  if (!gear) return false;
  const g = gear as THREE.SkinnedMesh;
  const info = hideBlockHands(g);
  if (!info) return false;
  // Tay không bị chói (da trần sát camera chiếm nửa màn hình → loá + bloom): giảm phản xạ gương, hạ nhẹ độ sáng màu
  scene.traverse((o) => {
    const sm = o as THREE.Mesh;
    if (!sm.isMesh || !sm.name.startsWith('fp_arms')) return;
    for (const mm of Array.isArray(sm.material) ? sm.material : [sm.material]) {
      const mat = mm as THREE.MeshStandardMaterial;
      if (!mat.isMeshStandardMaterial || mat.userData.armTamed) continue;
      mat.roughness = Math.max(mat.roughness, ARM_LOOK.roughness);
      mat.metalness = Math.min(mat.metalness, 0.05);
      mat.color.multiplyScalar(ARM_LOOK.dim);
      mat.userData.armTamed = true;
    }
  });
  taperForearms(scene);
  for (const side of ['R', 'L'] as Side[]) {
    const bone = scene.getObjectByName('Hand_' + side);
    if (!bone) continue;
    const h = buildHand(side, g.material as THREE.Material, info.color, info.pad);
    bone.add(h.root);
    setPose(h, POSES.relaxed);
    skinHand(h);
  }
  return true;
}

/**
 * Vẽ cả bàn tay trong MỘT lần vẽ: gộp 17 khối (lòng, gò cái, các đốt) thành một SkinnedMesh, mỗi khối là một "xương"
 * chính là mesh khối đó (đi theo khớp ngón như cũ) → hình y hệt. Khối gốc giữ lại (ẩn) cho phần giải chạm / đẩy tay
 * (fpHandRig đọc hình khối và matrixWorld của chúng). Đo 2026-12-23: mỗi khung 2 tay × 17 khối × 2 lượt vẽ ≈ 70 draw call.
 */
function skinHand(h: FingerHand) {
  h.root.updateMatrixWorld(true);
  const parts: THREE.Mesh[] = [];
  h.root.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !(m as THREE.SkinnedMesh).isSkinnedMesh) parts.push(m); });
  if (!parts.length) return;
  const rootInv = new THREE.Matrix4().copy(h.root.matrixWorld).invert(), m4 = new THREE.Matrix4();
  const geos = parts.map((m, i) => {
    const g = m.geometry.clone().applyMatrix4(m4.multiplyMatrices(rootInv, m.matrixWorld));
    const n = g.getAttribute('position').count;
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(new Uint16Array(n * 4).map((_, k) => (k % 4 === 0 ? i : 0)), 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(new Float32Array(n * 4).map((_, k) => (k % 4 === 0 ? 1 : 0)), 4));
    return g;
  });
  const geo = mergeGeometries(geos);
  if (!geo) return;
  const skin = new THREE.SkinnedMesh(geo, parts[0].material);
  skin.name = 'fp_arms_hand_' + h.side;   // tiền tố fp_arms: applySwatArms đổi găng như các khối cũ
  skin.userData.handSkin = true;
  skin.castShadow = false; skin.receiveShadow = true; skin.frustumCulled = false;
  h.root.add(skin);
  skin.updateMatrixWorld(true);
  // Xương i = khối i; nghịch đảo lúc gắn = nghịch đảo matrixWorld khối lúc gắn (đỉnh đã ở hệ gốc tay = hệ của skin)
  skin.bind(new THREE.Skeleton(parts as unknown as THREE.Bone[], parts.map((m) => new THREE.Matrix4().copy(m.matrixWorld).invert())), skin.matrixWorld.clone());
  for (const m of parts) m.visible = false;
}
