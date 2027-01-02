// Tranh nền sảnh: mỗi chế độ một cảnh bắn nhau kể đúng luật của chế độ đó. Toạ độ cảnh: [ngang, về phía máy quay, cao] mét.
// Vùng trống của giao diện (khung 1920 × 1080): Đặt bom x 380–1900, y 90–810; Đấu giải trí x 390–1390, y 90–1080; Online (tạo phòng) x 660–1900.
import * as THREE from 'three';
import { LOBBY_VIEWS, LOBBY_FUN_VIEWS } from '/src/game/lobbyViews.ts';
import { actor, battleFx, frameOf, reseed, rnd, shoot } from './render.page.js';

const D = Math.PI / 180;
export const SCENES = {};

const run = { speed: 5.4 };
/** Trúng đạn: ngực và đầu bật ngược, người ngả ra sau. */
const struck = { bones: { Spine: [-0.22, 0.12, 0], Chest: [-0.32, 0.3, 0.1], Head: [-0.4, 0.3, 0.2] } };
/** Vật dựng thêm trong cảnh (súng bày, vương miện, bia…). */
const prop = (g, o) => { o.traverse((m) => { if (m.isMesh) m.castShadow = true; }); g.scene.add(o); o.updateMatrixWorld(true); return { root: o }; };

/* ── Tử chiến: ai cũng bắn nhau ── */
SCENES.deathmatch = {
  card: [0.12, 0.05, 0.62],
  map: 'da_nang', view: LOBBY_FUN_VIEWS.deathmatch.view, seed: 11,
  cam: { at: [0.1, 5.0, 0.7], to: [0.3, 0, 1.22], fov: 48, roll: -6 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [0.5, 1.7], aim: [-2.4, 2.9, 1.35], ...run, time: 0.62, fire: true, lean: [-0.16, 0, 0.08] },
    { side: 'attack', variant: 2, weapon: 'ak47', at: [-1.2, 0.95], aim: [1.4, 1.7, 1.9], ...run, time: 0.8, fire: true, lean: [0.2, 0, -0.12], ...struck },
    { side: 'attack', variant: 4, weapon: 'xm1014', at: [1.55, -0.3], h: 0.85, aim: [0.2, 1.6, 1.3], pose: 'jump', fire: true, lean: [-0.14, 0, 0.16] },
    { side: 'attack', variant: 5, weapon: 'deagle', at: [-1.5, -2.1], aim: [2.4, -1.6, 1.4], ...run, time: 0.7, fire: true },
    { side: 'defend', variant: 5, weapon: 'mp7', at: [2.55, -2.2], aim: [-1.4, -1.4, 1.3], pose: 'crouch', fire: true },
    { side: 'attack', variant: 3, weapon: 'dao', at: [-0.42, -1.5], aim: [0.6, 1.7, 1.3], ...run, time: 0.66, slash: 0.1, lean: [-0.3, 0, 0] },
  ],
  fx(p, k) {
    k.shot(4, { to: k.bone(3, 'Hips') }); k.shot(3, { to: k.bone(4, 'UpperArm_L') });
    k.shot(2, { to: k.bone(0, 'UpperArm_L'), pellets: 6, big: true }); k.shot(1, { to: k.bone(2, 'LowerLeg_L') }); k.shot(0, { to: k.bone(1, 'Chest') });
  },
};

