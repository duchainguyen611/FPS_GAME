import * as THREE from 'three';
import { registerReloadStyle, type ReloadSample } from './fpReloadApi';

/**
 * Nạp đạn thủ tục cho súng trường (AK, Galil, M4A4, M4A1-S, FAMAS, AUG, SG 553) theo nguyên tắc viewmodel CS2
 * (tham khảo: production/qa/evidence/fp-reload/rifle/tham-khao.md). Không dùng tài nguyên CS2.
 *
 * Hệ súng (GLB): +Z về phía nòng, +Y lên, +X sang TRÁI người cầm (−X là bên phải, phía cửa hất vỏ / tay khoá AK).
 * Mọi mốc là phần của thời lượng nạp `dur` của luật — style không đổi thời gian nạp.
 * Nội suy giữa các khoá bằng smootherstep (vận tốc 0 ở khoá) → vị trí và vận tốc liên tục, không giật giữa khung 60 Hz.
 * Quán tính: khoá "vượt" (overshoot) ngắn sau cú lắp băng / thả khoá.
 */

type Key = readonly number[]; // [f, ...giá trị]
type Pose = 'grip' | 'mag' | 'pinch' | 'open' | 'press';

interface Anchors { G: THREE.Vector3; M: THREE.Vector3; mz: number; /** GLB có node Magazine (FpHands.swapMag chạy). */ hasMag: boolean; /** Tâm đáy băng so với node Magazine (hệ súng). */ bot: THREE.Vector3 }
interface Profile {
  /** Súng: [f, ox, oy, oz (m, hệ camera), rx, ry, rz (rad)] */
  gun: Key[];
  /** Băng: [f, dx, dy, dz] lệch khỏi chỗ nghỉ (hệ súng) */
  mag: Key[];
  /** Phần thời gian băng bị ẩn (đổi băng ngoài khung hình) [từ, đến] */
  hide: [number, number];
  /** Tay trái tự do: [f, x, y, z] hệ súng */
  lh: Key[];
  /** Tay trái bám băng 0..1: [f, a] */
  att: Key[];
  /** Trọng số IK tay trái: [f, w] */
  lw: Key[];
  /** Tư thế ngón tay trái theo mốc: [từ f, tư thế] */
  lpose: [number, Pose][];
  /** Hướng bàn tay trái ở pha tay khoá / nút (hệ súng): lòng bàn tay quay về `palm`, ngón duỗi theo `fing`; `env` [f, 0..1]. */
  /** Nâng súng riêng (mặc định LIFT). */
  lift?: number[];
  /** Độ dài đoạn vào / ra của nâng pha thay băng (phần lượt nạp, mặc định 0,1) — nâng nhiều thì kéo dài cho mượt. */
  swapRamp?: number;
  /** Nâng thêm trong pha thay băng riêng (mặc định SWAP_LIFT). */
  swapLift?: number[];
  /** lh có đường về riêng sau MAG_SWAP.back (đặt đích tay trái để FpHands nhường quyền); hai khoá cuối = chỗ cầm, thay lúc chạy. */
  back?: boolean;
  wrist?: { palm: number[]; fing: number[]; env: Key[] };
  /** Tay phải (thường giữ báng), trọng số và đích tuỳ chọn: [f, x, y, z, w] */
  rh?: Key[];
  rpose?: [number, Pose][];
}


function smoother(x: number) { return x * x * x * (x * (x * 6 - 15) + 10); }

/** Đọc track tại f (0..1) — smootherstep giữa hai khoá liền kề, kẹp hai đầu. */
export function track(keys: Key[], f: number, out: number[] = []): number[] {
  const n = keys[0].length - 1;
  if (f <= keys[0][0]) { for (let i = 0; i < n; i++) out[i] = keys[0][i + 1]; return out; }
  const last = keys[keys.length - 1];
  if (f >= last[0]) { for (let i = 0; i < n; i++) out[i] = last[i + 1]; return out; }
  let k = 0;
  while (keys[k + 1][0] < f) k++;
  const a = keys[k], b = keys[k + 1];
  const u = smoother((f - a[0]) / Math.max(1e-6, b[0] - a[0]));
  for (let i = 0; i < n; i++) out[i] = a[i + 1] + (b[i + 1] - a[i + 1]) * u;
  return out;
}

function poseAt(list: [number, Pose][], f: number): Pose {
  let p = list[0][1];
  for (const [t, q] of list) if (f >= t) p = q;
  return p;
}

const v = (p: THREE.Vector3, dx = 0, dy = 0, dz = 0): number[] => [p.x + dx, p.y + dy, p.z + dz];

/**
 * AK / Galil / SG 553: súng nghiêng phải lộ ổ đạn, tay trái nắm băng cũ, bập ra (đuôi lắc về trước), thả xuống;
 * băng mới móc mũi vào trước rồi bập đuôi; tay trái vòng qua trên súng sang bên phải kéo tay khoá, thả bật về.
 */
