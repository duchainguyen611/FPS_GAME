import { floorAt, insideSolid, rampNormal, type AABB, type Vec3 } from '../world/collision';
import type { GrenadeId } from './weapons';

/**
 * Vật lý lựu đạn thuần (không Three.js, không DOM): dùng chung cho lựu thật trong game,
 * cho bot tính trước đường ném và cho script sinh kho điểm ném chạy trong Node (§8.1).
 */
export const GRENADE_RULES = {
  gravity: 9,
  fuse: 1.6,            // lựu chớp: nổ đúng giờ (kể cả trên không); lựu nổ: hết giờ VÀ đã chạm đất / mặt phẳng
  smokeDuration: 18,
  smokeRadius: 3.6,
  fireDuration: 7,
  fireRadius: 3,
  fireDps: 40,
  heDamage: 98,
  heRadius: 9,
  molotovAirTime: 2.2,  // bay quá lâu thì nổ trên không, không cháy
  // Lựu mồi (người dùng 2026-12-11): chạm đất nằm yên thì giả tiếng súng của khẩu mạnh nhất người ném mang theo
  decoyDuration: 15,    // giây phát tiếng súng giả, hết thì tự nổ nhỏ
  decoyGap: [0.7, 2.4] as [number, number],   // nghỉ giữa hai loạt bắn giả (giây)
  decoyBurst: [2, 5] as [number, number],     // số viên mỗi loạt của súng tự động (súng bắn từng phát: 1–2 viên)
  decoyDamage: 6,       // sát thương tối đa khi tự nổ, đứng sát ngay trên quả lựu
  decoyRadius: 2.5,     // bán kính tự nổ (m)
  decoyHitDamage: 1,    // ném trúng thẳng người
  decoyMaskRadius: 14,  // đứng trong bán kính này lúc lựu đang bắn: tiếng bước chân, gỡ bom bị át
  decoyBlip: 2,         // chấm giả trên radar địch còn hiện bao lâu sau phát bắn giả cuối (giây)
};

const _n = { x: 0, y: 0, z: 0 };

/** Bán kính quả lựu (m). */
export const R = 0.06;

/** Lưới chia ô cho các hộp va chạm: mỗi lần kiểm tra chỉ xét vài hộp gần đó. */
interface BoxGrid { cells: AABB[][]; minX: number; minZ: number; nx: number; nz: number; top: number; all: AABB[] }
// Ô 1 m: map nhập từ mô hình (Sài Gòn 20.000 hộp, Đà Nẵng 13.700) dồn hàng trăm hộp vào một ô 4 m — mỗi lần bot tính đường
// ném (mô phỏng hàng chục quả lựu) tốn tới gần 100 ms. Ô nhỏ chỉ đổi tốc độ tìm hộp, không đổi đường bay.
const GRID_CELL = 1;
const grids = new WeakMap<AABB[], BoxGrid>();

function gridOf(boxes: AABB[]): BoxGrid {
  let g = grids.get(boxes);
  if (g && g.all.length === boxes.length) return g;
  let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity, top = 0;
  for (const b of boxes) { minX = Math.min(minX, b.minX); minZ = Math.min(minZ, b.minZ); maxX = Math.max(maxX, b.maxX); maxZ = Math.max(maxZ, b.maxZ); top = Math.max(top, b.maxY); }
  if (!boxes.length) { minX = minZ = 0; maxX = maxZ = 1; }
  // Chừa mép: quả lựu chạm mặt ngoài của hộp ngoài cùng thì tâm nằm ngoài khung hộp, vẫn phải tìm ra hộp đó
  minX -= 0.1; minZ -= 0.1; maxX += 0.1; maxZ += 0.1;
  const nx = Math.max(1, Math.ceil((maxX - minX) / GRID_CELL)), nz = Math.max(1, Math.ceil((maxZ - minZ) / GRID_CELL));
  const cells: AABB[][] = Array.from({ length: nx * nz }, () => []);
  for (const b of boxes) {
    if (b.noShot) continue;   // chỉ chặn người đi (mép hồ, phần trên nóc nhà): lựu bay qua
    const c0 = Math.max(0, Math.floor((b.minX - R - minX) / GRID_CELL)), c1 = Math.min(nx - 1, Math.floor((b.maxX + R - minX) / GRID_CELL));
    const r0 = Math.max(0, Math.floor((b.minZ - R - minZ) / GRID_CELL)), r1 = Math.min(nz - 1, Math.floor((b.maxZ + R - minZ) / GRID_CELL));
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) cells[r * nx + c].push(b);
  }
  g = { cells, minX, minZ, nx, nz, top, all: boxes };
  grids.set(boxes, g);
  return g;
}