/* ── Vua súng: người dẫn đầu đội vương miện cầm dao, quanh người là 8 vũ khí phải đi qua ── */
SCENES.gungame = {
  card: [0.16, 0.1, 0.55],
  map: 'sai_gon', view: { x: 4.5, z: -36, yaw: Math.PI }, seed: 5,
  cam: { at: [0.16, 5.2, 0.95], to: [0.16, 0, 1.3], fov: 47, roll: 0 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'dao', at: [-0.06, 1.7], turn: 0.25, ...run, time: 0.62, raise: true, lean: [-0.08, 0, 0.06] },
    { side: 'attack', variant: 5, weapon: 'm249', at: [-1.35, 0.45], aim: [0.6, 2.6, 0.95], pose: 'crouch', fire: true },
    { side: 'attack', variant: 7, weapon: 'xm1014', at: [1.2, 0.45], aim: [-0.8, 2.6, 0.95], pose: 'crouch', fire: true },
    { side: 'defend', variant: 2, weapon: 'awp', at: [-2.1, -2.6], aim: [2.6, -1.6, 1.4], pose: 'crouch', fire: true },
    { side: 'attack', variant: 1, weapon: 'p90', at: [2.5, -2.7], aim: [-2, -1.9, 1.2], ...run, time: 0.6, fire: true },
  ],
  async props(g, F, p) {
    const { weaponModel } = await import('/src/game/assets.ts'), out = [];
    // Vương miện vàng trên đầu người dẫn đầu
    const gold = new THREE.MeshStandardMaterial({ color: 0xffb81e, roughness: 0.6, metalness: 0, side: THREE.DoubleSide }), crown = new THREE.Group();
    const geo = new THREE.CylinderGeometry(0.17, 0.15, 0.15, 20, 1, true), pos = geo.getAttribute('position');
    for (let i = 0; i <= 20; i++) pos.setY(i, i % 4 === 2 ? 0.17 : i % 2 ? 0.1 : 0.03);
    geo.computeVertexNormals(); crown.add(new THREE.Mesh(geo, gold));
    for (let i = 0; i < 5; i++) { const a = ((i * 4 + 2) / 20) * Math.PI * 2, b = new THREE.Mesh(new THREE.SphereGeometry(0.026, 10, 8), new THREE.MeshStandardMaterial({ color: 0xff3048 })); b.position.set(Math.sin(a) * 0.17, 0.18, Math.cos(a) * 0.17); crown.add(b); }
    const head = p[0].root.getObjectByName('Head'), hq = head.getWorldQuaternion(new THREE.Quaternion());
    crown.position.copy(head.getWorldPosition(new THREE.Vector3())).addScaledVector(new THREE.Vector3(0, 1, 0).applyQuaternion(hq), 0.36); crown.quaternion.copy(hq); crown.rotateZ(-0.12); crown.scale.setScalar(1.12);
    out.push(prop(g, crown));
    // Tám vũ khí theo thứ tự cấp, xếp vòng cung từ trái qua phải; chừa chỗ giữa cho vương miện
    const ids = ['ak47', 'm249', 'awp', 'p90', 'xm1014', 'deagle', 'luuNo', 'dao'], size = [0.82, 0.86, 0.94, 0.62, 0.86, 0.5, 0.36, 0.56], deg = [178, 159, 140, 121, 57, 39, 20, 2];
    ids.forEach((id, i) => {
      const o = weaponModel(id); if (!o) return; const w = new THREE.Group(); w.add(o);
      const box = new THREE.Box3().setFromObject(o), sz = box.getSize(new THREE.Vector3()); o.position.sub(box.getCenter(new THREE.Vector3()));
      const a = deg[i] * D; w.scale.setScalar(size[i] / Math.max(sz.x, sz.y, sz.z));
      w.position.copy(F.w(-0.1 + Math.cos(a) * 1.62, 0.55, 1.5 + Math.sin(a) * 0.95)); w.rotation.set(0, F.yaw - Math.PI / 2 + 0.2, 0); w.rotateX(-0.25);
      out.push(prop(g, w));
    });
    return out;
  },
  fx(p, k) {
    k.shot(4); k.shot(3, { big: true }); k.shot(1, { big: true }); k.shot(2, { pellets: 7, big: true });
  },
};