function akProfile(A: Anchors, boltZ: number, over = false): Profile {
  const { G, M } = A;
  const bolt = new THREE.Vector3(-0.05, M.y + 0.02, boltZ);
  return {
    gun: [
      [0, 0, 0, 0, 0, 0, 0],
      [0.1, 0.012, -0.02, 0.01, 0.1, 0.12, -0.38],
      [0.2, 0.014, -0.028, 0.012, 0.16, 0.14, -0.42],
      [0.26, 0.016, -0.034, 0.012, 0.13, 0.14, -0.40], // giật nhẹ khi bập băng cũ ra
      [0.42, 0.012, -0.03, 0.01, 0.16, 0.12, -0.36],
      [0.58, 0.012, -0.022, 0.01, 0.12, 0.12, -0.34],
      [0.63, 0.012, -0.012, 0.004, 0.06, 0.12, -0.38], // vỗ băng (khớp MAG_SWAP.seat của FpHands): súng nảy lên
      [0.67, 0.01, -0.024, 0.01, 0.12, 0.1, -0.34],
      // Kéo tay khoá (CS2 reload-ak47 484,4–485,0): từ MAG_SWAP.back 0.72 FpHands nhường tay trái → lật trái lộ tay khoá phải
      [0.76, -0.02, -0.018, 0.006, 0.08, -0.1, 0.12],
      [0.84, -0.022, -0.016, 0.02, 0.06, -0.12, 0.16], // kéo khoá: súng lùi theo
      [0.87, -0.02, -0.022, -0.006, 0.11, -0.1, 0.1], // khoá bật về: súng giật tới
      [0.93, -0.006, -0.008, 0.002, 0.03, -0.04, 0.08],
      [1, 0, 0, 0, 0, 0, 0],
    ],
    mag: [
      [0, 0, 0, 0],
      [0.18, 0, 0, 0],
      [0.25, 0, -0.07, 0.02], // rút băng theo trục ổ (hơi chếch trước như băng cong)
      [0.36, 0.02, -0.4, 0.04],
      [0.4, 0.02, -0.4, 0.06],
      [0.48, 0, -0.06, 0.05], // băng mới lên, mũi chếch trước
      [0.54, 0, -0.012, 0.012],
      [0.57, 0, 0.004, 0], // bập đuôi, vượt nhẹ
      [0.6, 0, 0, 0],
      [1, 0, 0, 0],
    ],
    hide: [2, 2], // băng luôn hiện khi ở trong tay; đổi băng lúc tay ở ngoài khung hình
    lh: [
      [0, ...v(G)],
      [0.12, ...v(M, 0.03, -0.06, 0)],
      [0.6, ...v(M, 0.03, -0.06, 0)],
      [0.72, ...v(M, 0.03, -0.06, 0)],
      [0.76, ...v(M, -0.03, -0.09, 0.05)], // luồn dưới súng sang phải (như CS2: tay trái với tay khoá từ dưới)
      // over (AK): cổ tay trên-trái tay khoá, bàn tay úp qua nóc (CS2 484,4–484,8). Galil / SG 553: kẹp từ hông phải
      // (thân khác AK, úp qua nóc đè 4–30 điểm)
      ...(over ? [
        [0.8, bolt.x + 0.03, bolt.y + 0.05, bolt.z + 0.02],
        [0.85, bolt.x + 0.03, bolt.y + 0.05, bolt.z - 0.06],
        [0.88, bolt.x + 0.05, bolt.y + 0.1, bolt.z - 0.03], // buông: nhấc cao khỏi nóc (+0,07: cổ tay xoay về dáng cầm khi ngón còn trên nóc → ngón lút thân 1 khung, 33 điểm ở 0,87)
        [0.915, G.x + 0.09, G.y + 0.1, (bolt.z + G.z) / 2], // vòng qua mặt trái phía trên ốp rồi mới hạ (đường thẳng xuyên thân: 33 điểm ở 0.92)
      ] : [
        [0.8, bolt.x - 0.01, bolt.y - 0.02, bolt.z],
        [0.85, bolt.x, bolt.y, bolt.z - 0.08],
        [0.88, bolt.x - 0.03, bolt.y - 0.03, bolt.z - 0.06], // buông, tay bật ra
      ]),
      [0.95, ...v(G, 0, 0.02, 0)],
      [1, ...v(G)],
    ],
    att: [[0, 0], [0.1, 0], [0.14, 1], [0.72, 1], [0.76, 0], [1, 0]],
    lw: [[0, 0], [0.08, 1], [0.95, 1], [1, 0]],
    lpose: [[0, 'grip'], [0.08, 'open'], [0.12, 'mag'], [0.68, 'open'], [0.79, 'pinch'], [0.87, 'open'], [0.95, 'grip']],
    // Bàn tay úp qua nóc kẹp tay khoá phải: lòng bàn tay úp xuống, ngón chĩa sang phải (−X) hơi xuống
    wrist: { palm: over ? [0, -1, 0] : [1, 0, 0], fing: over ? [-1, -0.3, 0.2] : [0, 0.55, 0.85], env: over ? [[0, 0], [0.74, 0], [0.79, 1], [0.87, 1], [0.92, 0], [1, 0]] : [[0, 0], [0.74, 0], [0.79, 1], [0.86, 1], [0.9, 0], [1, 0]] },
  };
}

