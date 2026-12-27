import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { hash } from '../../world/saPa/kit';
import { LINK, room, toWorld } from '../../world/kheVong/layout';
import { Forge, type P3 } from './forge';
import { glow, joint, Sculpt } from './sculpt';

/** Đồ động của mỏ Vượt ải: cổng nâng, thùng đạn, xe goòng, máy. Vị trí, kích thước, trạng thái do luật (mode.ts, layout.ts) quyết định. */
const H = Math.PI / 2;

// ───────────────────────── Cổng nâng ─────────────────────────

const GATE_H = 3.8, HEAD = 8.5, HALF = LINK.half;
export interface GateView { /** Phần chạy lên xuống. */ panel: THREE.Mesh; /** Hai sợi cáp, co lại khi cổng lên. */ ropes: THREE.Mesh; lamp: THREE.MeshBasicMaterial; y: number }
let gateGeo: THREE.BufferGeometry | null = null, ropeGeo: THREE.BufferGeometry | null = null;
/** Song cổng: khung thép hộp, song tròn, giằng chéo, ván sọc ở chân, xích quấn và ổ khoá. */
function gatePanel(): THREE.BufferGeometry {
  if (gateGeo) return gateGeo;
  const f = new Forge(), w = HALF - 0.22;
  for (const y of [0.1, 1.55, 2.75, GATE_H - 0.1]) f.box('rust', w * 2, y === 1.55 || y === 2.75 ? 0.1 : 0.2, 0.16, [0, y, 0], undefined, { bevel: 0.02, tint: 0xd8cfc6 });
  for (const s of [-1, 1]) { f.box('rust', 0.18, GATE_H, 0.18, [s * (w - 0.02), GATE_H / 2, 0], undefined, { bevel: 0.02, tint: 0xd8cfc6 }); f.box('rust', 0.12, GATE_H - 0.3, 0.14, [s * 1.28, GATE_H / 2, 0], undefined, { bevel: 0.015 }); }
  for (let i = 1; i < 20; i++) { const x = -w + (i / 20) * w * 2; if (Math.abs(Math.abs(x) - 1.28) < 0.12) continue; f.cyl('iron', 0.036, 0.036, GATE_H - 0.3, [x, GATE_H / 2, 0], undefined, 8, { size: 0.8, tint: i % 3 ? 0xc6beb6 : 0xa89a90 }); }
  for (const y of [1.55, 2.75]) for (let i = 0; i < 11; i++) for (const z of [-0.055, 0.055]) f.cyl('iron', 0.022, 0.018, 0.02, [-w + 0.36 + i * ((w * 2 - 0.72) / 10), y, z], [z > 0 ? H : -H, 0, 0], 6);
  for (const z of [-0.075, 0.075]) for (let i = 0; i < 6; i++) f.plate('hazard', (w * 2 - 0.5) / 6, 0.42, [(z > 0 ? 1 : -1) * (-w + 0.25 + ((i + 0.5) * (w * 2 - 0.5)) / 6), 0.42, z * 1.12], [0, z > 0 ? 0 : Math.PI, 0], [0, 0, 1, 0.34]);
  f.box('rust', w * 2 - 0.4, 0.44, 0.13, [0, 0.42, 0]);
  // Biển và ổ khoá giữa cổng, xích quấn qua song
  for (const s of [1, -1]) f.plate('danger', 0.62, 0.62, [s * 2.45, 2.12, s * 0.1], [0, s > 0 ? 0 : Math.PI, 0]);
  f.box('rust', 0.66, 0.66, 0.03, [2.45, 2.12, 0.075]); f.box('rust', 0.66, 0.66, 0.03, [-2.45, 2.12, -0.075]);
  for (const z of [-0.13, 0.13]) { f.chain('iron', [-1.05, 1.86, z], [1.0, 1.72, z], 0.13, 0.26); f.chain('iron', [-0.9, 1.3, z], [0.95, 1.5, z], 0.13, 0.2, { tint: 0xc8a890 }); f.box('brass', 0.2, 0.22, 0.09, [0.05, 1.38, z * 1.25], [0, 0, 0.06], { bevel: 0.02, size: 0.5 }); f.ring('iron', 0.07, 0.016, [0.05, 1.5, z * 1.25], undefined, 10, 5, { arc: Math.PI }); }
  for (const s of [-1, 1]) { f.box('iron', 0.26, 0.24, 0.24, [s * 2.9, GATE_H + 0.06, 0], undefined, { bevel: 0.03 }); f.ring('iron', 0.09, 0.028, [s * 2.9, GATE_H + 0.24, 0], undefined, 12, 5); }
  return gateGeo = f.geometry();
}
function gateRopes(): THREE.BufferGeometry {   // dài 1 m, kéo giãn theo quãng tới puli
  if (ropeGeo) return ropeGeo;
  const f = new Forge(); for (const s of [-1, 1]) f.cyl('cable', 0.024, 0.024, 1, [s * 2.9, -0.5, 0], undefined, 6, { size: 0.2 });
  return ropeGeo = f.geometry();
}
/** Khung dẫn hướng và puli trên đầu cổng (đứng yên), gộp chung cho mọi cổng. */
export function gateTowers(zs: number[]): THREE.Mesh {
  const f = new Forge();
  for (const z of zs) {
    const m = f.mark, x = HALF + 0.02;
    for (const s of [-1, 1]) {
      f.box('rust', 0.3, HEAD - 5, 0.34, [s * x, (HEAD + 5) / 2, 0], undefined, { bevel: 0.03 }); f.box('iron', 0.12, HEAD - 0.2, 0.05, [s * (HALF - 0.2), (HEAD - 0.2) / 2, 0.2]); f.box('iron', 0.12, HEAD - 0.2, 0.05, [s * (HALF - 0.2), (HEAD - 0.2) / 2, -0.2]);
      f.box('rust', 0.1, 1.5, 0.1, [s * (x - 0.55), HEAD - 0.62, 0], [0, 0, s * 0.8]);
      f.box('iron', 0.14, 0.44, 0.44, [s * 2.9 - 0.16, HEAD + 0.36, 0]); f.box('iron', 0.14, 0.44, 0.44, [s * 2.9 + 0.16, HEAD + 0.36, 0]); f.cyl('iron', 0.3, 0.3, 0.12, [s * 2.9, HEAD + 0.36, 0], [0, 0, H], 16); f.ring('rust', 0.3, 0.035, [s * 2.9, HEAD + 0.36, 0], [0, H, 0], 18, 5);
      for (const q of [-1, 1]) { f.box('iron', 0.3, 0.46, 0.2, [s * x, 2.95, q * 0.42], undefined, { bevel: 0.03, tint: 0x9a9a98 }); f.box('iron', 0.34, 0.05, 0.3, [s * x, 3.21, q * 0.46]); }
    }
    f.box('rust', HALF * 2 + 0.9, 0.14, 0.42, [0, HEAD + 0.06, 0], undefined, { bevel: 0.02 }); f.box('rust', HALF * 2 + 0.9, 0.36, 0.1, [0, HEAD - 0.16, 0]); f.box('rust', HALF * 2 + 0.9, 0.08, 0.36, [0, HEAD - 0.36, 0]);
    // Tời điện của cổng đặt trên xà
    f.box('teal', 0.9, 0.5, 0.5, [0.7, HEAD + 0.38, 0], undefined, { bevel: 0.05 }); f.cyl('iron', 0.2, 0.2, 1.1, [-0.35, HEAD + 0.36, 0], [0, 0, H], 14); for (let i = 0; i < 9; i++) f.ring('cable', 0.215, 0.025, [-0.75 + i * 0.09, HEAD + 0.36, 0], [0, H, 0], 12, 4, { size: 0.3 });
    f.rod('cable', [-2.9, HEAD + 0.64, 0], [-0.6, HEAD + 0.56, 0], 0.02, 5); f.rod('cable', [2.9, HEAD + 0.64, 0.02], [1.2, HEAD + 0.6, 0.02], 0.02, 5);
    f.move(m, 0, 0, z);
  }
  const mesh = f.mesh(); mesh.name = 'vucda-gate-towers'; return mesh;
}
export function gateView(z: number, solid = false): { view: GateView; group: THREE.Object3D[] } {
  const f = new Forge(), panel = f.mesh(gatePanel()), ropes = f.mesh(gateRopes()), lamp = glow(0xff3a2a, 2), s = new Sculpt();
  ropes.castShadow = false; ropes.position.set(0, HEAD + 0.36, z); panel.position.set(0, 0, z); if (solid) panel.add(shutter());
  for (const x of [-1, 1]) for (const q of [-1, 1]) s.cyl(0xffffff, 0.095, 0.095, 0.05, [x * (HALF + 0.02), 2.98, q * 0.535], [H, 0, 0], 14);
  const bulbs = s.mesh(lamp); bulbs.position.z = z;
  return { view: { panel, ropes, lamp, y: 0 }, group: [panel, ropes, bulbs] };
}
/** Tấm thép bịt kín sau song cổng của hầm nối: đóng rồi thì không thấy gì bên kia. */
function shutter(): THREE.Mesh { const f = new Forge(); for (let i = 0; i < 10; i++) f.box('rust', (HALF * 2 - 0.1) / 10, GATE_H + 0.1, 0.03, [-HALF + 0.05 + ((i + 0.5) * (HALF * 2 - 0.1)) / 10, GATE_H / 2, i % 2 ? 0.012 : -0.012], undefined, { tint: 0x9a8f88 }); return f.mesh(); }
/**
 * Lòng hầm nối giữa hai khe, tâm ở `z`: sàn và vách ván, vì chống thép, dãy đèn, hai đầu có dạ cửa; đầu cụt (`end`: phía ±z) là một cổng đóng kín.
 * Hai hầm của một chặng dựng y hệt nhau nên lúc cả đội được đổi sang khe sau không ai thấy gì khác.
 */