function hitsBox(boxes: AABB[], p: Vec3, pad = R): AABB | null {
  const g = gridOf(boxes);
  if (p.y - pad > g.top) return null;
  const c = Math.floor((p.x - g.minX) / GRID_CELL), r = Math.floor((p.z - g.minZ) / GRID_CELL);
  if (c < 0 || r < 0 || c >= g.nx || r >= g.nz) return null;
  for (const b of g.cells[r * g.nx + c]) {
    if (insideSolid(b, p.x, p.y, p.z, pad)) return b;
  }
  return null;
}

/**
 * Điểm thả lựu: từ mắt ra trước `offset` mét theo hướng ném, nhưng dừng lại trước tường.
 * Đứng sát tường mà thả thẳng ở `offset` thì quả lựu nằm trong tường, mọi hướng đều bị chặn nên dính luôn ở đó.
 */
export function throwOrigin(eye: Vec3, dir: Vec3, offset: number, boxes: AABB[]): Vec3 {
  const at = (d: number) => ({ x: eye.x + dir.x * d, y: eye.y + dir.y * d, z: eye.z + dir.z * d });
  const steps = 10, pad = R + 0.005;   // chừa thêm 5 mm: vị trí gửi qua mạng bị làm tròn tới mm
  let free = 0;
  for (let i = 1; i <= steps; i++) {
    const d = (offset * i) / steps;
    if (hitsBox(boxes, at(d), pad)) return at(free);
    free = d;
  }
  return at(offset);
}

/** Lựu nổ phát nổ chưa: hết ngòi và đã chạm đất / mặt phẳng ít nhất một lần (chạm tường không tính). */
export function heReady(age: number, grounded: boolean): boolean {
  return grounded && age >= GRENADE_RULES.fuse;
}

/**
 * Một bước vật lý của lựu (3 bước con): trọng lực, nảy khi chạm tường/đất.
 * Dùng chung cho lựu thật và cho bot tính trước đường ném.
 */
