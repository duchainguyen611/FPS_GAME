import * as THREE from 'three';
import { cleanMonumentWall } from './hue/layout';
import { floorAt, type AABB } from './collision';
import { CELL, GRID, ORIGIN, type MapData } from './mapData';

/**
 * Vết dán trên đường và tường (đồ họa Cao / Cực cao): nắp cống, song chắn rác, vết dầu, vết nứt, mảng vá đường,
 * lá khô, vệt bánh xe; giấy rao vặt "khoan cắt bê tông", "hút hầm cầu", "cho thuê phòng", chữ sơn "cấm đỗ xe",
 * vệt ố nước, rêu chân tường. Một ảnh gộp vẽ bằng canvas (không cần file ảnh) và một lưới gộp → 1 lệnh vẽ.
 * Vị trí rải ngẫu nhiên có hạt giống theo bản đồ (lần nào cũng như nhau, giống nhau giữa các máy chơi online):
 * mặt đất ở ô đi được, không chồng lên vật cản; tường là mặt ngoài của khối nhà nhìn ra ô đi được.
 */

/** Ô trong ảnh gộp (lưới 4×4). 0–7 dán mặt đất, 8–15 dán tường. */
const enum D {
  Oil, Manhole, Drain, Crack, Patch, Leaves, Stain, Skid,
  Khoan, HutHam, ChoThue, Streak, Moss, Torn, CamDo, CamRac,
}
const ATLAS = 4, CELL_PX = 256;

/** Cỡ (m) và tần suất của từng loại. Chỉnh bằng mắt qua ảnh production/qa/evidence/gfx/b3_*. */
export const DECAL_TUNING = {
  // Sàn sạch (người dùng 2026-12-13: bỏ hết vết đen dưới sàn cả 4 map): không rải vết dầu, vết ố, mảng vá, vết nứt,
  // vệt bánh xe (ô vẽ vẫn giữ trong ảnh gộp). Mật độ hạ theo phần đã bỏ (0,55 × 4,5 / 15) → nắp cống, song chắn rác,
  // lá khô vẫn nhiều như trước.
  groundPerCell: 0.073,   // lá khô giữ mật độ cũ (0,165 × 2 / 4,5)
  wallEvery: 2.6,
  wallChance: 0.7,
  ground: [
    // Bỏ nắp cống, song chắn rác thoát nước cả 4 map (người dùng 2026-12-21): chỉ còn lá khô
    { id: D.Leaves, w: 1.4, weight: 2 },
  ],
  wall: [
    { id: D.Khoan, w: 0.32, h: 0.42, y: [1.1, 1.8], weight: 3 }, { id: D.HutHam, w: 0.3, h: 0.4, y: [1.1, 1.8], weight: 3 },
    { id: D.ChoThue, w: 0.42, h: 0.56, y: [1.2, 1.7], weight: 1.5 }, { id: D.Streak, w: 1.4, h: 2.6, y: [3.2, 5.5], weight: 2.5 },
    { id: D.Moss, w: 2.6, h: 0.7, y: [0.32, 0.32], weight: 3 }, { id: D.Torn, w: 0.7, h: 0.8, y: [1.2, 1.9], weight: 1.5 },
    { id: D.CamDo, w: 1.3, h: 0.45, y: [1.3, 2.0], weight: 1 }, { id: D.CamRac, w: 1.1, h: 0.4, y: [0.9, 1.4], weight: 1 },
  ],
};

/** Không đặt nắp cống / song chắn rác trong chừng này m quanh điểm xuất phát phe Công. */
const SPAWN_CLEAR = 8;

/** Mặt đất riêng từng map (thay `groundPerCell`, `ground` của DECAL_TUNING); `max`: số tối đa của một loại cả map. */
export interface GroundTuning { groundPerCell: number; ground: { id: number; w: number; weight: number }[]; max?: Partial<Record<number, number>> }
export const DECAL_GROUND_BY_MAP: Record<string, GroundTuning> = {
  // Huế: sân, phố lát đá sạch (người dùng 2026-12-13: sàn bẩn quá) — lá khô, chỉ vài nắp cống / song chắn rác
  hue: {
    groundPerCell: 0.07,
    ground: [
      { id: D.Leaves, w: 1.4, weight: 4 },
    ],
  },
};