export function jointView(z: number, end: 1 | -1): THREE.Object3D[] {
  const f = new Forge(), L = LINK.len, w = HALF - 0.1, T = 4.5, wood = { size: 0.9, tint: 0xb8a690 };
  for (let i = 0; i < 20; i++) f.box('wood', w * 2, 0.05, L / 20 - 0.015, [0, 0.012, -L / 2 + ((i + 0.5) * L) / 20], undefined, { size: 0.9, tint: i % 3 ? 0x9a8a76 : 0x857664 });
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) f.box('wood', 0.08, 0.29, L - 0.7, [s * (w + 0.04), 0.15 + i * 0.3, 0], undefined, { ...wood, tint: i % 4 ? 0xa89680 : 0x8c7c6a });
  for (let i = 0; i < 16; i++) f.box('wood', 0.49, 0.08, L - 0.7, [-w + 0.25 + i * 0.5, T + 0.04, 0], undefined, { ...wood, tint: i % 3 ? 0x8e7e6c : 0x786a5a });
  for (let i = 0; i < 5; i++) { const q = -L / 2 + 0.5 + (i * (L - 1)) / 4; for (const s of [-1, 1]) { f.box('rust', 0.16, T, 0.2, [s * (w - 0.08), T / 2, q], undefined, { bevel: 0.02 }); f.box('rust', 0.1, 1.3, 0.12, [s * (w - 0.5), T - 0.5, q], [0, 0, s * 0.85]); } f.box('rust', w * 2, 0.2, 0.2, [0, T - 0.1, q], undefined, { bevel: 0.02 }); }
  for (const q of [-1, 1]) { f.box('rust', w * 2, T - GATE_H + 0.16, 0.08, [0, (T + GATE_H) / 2 + 0.02, q * (L / 2 - 0.36)]); f.box('iron', w * 2, 0.06, 0.12, [0, GATE_H - 0.02, q * (L / 2 - 0.36)]); }
  for (const s of [-1, 1]) f.rod('cable', [s * (w - 0.25), 3.35, -L / 2 + 0.6], [s * (w - 0.25), 3.35, L / 2 - 0.6], 0.025, 5);
  const m = f.mesh(), s = new Sculpt(); m.position.z = z; m.name = 'vucda-ham-noi';
  for (let i = 0; i < 4; i++) for (const x of [-1, 1]) s.cyl(0xffffff, 0.07, 0.07, 0.42, [x * (w - 0.22), 3.2, -L / 2 + 1.625 + i * 2.25], [H, 0, 0], 10);
  const lamps = s.mesh(glow(0xffb866, 2.4)); lamps.position.z = z; const shut = gateView(z + (end * L) / 2, true); poseGate(shut.view, 0);
  return [m, lamps, ...shut.group];
}
/** Đặt cổng ở độ cao y (0: đóng, 3,9: mở). */
export function poseGate(g: GateView, y: number) { g.y = y; g.panel.position.y = y; g.ropes.scale.y = HEAD + 0.36 - (GATE_H + 0.24 + y); }

