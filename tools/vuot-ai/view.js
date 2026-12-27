import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { rimMob } from '/src/game/vucDa/mobRim.ts';

/** Trang xem mẫu boss / quái của Vượt ải (mở bằng scripts/vuot-ai-view.mjs). Ánh sáng lấy theo MINE trong graphics.ts. */
const [kind, id, only, box] = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const W = 330, H = 300, scene = new THREE.Scene(); scene.background = new THREE.Color(0x7d878c);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.76; renderer.shadowMap.enabled = true; renderer.setScissorTest(true);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;
scene.add(new THREE.HemisphereLight(0xb6c8de, 0x7c7266, 1.5)); const sun = new THREE.DirectionalLight(0xffd2a0, 3.6); sun.position.set(-20, 28, -14); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 80).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x8d8272 })); floor.receiveShadow = true; scene.add(floor);
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.35, 1.1, 4, 10), new THREE.MeshLambertMaterial({ color: 0x3f6fb0 })); man.castShadow = true; scene.add(man);
const cells = [], cam = new THREE.PerspectiveCamera(38, W / H, 0.05, 200), label = [];
const boxes = (list, color) => { const g = new THREE.Group(); for (const b of list) { const [x0, y0, z0, x1, y1, z1] = b.slice(-6), m = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)), new THREE.LineBasicMaterial({ color, depthTest: false })); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(m); } return g; };
/** Góc nhìn: 0 = chính diện (mặt −Z nhìn vào máy), độ. */
const VIEWS = { truoc: 32, ngang: 90, sau: 205 };
const count = (o) => { let t = 0, d = 0; o.traverse((m) => { if (m.isMesh && m.visible) { d++; const g = m.geometry; t += ((g.index?.count ?? g.attributes.position.count) / 3) * (m.count ?? 1); } }); return `${Math.round(t)} tam giác, ${d} lượt vẽ`; };
function snap(name, root, size, view, extra) { cells.push({ name, root, size, view, extra }); }
const notes = [];
if (kind === 'mob') {
  const { SPECIES } = await import(`/src/game/vucDa/species/${id}.ts`), { BODIES } = await import(`/src/game/vucDa/species/${id}.body.ts`), P = { t: 1.3, seed: 0.37, speed: 0, gait: 0, wind: 0, swing: 0, strike: 0, stun: 0, dead: 0 };
  for (const [k, b] of Object.entries(BODIES)) {
    if (only !== 'all' && only !== k) continue;
    const def = SPECIES[k], poses = [['đứng', {}, 'truoc'], ['ngang', {}, 'ngang'], ['sau', {}, 'sau'], ['chạy', { speed: 5, gait: 0.2 }, 'ngang'], ['báo đòn', { wind: 0.9 }, 'truoc'], ['nổ đòn', { strike: 0.8 }, 'truoc'], ['vung tay', { swing: 0.8 }, 'truoc'], ['choáng', { stun: 1 }, 'truoc'], ['đổ', { dead: 1 }, 'ngang']];
    for (const [n, pose, view] of poses) { const m = def.build(), g = new THREE.Group(); rimMob(m.root); m.root.position.y = b.fly && !pose.dead ? b.fly : 0; g.add(m.root); def.animate(m.nodes, { ...P, ...pose }, m.glow); if (box) { const q = boxes(b.parts, 0x30ff60); q.add(boxes([b.cut], 0xff3030)); q.position.y = m.root.position.y; g.add(q); } snap(`${k} · ${n}`, g, Math.max(b.height + (b.fly ?? 0), b.radius * 3), view); if (n === 'đứng') notes.push(`${k}: ${count(m.root)}`); }
  }
} else {
  const { view: make } = await import(`/src/game/vucDa/bosses/${id}.ts`), { BODY } = await import(`/src/game/vucDa/bosses/${id}.body.ts`), base = { kind: id, x: 0, y: 0, z: 0, yaw: 0, state: 'ready', at: 0, until: 9, action: '', beat: 0, beatAt: 0, beatFire: 2, beatEnd: 2.4, look: { x: 0, z: -9 }, weak: null, locks: {}, ghosts: [], introT: 99, frac: 1 };
  const run = (v, p, secs, t0 = 0) => { for (let i = 0; i < secs * 30; i++) v.update(p, t0 + i / 30, 1 / 30); };
  if (kind === 'intro') { for (const s of [0.4, 1.2, 2.2, 3.2, 4.2, 5.2, 5.9, 6.6, 7.4]) { const v = make(), p = { ...base, state: 'intro', at: 0, until: 7.5, introT: 0 }; for (let t = 0; t <= s; t += 1 / 30) { p.introT = t; v.update(p, t, 1 / 30); } const g = new THREE.Group(); g.add(v.root); snap(`${s} giây`, g, BODY.phases[0].height * 1.35, 'truoc'); } }
  else for (let ph = 0; ph < 3; ph++) {
    if (only !== 'all' && +only !== ph + 1) continue;
    const b = BODY.phases[ph], frac = [1, 0.6, 0.3][ph], lk = Object.fromEntries(Object.keys(b.locks ?? {}).map((k) => [k, 'lit'])), sk = [['A', 'D'], ['B', 'D', 'E', 'A'], ['C', 'E', 'F', 'B', 'D', 'A']][ph];
    const put = (n, pose, secs, view, t0 = 0) => { const v = make(), g = new THREE.Group(), p = { ...base, phase: ph, frac, ...pose }; v.reset(); run(v, { ...base, phase: ph, frac }, 1); run(v, p, secs, t0); v.root.updateMatrixWorld(true); g.add(v.root); if (box) { g.add(boxes(b.parts, 0x30ff60), boxes(b.weak, 0xffe020), boxes(Object.values(b.locks ?? {}).flat(), 0xff3030)); } snap(`P${ph + 1} · ${n}`, g, b.height * 1.15, view); return v; };
    const v = put('đứng', {}, 1.5, 'truoc'); notes.push(`P${ph + 1}: ${count(v.root)}`); put('ngang', {}, 1.5, 'ngang'); put('sau', {}, 1.5, 'sau');
    for (const a of sk) { put(`báo ${a}`, { state: 'warn', action: a, at: 0, until: 2 }, 1.5, 'truoc'); put(`đánh ${a}`, { state: 'active', action: a, at: 0, until: 1, beatAt: -2, beatFire: 0, beatEnd: 0.5 }, 0.25, 'truoc'); }
    if (Object.keys(lk).length) put('chốt sáng', { state: 'solve', at: 0, until: 9, locks: lk }, 1.5, 'truoc');
    put('mở giáp', { state: 'exposed', at: 0, until: 5, weak: { id: 'weak', until: 5 } }, 1.5, 'truoc'); put('mở giáp, sau', { state: 'exposed', at: 0, until: 5, weak: { id: 'weak', until: 5 } }, 1.5, 'sau');
    if (ph === 2) { put('chết 1 giây', { state: 'dead', at: 0, until: 0, frac: 0 }, 1, 'truoc'); put('chết 4 giây', { state: 'dead', at: 0, until: 0, frac: 0 }, 4, 'truoc'); }
  }
}
const cols = kind === 'mob' ? 9 : kind === 'intro' ? 5 : 7, rows = Math.ceil(cells.length / cols); renderer.setSize(cols * W, rows * H); document.body.append(renderer.domElement); document.body.style.cssText = 'margin:0;position:relative;font:600 15px sans-serif';
cells.forEach((c, i) => {
  const x = (i % cols) * W, row = Math.floor(i / cols), a = (VIEWS[c.view] * Math.PI) / 180, d = c.size * 2.05; scene.add(c.root);
  man.visible = c.view !== 'ngang' || kind !== 'mob'; man.position.set(Math.cos(a) * -c.size * 0.72 - Math.sin(a) * c.size * 0.2, 0.9, Math.sin(a) * -c.size * 0.72 * -1 - Math.cos(a) * c.size * 0.2);
  cam.position.set(Math.sin(a) * d, c.size * 0.62, -Math.cos(a) * d); cam.lookAt(0, c.size * 0.46, 0);
  renderer.setViewport(x, (rows - 1 - row) * H, W, H); renderer.setScissor(x, (rows - 1 - row) * H, W, H); renderer.render(scene, cam); scene.remove(c.root);
  const t = document.createElement('div'); t.textContent = c.name; t.style.cssText = `position:absolute;left:${x + 6}px;top:${row * H + 4}px;color:#fff;text-shadow:0 1px 3px #000`; document.body.append(t);
});
window.__done = { w: cols * W, h: rows * H, notes };