/**
 * M4A4 / M4A1-S: nút nhả băng (ngón trỏ phải), băng cũ rơi tự do, tay trái lấy băng mới đẩy thẳng lên, gót tay vỗ đáy,
 * rồi đập nút nhả khoá bên trái (ngón cái trái) — súng nghiêng phải nhẹ, cú vỗ có nảy.
 */
function m4Profile(A: Anchors, sil = false): Profile {
  const { G, M } = A;
  const rel = new THREE.Vector3(0.03, M.y + 0.035, M.z + 0.03);
  const P: Profile = {
    gun: [
      [0, 0, 0, 0, 0, 0, 0],
      [0.08, 0.006, -0.012, 0.006, 0.06, 0.06, -0.2],
      [0.12, 0.006, -0.008, 0.004, 0.04, 0.06, -0.22], // nhả băng: hất nhẹ
      [0.3, 0.01, -0.026, 0.01, 0.14, 0.1, -0.3],
      [0.5, 0.01, -0.03, 0.01, 0.16, 0.1, -0.3],
      [0.6, 0.01, -0.02, 0.008, 0.12, 0.1, -0.28],
      [0.64, 0.01, -0.006, 0.002, 0.03, 0.1, -0.31], // vỗ đáy băng
      [0.68, 0.01, -0.02, 0.008, 0.1, 0.08, -0.26],
      // Đập nút nhả khoá trái (CS2 reload-m4a4 500,8–501,3) sau khi FpHands nhường tay trái ở 0.72:
      // súng giữ nghiêng phải nhẹ (mặt trái hướng lên camera), tay vung từ ngoài vào, cú đập làm súng giật lệch phải rồi về
      [0.77, 0.0, -0.014, 0.004, 0.07, 0.12, -0.2],
      [0.81, 0.0, -0.012, 0.004, 0.06, 0.12, -0.22],
      [0.835, -0.006, -0.02, -0.004, 0.1, 0.08, -0.13], // đập nút: súng giật
      [0.9, 0, -0.005, 0, 0.025, 0.02, -0.03],
      [1, 0, 0, 0, 0, 0, 0],
    ],
    mag: [
      [0, 0, 0, 0],
      [0.13, 0, 0, 0],
      [0.19, 0, -0.07, 0], // tay nắm đáy băng rút thẳng theo trục ổ
      [0.3, 0.02, -0.42, 0.02], // hạ khỏi khung hình (đổi băng ngoài khung)
      [0.36, 0, -0.42, 0],
      [0.5, 0, -0.12, 0], // băng mới lên thẳng
      [0.58, 0, -0.03, 0],
      [0.63, 0, 0.004, 0],
      [0.66, 0, 0, 0],
      [1, 0, 0, 0],
    ],
    hide: [2, 2], // băng luôn hiện khi ở trong tay; đổi băng lúc tay ở ngoài khung hình
    lh: [
      [0, ...v(G)],
      [0.1, ...v(M, 0.03, -0.18, 0.02)], // tay rời ốp xuống đáy băng
      [0.66, ...v(M, 0.03, -0.18, 0.02)],
      [0.72, ...v(M, 0.035, -0.06, 0.02)],
      // Video: tay hạ thấp, vòng RA NGOÀI mặt trái (không cắt qua thân), lấy đà rồi lòng bàn tay vỗ ngang vào nút;
      // ngón chĩa tới-lên chéo (không dựng đứng), bật ra rồi trượt dọc mặt trái về ốp.
      [0.765, rel.x + 0.1, rel.y - 0.045, rel.z - 0.07],
      [0.8, rel.x + 0.075, rel.y - 0.02, rel.z - 0.08], // lấy đà
      [0.825, rel.x + 0.04, rel.y - 0.022, rel.z - 0.075], // vỗ
      [0.86, rel.x + 0.095, rel.y - 0.035, rel.z - 0.04], // bật ra
      [0.92, G.x + 0.085, G.y - 0.025, G.z - 0.05],
      [0.97, ...v(G, 0, 0.005, 0)],
      [1, ...v(G)],
    ],
    att: [[0, 0], [0.06, 0], [0.12, 1], [0.72, 1], [0.76, 0], [1, 0]],
    lw: [[0, 0], [0.06, 1], [0.95, 1], [1, 0]],
    lpose: [[0, 'grip'], [0.05, 'open'], [0.11, 'mag'], [0.72, 'open'], [0.94, 'grip']],
    // Lòng bàn tay vỗ vào thân súng (−X), ngón chĩa tới, hơi lên
    wrist: { palm: [-1, 0, 0], fing: [0, 0.3, 0.95], env: [[0, 0], [0.73, 0], [0.77, 1], [0.88, 1], [0.97, 0], [1, 0]] },
    rpose: [[0, 'grip'], [0.11, 'press'], [0.15, 'grip']],
  };
  if (!sil) return P;
  // M4A1-S: giữ bản cũ (0 điểm đè) — ngón cái đập nút nhả khoá bên trái, tay dưới-sau nút
  P.gun = [
    ...P.gun.filter((k) => k[0] <= 0.68),
    [0.77, 0.0, -0.014, 0.004, 0.06, 0.12, -0.12],
    [0.82, -0.004, -0.02, -0.004, 0.1, 0.1, -0.08],
    [0.9, 0, -0.004, 0, 0.02, 0.02, -0.02],
    [1, 0, 0, 0, 0, 0, 0],
  ];
  P.lh = [
    ...P.lh.filter((k) => k[0] <= 0.72),
    [0.77, rel.x + 0.035, rel.y - 0.05, rel.z - 0.03],
    [0.82, rel.x + 0.02, rel.y - 0.045, rel.z - 0.03],
    [0.86, rel.x + 0.05, rel.y - 0.04, rel.z],
    [0.95, ...v(G, 0, 0.01, 0)],
    [1, ...v(G)],
  ];
  P.lpose = [[0, 'grip'], [0.05, 'open'], [0.11, 'mag'], [0.72, 'open'], [0.76, 'press'], [0.86, 'open'], [0.95, 'grip']];
  P.wrist = { palm: [-1, 0, 0], fing: [0, 0.5, 0.87], env: [[0, 0], [0.73, 0], [0.77, 1], [0.85, 1], [0.9, 0], [1, 0]] };
  return P;
}