/** Loại vết dán (đặt tên được trong test). */
export const DECAL_ID = { Oil: D.Oil, Manhole: D.Manhole, Drain: D.Drain, Crack: D.Crack, Patch: D.Patch, Leaves: D.Leaves, Stain: D.Stain, Skid: D.Skid } as const;

// ───────────── Ảnh gộp ─────────────

function rng(seed: number) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

function drawAtlas(): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = c.height = ATLAS * CELL_PX;
  const g = c.getContext('2d')!;
  const r = rng(91);
  const S = CELL_PX;
  const cell = (id: number, f: () => void) => {
    g.save();
    g.translate((id % ATLAS) * S, Math.floor(id / ATLAS) * S);
    g.beginPath(); g.rect(0, 0, S, S); g.clip();
    f();
    g.restore();
  };
  const blob = (x: number, y: number, rad: number, color: string, n = 28, a0 = 0.5) => {
    for (let i = 0; i < n; i++) {
      const a = r() * Math.PI * 2, d = r() * rad * 0.65, rr = rad * (0.25 + r() * 0.45);
      const gr = g.createRadialGradient(x + Math.cos(a) * d, y + Math.sin(a) * d, 0, x + Math.cos(a) * d, y + Math.sin(a) * d, rr);
      gr.addColorStop(0, color.replace('A', String(a0 * (0.4 + r() * 0.6)))); gr.addColorStop(1, color.replace('A', '0'));
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
    }
  };
  const paper = (bg: string, lines: [string, string, number][], tilt: number) => {
    g.translate(S / 2, S / 2); g.rotate(tilt); g.translate(-S / 2, -S / 2);
    const w = S * 0.72, h = S * 0.94, x = (S - w) / 2, y = (S - h) / 2;
    g.fillStyle = bg; g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(90,70,40,0.18)';   // giấy cũ, ố
    for (let i = 0; i < 40; i++) g.fillRect(x + r() * w, y + r() * h, 2 + r() * 10, 2 + r() * 10);
    let ty = y + 34;
    for (const [t, col, px] of lines) {
      g.fillStyle = col; g.font = `bold ${px}px Arial, sans-serif`; g.textAlign = 'center';
      g.fillText(t, S / 2, ty, w - 12); ty += px + 12;
    }
    // Mép rách
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 14; i++) g.fillRect(x + r() * w, y + h - 6 - r() * 10, 6 + r() * 14, 20);
    g.globalCompositeOperation = 'source-over';
  };

  cell(D.Oil, () => blob(S / 2, S / 2, S * 0.42, 'rgba(12,10,8,A)', 40, 0.55));
  cell(D.Manhole, () => {
    const cx = S / 2, R = S * 0.46;
    g.fillStyle = '#2e2c2a'; g.beginPath(); g.arc(cx, cx, R, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#55524d'; g.lineWidth = 7; g.beginPath(); g.arc(cx, cx, R - 5, 0, Math.PI * 2); g.stroke();
    g.strokeStyle = '#3f3c38'; g.lineWidth = 3;
    g.save(); g.beginPath(); g.arc(cx, cx, R - 14, 0, Math.PI * 2); g.clip();   // vân lưới chỉ trong nắp
    for (let i = -6; i <= 6; i++) {
      g.beginPath(); g.moveTo(cx + i * 15, cx - R + 18); g.lineTo(cx + i * 15, cx + R - 18); g.stroke();
      g.beginPath(); g.moveTo(cx - R + 18, cx + i * 15); g.lineTo(cx + R - 18, cx + i * 15); g.stroke();
    }
    g.restore();
    g.fillStyle = '#2e2c2a'; g.fillRect(cx - 70, cx - 16, 140, 32);
    g.fillStyle = '#6a665f'; g.font = 'bold 20px Arial'; g.textAlign = 'center'; g.fillText('THOÁT NƯỚC', cx, cx + 7);
    blob(cx, cx, R, 'rgba(90,60,30,A)', 10, 0.25);   // gỉ
  });
  cell(D.Drain, () => {
    g.fillStyle = '#4b4843'; g.fillRect(20, 70, S - 40, S - 140);
    g.fillStyle = '#121110';
    for (let x = 34; x < S - 40; x += 18) g.fillRect(x, 82, 9, S - 164);
  });
  cell(D.Crack, () => {
    g.strokeStyle = 'rgba(15,13,11,0.75)'; g.lineCap = 'round';
    const crack = (x: number, y: number, a: number, len: number, w: number, depth: number) => {
      g.lineWidth = w; g.beginPath(); g.moveTo(x, y);
      for (let i = 0; i < len; i++) { a += (r() - 0.5) * 0.7; x += Math.cos(a) * 9; y += Math.sin(a) * 9; g.lineTo(x, y); }
      g.stroke();
      if (depth > 0) for (let k = 0; k < 2; k++) crack(x, y, a + (r() - 0.5) * 2, len * 0.6, w * 0.6, depth - 1);
    };
    crack(20, S / 2, 0, 12, 3.2, 2); crack(S / 2, 20, Math.PI / 2, 10, 2.4, 1);
  });
  cell(D.Patch, () => {
    g.fillStyle = 'rgba(20,20,22,0.45)';
    g.beginPath(); g.moveTo(30, 40);
    for (const [x, y] of [[220, 30], [232, 140], [210, 228], [48, 220], [24, 120]]) g.lineTo(x + (r() - 0.5) * 16, y + (r() - 0.5) * 16);
    g.closePath(); g.fill();
    g.strokeStyle = 'rgba(10,10,10,0.5)'; g.lineWidth = 3; g.stroke();
  });
  cell(D.Leaves, () => {
    for (let i = 0; i < 90; i++) {
      const a = r() * Math.PI * 2, d = Math.sqrt(r()) * S * 0.42;
      g.fillStyle = ['rgba(120,82,40,0.85)', 'rgba(150,110,50,0.8)', 'rgba(90,100,45,0.8)', 'rgba(70,50,30,0.7)'][i % 4];
      g.save(); g.translate(S / 2 + Math.cos(a) * d, S / 2 + Math.sin(a) * d); g.rotate(r() * 6);
      g.beginPath(); g.ellipse(0, 0, 5 + r() * 6, 2.5 + r() * 3, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
  });
  cell(D.Stain, () => blob(S / 2, S / 2, S * 0.46, 'rgba(30,26,20,A)', 30, 0.3));
  cell(D.Skid, () => {
    for (const off of [-34, 34]) {
      g.strokeStyle = 'rgba(14,13,12,0.45)'; g.lineWidth = 22; g.beginPath();
      g.moveTo(10, S / 2 + off); g.bezierCurveTo(S * 0.35, S / 2 + off - 30, S * 0.65, S / 2 + off + 30, S - 10, S / 2 + off); g.stroke();
    }
  });
  cell(D.Khoan, () => paper('#f4f1e6', [['KHOAN CẮT', '#c4141b', 34], ['BÊ TÔNG', '#c4141b', 34], ['09xx xxx xxx', '#1a1a1a', 24]], -0.05));
  cell(D.HutHam, () => paper('#f2dc4c', [['HÚT HẦM', '#111', 34], ['CẦU', '#111', 40], ['09xx xxx xxx', '#b0121a', 24]], 0.06));
  cell(D.ChoThue, () => paper('#fbfbf6', [['CHO THUÊ', '#1d3f9a', 32], ['PHÒNG', '#1d3f9a', 32], ['Liên hệ:', '#222', 20], ['09xx xxx xxx', '#222', 22]], -0.02));
  cell(D.Streak, () => {
    for (let i = 0; i < 26; i++) {
      const x = 20 + r() * (S - 40), w = 4 + r() * 16, len = S * (0.35 + r() * 0.65);
      const gr = g.createLinearGradient(0, 0, 0, len);
      gr.addColorStop(0, 'rgba(35,32,26,0.45)'); gr.addColorStop(1, 'rgba(35,32,26,0)');
      g.fillStyle = gr; g.fillRect(x, 0, w, len);
    }
  });
  cell(D.Moss, () => {
    const gr = g.createLinearGradient(0, S, 0, 0);
    gr.addColorStop(0, 'rgba(48,56,30,0.7)'); gr.addColorStop(0.55, 'rgba(48,56,30,0.25)'); gr.addColorStop(1, 'rgba(48,56,30,0)');
    g.fillStyle = gr; g.fillRect(0, 0, S, S);
    for (let i = 0; i < 18; i++) blob(r() * S, S - r() * S * 0.4, 30, 'rgba(36,44,22,A)', 1, 0.5);
  });
  cell(D.Torn, () => {
    for (let i = 0; i < 9; i++) {
      g.fillStyle = ['#e9e4d6', '#d8d2c0', '#f1ead0'][i % 3];
      g.save(); g.translate(40 + r() * (S - 80), 40 + r() * (S - 80)); g.rotate((r() - 0.5) * 0.6);
      g.fillRect(-30 - r() * 30, -20 - r() * 30, 50 + r() * 50, 40 + r() * 50); g.restore();
    }
    g.fillStyle = 'rgba(80,70,50,0.25)'; for (let i = 0; i < 60; i++) g.fillRect(r() * S, r() * S, 3, 3);
  });
  const stencil = (t: string, col: string, px: number) => {
    g.fillStyle = col; g.font = `bold ${px}px Arial, sans-serif`; g.textAlign = 'center';
    g.fillText(t, S / 2, S / 2 + px * 0.35, S - 12);
    g.globalCompositeOperation = 'destination-out';   // sơn bong tróc
    for (let i = 0; i < 70; i++) g.fillRect(r() * S, r() * S, 3 + r() * 8, 2 + r() * 5);
    g.globalCompositeOperation = 'source-over';
  };
  cell(D.CamDo, () => stencil('CẤM ĐỖ XE', 'rgba(185,22,22,0.9)', 54));
  cell(D.CamRac, () => stencil('CẤM ĐỔ RÁC', 'rgba(25,25,25,0.85)', 48));
  return c;
}

// ───────────── Rải vết dán ─────────────

interface Quad { o: THREE.Vector3; u: THREE.Vector3; v: THREE.Vector3; n: THREE.Vector3; id: number }

function pick<T extends { weight: number }>(list: T[], r: () => number): T {
  let t = r() * list.reduce((a, b) => a + b.weight, 0);
  for (const it of list) if ((t -= it.weight) <= 0) return it;
  return list[list.length - 1];
}
const insideXZ = (b: AABB, x: number, z: number, pad: number) =>
  x > b.minX - pad && x < b.maxX + pad && z > b.minZ - pad && z < b.maxZ + pad;
const openCell = (map: MapData, x: number, z: number) => {
  const c = Math.floor((x - ORIGIN) / CELL), r = Math.floor((z - ORIGIN) / CELL);
  return r >= 0 && c >= 0 && r < GRID && c < GRID && map.grid[r][c] !== '#';
};

/**
 * Mặt đất thật dưới mỗi ô 0,5 m (từ hình .glb): độ cao và có phải mặt cứng (đường, vỉa hè, sân lát: màu xám /
 * be ít bão hòa) hay không (cỏ, thảm, vạch sơn khu bom). Vết dán chỉ nằm trên mặt cứng, đúng độ cao của mặt.
 */
interface Ground { at(x: number, z: number): number | null }

/**
 * Map từ mô hình có sẵn (Đà Nẵng, MapData.radarFromNav): mặt đất không ở y = 0 (cả map nâng lên), mặt đường dùng ảnh
 * bề mặt chứ không tô màu theo đỉnh, tường không mang vật liệu 'env'. Nhận mặt cứng / mặt tường theo tên vật liệu.
 */
export const MESH_MAP_SURFACES = {
  hard: ['road', 'paving', 'paving_b', 'concrete_floor', 'hall_floor'],
  wall: /^(plaster|brick|concrete|hall_wall|sandstone|stucco)/,
};
/** Cách nhận bề mặt: base = độ cao mặt đất; hard / wall: theo tên vật liệu (null: theo màu đỉnh / vật liệu 'env'). */
interface Surfaces { base: number; hard: ((name: string) => boolean) | null; wall: ((name: string) => boolean) | null }
const PLAIN: Surfaces = { base: 0, hard: null, wall: null };
const matName = (m: THREE.Mesh) => (Array.isArray(m.material) ? '' : (m.material as THREE.Material).name);

function groundOf(visual: THREE.Object3D | null, sf: Surfaces = PLAIN): Ground | null {
  if (!visual) return null;
  const RES = 0.5, N = Math.ceil((GRID * CELL) / RES);
  const hgt = new Float32Array(N * N).fill(-99), hard = new Uint8Array(N * N);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const col = new THREE.Color();
  visual.updateMatrixWorld(true);
  visual.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const pos = m.geometry.attributes.position, clr = m.geometry.attributes.color, index = m.geometry.index;
    if (!pos) return;
    const hardMat = sf.hard ? sf.hard(matName(m)) : false;
    const n = index ? index.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      const ia = index ? index.getX(i) : i, ib = index ? index.getX(i + 1) : i + 1, ic = index ? index.getX(i + 2) : i + 2;
      a.fromBufferAttribute(pos, ia).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, ib).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, ic).applyMatrix4(m.matrixWorld);
      const y = (a.y + b.y + c.y) / 3;
      if (y > sf.base + 1.2 || y < sf.base - 3) continue;
      e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
      const len = e1.length();
      if (len < 1e-6 || Math.abs(e1.y) / len < 0.95) continue;   // chỉ mặt nằm ngang
      let isHard = hardMat ? 1 : 0;
      if (clr && !sf.hard) {
        col.setRGB(clr.getX(ia), clr.getY(ia), clr.getZ(ia));
        const mx = Math.max(col.r, col.g, col.b), mn = Math.min(col.r, col.g, col.b);
        isHard = mx > 0 && (mx - mn) / mx < 0.3 ? 1 : 0;
      }
      const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) - ORIGIN) / RES)), x1 = Math.min(N - 1, Math.floor((Math.max(a.x, b.x, c.x) - ORIGIN) / RES));
      const z0 = Math.max(0, Math.floor((Math.min(a.z, b.z, c.z) - ORIGIN) / RES)), z1 = Math.min(N - 1, Math.floor((Math.max(a.z, b.z, c.z) - ORIGIN) / RES));
      for (let gz = z0; gz <= z1; gz++) for (let gx = x0; gx <= x1; gx++) {
        const px = ORIGIN + (gx + 0.5) * RES, pz = ORIGIN + (gz + 0.5) * RES;
        // Điểm trong tam giác (theo mặt bằng x–z)
        const d1 = (px - b.x) * (a.z - b.z) - (a.x - b.x) * (pz - b.z);
        const d2 = (px - c.x) * (b.z - c.z) - (b.x - c.x) * (pz - c.z);
        const d3 = (px - a.x) * (c.z - a.z) - (c.x - a.x) * (pz - a.z);
        if ((d1 < 0 || d2 < 0 || d3 < 0) && (d1 > 0 || d2 > 0 || d3 > 0)) continue;
        const k = gz * N + gx;
        if (y >= hgt[k]) { hgt[k] = y; hard[k] = isHard; }
      }
    }
  });
  return {
    at(x, z) {
      const gx = Math.floor((x - ORIGIN) / RES), gz = Math.floor((z - ORIGIN) / RES);
      if (gx < 0 || gz < 0 || gx >= N || gz >= N) return null;
      const k = gz * N + gx;
      return hard[k] && hgt[k] > -99 ? hgt[k] : null;
    },
  };
}