/* ── Đấu đội: hai đội đâm sầm vào nhau trên tuyết, xanh bên trái, cam bên phải ── */
SCENES.teamdeathmatch = {
  card: [0.2, 0.24, 0.6],
  map: 'sa_pa', view: { x: 0.2, z: 13.2, yaw: Math.PI }, seed: 21,
  cam: { at: [0.16, 5.6, 0.95], to: [0.16, 0, 1.22], fov: 47, roll: 0 }, cut: { mesh: 'sapa-atlas', from: [-2.6, -5.6, 1.9], to: [2.9, -3.4, 3.5] },   // bỏ biển hiệu có chữ nằm ngay giữa tranh
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [-0.95, 1.45], aim: [2.4, 2.7, 1.35], ...run, time: 0.62, fire: true, lean: [-0.2, 0, 0] },
    { side: 'attack', variant: 6, weapon: 'ak47', at: [1.3, 1.35], aim: [-2.4, 2.6, 1.35], ...run, time: 0.8, fire: true, lean: [-0.2, 0, 0] },
    { side: 'defend', variant: 1, weapon: 'famas', at: [-1.85, -0.5], aim: [2.4, 0.2, 1.4], ...run, time: 0.74, fire: true, lean: [-0.14, 0, 0] },
    { side: 'attack', variant: 3, weapon: 'galil', at: [2.2, -0.6], aim: [-2.4, 0.2, 1.4], ...run, time: 0.66, fire: true, lean: [0.18, 0, 0], ...struck },
    { side: 'defend', variant: 2, weapon: 'aug', at: [-0.62, -1.9], h: 0.95, aim: [2.4, -1.2, 1.2], pose: 'jump', fire: true },
    { side: 'attack', variant: 0, weapon: 'sg553', at: [1.05, -2.3], aim: [-1.6, -1.4, 2.0], ...run, time: 0.58, fire: true },
    { side: 'defend', variant: 6, weapon: 'm4a1s', at: [-2.75, -2.6], aim: [2.4, -2.0, 1.3], ...run, time: 0.7, fire: true },
    { side: 'attack', variant: 5, weapon: 'ak47', at: [3.05, -2.7], aim: [-2.4, -2.0, 1.3], ...run, time: 0.78, fire: true },
  ],
  fx(p, k) {
    k.shot(6); k.shot(7); k.shot(4, { to: k.bone(5, 'UpperArm_L') }); k.shot(5, { to: k.bone(4, 'LowerLeg_R') });
    k.shot(2, { to: k.bone(3, 'Chest') }); k.shot(3, { to: k.at(-3.4, 0.4, 2.3) });
    k.shot(0, { to: k.bone(1, 'UpperArm_R') }); k.shot(1, { to: k.bone(0, 'UpperArm_L') });
  },
};

/* ── Đại Dịch: hai người sống sót quay lưng vào nhau, bầy quái vật lao vào từ mọi phía ── */
const claw = (arm = 'R', k = 0.34) => ({ k, hit: 0.5, heavy: true, arm, step: arm === 'R' ? 0 : 1 });
SCENES.infection = {
  card: [0.12, 0.08, 0.72],
  map: 'co_lang', view: { x: 0, z: -16.6, yaw: 0 }, seed: 9,
  cam: { at: [0.2, 5.0, 0.75], to: [0.2, 0, 1.4], fov: 51, roll: 4 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'xm1014', at: [-0.2, 1.35], aim: [-2.0, 1.9, 1.5], fire: true, lean: [0.1, 0, -0.05] },
    { side: 'attack', variant: 5, weapon: 'm249', at: [0.52, 1.2], aim: [2.4, 1.9, 1.7], fire: true, lean: [0.1, 0, 0.05] },
    { creature: 'boss', at: [1.95, -0.3], aim: [0.6, 1.3, 1.2], ...run, time: 0.7, swing: claw('R'), lean: [-0.14, 0, 0] },
    { creature: 'mutant', at: [-1.65, 0.3], aim: [-0.2, 1.4, 1.2], ...run, time: 0.62, swing: claw('L'), lean: [-0.2, 0, 0] },
    { creature: 'ape', at: [-0.75, -1.5], h: 1.5, aim: [0, 1, 1.0], pose: 'jump', swing: claw('R', 0.3), lean: [-0.35, 0, 0.12] },
    { creature: 'shade', at: [0.6, -1.4], h: 0.95, aim: [0.3, 1, 1.0], pose: 'jump', swing: claw('L', 0.32), lean: [-0.3, 0, -0.15] },
    { creature: 'frenzy', at: [1.25, -2.5], aim: [0.3, 1, 1.2], ...run, time: 0.6, swing: claw('L') },
    { creature: 'healer', at: [-1.9, -1.9], aim: [0, 1, 1.2], ...run, time: 0.74, swing: claw('R') },
    { creature: 'armored', at: [-2.85, -2.4], aim: [0, 1, 1.2], ...run, time: 0.66, swing: claw('R') },
    { creature: 'mist', at: [3.1, -2.4], aim: [0, 1, 1.2], ...run, time: 0.7, swing: claw('L') },
  ],
  fx(p, k) {
    k.shot(0, { to: k.bone(3, 'Chest'), pellets: 7, big: true }); k.shot(1, { to: k.bone(2, 'Chest'), big: true });
  },
};