/**
 * FAMAS / AUG (bullpup): băng ở sau báng cầm — súng chúc nòng lên, xoay về trái để lộ ổ phía sau, tay trái vòng về sau
 * rút băng, lắp băng mới, vỗ; rồi kéo tay khoá (FAMAS trên đỉnh dưới quai, AUG bên trái) và thả.
 */
function bullpupProfile(A: Anchors, boltX: number, boltY: number): Profile {
  const { G, M } = A;
  const bolt = new THREE.Vector3(boltX, boltY, G.z - 0.02);
  return {
    gun: [
      [0, 0, 0, 0, 0, 0, 0],
      [0.12, -0.02, 0.0, -0.02, -0.18, 0.32, -0.12], // chúc nòng lên, quay báng ra trước mặt
      [0.24, -0.024, -0.004, -0.024, -0.22, 0.36, -0.14],
      [0.28, -0.022, -0.01, -0.022, -0.19, 0.36, -0.14],
      [0.5, -0.024, -0.006, -0.024, -0.22, 0.36, -0.14],
      [0.63, -0.022, 0.004, -0.03, -0.27, 0.36, -0.14], // vỗ (khớp MAG_SWAP.seat)
      [0.67, -0.022, -0.004, -0.022, -0.2, 0.34, -0.12],
      [0.86, 0, 0, 0, 0, 0, 0], // về tư thế cầm (không kéo khoá: FpHands.swapMag giữ tay trái tới 0.9)
      [1, 0, 0, 0, 0, 0, 0],
    ],
    mag: [
      [0, 0, 0, 0],
      [0.2, 0, 0, 0],
      [0.24, 0, -0.04, -0.01],
      [0.36, 0.03, -0.4, -0.04],
      [0.4, 0.03, -0.4, -0.02],
      [0.5, 0, -0.08, 0],
      [0.57, 0, -0.012, 0],
      [0.6, 0, 0.004, 0],
      [0.63, 0, 0, 0],
      [1, 0, 0, 0],
    ],
    hide: [2, 2], // băng luôn hiện khi ở trong tay; đổi băng lúc tay ở ngoài khung hình
    lh: [
      [0, ...v(G)],
      [0.16, ...v(M, 0.03, -0.06, 0)],
      [0.62, ...v(M, 0.03, -0.06, 0)],
      [0.66, G.x + 0.08, M.y + 0.02, (M.z + bolt.z) / 2], // vòng ra ngoài mặt trái thân, không xuyên thân
      [0.7, bolt.x + Math.sign(bolt.x || 1) * 0.03, bolt.y + 0.03, bolt.z],
      [0.74, bolt.x, bolt.y, bolt.z],
      [0.8, bolt.x, bolt.y, bolt.z - 0.08],
      [0.84, bolt.x, bolt.y + 0.03, bolt.z - 0.05],
      [0.89, G.x + 0.08, G.y + 0.03, G.z], // về ốp qua mặt trái
      [0.95, ...v(G, 0.01, 0.005, 0)],
      [1, ...v(G)],
    ],
    att: [[0, 0], [0.13, 0], [0.18, 1], [0.6, 1], [0.66, 0], [1, 0]],
    lw: [[0, 0], [0.08, 1], [0.93, 1], [1, 0]],
    lpose: [[0, 'grip'], [0.08, 'open'], [0.16, 'mag'], [0.64, 'open'], [0.72, 'pinch'], [0.84, 'open'], [0.93, 'grip']],
    // FAMAS: tay khoá trên đỉnh → lòng bàn tay úp xuống; AUG: bên trái → lòng quay vào súng (−X)
    wrist: { palm: boltX === 0 ? [0, -1, 0] : [-1, 0, 0], fing: boltX === 0 ? [0, 0, 1] : [0, 0.5, 0.87], env: [[0, 0], [0.64, 0], [0.72, 1], [0.83, 1], [0.88, 0], [1, 0]] },
  };
}

