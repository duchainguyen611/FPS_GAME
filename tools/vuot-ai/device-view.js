import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { LOOKS } from '/src/game/vucDa/devices.ts';
import { deviceView } from '/src/game/vucDa/deviceModels.ts';

/** Trang xem đạo cụ của Vượt ải (mở bằng scripts/vuot-ai-device-shot.mjs). Ánh sáng lấy theo MINE trong graphics.ts. */
const { list, cols, box, cell, zoom } = JSON.parse(decodeURIComponent(location.hash.slice(1)));
/** Cách dùng thường gặp của từng loại (đồ hai bước: ghi bước đầu, cột "bước 2" thử cách còn lại). */
const ACT = { post: 'bait', cover: 'bait', mound: 'shoot', plate: 'stand', grid: 'bait', padlock: 'shoot', brace: 'bait', bellshadow: 'shoot', mirror: 'shoot', lamppost: 'bait', slab: 'bait', bronze: 'bait', vase: 'bait', shell: 'shoot', sand: 'bait', brake: 'bait', hotvalve: 'bait', crystal: 'shoot', crystalHigh: 'shoot', hook: 'shoot', belt: 'bait', crackbox: 'bait', weight: 'shoot', feather: 'shoot', plank: 'bait', rod: 'bait', insulator: 'shoot', pillar: 'bait', button: 'shoot', beacon: 'none', cart: 'bait' };
const NEXT = { brace: 'shoot', bronze: 'use', vase: 'shoot', brake: 'use', hotvalve: 'use', bell: 'shoot', pole: 'shoot' };
const TELL = new Set(['mound', 'mirror', 'shell', 'valve']);
const [W, HH] = cell, scene = new THREE.Scene(); scene.background = new THREE.Color(0x7d878c); scene.fog = new THREE.Fog(0x9ba4a8, 40, 230);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.76; renderer.shadowMap.enabled = true; renderer.setScissorTest(true);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;
scene.add(new THREE.HemisphereLight(0xb6c8de, 0x7c7266, 1.5)); const sun = new THREE.DirectionalLight(0xffd2a0, 3.6); sun.position.set(-9, 22, 17); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6f6050 })); floor.receiveShadow = true; scene.add(floor);
const wall = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.3), new THREE.MeshLambertMaterial({ color: 0x8c8f90 })); wall.position.set(0, 2, -0.16); wall.receiveShadow = true;
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 10), new THREE.MeshLambertMaterial({ color: 0x3f6fb0 })); man.castShadow = true; scene.add(man);
const boxOf = (L) => { const g = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.CylinderGeometry(L.r, L.r, L.y1 - L.y0, 20)), new THREE.LineBasicMaterial({ color: 0x30ff60, depthTest: false })); g.position.y = (L.y0 + L.y1) / 2; return g; };
const count = (o, on) => { let t = 0, d = 0; o.traverseVisible((m) => { if (m.isMesh && (on || m.visible)) { d++; t += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } }); return [Math.round(t), d]; };
/** Chỗ thấp nhất của phần đặc đang hiện: lớn hơn 0 là treo lơ lửng, âm nhiều là lún. */
const lowest = (o) => { let y = 9; const v = new THREE.Vector3(); o.updateMatrixWorld(true); o.traverseVisible((m) => { if (!m.isMesh || m.material.isShaderMaterial || m.material.transparent) return; const p = m.geometry.attributes.position; for (let i = 0; i < p.count; i++) y = Math.min(y, v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld).y); }); return y; };
const cam = new THREE.PerspectiveCamera(36, W / HH, 0.05, 400), notes = [], label = [], build = [];
document.body.style.cssText = 'margin:0;position:relative;font:600 14px sans-serif'; renderer.setSize(cols.length * W, list.length * HH); document.body.append(renderer.domElement);
/** Một ô: trạng thái, máu, dấu hiệu, giây xem, góc máy. */
const CELL = {
  off: { state: 'off' }, ready: { state: 'ready' }, held: { state: 'held', until: 9 }, done: { state: 'done' }, broken: { state: 'broken' }, next: { state: 'ready', next: 1 }, tell: { state: 'ready', tell: 1 }, hurt: { state: 'ready', hp: 0.3 },
  back: { state: 'done', yaw: 205 }, far: { state: 'ready', far: 20 }, faroff: { state: 'off', far: 20 }, use: { state: 'ready', user: 1, next: 0 }, side: { state: 'ready', yaw: 90 }, top: { state: 'ready', high: 1 }, close: { state: 'ready', near: 1 },
};
list.forEach((look, row) => {
  const L = LOOKS[look], t0 = performance.now(), feet = []; let most = [0, 0];
  cols.forEach((c, col) => {
    const o = CELL[c], v = deviceView(look), act = o.next && NEXT[look] ? NEXT[look] : ACT[look] ?? 'use', d = { id: 1, tag: 'W1', look, act, label: '', x: 0, y: 0, z: 0, state: 'off', hp: 1, until: 0, user: -1, tell: o.tell ?? 0 };
    if (col === 0) build.push(`${look} ${(performance.now() - t0).toFixed(0)} ms`);
    // Chạy 3 giây ở trạng thái trước rồi mới đổi, để thấy cử động đã xong
    d.state = o.state === 'off' ? 'off' : 'ready'; for (let i = 0; i < 6; i++) v.update(d, i / 30, 1 / 30); d.state = o.state; d.hp = o.hp ?? 1; d.until = o.until ?? 0; d.user = o.user ?? -1; const T = c === 'tell' ? 2.63 : 2.55; for (let t = 0.2; t < T; t += 1 / 30) v.update(d, t, 1 / 30);
    if (o.until) for (let t = T; t < 5.6; t += 1 / 30) v.update(d, t, 1 / 30);
    if (TELL.has(look) && c === 'tell') { let best = 0, at = T; for (let t = T; t < T + 2; t += 1 / 60) { v.update(d, t, 1 / 60); const s = v.body.scale.y; if (s > best) { best = s; at = t; } } v.update(d, at, 1 / 60); }
    scene.add(v.root); const hung = look === 'bellshadow'; if (hung) scene.add(wall); let g; if (box) scene.add(g = boxOf(L));
    const y = lowest(v.root); if (Math.abs(y) > 0.03 && y < 9) feet.push(`${c} ${y.toFixed(2)}`);
    const n = count(v.root); if (n[0] > most[0]) most = [n[0], Math.max(most[1], n[1])]; else most[1] = Math.max(most[1], n[1]);
    const size = Math.max(L.y1 + 0.3, L.r * 2.1, 1.5) * (zoom ?? 1), mid = look === 'hook' ? 3.4 : L.y1 * 0.46, a = ((o.yaw ?? 24) * Math.PI) / 180, dist = o.far ?? size * (o.near ? 1.35 : 2.05), low = L.y1 < 0.5;
    cam.fov = o.far ? 12 : 36; cam.updateProjectionMatrix(); cam.position.set(Math.sin(a) * dist, o.far ? 1.65 : o.high ? dist * 0.95 : mid + size * (low ? 0.95 : 0.42), Math.cos(a) * dist); if (hung) cam.position.y = 1.65; cam.lookAt(0, o.far ? mid : mid * 0.95, 0);
    man.visible = c !== 'close'; man.position.set(-Math.cos(a) * (L.r + 0.7), 0.9, Math.sin(a) * (L.r + 0.7) - 0.2);
    renderer.setViewport(col * W, (list.length - 1 - row) * HH, W, HH); renderer.setScissor(col * W, (list.length - 1 - row) * HH, W, HH); renderer.render(scene, cam); scene.remove(v.root, wall); if (g) scene.remove(g);
    const e = document.createElement('div'); e.textContent = `${col ? '' : look + ' · '}${c}`; e.style.cssText = `position:absolute;left:${col * W + 6}px;top:${row * HH + 4}px;color:#fff;text-shadow:0 1px 3px #000`; document.body.append(e);
  });
  notes.push(`${look}: nhiều nhất ${most[0]} tam giác, ${most[1]} lượt vẽ${feet.length ? ` · chân lệch sàn: ${feet.join(', ')}` : ''}`);
});
window.__done = { w: cols.length * W, h: list.length * HH, notes, build, programs: renderer.info.programs.length };
