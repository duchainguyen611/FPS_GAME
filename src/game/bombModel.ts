import * as THREE from 'three';

/**
 * Hình quả bom dùng chung cho góc nhìn thứ nhất (viewmodel.ts) và thế giới / người thứ ba (bom trên lưng, trên tay,
 * rơi dưới đất, bom đã đặt): 4 thỏi thuốc nổ vàng, 2 tấm kẹp đen, bàn phím 3×3, màn hình mã, dãy 7 đèn, dây đỏ / xanh.
 * Một hình duy nhất nên lúc đặt xong bom tay góc nhìn thứ nhất đổi sang bom thật không đổi dáng, đổi màu.
 *
 * Hệ thân bom (body): x ngang (rộng 0,25 m), y lên (cao 0,085 m, đáy ở y = −BOMB_BOTTOM), −z ra xa người cầm
 * (sâu 0,17 m, tâm ở z = −BOMB_CENTER_Z). Bàn phím ở mặt trên.
 */
export const BOMB_BOTTOM = 0.0425;
export const BOMB_CENTER_Z = 0.065;
export const BOMB_DIGITS = 7;
/** Ba dây dưới nắp (hệ thân bom): toạ độ x từng dây, độ cao tim dây, chỗ cắt giữa dây. */
export const BOMB_WIRE_X = [-0.06, -0.02, 0.02] as const, BOMB_WIRE_Y = 0.046, BOMB_WIRE_CUT_Z = -0.065;

export const BOMB_LED_OFF = new THREE.MeshBasicMaterial({ color: 0x2a0d0d });
export const BOMB_LED_ON = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3020).multiplyScalar(3) });
export const BOMB_SCREEN_IDLE = new THREE.MeshBasicMaterial({ color: 0x0e2a12 });
export const BOMB_SCREEN_ON = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x40ff70).multiplyScalar(1.6) });

/** Hàm dựng một khối (màu, kích thước, vị trí, nhóm cha) — viewmodel truyền hàm của nó (vật liệu tay súng). */
export type BoxFn = (color: number, sx: number, sy: number, sz: number, x: number, y: number, z: number, parent: THREE.Object3D) => THREE.Mesh;

const worldMats = new Map<number, THREE.MeshStandardMaterial>();
const worldBox: BoxFn = (color, sx, sy, sz, x, y, z, parent) => {
  let m = worldMats.get(color);
  if (!m) { m = new THREE.MeshStandardMaterial({ color, roughness: 0.75, metalness: color === 0x2b2b2b ? 0.4 : 0.05 }); worldMats.set(color, m); }
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  parent.add(mesh);
  return mesh;
};

/** Thân bom (hệ như trên) kèm đèn mã và màn hình để hoạt ảnh đổi vật liệu. */
export function buildBombBody(box: BoxFn = worldBox): { body: THREE.Group; leds: THREE.Mesh[]; screen: THREE.Mesh; lid: THREE.Group } {
  const body = new THREE.Group();
  for (let i = 0; i < 4; i++) box(i % 2 ? 0xa88450 : 0xb8925a, 0.06, 0.08, 0.17, -0.09 + i * 0.06, 0, -0.06, body);
  box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.02, body);
  box(0x2b2b2b, 0.25, 0.085, 0.03, 0, 0, -0.11, body);
  // Bảng dây dưới nắp bàn phím (lộ ra khi gỡ): 3 dây đỏ / xanh / vàng
  // Mỗi dây hai nửa xoay quanh cọc ở hai đầu: cắt thì hai nửa bật cong lên (setBombWires). Nắp đóng thì dây nằm gọn trong nắp → không vẽ.
  const wires = new THREE.Group();
  wires.name = 'Wires';
  wires.visible = false;
  for (const [i, col] of [0xc23b2e, 0x2a6fd0, 0xd8b020].entries()) for (const [z, dir] of [[-0.12, 1], [-0.01, -1]]) {
    const half = new THREE.Group();
    half.position.set(BOMB_WIRE_X[i], BOMB_WIRE_Y, z);
    box(col, 0.013, 0.013, 0.056, 0, 0, dir * 0.028, half);
    wires.add(half);
  }
  body.add(wires);
  // Nắp bàn phím: bản lề ở mép XA người đặt (z = −LID_HINGE_Z), mở thì lật ra phía sau bom, bảng dây quay về người gỡ
  const lid = new THREE.Group();
  lid.name = 'Lid';
  lid.position.set(-0.02, 0.0625, -LID_HINGE_Z);
  box(0x1f1f22, 0.15, 0.025, 0.12, 0, -0.0125, LID_HINGE_Z - 0.065, lid);
  for (let r = 0; r < 3; r++) for (let k = 0; k < 3; k++) box(0x5a5d62, 0.025, 0.01, 0.022, -0.04 + k * 0.035, 0.0035, LID_HINGE_Z - 0.03 - r * 0.03, lid);
  body.add(lid);
  const screen = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.006, 0.03), BOMB_SCREEN_IDLE);
  screen.position.set(0.06, 0.0035, LID_HINGE_Z - 0.035);   // màn hình, đèn mã gắn trên nắp
  lid.add(screen);
  const leds: THREE.Mesh[] = [];
  for (let i = 0; i < BOMB_DIGITS; i++) {
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.006, 0.008), BOMB_LED_OFF);
    led.position.set(0.032 + i * 0.009, 0.0035, LID_HINGE_Z - 0.075);
    lid.add(led);
    leds.push(led);
  }
  box(0xc23b2e, 0.012, 0.012, 0.16, 0.1, 0.045, -0.06, body).rotation.z = 0.4;
  box(0x2a6fd0, 0.012, 0.012, 0.16, 0.112, 0.035, -0.06, body).rotation.z = 0.4;
  return { body, leds, screen, lid };
}