/**
 * Dò mặt tường thật trong hình .glb (hộp va chạm của nhà là hộp bọc ngoài, ban công / mái hiên nhô ra thì mặt
 * hộp cách tường cả mét). Tam giác đứng chia vào lưới ô 2 m theo mặt bằng → mỗi tia chỉ thử vài trăm tam giác.
 */
interface Walls { hit(o: THREE.Vector3, d: THREE.Vector3, maxT: number): { t: number; env: boolean; facing: number } | null }
function wallsOf(visual: THREE.Object3D | null, sf: Surfaces = PLAIN): Walls | null {
  if (!visual) return null;
  const B = 2, tri: number[] = [], env: boolean[] = [], buckets = new Map<number, number[]>();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const key = (x: number, z: number) => Math.floor(x / B) * 4096 + Math.floor(z / B);
  visual.updateMatrixWorld(true);
  visual.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.visible) return;
    const isEnv = sf.wall ? sf.wall(matName(m)) : matName(m) === 'env';
    const pos = m.geometry.attributes.position, index = m.geometry.index;
    if (!pos) return;
    const n = index ? index.count : pos.count;
    for (let i = 0; i < n; i += 3) {
      a.fromBufferAttribute(pos, index ? index.getX(i) : i).applyMatrix4(m.matrixWorld);
      b.fromBufferAttribute(pos, index ? index.getX(i + 1) : i + 1).applyMatrix4(m.matrixWorld);
      c.fromBufferAttribute(pos, index ? index.getX(i + 2) : i + 2).applyMatrix4(m.matrixWorld);
      if (Math.min(a.y, b.y, c.y) > sf.base + 6) continue;
      e1.subVectors(b, a); e2.subVectors(c, a); e1.cross(e2);
      const len = e1.length();
      if (len < 1e-6 || Math.abs(e1.y) / len > 0.3) continue;   // chỉ mặt đứng
      const id = env.length;
      tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      env.push(isEnv);
      const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z);
      for (let x = Math.floor(x0 / B); x <= Math.floor(x1 / B); x++) for (let z = Math.floor(z0 / B); z <= Math.floor(z1 / B); z++) {
        const k = x * 4096 + z;
        let l = buckets.get(k);
        if (!l) buckets.set(k, (l = []));
        l.push(id);
      }
    }
  });
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), p = new THREE.Vector3(), q = new THREE.Vector3(), s = new THREE.Vector3();
  return {
    hit(o, d, maxT) {
      const seen = new Set<number>();
      let best: { t: number; env: boolean; facing: number } | null = null;
      for (const end of [0, 0.5, 1]) {
        const l = buckets.get(key(o.x + d.x * maxT * end, o.z + d.z * maxT * end));
        if (!l) continue;
        for (const id of l) {
          if (seen.has(id)) continue;
          seen.add(id);
          const k = id * 9;
          v0.set(tri[k], tri[k + 1], tri[k + 2]); v1.set(tri[k + 3], tri[k + 4], tri[k + 5]); v2.set(tri[k + 6], tri[k + 7], tri[k + 8]);
          // Möller–Trumbore
          e1.subVectors(v1, v0); e2.subVectors(v2, v0); p.crossVectors(d, e2);
          const det = e1.dot(p);
          if (Math.abs(det) < 1e-9) continue;
          s.subVectors(o, v0);
          const u = s.dot(p) / det;
          if (u < 0 || u > 1) continue;
          q.crossVectors(s, e1);
          const v = d.dot(q) / det;
          if (v < 0 || u + v > 1) continue;
          const t = e2.dot(q) / det;
          if (t <= 0 || t > maxT || (best && t >= best.t)) continue;
          // Hướng mặt so với tia (−1 = mặt nhìn thẳng vào tia)
          const nrm = e1.clone().cross(e2).normalize();
          best = { t, env: env[id], facing: nrm.dot(d) };
        }
      }
      return best;
    },
  };
}