const RIFLES = ['ak47', 'galil', 'sg553', 'm4a4', 'm4a1s', 'famas', 'aug'];

/** Mốc mặc định khi GLB thiếu node (đo từ GLB hiện có, hệ súng). */
const DEFAULT_G = new THREE.Vector3(0, 0, 0.33);
const DEFAULT_M = new THREE.Vector3(0, 0.006, 0.11);
const DEFAULT_BOT = new THREE.Vector3(0, -0.2, 0.02);
/** Cổ tay trái so với tâm đáy băng khi nắm băng: lòng bàn tay ôm đáy, cổ tay ngay dưới đáy. */
const HOLD_BOT = new THREE.Vector3(0.005, -0.03, 0);

function anchorsOf(gun: THREE.Object3D | null): Anchors {
  const g = gun?.getObjectByName('LeftHandGrip');
  const m = gun?.getObjectByName('Magazine');
  // Chỗ nghỉ băng chụp một lần (clip có thể đang dời node)
  if (m && !m.userData.restPos) m.userData.restPos = m.position.clone();
  const G = g ? g.position.clone() : DEFAULT_G.clone();
  const M = m ? (m.userData.restPos as THREE.Vector3).clone() : DEFAULT_M.clone();
  const bot = DEFAULT_BOT.clone();
  if (m) {
    // Hộp bao các mesh băng trong hệ node Magazine → tâm đáy băng
    m.updateWorldMatrix(true, true);
    const inv = new THREE.Matrix4().copy(m.matrixWorld).invert(), b = new THREE.Box3(), bb = new THREE.Box3();
    m.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox();
      b.union(bb.copy(mesh.geometry.boundingBox!).applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, mesh.matrixWorld)));
    });
    if (!b.isEmpty()) bot.set((b.min.x + b.max.x) / 2, b.min.y, (b.min.z + b.max.z) / 2);
  }
  return { G, M, mz: M.z, bot, hasMag: !!m };
}

/** Dựng profile cho một khẩu từ mốc của GLB. */
export function rifleProfile(weapon: string, A: Anchors): Profile {
  return baseProfile(weapon, A);
}
/** Nâng súng khi nạp (m, hệ camera): sang trái, lên, lùi gần. */
const LIFT = [-0.04, 0.06, -0.03];
/** Nâng thêm trong pha thay băng (m, hệ camera): ảnh AK/M4 cận cảnh — ổ đạn và băng trong tay sát mép dưới. */
const SWAP_LIFT = [-0.03, 0.05, 0];
/** AK: nâng thêm pha thay băng để thấy băng trong tay trái (như video CS2 reload-ak47). */
const AK_SWAP_LIFT = [-0.04, 0.08, -0.01];
/** Mốc FpHands MAG_SWAP.back[0]: từ đây swapMag nhường tay trái cho style nếu style đặt đích. */
const SWAP_BACK = 0.72;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
/** Bullpup: thân súng dày, báng sát má — chỉ nâng nhẹ và đẩy xa khỏi camera (ảnh FAMAS: nâng như súng trường thì che nửa màn hình). */
const BULLPUP_LIFT = [-0.015, 0.015, -0.06];
/** Bullpup: ổ đạn sau báng cầm sát mép dưới màn hình → pha thay băng nâng cao hơn súng trường thường (audit #8). */
const BULLPUP_SWAP_LIFT = [-0.03, 0.1, -0.02];

/**
 * Bullpup: súng ngắn, ổ đạn sát vai — quay / dời mạnh làm súng chĩa ngang và che màn hình (đo trong ảnh AUG).
 * Giữ độ chúc nòng vừa đủ thấy ổ sau báng, bớt quay ngang.
 */
function tame(P: Profile): Profile {
  P.gun = P.gun.map((k) => [k[0], k[1] * 0.2, k[2] * 0.5, k[3] * 0.3, k[4] * 0.5, k[5] * 0.35, k[6] * 0.8]);
  P.lift = BULLPUP_LIFT;
  P.swapLift = BULLPUP_SWAP_LIFT;
  return P;
}

/**
 * AUG: ổ đạn sau báng cầm nằm sát mép dưới màn hình → pha thay băng (12–66 %) chúc nòng lên thêm, lăn súng về phía
 * tay trái và nâng cao để thấy ổ + tay (ảnh police/aug: trước đó tay và băng ra khỏi khung).
 */
function augView(P: Profile): Profile {
  const env: Key[] = [[0, 0], [0.12, 1], [0.62, 1], [0.72, 0], [1, 0]];
  P.gun = P.gun.map((k) => { const b = track(env, k[0], [])[0]; return [k[0], k[1] - 0.02 * b, k[2] + 0.03 * b, k[3] - 0.09 * b, k[4] + 0.3 * b, k[5], k[6] - 0.3 * b]; });
  return P;
}