// ───────────────────────── Thùng đạn ─────────────────────────

/** Một hòm đạn 1,1 × 0,7 m, mặt trước quay về +Z: hòm thép sơn xanh, nắp mở hé thấy băng đạn và dây đạn, chữ ĐẠN trên nắp và bốn mặt. */
function crate(f: Forge) {
  const g = { bevel: 0.022 };
  for (const x of [-0.38, 0.38]) f.box('wood', 0.1, 0.09, 0.66, [x, 0.045, 0], undefined, { size: 0.5 });
  f.box('green', 1.08, 0.5, 0.06, [0, 0.34, 0.31], undefined, g); f.box('green', 1.08, 0.5, 0.06, [0, 0.34, -0.31], undefined, g); f.box('green', 0.06, 0.5, 0.58, [-0.51, 0.34, 0], undefined, g); f.box('green', 0.06, 0.5, 0.58, [0.51, 0.34, 0], undefined, g); f.box('green', 1.0, 0.06, 0.6, [0, 0.12, 0]);
  for (const x of [-0.53, 0.53]) for (const z of [-0.33, 0.33]) f.box('iron', 0.07, 0.52, 0.07, [x, 0.34, z], undefined, { bevel: 0.012 });
  for (const y of [0.115, 0.565]) { f.box('iron', 1.12, 0.035, 0.03, [0, y, 0.345]); f.box('iron', 1.12, 0.035, 0.03, [0, y, -0.345]); f.box('iron', 0.03, 0.035, 0.66, [0.545, y, 0]); f.box('iron', 0.03, 0.035, 0.66, [-0.545, y, 0]); }
  // Chữ ở bốn mặt
  const T: [number, number, number, number] = [0, 0.48, 1, 1]; f.plate('dan', 0.72, 0.36, [0, 0.34, 0.343], undefined, T); f.plate('dan', 0.72, 0.36, [0, 0.34, -0.343], [0, Math.PI, 0], T); f.plate('dan', 0.5, 0.26, [0.543, 0.33, 0], [0, H, 0], T); f.plate('dan', 0.5, 0.26, [-0.543, 0.33, 0], [0, -H, 0], T);
  for (const s of [-1, 1]) { f.ring('iron', 0.1, 0.016, [s * 0.575, 0.45, 0], [0, H, 0], 10, 5, { arc: Math.PI, from: Math.PI }); for (const x of [-0.42, 0.42]) f.box('iron', 0.07, 0.12, 0.03, [x, 0.53, s * 0.36], undefined, { bevel: 0.01 }); }
  // Trong hòm: ba hàng băng đạn cong, đạn đồng ở miệng băng
  f.box('cable', 0.96, 0.02, 0.56, [0, 0.42, 0], undefined, { tint: 0x504a40 });
  for (let r = 0; r < 2; r++) for (let i = 0; i < 9; i++) { const x = -0.41 + i * 0.1, z = -0.13 + r * 0.26, a = (hash(i, r) - 0.5) * 0.16; f.box('iron', 0.055, 0.26, 0.2, [x, 0.5, z], [a, 0, a * 0.5], { bevel: 0.012, tint: 0x8c9094 }); f.box('iron', 0.05, 0.05, 0.13, [x, 0.645, z - 0.01], [a, 0, 0]); f.cyl('brass', 0.017, 0.017, 0.1, [x, 0.675, z], [H + a, 0, 0], 7, { size: 0.3 }); f.cyl('brass', 0.016, 0.003, 0.045, [x, 0.675 + a * 0.05, z + 0.07], [H + a, 0, 0], 7, { size: 0.3, tint: 0xd08a5a }); }
  // Dây đạn vắt qua mép trước
  for (let i = 0; i < 16; i++) { const t = i / 15, x = 0.12 + t * 0.34 + Math.sin(t * 9) * 0.015, over = t < 0.45, y = over ? 0.66 - Math.abs(t - 0.36) * 0.16 : 0.64 - (t - 0.45) * 0.72, z = over ? 0.12 + t * 0.52 : 0.385; f.cyl('brass', 0.016, 0.014, 0.1, [x, y, z], [0, 0, H + 0.12], 6, { size: 0.3 }); f.cyl('brass', 0.013, 0.003, 0.04, [x + 0.07, y + 0.008, z], [0, 0, -H + 0.12], 6, { size: 0.3, tint: 0xd08a5a }); }
  // Nắp mở ngả ra sau, chữ ĐẠN lớn quay về phía trước
  const tilt = -0.34, y = 0.6, z = -0.33, on = (h: number, o: number): P3 => [0, y + Math.cos(tilt) * h - Math.sin(tilt) * o, z + Math.sin(tilt) * h + Math.cos(tilt) * o];
  f.box('green', 1.1, 0.68, 0.05, on(0.35, 0), [tilt, 0, 0], g); f.box('iron', 1.12, 0.045, 0.075, on(0.69, 0), [tilt, 0, 0]); f.box('iron', 1.12, 0.045, 0.075, on(0.02, 0), [tilt, 0, 0]);
  for (const x of [-0.5, 0.5]) f.rod('iron', [x, 0.6, 0.1], [x, on(0.42, 0.03)[1], on(0.42, 0.03)[2]], 0.012, 5);
  // Hộp gỗ nhỏ kê bên
  f.box('wood', 0.34, 0.2, 0.24, [0.36, 0.1, 0.52], [0, 0.35, 0], { size: 0.45, bevel: 0.008 }); f.box('iron', 0.355, 0.02, 0.255, [0.36, 0.14, 0.52], [0, 0.35, 0]);
  // Cọc biển sau hòm: chữ ĐẠN cao quá đầu người, đèn chụp rọi xuống, thấy từ đầu sân kia
  f.box('iron', 0.34, 0.04, 0.34, [-0.4, 0.02, -0.56], undefined, { bevel: 0.01 }); f.cyl('iron', 0.028, 0.028, 1.95, [-0.4, 0.99, -0.56], undefined, 8); f.rod('iron', [-0.4, 1.93, -0.56], [0, 1.99, -0.3], 0.018, 6);
  f.box('green', 0.92, 0.42, 0.03, [0, 1.63, -0.53], undefined, { bevel: 0.01 }); for (const s of [1, -1]) f.plate('dan', 0.86, 0.37, [0, 1.63, -0.53 + s * 0.018], [0, s > 0 ? 0 : Math.PI, 0], [0, 0.5, 1, 1]); f.rod('iron', [-0.4, 1.63, -0.555], [0.42, 1.63, -0.555], 0.014, 6);
  f.cyl('iron', 0.13, 0.03, 0.1, [0, 1.97, -0.3], undefined, 14, { open: true });
}
/** Cỡ hòm đạn: cả đội dùng chung một hòm mỗi ải (người dùng 2026-12-26) nên to hơn hòm thường. */
const CRATE_K = 1.22;
/**
 * Hòm đạn của một ải (layout.ts, mốc `A`), gộp thành một lưới, kèm que sáng và đèn xanh lục. Mặt hòm quay về phía người
 * chơi đi tới; hòm kê sát tường cửa vào thì quay lưng vào tường.
 */