/* ── Vượt ải: cả đội năm người nhìn từ sau lưng, bắn lên boss rồng khổng lồ ── */
SCENES.vucda = {
  card: [0.22, 0.04, 0.62],
  map: 'khe_vong', view: { x: 0, z: 0, yaw: Math.PI }, seed: 17,
  async before() { const L = await import('/src/world/kheVong/layout.ts'), p = L.marks(5, 'B')[0]; this.boss = p; this.view = { x: p.x, z: p.z + 27, yaw: Math.PI }; },   // sân Giếng Thiên Đồng (ải 5)
  yard: 5,
  cam: { at: [0, 6.0, 0.9], to: [0, -6, 4.6], fov: 58, roll: -3 },
  cast: [
    { side: 'defend', variant: 4, weapon: 'm249', at: [-0.15, 2.0], aim: [0, -20, 9], fire: true, lean: [0.05, 0, 0] },
    { side: 'attack', variant: 6, weapon: 'ak47', at: [-1.55, 1.2], aim: [-1, -20, 9], ...run, time: 0.7, fire: true },
    { side: 'defend', variant: 1, weapon: 'm4a4', at: [1.4, 1.1], aim: [1, -20, 9], ...run, time: 0.62, fire: true },
    { side: 'attack', variant: 2, weapon: 'xm1014', at: [-2.6, -0.9], aim: [-1, -20, 7], pose: 'crouch', fire: true },
    { side: 'defend', variant: 2, weapon: 'awp', at: [2.55, -1.0], aim: [1, -20, 10], pose: 'crouch', fire: true },
  ],
  async props(g, F) {
    const { HacLongView } = await import('/src/game/vucDa/bosses/hac_long_dia_tam.ts'), v = new HacLongView(), b = this.boss;
    const pose = { kind: 'hac_long_dia_tam', x: b.x, y: 0, z: b.z, yaw: Math.PI, phase: 2, state: 'active', at: 99, until: 109, action: 'D', beat: 0, beatAt: 98, beatFire: 99.9, beatEnd: 109, weak: null, locks: {}, ghosts: [], introT: 9, frac: 0.4 };
    for (let t = 99; t < 100.05; t += 1 / 60) v.update(pose, t, 1 / 60);
    this.v = v; return [prop(g, v.root)];
  },
  fx(p, k) {
    [[4, 0.6, 7.2], [3, -1.5, 6.4], [2, 1.1, 8.4], [1, -0.8, 7.4], [0, 0, 5.6]].forEach(([i, r, h]) => { const to = k.at(r, -22, h); k.shot(i, { to, big: i === 0 || i > 2, pellets: i === 3 ? 7 : 1 }); k.spark(to); });
  },
};