export function integrateGrenade(pos: Vec3, vel: Vec3, dt: number, boxes: AABB[]): { landed: boolean; bounce: number } {
  const G = GRENADE_RULES;
  let landed = false, bounce = 0;
  const steps = 3;
  const h = dt / steps;
  for (let k = 0; k < steps; k++) {
    vel.y -= G.gravity * h;
    // Chạm mặt dốc: nảy theo pháp tuyến mặt nghiêng (lăn / trượt xuống dốc)
    const px = pos.x, py = pos.y, pz = pos.z;
    pos.x += vel.x * h; pos.y += vel.y * h; pos.z += vel.z * h;
    const rb = hitsBox(boxes, pos);
    pos.x = px; pos.y = py; pos.z = pz;
    if (rb?.ramp && !insideSolid(rb, px, py, pz, R) && py - R >= rb.minY) {
      rampNormal(rb, _n);
      const vn = vel.x * _n.x + vel.y * _n.y + vel.z * _n.z;
      if (vn < 0) {
        landed = true;
        if (-vn > 1) {
          // Va mạnh: nảy lên 30 % vận tốc pháp tuyến, mất bớt vận tốc dọc mặt
          if (-vn > 1.5) bounce = Math.max(bounce, -vn);
          const tx = vel.x - vn * _n.x, ty = vel.y - vn * _n.y, tz = vel.z - vn * _n.z;
          vel.x = tx * 0.75 - 0.3 * vn * _n.x; vel.y = ty * 0.75 - 0.3 * vn * _n.y; vel.z = tz * 0.75 - 0.3 * vn * _n.z;
        } else {
          // Đang lăn trên mặt dốc: bỏ vận tốc đâm vào mặt, ma sát lăn nhẹ
          vel.x = (vel.x - vn * _n.x) * 0.995; vel.y = (vel.y - vn * _n.y) * 0.995; vel.z = (vel.z - vn * _n.z) * 0.995;
        }
      }
      // Đi tiếp theo hướng mới (trượt dọc mặt dốc) nếu không đâm vào gì
      pos.x += vel.x * h; pos.y += vel.y * h; pos.z += vel.z * h;
      if (!hitsBox(boxes, pos) && pos.y >= floorAt(pos.x, pos.z) + R) continue;
      // Khe giữa mái dốc và tường: không trượt tiếp được thì xét từng trục bên dưới để nảy khỏi tường (không thì treo mãi ở khe)
      pos.x = px; pos.y = py; pos.z = pz;
    }
    pos.x += vel.x * h;
    if (hitsBox(boxes, pos)) { pos.x -= vel.x * h; bounce = Math.max(bounce, Math.abs(vel.x)); vel.x *= -0.45; vel.z *= 0.8; vel.y *= 0.8; }
    pos.z += vel.z * h;
    if (hitsBox(boxes, pos)) { pos.z -= vel.z * h; bounce = Math.max(bounce, Math.abs(vel.z)); vel.z *= -0.45; vel.x *= 0.8; vel.y *= 0.8; }
    pos.y += vel.y * h;
    const box = hitsBox(boxes, pos);
    const fl = floorAt(pos.x, pos.z) + R;   // mặt đất (đáy hồ lội được thấp hơn 0)
    if (pos.y < fl || box) {
      const down = vel.y < 0;
      if (box) pos.y -= vel.y * h; else pos.y = fl;
      if (down) landed = true;
      if (Math.abs(vel.y) > 1.5) bounce = Math.max(bounce, Math.abs(vel.y));
      vel.y *= down ? -0.3 : -0.2;
      vel.x *= 0.65; vel.z *= 0.65;
      if (Math.abs(vel.y) < 0.6) vel.y = 0;
    }
  }
  return { landed, bounce };
}

/**
 * Mô phỏng trước một quả lựu (đúng như lựu thật, bước 1/60 s): trả về điểm nổ / bung khói / bén lửa,
 * hoặc null nếu lựu cháy nổ trên không.
 */
export function simulateGrenade(type: GrenadeId, origin: Vec3, vel: Vec3, boxes: AABB[], maxTime = 5): { pos: Vec3; time: number } | null {
  const G = GRENADE_RULES;
  const pos = { x: origin.x, y: origin.y, z: origin.z };
  const v = { x: vel.x, y: vel.y, z: vel.z };
  const dt = 1 / 60;
  let grounded = false;
  for (let age = dt; age <= maxTime; age += dt) {
    const r = integrateGrenade(pos, v, dt, boxes);
    if (r.landed) grounded = true;
    const speed = Math.hypot(v.x, v.y, v.z);
    if (type === 'luuNo' ? heReady(age, grounded) : type === 'luuChop' && age >= G.fuse) return { pos, time: age };
    if (type === 'luuKhoi' && age > 0.8 && speed < 0.3) return { pos, time: age };
    if (type === 'luuChay' && r.landed && age > 0.05) return { pos, time: age };
    if (type === 'luuChay' && age > G.molotovAirTime) return null;
  }
  return type === 'luuKhoi' ? { pos, time: maxTime } : null;
}