export function ammoCrates(stage: number, lamp: THREE.Material): THREE.Group {
  const f = new Forge(), g = new THREE.Group(), s = new Sculpt(), r = room(stage), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  crate(f); const body = f.geometry();
  // Que sáng ở hai góc nắp và bóng đèn trong chụp
  for (const x of [-0.46, 0.46]) s.cyl(0xffffff, 0.018, 0.018, 0.17, [x, 1.29, -0.57], undefined, 6); s.add(new THREE.SphereGeometry(0.065, 10, 7), 0xffffff, [0, 1.925, -0.3], undefined, 1, 0);
  // Viền sáng quanh biển ĐẠN và dọc miệng hòm: nhận ra từ đầu sân kia; tắt lúc chờ nạp lại
  for (const y of [1.408, 1.852]) s.box(0xffffff, 0.96, 0.018, 0.024, [0, y, -0.52]); for (const x of [-0.471, 0.471]) s.box(0xffffff, 0.018, 0.46, 0.024, [x, 1.63, -0.52]);
  s.box(0xffffff, 0.98, 0.016, 0.02, [0, 0.594, 0.346]);
  const bulbs = s.mesh(lamp), spots = r.marks.filter((m) => m.id === 'A'), list = (o: THREE.BufferGeometry) => mergeGeometries(spots.map((m) => {
    const p = toWorld(stage, m.x, m.y, m.h), mid = r.width / 2 - m.x, yaw = m.y < 4 ? Math.PI : Math.abs(mid) > r.width * 0.1 && r.width < 40 ? Math.sign(mid) * 0.5 : 0;
    return o.clone().applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, yaw), new THREE.Vector3(CRATE_K, CRATE_K, CRATE_K)));
  }))!;
  const light = new THREE.Mesh(list(bulbs.geometry), lamp); light.userData.noBulletHoles = true; bulbs.geometry.dispose();
  g.add(f.mesh(list(body)), light); body.dispose(); return g;
}