/* ── Đặt bom: hai đội đọ súng, mỗi bản đồ một tình huống khác nhau ── */
SCENES.hue = {   // Phòng thủ giữ góc hai tầng (một quỳ, một đứng), Tấn công nhảy ập vào
  map: 'hue', view: LOBBY_VIEWS.hue, seed: 31,
  cam: { at: [-0.35, 5.0, 1.0], to: [-0.35, 0, 0.86], fov: 46, roll: -3 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [0.5, 1.5], aim: [-1.9, 1.95, 1.25], pose: 'crouch', fire: true },
    { side: 'defend', variant: 5, weapon: 'm4a1s', at: [1.35, 0.95], aim: [-1.8, 1.9, 1.45], fire: true, lean: [0.08, 0, 0.05] },
    { side: 'attack', variant: 7, weapon: 'ak47', at: [-1.45, 0.75], aim: [1.4, 1.5, 1.5], ...run, time: 0.62, fire: true, lean: [-0.18, 0, 0] },
    { side: 'attack', variant: 3, weapon: 'xm1014', at: [-0.62, 0.1], h: 0.62, aim: [1.4, 1.2, 1.3], pose: 'jump', fire: true, lean: [-0.12, 0, -0.14] },
    { side: 'defend', variant: 2, weapon: 'awp', at: [2.35, -0.6], aim: [-0.7, 0.1, 1.9], pose: 'crouch', fire: true },
    { side: 'attack', variant: 4, weapon: 'galil', at: [-2.35, 0.1], aim: [2.4, 0.4, 1.4], ...run, time: 0.8, fire: true, lean: [-0.1, 0, 0] },
  ],
  fx(p, k) {
    k.shot(5); k.shot(4, { to: k.bone(3, 'LowerLeg_L'), big: true }); k.shot(3, { to: k.bone(1, 'UpperArm_R'), pellets: 6, big: true });
    k.shot(2, { to: k.bone(0, 'UpperArm_L') }); k.shot(1, { to: k.bone(2, 'UpperArm_L') }); k.shot(0, { to: k.bone(2, 'UpperLeg_R') });
  },
};
SCENES.ha_noi = {   // Tấn công quỳ chặn ngã ba, Phòng thủ xông tới từ bên phải
  map: 'ha_noi', view: LOBBY_VIEWS.ha_noi, seed: 33,
  cam: { at: [-0.35, 4.7, 1.0], to: [-0.35, 0, 0.88], fov: 48, roll: 4 },
  cast: [
    { side: 'attack', variant: 3, weapon: 'm249', at: [-0.7, 1.5], aim: [1.7, 1.75, 1.35], pose: 'crouch', fire: true },
    { side: 'attack', variant: 5, weapon: 'ak47', at: [-1.35, 0.6], aim: [2.2, 1.0, 1.4], fire: true, lean: [0.06, 0, 0] },
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [1.4, 0.85], aim: [-1.4, 1.7, 1.35], ...run, time: 0.62, fire: true, lean: [-0.2, 0, 0] },
    { side: 'defend', variant: 1, weapon: 'xm1014', at: [0.62, -1.2], h: 0.62, aim: [-1.2, 0.8, 1.2], pose: 'jump', fire: true, lean: [-0.12, 0, 0.12] },
    { side: 'attack', variant: 7, weapon: 'galil', at: [-1.95, -0.9], aim: [2.6, -0.2, 1.4], pose: 'crouch', fire: true },
    { side: 'defend', variant: 2, weapon: 'famas', at: [2.35, -1.1], aim: [-2.2, 0.0, 1.3], ...run, time: 0.78, fire: true, lean: [-0.1, 0, 0] },
  ],
  fx(p, k) {
    k.shot(5); k.shot(4); k.shot(3, { to: k.bone(1, 'UpperArm_R'), pellets: 6, big: true });
    k.shot(2, { to: k.bone(1, 'Chest') }); k.shot(1, { to: k.bone(2, 'UpperArm_L') }); k.shot(0, { to: k.bone(2, 'Chest'), big: true });
  },
};
SCENES.sai_gon = {   // Lựu đạn nổ giữa phố hất một người lên, hai bên vẫn xả súng
  map: 'sai_gon', view: LOBBY_VIEWS.sai_gon, seed: 35,
  cam: { at: [-0.3, 5.0, 0.85], to: [-0.3, 0, 0.9], fov: 47, roll: -4 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'mp7', at: [0.85, 1.35], aim: [-1.6, 2.3, 1.1], ...run, time: 0.62, fire: true, lean: [-0.28, 0, 0.1] },
    { side: 'attack', variant: 2, weapon: 'ak47', at: [-1.35, 0.8], aim: [1.2, 1.7, 1.3], fire: true, lean: [0.16, 0, 0], ...struck },
    { side: 'attack', variant: 6, weapon: 'galil', at: [-2.1, -1.2], aim: [2.4, -0.3, 1.4], pose: 'crouch', fire: true },
    { side: 'defend', variant: 1, weapon: 'aug', at: [2.0, -0.6], aim: [-2.3, 0.2, 1.2], ...run, time: 0.8, fire: true, lean: [-0.12, 0, 0] },
    { side: 'attack', variant: 0, at: [-0.32, -0.8], h: 1.35, turn: 0.35, pose: 'jump', time: 0.3, lean: [0.25, 0, 0.7], bones: { Spine: [-0.15, 0, 0], Chest: [-0.2, 0, 0], Head: [-0.15, 0.2, 0], UpperLeg_L: [0.4, 0, 0.3], UpperLeg_R: [-0.3, 0, -0.3] }, abs: { UpperArm_L: [-2.5, 0, 0.75], LowerArm_L: [-0.35, 0, 0], UpperArm_R: [-2.2, 0, -0.9], LowerArm_R: [-0.5, 0, 0] } },   // không dùng dáng chết: xác luôn nằm sát đất (corpsePose.ts)
  ],
  fx(p, k) {
    k.blast(k.at(-0.2, -0.9, 0.1));
    k.shot(2); k.shot(3); k.shot(1, { to: k.bone(0, 'UpperArm_L') }); k.shot(0, { to: k.bone(1, 'Chest') });
  },
};
SCENES.da_nang = {   // Phòng thủ băng qua phố ven biển dưới làn đạn, máy quay đủ cao để thấy bãi cát, mặt biển và đảo xa
  map: 'da_nang', view: LOBBY_VIEWS.da_nang, seed: 37,
  cam: { at: [-0.35, 5.4, 2.0], to: [-0.3, 0, 0.8], fov: 44, roll: 3 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [0.75, 1.2], aim: [-1.8, 2.3, 1.35], ...run, time: 0.62, fire: true, lean: [-0.2, 0, 0] },
    { side: 'defend', variant: 3, weapon: 'famas', at: [1.55, 0.0], aim: [-2.2, 0.8, 1.4], ...run, time: 0.8, fire: true, lean: [-0.16, 0, 0] },
    { side: 'attack', variant: 7, weapon: 'ak47', at: [-1.45, 0.9], aim: [1.0, 1.7, 1.35], fire: true, lean: [0.06, 0, 0] },
    { side: 'attack', variant: 2, weapon: 'm249', at: [-1.05, -0.8], aim: [1.8, 0.4, 1.4], pose: 'crouch', fire: true },
    { side: 'defend', variant: 5, weapon: 'xm1014', at: [2.35, -1.3], h: 0.85, aim: [-1.2, -0.4, 1.0], pose: 'jump', fire: true },
    { side: 'attack', variant: 4, weapon: 'galil', at: [0.05, -2.2], aim: [2.6, -1.4, 1.9], ...run, time: 0.7, fire: true },
  ],
  fx(p, k) {
    k.shot(5, { to: k.bone(4, 'LowerLeg_L') }); k.shot(4, { to: k.bone(3, 'UpperArm_L'), pellets: 6, big: true }); k.shot(3, { big: true });
    k.shot(1); k.shot(2, { to: k.bone(0, 'UpperArm_L') }); k.shot(0, { to: k.bone(2, 'UpperArm_R') });
    k.dust(k.at(0.35, 2.5, 0)); k.dust(k.at(-0.5, 2.1, 0));
  },
};