/** Vị trí các vết dán (mặt đất rồi tường) của bản đồ; ground / walls = null: map dựng bằng hộp. */
export function placeQuads(map: MapData, ground: Ground | null, walls: Walls | null, sf: Surfaces = PLAIN): Quad[] {
  const T = DECAL_TUNING, G: GroundTuning = DECAL_GROUND_BY_MAP[map.id] ?? T;
  const count = new Map<number, number>();
  const r = rng([...map.id].reduce((a, ch) => a * 31 + ch.charCodeAt(0), 7));
  const out: Quad[] = [];
  const shapes = map.shapes;
  // Mặt đất
  let open = 0;
  for (let rr = 0; rr < GRID; rr++) for (let c = 0; c < GRID; c++) if (map.grid[rr][c] !== '#') open++;
  const groundN = Math.round(open * G.groundPerCell);
  for (let i = 0, tries = 0; i < groundN && tries < groundN * 8; tries++) {
    const x = ORIGIN + r() * GRID * CELL, z = ORIGIN + r() * GRID * CELL;
    const kind = pick(G.ground, r), w = kind.w * (0.75 + r() * 0.5);
    if ((count.get(kind.id) ?? 0) >= (G.max?.[kind.id] ?? Infinity)) continue;
    if (!openCell(map, x, z) || floorAt(x, z) < -0.05) continue;
    if (!sf.hard && shapes.some((b) => insideXZ(b, x, z, w * 0.5))) continue;
    // Cả tâm lẫn 4 góc trên mặt cứng, cùng một độ cao (không vắt qua bậc, mép cỏ)
    let gy = 0;
    if (ground) {
      const hs = [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([sx, sz]) => ground.at(x + sx * w * 0.4, z + sz * w * 0.4));
      if (hs.some((h) => h === null || Math.abs(h - hs[0]!) > 0.03)) continue;
      gy = hs[0]!;
    }
    // Map nâng cả lên: nền đặc dưới mặt phố cũng là hộp va chạm → chỉ tránh vật nhô lên khỏi mặt đất chỗ này
    if (sf.hard && shapes.some((b) => insideXZ(b, x, z, w * 0.5) && b.maxY > gy + 0.05 && b.minY < gy + 2)) continue;
    const a = kind.id === D.Manhole || kind.id === D.Drain ? Math.round(r() * 4) * Math.PI / 2 : r() * Math.PI * 2;
    // u × v hướng lên (nhìn từ trên xuống chữ không bị ngược)
    const u = new THREE.Vector3(-Math.cos(a), 0, -Math.sin(a)).multiplyScalar(w);
    const v = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a)).multiplyScalar(w);
    // Nắp cống / song chắn rác không nằm giữa chỗ xuất phát phe Công (người dùng 2026-12-20). Vẫn tính lượt như cũ
    // (không `continue`) để chuỗi ngẫu nhiên và vị trí các vết dán khác giữ nguyên.
    const nearSpawn = (kind.id === D.Manhole || kind.id === D.Drain)
      && map.spawns.attack.some((sp) => Math.hypot(sp.x - x, sp.z - z) < SPAWN_CLEAR);
    if (!nearSpawn) out.push({ o: new THREE.Vector3(x, gy + 0.012 + i * 1e-5, z), u, v, n: new THREE.Vector3(0, 1, 0), id: kind.id });
    count.set(kind.id, (count.get(kind.id) ?? 0) + 1);
    i++;
  }
  // Tường: mặt ngoài của khối nhà (hộp "tường" cao ≥ 3 m, rộng ≥ 2 m) nhìn ra ô đi được
  const faces: [number, number][] = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (const b of shapes) {
    if (b.kind !== 'wall' || b.maxY - b.minY < 3 || b.minY > sf.base + 0.3 || b.maxY < sf.base + 3) continue;
    if (Math.min(b.maxX - b.minX, b.maxZ - b.minZ) < 2) continue;
    for (const [fx, fz] of faces) {
      const along = fx !== 0 ? b.maxZ - b.minZ : b.maxX - b.minX;
      const steps = Math.floor(along / T.wallEvery);
      for (let k = 0; k < steps; k++) {
        if (r() > T.wallChance) continue;
        const kind = pick(T.wall, r);
        // Thử vài chỗ trong đoạn tường này (tường có gờ, khung cửa, chân tường dày: nhiều chỗ không phẳng)
        for (let tryN = 0; tryN < 6; tryN++) {
          const q = tryPlaceOnWall(map, b, fx, fz, (k + r()) / steps, kind, r, walls, sf.base);
          if (q) {
            // Tháp trên đảo giữa hồ Hà Nội có tâm (44, 0), chân đế rộng 3,6 m.
            // Người dùng 2026-12-21: bỏ hết mọi hình dán trên tháp (cả thân tháp, không chỉ chân đế)
            if (map.id === 'ha_noi' && Math.abs(q.o.x - 44) <= 3.5 && Math.abs(q.o.z) <= 3.5) break;
            // Bỏ sọc ố đen, giữ chuỗi ngẫu nhiên và vị trí các hình dán khác.
            const cleanWall = map.id === 'hue' && cleanMonumentWall(q.o.x, q.o.z);
            if (q.id !== D.Streak && (!cleanWall || q.id === D.Moss)) out.push(q);
            break;
          }
        }
      }
    }
  }
  return out;
}