function baseProfile(weapon: string, A: Anchors): Profile {
  switch (weapon) {
    case 'm4a4': return m4Profile(A);
    case 'm4a1s': return m4Profile(A, true);
    case 'famas': {
      // Thân FAMAS cao, ốp nằm trước ổ: đường về mặc định (vòng dưới) cắt qua thân ở ~88 % (đo 80 điểm) → vòng ra mặt trái
      const P = tame(bullpupProfile(A, 0, A.M.y + 0.11)); // tay khoá dưới quai xách
      const { G, M } = A;
      // Tay nắm băng đã lắp tới SWAP_BACK, buông, vòng ra mặt trái thân rồi về ốp; không kéo khoá (súng không lật)
      P.lh = [...P.lh.filter((k) => k[0] <= 0.62), [0.76, G.x + 0.09, M.y - 0.04, (M.z + G.z) / 2], [0.84, G.x + 0.08, G.y - 0.01, G.z], [0.92, ...v(G)], [1, ...v(G)]];
      P.att = [[0, 0], [0.13, 0], [0.18, 1], [SWAP_BACK, 1], [0.76, 0], [1, 0]];
      P.lpose = [[0, 'grip'], [0.08, 'open'], [0.16, 'mag'], [SWAP_BACK + 0.02, 'open'], [0.88, 'grip']]; // mở tay khi đã rời băng (0.72: ngón đè 4 điểm)
      P.wrist = undefined;
      P.back = true;
      return P;
    }
    case 'aug': return augView(tame(bullpupProfile(A, 0.035, A.M.y + 0.07))); // tay khoá bên trái
    case 'sg553': return akProfile(A, A.M.z + 0.17);
    case 'galil': return akProfile(A, A.M.z + 0.12);
    default: {
      // AK: băng trong tay trái ở pha thay băng (12–66 %) nằm dưới mép màn hình → nâng súng cao hơn súng trường thường
      const P = akProfile(A, A.M.z + 0.12, true); // ak47
      P.swapLift = AK_SWAP_LIFT;
      P.swapRamp = 0.17;
      return P;
    }
  }
}

interface Rig { piv: THREE.Vector3; rest: THREE.Matrix4; now: THREE.Matrix4; rh: { p: THREE.Vector3; q: THREE.Quaternion } | null }
/**
 * Khung súng trong hệ gốc viewmodel (con trực tiếp của camera): `now` khung này, `rest` chụp ở đầu lượt nạp (t < 0.05 s);
 * tâm xoay = ổ đạn lúc nghỉ; cổ tay phải lúc nghỉ trong hệ súng (giữ tay phải trên báng khi khử clip).
 */
const _now = new THREE.Matrix4();
const _rig: Rig = { piv: new THREE.Vector3(), rest: new THREE.Matrix4(), now: _now, rh: null };
function rigOf(gun: THREE.Object3D | null, M: THREE.Vector3, t: number): Rig | null {
  if (!gun) return null;
  let root: THREE.Object3D | null = gun;
  // Hệ đo = node cảnh 'FP_<phe>_<súng>': nằm dưới gốc mà FpHands dời / xoay (không lẫn phần dời khung trước) và trên
  // xương 'Root' mà clip Reload có xoay (nên khử được cả xoay Root lẫn WeaponSocket của clip).
  while (root && !root.name.startsWith('FP_')) root = root.parent;
  if (!root) return null;
  gun.updateWorldMatrix(true, false);
  const now = _now.copy(root.matrixWorld).invert().multiply(gun.matrixWorld);
  const ud = gun.userData as { rifleRest?: THREE.Matrix4; rifleRH?: Rig['rh']; rifleT?: number };
  // Khung đầu tiên của mỗi lượt nạp (t lùi về) ≈ tư thế cầm lúc nghỉ (clip Reload vừa bắt đầu trộn) → chụp làm gốc
  const fresh = !ud.rifleRest || t < (ud.rifleT ?? Infinity);
  ud.rifleT = t;
  if (fresh) {
    ud.rifleRest = now.clone();
    const h = root.getObjectByName('Hand_L');
    if (h) {
      h.updateWorldMatrix(true, false);
      const inv = gun.matrixWorld.clone().invert();
      const m = inv.multiply(h.matrixWorld), p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      m.decompose(p, q, s);
      ud.rifleRH = { p, q };
    }
  }
  const rest = ud.rifleRest!;
  _rig.piv.copy(M).applyMatrix4(rest); _rig.rest = rest; _rig.now = now; _rig.rh = ud.rifleRH ?? null;
  return _rig;
}

const _bq = new THREE.Quaternion(), _wq = new THREE.Quaternion(), _bm = new THREE.Matrix4(), _bx = new THREE.Vector3(), _by = new THREE.Vector3(), _bz = new THREE.Vector3();
/**
 * Hướng cổ tay trái (hệ súng): trộn từ hướng lúc cầm ốp (chụp đầu lượt nạp) sang hướng kẹp tay khoá theo `wrist.env`.
 * Hệ xương bàn tay (fpHand.ts): ngón duỗi theo −Y, lòng bàn tay quay về −Z. undefined = để FpHands tự quyết.
 */