/* ── Chơi online: hai người bạn tựa lưng, bắn trả hai phía ── */
SCENES.online = {
  map: 'sai_gon', view: { x: 2, z: -36, yaw: Math.PI }, seed: 41,
  cam: { at: [-0.62, 4.7, 0.95], to: [-0.62, 0, 1.18], fov: 46, roll: -3 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [-0.02, 1.4], aim: [-2.2, 2.4, 1.4], fire: true, lean: [0.1, 0, 0] },
    { side: 'attack', variant: 2, weapon: 'ak47', at: [0.55, 1.35], aim: [2.7, 2.3, 1.4], fire: true, lean: [0.1, 0, 0] },
    { side: 'attack', variant: 6, weapon: 'galil', at: [-1.35, -0.3], aim: [0, 1.4, 1.4], ...run, time: 0.62, fire: true, lean: [0.2, 0, 0], ...struck },
    { side: 'defend', variant: 2, weapon: 'aug', at: [1.85, -0.4], aim: [0.7, 1.4, 1.4], ...run, time: 0.8, fire: true, lean: [-0.12, 0, 0] },
    { side: 'defend', variant: 1, weapon: 'xm1014', at: [0.3, -1.9], h: 1.15, aim: [0.3, 1.1, 1.2], pose: 'jump', fire: true },
  ],
  fx(p, k) {
    k.shot(4, { to: k.bone(1, 'UpperArm_L'), pellets: 6 }); k.shot(2); k.shot(3, { to: k.bone(1, 'UpperArm_R') });
    k.shot(0, { to: k.bone(2, 'Chest') }); k.shot(1, { to: k.bone(3, 'Chest') });
  },
};