/** Một tờ dán trên mặt tường (fx, fz) của hộp nhà `b`, ở vị trí `t` (0..1) dọc mặt; null nếu chỗ đó không hợp. */
function tryPlaceOnWall(map: MapData, b: AABB, fx: number, fz: number, t: number, kind: typeof DECAL_TUNING.wall[number],
  r: () => number, walls: Walls | null, base = 0): Quad | null {
  const shapes = map.shapes;
  const px = fx > 0 ? b.maxX : fx < 0 ? b.minX : b.minX + t * (b.maxX - b.minX);
  const pz = fz > 0 ? b.maxZ : fz < 0 ? b.minZ : b.minZ + t * (b.maxZ - b.minZ);
  const y = base + kind.y[0] + r() * (kind.y[1] - kind.y[0]);
  if (y + kind.h / 2 > b.maxY - 0.2) return null;
  // Trước mặt tường phải là chỗ đi được, không bị nhà / vật khác che
  const ox = px + fx * 0.6, oz = pz + fz * 0.6;
  if (!openCell(map, ox, oz) || shapes.some((s) => s !== b && insideXZ(s, ox, oz, 0) && s.minY < y && s.maxY > y)) return null;
  const w = kind.w * (0.85 + r() * 0.3);
  // Hai đầu tấm dán vẫn trên mặt tường này
  const half = w / 2 + 0.05;
  const lo = fx !== 0 ? b.minZ : b.minX, hi = fx !== 0 ? b.maxZ : b.maxX, mid = fx !== 0 ? pz : px;
  if (mid - half < lo || mid + half > hi) return null;
  const n = new THREE.Vector3(fx, 0, fz);
  const u = new THREE.Vector3(fz, 0, -fx).multiplyScalar(w);   // ngang, nhìn từ ngoài vào: trái → phải
  const v = new THREE.Vector3(0, kind.h, 0);
  let depth = 0;   // mặt tường thật lùi vào trong mặt hộp bao nhiêu
  if (walls) {
    // Bắn 5 tia từ ngoài vào (tâm + 4 góc): phải trúng mặt tường của map (không phải kính, biển hiệu),
    // mặt hướng ra ngoài, và cùng một độ sâu → tờ giấy nằm phẳng trên một mảng tường liền
    const dir = n.clone().negate();
    const ts: number[] = [];
    for (const [su, sv] of [[0, 0], [-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      const o = new THREE.Vector3(px + fx * 1.6, y, pz + fz * 1.6).addScaledVector(u, su).addScaledVector(v, sv);
      const h = walls.hit(o, dir, 4);
      if (!h || !h.env || h.facing > -0.9) return null;
      ts.push(h.t);
    }
    if (Math.max(...ts) - Math.min(...ts) > 0.03) return null;
    depth = ts[0] - 1.6;
  }
  const off = depth - 0.012;
  return { o: new THREE.Vector3(px - fx * off, y, pz - fz * off), u, v, n, id: kind.id };
}

/** Lưới vết dán của bản đồ (một lệnh vẽ). Tên 'decals' để bật / tắt theo mức đồ họa. */
export function buildDecals(map: MapData, visual: THREE.Object3D | null = null): THREE.Mesh {
  let sf = PLAIN;
  if (map.radarFromNav) {
    const ys = [...map.spawns.attack, ...map.spawns.defend].map((p) => p.y ?? 0).sort((a, b) => a - b);
    const hard = new Set(MESH_MAP_SURFACES.hard);
    sf = { base: ys[Math.floor(ys.length / 2)] ?? 0, hard: (n) => hard.has(n), wall: (n) => MESH_MAP_SURFACES.wall.test(n) };
  }
  const quads = placeQuads(map, groundOf(visual, sf), wallsOf(visual, sf), sf);
  const pos: number[] = [], nrm: number[] = [], uv: number[] = [], idx: number[] = [];
  const inv = 1 / ATLAS, pad = 2 / (ATLAS * CELL_PX);
  quads.forEach((q, i) => {
    const u0 = (q.id % ATLAS) * inv + pad, u1 = u0 + inv - 2 * pad;
    // Ảnh canvas lật dọc khi dán (flipY): hàng 0 của ảnh gộp ở trên cùng
    const v1 = 1 - Math.floor(q.id / ATLAS) * inv - pad, v0 = v1 - inv + 2 * pad;
    const hu = q.u.clone().multiplyScalar(0.5), hv = q.v.clone().multiplyScalar(0.5);
    for (const [su, sv, tu, tv] of [[-1, -1, u0, v0], [1, -1, u1, v0], [1, 1, u1, v1], [-1, 1, u0, v1]]) {
      const p = q.o.clone().addScaledVector(hu, su).addScaledVector(hv, sv);
      pos.push(p.x, p.y, p.z); nrm.push(q.n.x, q.n.y, q.n.z); uv.push(tu, tv);
    }
    const b = i * 4;
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);   // u × v cùng hướng pháp tuyến → mặt trước nhìn ra ngoài
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeBoundingSphere();
  const tex = new THREE.CanvasTexture(drawAtlas());
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const mat = new THREE.MeshStandardMaterial({
    map: tex, transparent: true, depthWrite: false, roughness: 0.92,
    // Khoảng đẩy cố định, nhỏ hơn cửa và mái hiên (NUDGE ở hue/decor.ts): tờ giấy khuất sau cửa thì vẫn khuất
    polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -4,
  });
  mat.name = 'decal_atlas';
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'decals';
  mesh.userData.hq = true;
  mesh.receiveShadow = true;
  mesh.renderOrder = 1;
  return mesh;
}