function wristQuat(P: Profile, f: number, rest: THREE.Quaternion | null): THREE.Quaternion | undefined {
  if (!P.wrist || !rest) return undefined;
  const b = track(P.wrist.env, f, [])[0];
  _by.fromArray(P.wrist.fing).normalize().negate();
  _bz.fromArray(P.wrist.palm).normalize().negate();
  _bz.addScaledVector(_by, -_bz.dot(_by)).normalize();
  _bx.crossVectors(_by, _bz);
  _bq.setFromRotationMatrix(_bm.makeBasis(_bx, _by, _bz));
  return _wq.copy(rest).slerp(_bq, b);
}

interface Entry { A: Anchors; P: Profile }
const cache = new WeakMap<THREE.Object3D, Map<string, Entry>>();
const noGun = new Map<string, Entry>();
const tmp: number[] = [];

/**
 * Track súng làm mềm theo thời gian: trung bình SOFT.n mẫu trong cửa sổ SOFT.win giây quanh f (thu hẹp dần về 0 ở hai đầu
 * để lượt nạp vẫn bắt đầu / kết thúc đúng tư thế nghỉ). Khoá sát nhau (cú vỗ, khoá bật) không còn giật > 1 cm / khung 60 Hz.
 */
function soft(keys: Key[], f: number, dur: number): number[] {
  const half = Math.min(SOFT.win / 2 / Math.max(1e-3, dur), f, 1 - f);
  const out = _soft; out.length = 0;
  const tmp2 = _soft2;
  for (let i = 0; i < SOFT.n; i++) {
    const x = track(keys, f + half * (2 * i / (SOFT.n - 1) - 1), tmp2);
    for (let j = 0; j < x.length; j++) out[j] = (out[j] ?? 0) + x[j] / SOFT.n;
  }
  return out;
}
/** Làm mềm track súng: cửa sổ (giây), số mẫu. */
const SOFT = { win: 0.16, n: 9 };
const _soft: number[] = [], _soft2: number[] = [];