/* ── Khởi động: thao trường, vừa lao vào vừa hạ một tên trước vách thấp, tên khác ló ra bắn lại ── */
SCENES.aim = {
  map: 'truong_ban', view: { x: 17.2, z: 0.4, yaw: Math.PI / 2 }, seed: 43,
  cam: { at: [2.7, 1.9, 0.75], to: [-0.34, -0.6, 1.2], fov: 49, roll: 5 },
  cast: [
    { side: 'defend', variant: 0, weapon: 'm4a4', at: [-0.5, 0.5], aim: [0, -2.7, 1.35], ...run, time: 0.62, fire: true, lean: [-0.12, 0, 0.06] },
    { side: 'attack', variant: 2, weapon: 'ak47', at: [0, -2.7], aim: [-0.5, 0.5, 1.9], ...run, time: 0.8, fire: true, lean: [0.2, 0, -0.12], ...struck },
    { side: 'attack', variant: 6, weapon: 'galil', at: [-2.65, -4.5], aim: [-0.5, 0.5, 1.4], fire: true },
  ],
  fx(p, k) { k.shot(2, { to: k.bone(0, 'UpperArm_L') }); k.shot(0, { to: k.bone(1, 'Chest') }); },
};

/** Bỏ tạm các tam giác của một lưới nằm trong hộp (toạ độ cảnh); trả hàm khôi phục. */
function cutMesh(g, F, { mesh, from, to }) {
  const o = g.scene.getObjectByName(mesh), geo = o.geometry, cut = geo.clone(), pos = geo.getAttribute('position'), idx = geo.index ? geo.index.array : Array.from({ length: pos.count }, (_, i) => i);
  const a = F.w(...from), b = F.w(...to), box = new THREE.Box3().setFromPoints([a, b]), v = new THREE.Vector3(), keep = []; o.updateWorldMatrix(true, false);
  for (let t = 0; t + 2 < idx.length; t += 3) if (!box.containsPoint(v.fromBufferAttribute(pos, idx[t]).applyMatrix4(o.matrixWorld))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  cut.setIndex(keep); o.geometry = cut; return () => { o.geometry = geo; cut.dispose(); };
}

/** Dựng cảnh `name`, chụp, dọn sạch. Trả canvas W×H. */
export async function drawScene(name, W, H) {
  const g = window.__game, S = SCENES[name];
  const { loadMapModel } = await import('/src/game/assets.ts');
  await S.before?.(); await loadMapModel(S.map);
  g.setLobbyCrew(null); if (g.map.id !== S.map) g.useMap(S.map);
  if (S.yard) g.showYard(S.yard);   // Vượt ải: chỉ dựng khe đang đứng
  reseed(S.seed ?? 1);
  const random = Math.random; Math.random = rnd;
  const F = frameOf(g, S.view), people = S.cast.map((o) => actor(g, F, o)), extras = S.props ? await S.props(g, F, people) : [];
  const uncut = S.cut ? cutMesh(g, F, S.cut) : null, cam = g.camera, C = S.cam, near = cam.near;
  g.scene.updateMatrixWorld(true);
  cam.fov = C.fov; cam.near = 0.05; cam.aspect = W / H; cam.position.copy(F.w(...C.at)); cam.up.set(0, 1, 0); cam.lookAt(F.w(...C.to)); cam.rotateZ((C.roll ?? 0) * D);
  cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  const fx = battleFx(g), up = new THREE.Vector3(0, 1, 0), at = (r, f, h) => F.w(r, f, h);
  const k = {
    g, fx, at, people, bone: (i, n) => people[i].bone(n),
    /** Người số i bắn tới `to` (không vẽ máu: người dùng chốt 2026-12-29). */
    shot: (i, o = {}) => fx.shot(people[i], o),
    spark: (p, kind = 'car') => fx.impact(p, cam.position.clone().sub(p).normalize(), kind),
    dust: (p) => fx.impact(p, up, 'floor'),
    /** Lựu nổ: chớp lửa sát đất, cuộn khói bụi và ít mảnh đất văng (không dùng hạt đỏ cam kẻo giống máu). */
    blast(p) {
      const v = new THREE.Vector3();
      for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, q = 0.6 + rnd() * 2.6; g.effects.puffs.emit(p.clone().add(v.set(Math.cos(a) * 0.25, 0.1 + rnd() * 0.5, Math.sin(a) * 0.25)), v.set(Math.cos(a) * q, 0.4 + rnd() * 3.2, Math.sin(a) * q).clone(), i % 3 ? 0x9a8d78 : 0x5f574c, 0.35, 1.5, 1.4, 0.6); }
      fx.burst(p, up, 0x4a4238, 46, 6, 0.05, 0.9); fx.burst(p, up, 0x8a7a60, 30, 5, 0.045, 0.9);
      g.effects.setViewport(g.renderer.domElement.height, cam.fov); g.effects.update(0.22);
      g.effects.muzzleFlash(p.clone().setY(p.y + 0.35), cam); g.effects.flashes.forEach((f) => { if (f.life > 0) { f.mesh.scale.setScalar(2.6); f.life = 0.3; } });
      const l = fx.add(new THREE.PointLight(0xffa040, 3.5, 7, 2)); l.position.copy(p).setY(p.y + 0.6);
    },
  };
  S.fx?.(people, k);
  fx.settle(S.settle ?? 0.07);
  const cv = shoot(g, W, H, S.expo);
  Math.random = random;
  fx.clear(); uncut?.(); cam.near = near; cam.updateProjectionMatrix();
  for (const a of [...people, ...extras]) { a.root.removeFromParent(); a.m?.dispose?.(); }
  return cv;
}