// ───────────────────────── Xe goòng ─────────────────────────

export interface WagonView { root: THREE.Group; axles: THREE.Object3D[] }
/** Xe goòng chở than: thùng thép đáy vát, gân đứng, khung gầm, bánh có gờ, than đầy ngọn, móc và cần phanh. */
export function wagon(): WagonView {
  const f = new Forge(), W = 1.05, L = 1.5, lo = 0.78, mid = 1.12, hi = 1.74, w = 0.62, l = 1.12;
  // Thành trên đứng, thành dưới vát vào gầm
  for (const s of [-1, 1]) {
    const q = (a: P3, b: P3, c: P3, d: P3, cell: 'rust' | 'plate' = 'rust', sub?: Opt4) => (s > 0 ? f.quad(cell, a, b, c, d, { ao: 0.82, sub }) : f.quad(cell, b, a, d, c, { ao: 0.82, sub: sub && [sub[2], sub[1], sub[0], sub[3]] }));
    q([s * W, mid, L], [s * W, mid, -L], [s * W, hi, -L], [s * W, hi, L]); q([s * w, lo, l], [s * w, lo, -l], [s * W, mid, -L], [s * W, mid, L]);
    q([-W, mid, s * L], [W, mid, s * L], [W, hi, s * L], [-W, hi, s * L]); q([-w, lo, s * l], [w, lo, s * l], [W, mid, s * L], [-W, mid, s * L]);
    f.plate('plate', 1.1, 0.4, [s * (W + 0.006), 1.42, 0], [0, s * H, 0], [0, 0.42, 1, 0.96]); f.plate('plate', 0.9, 0.36, [0, 1.42, s * (L + 0.006)], [0, s > 0 ? 0 : Math.PI, 0], [0, 0.42, 1, 0.96]);
    for (const z of [-1.4, -0.75, 0.75, 1.4]) f.box('iron', 0.05, hi - mid + 0.04, 0.09, [s * (W + 0.02), (hi + mid) / 2, z], undefined, { bevel: 0.012, tint: 0xb89a88 });
    for (const x of [-0.95, -0.55, 0.55, 0.95]) f.box('iron', 0.09, hi - mid + 0.04, 0.05, [x, (hi + mid) / 2, s * (L + 0.02)], undefined, { bevel: 0.012, tint: 0xb89a88 });
    f.box('iron', 0.1, 0.11, L * 2 + 0.16, [s * (W + 0.01), hi, 0], undefined, { bevel: 0.025, tint: 0xc0a898 }); f.box('iron', W * 2 + 0.1, 0.11, 0.1, [0, hi, s * (L + 0.01)], undefined, { bevel: 0.025, tint: 0xc0a898 });
    f.box('iron', 0.05, 0.06, L * 2, [s * (W + 0.02), mid, 0], undefined, { tint: 0xb09080 });
    // Gầm: dầm dọc, ổ trục, đầu đấm, móc
    f.box('rust', 0.13, 0.2, 2.9, [s * 0.74, 0.68, 0], undefined, { bevel: 0.02, tint: 0xa89c94 }); for (const z of [-0.85, 0.85]) { f.box('iron', 0.2, 0.24, 0.3, [s * 0.76, 0.48, z], undefined, { bevel: 0.03 }); f.cyl('iron', 0.09, 0.09, 0.08, [s * 0.88, 0.45, z], [0, 0, H], 10); }
    f.box('rust', 1.7, 0.24, 0.13, [0, 0.68, s * 1.46], undefined, { bevel: 0.02 }); f.plate('hazard', 1.64, 0.2, [0, 0.68, s * 1.53], [0, s > 0 ? 0 : Math.PI, 0], [0, 0, 1, 0.16]);
    for (const x of [-0.55, 0.55]) { f.cyl('iron', 0.06, 0.06, 0.16, [x, 0.68, s * 1.58], [H, 0, 0], 8); f.cyl('iron', 0.15, 0.15, 0.04, [x, 0.68, s * 1.67], [H, 0, 0], 14); }
    f.ring('iron', 0.08, 0.026, [0, 0.62, s * 1.6], [0, H, 0], 10, 5);
  }
  f.quad('iron', [-W, 1.5, L], [W, 1.5, L], [W, 1.5, -L], [-W, 1.5, -L], { tint: 0x222222 });
  for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) for (const s of [-1, 1]) f.cyl('iron', 0.022, 0.018, 0.02, [x, mid + 0.06, s * (L + 0.012)], [s * H, 0, 0], 6);
  // Cần phanh tay bên hông
  f.rod('iron', [1.12, 0.62, 0.35], [1.12, 1.5, 0.95], 0.022, 6); f.cyl('red', 0.032, 0.032, 0.2, [1.12, 1.55, 0.985], [0.6, 0, 0], 8, { size: 0.5 });
  // Than: ụ vồng và cục to nhỏ
  const N = 9, M = 7, Y = (i: number, j: number) => { const u = i / M * 2 - 1, v = j / N * 2 - 1; return 1.6 + 0.3 * (1 - u * u) * (1 - v * v * 0.8) + (hash(i, j, 4) - 0.5) * 0.09; };
  for (let i = 0; i < M; i++) for (let j = 0; j < N; j++) { const X = (k: number) => -W + 0.03 + (k / M) * (W * 2 - 0.06), Z = (k: number) => L - 0.03 - (k / N) * (L * 2 - 0.06); f.quad('coal', [X(i), Y(i, j), Z(j)], [X(i + 1), Y(i + 1, j), Z(j)], [X(i + 1), Y(i + 1, j + 1), Z(j + 1)], [X(i), Y(i, j + 1), Z(j + 1)], { size: 0.9 }); }
  for (let i = 0; i < 58; i++) { const x = (hash(i, 1) * 2 - 1) * 0.92, z = (hash(i, 2) * 2 - 1) * 1.36, s = 0.07 + hash(i, 3) ** 2 * 0.17; f.lump('coal', [x, 1.62 + 0.29 * (1 - (x / W) ** 2) * (1 - (z / L) ** 2 * 0.8), z], [s * 1.2, s, s], [hash(i, 5) * 6, hash(i, 6) * 6, 0], { tint: 0xd8dce4 }); }
  // Trục bánh: đĩa có gờ và lỗ khoét, đặt đúng hai ray (cách 2 m)
  const ax = new Forge(); ax.cyl('iron', 0.05, 0.05, 2.0, [0, 0, 0], [0, 0, H], 8);
  for (const s of [-1, 1]) { ax.cyl('iron', 0.36, 0.36, 0.12, [s * 0.99, 0, 0], [0, 0, H], 20, { size: 0.6 }); ax.cyl('rust', 0.4, 0.4, 0.035, [s * 0.92, 0, 0], [0, 0, H], 20); ax.cyl('rust', 0.29, 0.27, 0.02, [s * 1.055, 0, 0], [0, 0, -s * H], 18, { tint: 0x9a8c84 }); ax.cyl('iron', 0.09, 0.07, 0.07, [s * 1.08, 0, 0], [0, 0, -s * H], 10); for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; ax.cyl('coal', 0.05, 0.05, 0.012, [s * 1.067, Math.sin(a) * 0.18, Math.cos(a) * 0.18], [0, 0, -s * H], 8, { tint: 0x40444c }); } }
  const g = ax.geometry(), axles = [-0.85, 0.85].map((z) => { const m = ax.mesh(g); m.position.set(0, 0.44, z); return m; });
  return { root: new THREE.Group().add(f.mesh(), ...axles), axles };
}
type Opt4 = [number, number, number, number];
// ───────────────────────── Máy ─────────────────────────