/** Nắp bàn phím: bản lề cách tâm ngang z = −LID_HINGE_Z (mép xa). */
export const LID_HINGE_Z = 0.125;
/** Góc mở hết của nắp (rad): ngả ra sau, không dựng đứng. */
export const LID_OPEN = 2.95;   // quá 90°: nắp ngả hẳn ra sau bom (cùng góc tay gỡ góc nhìn thứ nhất)
/** Độ mở nắp theo tiến độ gỡ p (0..1): tay trái giữ chắc rồi lật nắp trong 4–12% đầu (góc nhìn 1 và 3 dùng chung). */
export function defuseLid(p: number): number {
  const t = Math.min(1, Math.max(0, (p - 0.04) / 0.08));
  return t * t * (3 - 2 * t);
}
/** Mở nắp bom (0 đóng … 1 mở hết) trên một bom dựng bằng bombObject / buildBombBody. */
export function setBombLid(bomb: THREE.Object3D, open: number) {
  const lid = bomb.getObjectByName('Lid');
  if (lid) lid.rotation.x = -LID_OPEN * open;
  const w = bomb.getObjectByName('Wires');
  if (w) w.visible = open > 0.01;
}
/** Dây `i` đã bật ra tới mức nào (0 còn nguyên … 1 đứt, nằm yên) trên bom của thế giới. */
export function setBombWires(bomb: THREE.Object3D, cut: readonly number[]) {
  bomb.getObjectByName('Wires')?.children.forEach((h, n) => { h.rotation.x = (n % 2 ? 0.6 : -0.6) * (cut[n >> 1] ?? 0); });
}
/** Dây đứt bật ra: nảy tắt dần (t giây sau khi cắt). */
export const wireSpring = (t: number) => (t <= 0 ? 0 : 1 - Math.exp(-t * 7) * Math.cos(t * 22));

/**
 * Bom cho thế giới / người thứ ba: gốc ở giữa đáy (đặt thẳng lên mặt đất), −z là phía xa người đặt.
 * `armed`: bom đã đặt (7 đèn mã sáng, màn hình xanh) — giống khung hình cuối của tay đặt bom.
 * Có nút rỗng 'LED' ở chỗ đèn nháy hẹn giờ (game.ts gắn đèn nháy vào đó).
 */
export function bombObject(armed = false): THREE.Group {
  const g = new THREE.Group();
  const { body, leds, screen } = buildBombBody();
  body.position.set(0, BOMB_BOTTOM, BOMB_CENTER_Z);
  g.add(body);
  if (armed) { for (const l of leds) l.material = BOMB_LED_ON; screen.material = BOMB_SCREEN_ON; }
  const led = new THREE.Object3D();
  led.name = 'LED';
  led.position.set(-0.08, BOMB_BOTTOM + 0.07, BOMB_CENTER_Z - 0.035);
  g.add(led);
  return g;
}