/** Lấy mẫu nạp đạn súng trường tại t giây trong tổng dur (giây). Thuần (trừ bộ nhớ đệm), để kiểm thử. */
export function sampleRifle(weapon: string, t: number, dur: number, gun: THREE.Object3D | null): ReloadSample {
  let per = gun ? cache.get(gun) : noGun;
  if (!per) { per = new Map(); cache.set(gun!, per); }
  let E = per.get(weapon);
  if (!E) { const A = anchorsOf(gun); E = { A, P: rifleProfile(weapon, A) }; per.set(weapon, E); }
  const { A, P } = E;
  const f = Math.min(1, Math.max(0, t / Math.max(1e-3, dur)));

  const g = (globalThis as { __rifleZero?: boolean }).__rifleZero ? ZERO6 : soft(P.gun, f, dur);
  // Nâng súng theo bao riêng (vào 0–18 %, ra 82–100 %) để không dồn vận tốc vào khoá đầu / cuối
  const e = smoother(Math.min(1, f / 0.18)) * smoother(Math.min(1, (1 - f) / 0.18));
  const L = P.lift ?? LIFT;
  // Pha thay băng của FpHands (MAG_SWAP.hold 0.12–0.66): nâng thêm để ổ đạn và băng trong tay nằm trong khung hình
  const rr = P.swapRamp ?? 0.1;
  const sw = smoother(clamp01((f - 0.06) / rr)) * smoother(clamp01((0.74 - f) / rr));
  const S = P.swapLift ?? SWAP_LIFT;
  const gunOffset = OUT.gunOffset!.set(g[0] + L[0] * e + S[0] * sw, g[1] + L[1] * e + S[1] * sw, g[2] + L[2] * e + S[2] * sw);
  const gunRot = OUT.gunRot!.set(g[3], g[4], g[5]);
  // Clip Reload gốc không chạy khi có style (FpHands): style lái súng hoàn toàn. Chỉ đổi tâm xoay về ổ đạn
  // (gốc viewmodel ở gần camera, cách súng ~40 cm): X = T(off + p) · R · T(−p), p = ổ đạn trong hệ đo.
  const rig = rigOf(gun, A.M, t);
  if (rig) {
    const p = _p.copy(A.M).applyMatrix4(rig.now);
    gunOffset.add(p).sub(_p2.copy(p).applyQuaternion(_R.setFromEuler(gunRot)));
  }
  const m = track(P.mag, f, tmp);
  // FpHands.swapMag ghi đè rs.magPos = null trên đối tượng dùng chung → tạo lại nếu mất
  const magPos = (OUT.magPos ??= new THREE.Vector3()).set(A.M.x + m[0], A.M.y + m[1], A.M.z + m[2]);
  if (P.back && rig?.rh) {
    // Khoá cuối đường về = cổ tay trái lúc cầm thật (chụp đầu lượt nạp), không phải node LeftHandGrip → không giật khi trả khung cầm
    for (const k of P.lh.slice(-2) as number[][]) { k[1] = rig.rh.p.x; k[2] = rig.rh.p.y; k[3] = rig.rh.p.z; }
  }
  const free = track(P.lh, f, _free);
  const a = track(P.att, f, _one)[0];
  const w = track(P.lw, f, _one)[0];
  // Nắm đáy băng: đích cổ tay = đáy băng (bám băng đang chạy) + HOLD_BOT
  _held.copy(magPos).add(A.bot).add(HOLD_BOT);
  LT.pos.set(free[0], free[1], free[2]).lerp(_held, a);
  LT.w = w;
  LT.quat = wristQuat(P, f, rig?.rh?.q ?? null);
  // Đổi chủ tay trái ở MAG_SWAP.back (0.72): trước đó FpHands.swapMag đặt tay theo khung nắm băng, đích style lệch vài cm /
  // vài chục độ → khung nhảy. Ghi tư thế cổ tay thật (hệ súng) tới 0.72, rồi trộn ease-in-out sang đích style trong HANDOVER.
  if (gun && A.hasMag) {
    const ud = gun.userData as { rifleHO?: { p: THREE.Vector3; q: THREE.Quaternion } };
    if (f < SWAP_BACK) {
      const h = handIn(gun);
      if (h) (ud.rifleHO ??= { p: new THREE.Vector3(), q: new THREE.Quaternion() }), ud.rifleHO.p.copy(h.p), ud.rifleHO.q.copy(h.q);
    } else if (ud.rifleHO && f < SWAP_BACK + HANDOVER) {
      const k = smoother((f - SWAP_BACK) / HANDOVER);
      LT.pos.lerpVectors(ud.rifleHO.p, LT.pos, k);
      LT.quat = _hq.copy(ud.rifleHO.q).slerp(LT.quat ?? ud.rifleHO.q, k);
    }
  }
  // Từ MAG_SWAP.back (0.72) FpHands nhường tay trái cho style: AK/Galil/SG 553 kéo tay khoá phải, M4 đập nút nhả khoá trái
  // (theo video CS2, production/qa/evidence/cs2-draw-ref/rifle-mg/reload-*.jpg), FAMAS/AUG về ốp.
  OUT.leftTarget = w > 1e-4 ? LT : null;
  OUT.rightTarget = null; // tay phải theo khung cầm báng của FpHands (đích chụp từ xương làm ngón cắm vào thân Galil / SG 553)
  OUT.leftHand = poseAt(P.lpose, f);
  OUT.rightHand = P.rpose ? (poseAt(P.rpose, f) as ReloadSample['rightHand']) : 'grip';
  OUT.magVisible = !(f > P.hide[0] && f < P.hide[1]);
  return OUT;
}
/**
 * Đối tượng trả về dùng chung (không cấp phát mỗi khung — đỡ GC khi FPS thấp). FpHands đọc / chép ngay trong khung;
 * ai cần giữ mẫu qua khung sau phải tự clone.
 */
const OUT: ReloadSample = { gunOffset: new THREE.Vector3(), gunRot: new THREE.Euler(), magPos: new THREE.Vector3() };
const LT: { pos: THREE.Vector3; quat?: THREE.Quaternion; w: number } = { pos: new THREE.Vector3(), w: 0 };
const ZERO6 = [0, 0, 0, 0, 0, 0];
const _p = new THREE.Vector3(), _p2 = new THREE.Vector3(), _R = new THREE.Quaternion(), _held = new THREE.Vector3();
const _free: number[] = [], _one: number[] = [];
/** Thời gian trộn (phần lượt nạp) từ tay của swapMag sang đích style sau 0.72. */
const HANDOVER = 0.05;
const _hq = new THREE.Quaternion(), _hm = new THREE.Matrix4(), _hp = new THREE.Vector3(), _hs = new THREE.Vector3(), _hqq = new THREE.Quaternion();
/** Cổ tay trái (xương Hand_L) trong hệ súng, đọc từ cảnh của khung trước. */
function handIn(gun: THREE.Object3D): { p: THREE.Vector3; q: THREE.Quaternion } | null {
  let root: THREE.Object3D | null = gun;
  while (root && !root.name.startsWith('FP_')) root = root.parent;
  const h = root?.getObjectByName('Hand_L');
  if (!h) return null;
  _hm.copy(gun.matrixWorld).invert().multiply(h.matrixWorld).decompose(_hp, _hqq, _hs);
  return { p: _hp, q: _hqq };
}

/** Cờ soi (QA): globalThis.__noRifleStyle = true → trả mẫu rỗng (chỉ clip gốc) để chụp ảnh trước/sau. */
registerReloadStyle({
  weapons: RIFLES,
  sample: (w, t, dur, gun) => ((globalThis as { __noRifleStyle?: boolean }).__noRifleStyle ? {} : sampleRifle(w, t, dur, gun)),
});

export { RIFLES };