/** Các máy cũ của mỏ; hình đạo cụ mới (deviceModelsMine.ts) dùng lại lưới của chúng. */
export type Machine = 'breaker' | 'valve' | 'cabinet' | 'latch' | 'winch' | 'power';
export interface MachineView { root: THREE.Group; part: THREE.Object3D; lamp: THREE.MeshBasicMaterial; kind: Machine }
const machineGeo = new Map<Machine, { body: THREE.BufferGeometry; part: THREE.BufferGeometry; at: P3; bulb: P3 }>();
/** Lồng thép che bóng đèn trạng thái. */
function cage(f: Forge, [x, y, z]: P3, r = 0.13) {
  f.cyl('iron', r * 0.95, r * 0.85, 0.05, [x, y - r * 0.95, z], undefined, 12); for (let i = 0; i < 3; i++) f.ring('iron', r * 1.12, 0.009, [x, y - r * 0.9, z], [0, (i / 3) * Math.PI, 0], 10, 4, { arc: Math.PI, sy: 1.75 }); f.ring('iron', r * 1.12, 0.009, [x, y, z], [H, 0, 0], 14, 4);
}
/** Ống thép có mặt bích và bu lông. */
function flange(f: Forge, at: P3, r: number, rot?: P3) { f.cyl('iron', r, r, 0.06, at, rot, 16, { tint: 0xb09888 }); const q = new THREE.Euler(...(rot ?? [0, 0, 0])); for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, v = new THREE.Vector3(Math.sin(a) * r * 0.8, 0, Math.cos(a) * r * 0.8).applyEuler(q); f.cyl('iron', 0.02, 0.02, 0.1, [at[0] + v.x, at[1] + v.y, at[2] + v.z], rot, 6); } }
function build(kind: Machine) {
  const old = machineGeo.get(kind); if (old) return old;
  const s = new Forge(), p = new Forge(); let at: P3 = [0, 0.72, 0.3], bulb: P3 = [0, 1.78, 0];
  if (kind === 'valve') {   // van cổng trên ống bơm: hai ống thò từ sàn, thân van, vô lăng đỏ, đồng hồ áp suất
    at = [0, 1.08, 0]; bulb = [0, 1.42, 0];
    s.box('rust', 0.95, 0.06, 0.7, [0, 0.03, 0], undefined, { bevel: 0.015 });
    for (const k of [-1, 1]) { s.cyl('teal', 0.15, 0.15, 0.3, [k * 0.42, 0.18, 0], undefined, 14); s.ring('teal', 0.13, 0.15, [k * 0.29, 0.33, 0], undefined, 8, 12, { arc: H, from: k > 0 ? 0 : H }); flange(s, [k * 0.42, 0.09, 0], 0.22); flange(s, [k * 0.2, 0.46, 0], 0.21, [0, 0, H]); }
    s.cyl('red', 0.2, 0.2, 0.34, [0, 0.46, 0], [0, 0, H], 16); s.cyl('red', 0.19, 0.13, 0.26, [0, 0.66, 0], undefined, 14); flange(s, [0, 0.8, 0], 0.17); s.cyl('iron', 0.075, 0.06, 0.22, [0, 0.92, 0], undefined, 10); s.cyl('brass', 0.024, 0.024, 0.42, [0, 1.16, 0], undefined, 8, { size: 0.4 });
    s.cyl('iron', 0.02, 0.02, 0.26, [0.3, 0.7, 0.06], undefined, 6); s.cyl('iron', 0.11, 0.11, 0.06, [0.3, 0.88, 0.08], [H, 0, 0], 16); s.plate('panel', 0.17, 0.17, [0.3, 0.88, 0.113], undefined, [0.16, 0.65, 0.42, 0.9]);
    p.ring('red', 0.4, 0.032, [0, 0, 0], [H, 0, 0], 28, 8, { size: 0.6 }); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; p.rod('red', [0, 0.02, 0], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], 0.02, 6); p.lump('red', [Math.cos(a + 0.6) * 0.4, 0, Math.sin(a + 0.6) * 0.4], [0.045, 0.045, 0.045]); } p.cyl('iron', 0.07, 0.07, 0.08, [0, 0.02, 0], undefined, 10);
  } else if (kind === 'winch' || kind === 'power') {   // tời: khung chữ A, tang cáp, bánh răng, mô tơ, tay quay vàng
    at = [0, 0.75, 0]; bulb = [0, 1.55, -0.42];
    for (const z of [-0.5, 0.5]) s.box('rust', 1.9, 0.14, 0.16, [0, 0.07, z], undefined, { bevel: 0.02 });
    for (const x of [-0.78, 0.78]) { for (const k of [-1, 1]) s.box('yellow', 0.09, 0.98, 0.13, [x, 0.56, k * 0.27], [k * -0.45, 0, 0], { bevel: 0.015 }); s.box('rust', 0.09, 0.12, 0.95, [x, 0.2, 0]); s.cyl('iron', 0.15, 0.15, 0.13, [x, 0.75, 0], [0, 0, H], 14); s.box('yellow', 0.1, 0.24, 0.32, [x, 1.0, 0], undefined, { bevel: 0.02 }); }
    s.box('yellow', 1.66, 0.09, 0.09, [0, 1.2, -0.42], undefined, { bevel: 0.015 }); for (const x of [-0.78, 0.78]) s.rod('yellow', [x, 1.05, -0.05], [x, 1.2, -0.42], 0.035, 6);
    s.cyl('teal', 0.23, 0.23, 0.66, [-0.12, 0.42, -0.52], [0, 0, H], 16); for (let i = 0; i < 7; i++) s.cyl('teal', 0.26, 0.26, 0.022, [-0.36 + i * 0.08, 0.42, -0.52], [0, 0, H], 16); s.box('teal', 0.3, 0.16, 0.2, [-0.12, 0.7, -0.52], undefined, { bevel: 0.02 }); s.box('iron', 0.24, 0.34, 0.3, [0.42, 0.36, -0.5], undefined, { bevel: 0.03 });
    s.plate('danger', 0.3, 0.3, [0.836, 0.99, 0], [0, H, 0]); s.plate('danger', 0.3, 0.3, [-0.836, 0.99, 0], [0, -H, 0]); s.rod('cable', [0.05, 0.33, 0.12], [0.05, 0.05, 1.05], 0.022, 6); s.box('iron', 0.34, 0.12, 0.2, [0.05, 0.08, 1.08], undefined, { bevel: 0.02 });
    p.cyl('iron', 0.3, 0.3, 1.24, [0, 0, 0], [0, 0, H], 18); for (const x of [-0.6, 0.6]) p.cyl('rust', 0.47, 0.47, 0.05, [x, 0, 0], [0, 0, H], 24);
    for (let i = 0; i < 17; i++) p.ring('cable', 0.34, 0.034, [-0.53 + i * 0.066, 0, 0], [0, H, 0], 16, 5, { size: 0.3 });
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; p.box('iron', 0.09, 0.07, 0.06, [0.68, Math.cos(a) * 0.42, Math.sin(a) * 0.42], [a, 0, 0]); } p.cyl('iron', 0.41, 0.41, 0.08, [0.68, 0, 0], [0, 0, H], 24); p.cyl('iron', 0.06, 0.06, 2.0, [0, 0, 0], [0, 0, H], 10);
    p.box('yellow', 0.05, 0.46, 0.08, [0.98, 0.2, 0], undefined, { bevel: 0.012 }); p.cyl('red', 0.035, 0.035, 0.24, [1.1, 0.4, 0], [0, 0, H], 10, { size: 0.5 }); p.box('yellow', 0.05, 0.46, 0.08, [-0.98, -0.2, 0], undefined, { bevel: 0.012 }); p.cyl('red', 0.035, 0.035, 0.24, [-1.1, -0.4, 0], [0, 0, H], 10, { size: 0.5 });
  } else if (kind === 'latch') {   // ghi chốt đường ray: đế gang, cung răng, cần dài có đối trọng, thanh nối vào ray
    at = [0, 0.5, 0]; bulb = [0.3, 1.02, -0.16];
    s.box('wood', 1.2, 0.1, 0.34, [-0.1, 0.05, 0.22], undefined, { size: 0.6 }); s.box('wood', 1.2, 0.1, 0.34, [-0.1, 0.05, -0.22], undefined, { size: 0.6 }); s.box('rust', 0.72, 0.07, 0.62, [0, 0.13, 0], undefined, { bevel: 0.015 });
    for (const x of [-0.14, 0.14]) { s.quad('iron', [x, 0.16, 0.28], [x, 0.16, -0.28], [x, 0.62, -0.1], [x, 0.62, 0.1]); s.quad('iron', [x, 0.16, -0.28], [x, 0.16, 0.28], [x, 0.62, 0.1], [x, 0.62, -0.1]); } s.ring('yellow', 0.3, 0.03, [0.17, 0.5, 0], [0, H, 0], 14, 5, { arc: Math.PI * 0.9, from: Math.PI * 0.05 }); s.cyl('iron', 0.05, 0.05, 0.42, [0, 0.5, 0], [0, 0, H], 10);
    s.rod('iron', [-0.15, 0.14, 0], [-1.86, 0.08, 0], 0.035, 7); s.box('iron', 0.26, 0.12, 0.3, [-1.86, 0.1, 0], undefined, { bevel: 0.02 }); s.box('hazard', 0.62, 0.14, 0.5, [0, 0.235, 0], undefined, { size: 0.7 }); s.rod('iron', [0.3, 0.16, -0.16], [0.3, 0.9, -0.16], 0.024, 6);
    p.box('iron', 0.07, 0.36, 0.05, [0, 0.12, 0], undefined, { bevel: 0.012 }); p.rod('red', [0, 0.28, 0], [0, 0.98, 0], 0.03, 8); p.cyl('cable', 0.042, 0.042, 0.2, [0, 1.02, 0], undefined, 8, { size: 0.3, tint: 0x3a3a3a }); p.cyl('iron', 0.13, 0.13, 0.16, [0, -0.1, 0.12], [H, 0, 0], 14);
  } else {   // cầu dao / tủ điện: tủ đứng trên chân sắt, mặt đồng hồ, tay dao ở cửa dưới, ống luồn dây
    s.box('iron', 0.94, 0.1, 0.46, [0, 0.05, 0], undefined, { bevel: 0.02 }); s.box(kind === 'cabinet' ? 'teal' : 'paint', 1.0, 1.5, 0.46, [0, 0.85, 0], undefined, { bevel: 0.03, ao: 0.8 }); s.box(kind === 'cabinet' ? 'teal' : 'paint', 1.08, 0.05, 0.56, [0, 1.62, 0], undefined, { bevel: 0.02 });
    s.plate('panel', 0.84, 0.84, [0, 1.15, 0.237]); s.box('iron', 0.44, 0.5, 0.05, [-0.02, 0.45, 0.24], undefined, { bevel: 0.015 }); s.plate('danger', 0.24, 0.24, [-0.36, 0.52, 0.237]); s.plate('danger', 0.4, 0.4, [0, 1.1, -0.237], [0, Math.PI, 0]);
    for (const x of [-0.13, 0.09]) { s.box('brass', 0.05, 0.1, 0.06, [x, 0.64, 0.28], undefined, { size: 0.4 }); s.box('brass', 0.05, 0.07, 0.07, [x, 0.42, 0.28], undefined, { size: 0.4 }); }
    for (const y of [0.42, 1.42]) s.cyl('iron', 0.022, 0.022, 0.12, [-0.51, y, 0.2], undefined, 8); s.box('iron', 0.03, 0.2, 0.05, [0.46, 0.9, 0.25], undefined, { bevel: 0.008 });
    for (const x of [-0.3, -0.1, 0.34]) s.cyl('iron', 0.035, 0.035, 0.34, [x, 1.79, -0.1], undefined, 8, { tint: 0x9a9a98 }); s.rod('iron', [-0.3, 1.95, -0.1], [0.34, 1.95, -0.1], 0.035, 8);
    bulb = [0, 1.8, 0.12]; at = [-0.02, 0.42, 0.3];
    for (const x of [-0.11, 0.11]) p.box('brass', 0.035, 0.26, 0.02, [x, 0.13, 0], undefined, { size: 0.4 }); p.box('cable', 0.34, 0.05, 0.05, [0, 0.27, 0.01], undefined, { bevel: 0.01, tint: 0x303030 }); p.cyl('red', 0.026, 0.03, 0.2, [0, 0.29, 0.11], [H, 0, 0], 8, { size: 0.5 });
  }
  cage(s, bulb);
  const out = { body: s.geometry(), part: p.geometry(), at, bulb }; machineGeo.set(kind, out); return out;
}
/** Hình một chiếc máy; các máy cùng loại dùng chung lưới, chỉ đèn trạng thái có vật liệu riêng. */
export function machineView(kind: Machine): MachineView {
  const g = build(kind), f = new Forge(), lamp = glow(0xffb224), part = joint(g.at, f.mesh(g.part)), bulb = new Sculpt().add(new THREE.SphereGeometry(0.095, 12, 8), 0xffffff, g.bulb, undefined, [1, 1.3, 1], 0).mesh(lamp);
  const root = new THREE.Group().add(f.mesh(g.body), part, bulb); root.name = `vucda-may-${kind}`;
  return { root, part, lamp, kind };
}
/** Góc tay gạt / vô lăng theo trạng thái; máy quay thì xoay thêm `spin` rad. */
export function poseMachine(v: MachineView, done: boolean, spin: number, dt: number) {
  const k = v.kind;
  if (k === 'valve') v.part.rotation.y += spin;
  else if (k === 'winch' || k === 'power') v.part.rotation.x += spin;
  else { const want = k === 'latch' ? (done ? 0.75 : -0.62) : done ? 0 : 2.15; v.part.rotation.x += (want - v.part.rotation.x) * Math.min(1, dt * 7); }
}
