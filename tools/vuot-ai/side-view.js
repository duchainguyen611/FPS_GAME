import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { SIDE } from '/src/game/vucDa/config.ts';
import { SideFx } from '/src/game/vucDa/sideFx.ts';
import { SideScene } from '/src/game/vucDa/sideModels.ts';

/** Trang xem món và hiệu ứng của việc riêng từng ải, không cần vào trận (mở bằng scripts/vuot-ai-side-shot.mjs --bang). Ánh sáng lấy theo MINE trong graphics.ts. */
const { looks, fx, cell, zoom } = JSON.parse(decodeURIComponent(location.hash.slice(1)));
const [W, HH] = cell, scene = new THREE.Scene(); scene.background = new THREE.Color(0x7d878c); scene.fog = new THREE.Fog(0x9ba4a8, 60, 230);
const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.76; renderer.shadowMap.enabled = true; renderer.setScissorTest(true);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture; scene.environmentIntensity = 0.38;
scene.add(new THREE.HemisphereLight(0xb6c8de, 0x7c7266, 1.5)); const sun = new THREE.DirectionalLight(0xffd2a0, 3.6); sun.position.set(-9, 22, 17); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -18, right: 18, top: 18, bottom: -18 }); scene.add(sun);
const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x6f6050 })); floor.receiveShadow = true; scene.add(floor);
const man = new THREE.Mesh(new THREE.CapsuleGeometry(0.3, 1.2, 4, 10), new THREE.MeshLambertMaterial({ color: 0x3f6fb0 })); man.castShadow = true; scene.add(man);
/** Việc, tầm nhìn (m), cao tâm nhìn, cách dùng của từng loại món. */
const OF = { sot: ['can', 1.6, 0.4, 'touch'], ban: ['can', 3.6, 1.1, 'touch'], canLat: ['lat', 2.6, 0.7, 'use'], toaLat: ['lat', 3.8, 0.95, 'none'], van: ['voi', 2.7, 0.9, 'shoot'], da: ['ray', 2.6, 0.6, 'shoot'], bia: ['hon', 3.6, 1.4, 'none'], be: ['lo', 3.6, 0.7, 'use'], day: ['bay', 3.2, 1.2, 'shoot'], guong: ['guong', 3.0, 0.9, 'stand'], moc: ['dua', 4.6, 1.8, 'touch'], nhu: ['bang', 3.4, 0, 'shoot'], cuon: ['set', 3.0, 1.2, 'shoot'], trong: ['trong', 3.0, 1.1, 'shoot'] };
const cols = looks.length ? ['off', 'ready', 'giua', 'lit', 'cool', 'sau', 'xa'] : [], cam = new THREE.PerspectiveCamera(36, W / HH, 0.05, 400), notes = [];
const rows = looks.length + fx.length, C = Math.max(cols.length, fx.length ? 6 : 0);
document.body.style.cssText = 'margin:0;position:relative;font:600 14px sans-serif'; renderer.setSize(C * W, rows * HH); document.body.append(renderer.domElement);
const side = (kind, nodes) => ({ kind, yard: 1, nodes, got: 0, need: 3, until: 0, cool: 0, beam: null, done: 0 }), env = { floorAt: () => 0, char: () => undefined, using: () => false, viewer: 9 };
const tag = (row, col, text) => { const e = document.createElement('div'); e.textContent = text; e.style.cssText = `position:absolute;left:${col * W + 6}px;top:${row * HH + 4}px;color:#fff;text-shadow:0 1px 3px #000`; document.body.append(e); };
const shoot = (row, col) => { renderer.setViewport(col * W, (rows - 1 - row) * HH, W, HH); renderer.setScissor(col * W, (rows - 1 - row) * HH, W, HH); renderer.info.reset(); renderer.render(scene, cam); return [renderer.info.render.calls, renderer.info.render.triangles]; };
renderer.info.autoReset = false; renderer.shadowMap.autoUpdate = true;
const count = (o) => { let t = 0, d = 0; o.traverseVisible((m) => { if (m.isMesh && m.visible) { d++; t += (m.geometry.index?.count ?? m.geometry.attributes.position.count) / 3; } }); return [Math.round(t), d]; };
const T0 = performance.now(), set = new SideScene(), built = performance.now() - T0; scene.add(set.root); let clock = 10;
cam.position.set(4, 2, 4); cam.lookAt(0, 0, 0); shoot(0, 0);   // khung đầu còn biên dịch shader: bỏ
looks.forEach((look, row) => {
  const [kind, size, mid, act] = OF[look], hung = look === 'nhu', most = [0, 0];
  cols.forEach((c, col) => {
    const st = { giua: 'ready', sau: 'ready', xa: 'ready' }[c] ?? c, n = { id: 1, look, act, x: 0, y: hung ? 5.2 : 0, z: 0, yaw: 0, state: 'off', hp: act === 'shoot' || look === 'guong' ? 1 : 0, n: look === 'moc' || (look === 'trong' && c === 'lit') ? 3 : 0, by: -1 }, s = side(kind, [n]); set.update(null, clock, 0.03, env); s.yard = col + 1;
    const run = (secs) => { for (let i = 0; i < secs * 30; i++) set.update(s, clock += 1 / 30, 1 / 30, env); };
    n.state = st === 'cool' || st === 'lit' ? 'ready' : st; run(1); n.state = st;
    if (c === 'giua') { n.hp = act === 'shoot' ? 0.35 : 0.6; if (act === 'use') env.using = () => true; }
    if (st === 'cool') { const S = SIDE[kind]; n.hp = act === 'shoot' ? 0 : 1; if (!['day', 'nhu', 'guong'].includes(look)) s.cool = clock + S.rest; }
    run(c === 'lit' ? 0.45 : c === 'cool' ? (look === 'nhu' ? 0.3 : 0.9) : 1.3); if (c === 'ready' || c === 'xa') while (Math.sin(clock * 6) < 0.8) run(0.04); env.using = () => false;
    const N = count(set.root); if (N[1] > most[1]) most[1] = N[1]; if (N[0] > most[0]) most[0] = N[0];
    const a = c === 'sau' ? 2.55 : -0.42, far = c === 'xa', dist = far ? 24 : size * 2.15 * (zoom ?? 1), y = hung ? 3.4 : mid; a; cam.fov = far ? 14 : 36; cam.updateProjectionMatrix();
    cam.position.set(Math.sin(a) * -dist, far ? 1.65 : y + size * 0.55, -Math.cos(a) * dist); if (hung) cam.position.y = 1.65; cam.lookAt(0, y, 0); man.position.set(Math.cos(a) * (size * 0.62), 0.9, -Math.sin(a) * size * 0.62 + 0.3);
    shoot(row, col); tag(row, col, `${col ? '' : look + ' · '}${c}`);
  });
  notes.push(`${look}: ${most[0]} tam giác, nhiều nhất ${most[1]} lượt vẽ`);
});
set.update(null, clock, 0.03, env);
/** Mỗi hiệu ứng: sự kiện, sáu mốc giây, chỗ đặt máy và điểm nhìn. */
const FX = {
  dump: [{ s: 'lat', yaw: 0.35, len: 16, w: 5, dur: 1.3 }, [0.25, 0.5, 0.75, 1, 1.8, 3.6], [9, 5, 3], [-2, 0.5, -7]], jet: [{ s: 'voi', yaw: 0.6, len: 17, w: 2.6, dur: 3.2, arc: 1.1 }, [0.12, 0.4, 1, 2, 2.9, 3.3], [8, 4, 2], [-5, 0.6, -8]],
  pour: [{ s: 'lo', yaw: 0.35, len: 14, w: 3.4, dur: 9 }, [0.3, 0.8, 1.5, 4, 8, 9.2], [7, 4, 1], [-2, 0, -6]], novacan: [{ e: 'nova', s: 'can', r: 14 }, [0.05, 0.15, 0.3, 0.5, 0.75, 1], [12, 7, 12], [0, 0.5, 0]], novahon: [{ e: 'nova', s: 'hon', r: 13 }, [0.05, 0.15, 0.3, 0.5, 0.75, 1], [12, 7, 12], [0, 0.5, 0]],
  novatrong: [{ e: 'nova', s: 'trong', r: 60 }, [0.05, 0.2, 0.4, 0.7, 1, 1.4], [16, 8, 16], [0, 0.5, 0]], trap: [{ s: 'bay', r: 3.4 }, [0.05, 0.12, 0.3, 0.9, 1.6, 1.8], [5, 3, 5], [0, 0.5, 0]], ice: [{ s: 'bang', r: 3.4 }, [0.05, 0.15, 0.4, 1, 2.6, 3.2], [5, 3, 5], [0, 0.5, 0]],
  chain: [{ s: 'set', pts: [-7, 2.2, -5, 7, 2.2, -5, 0, 2.2, 7, 2, 1, 0, -3, 1, -1, 1, 1, -4, 0, 1, 3] }, [0.02, 0.1, 0.2, 0.4, 0.6, 0.72], [11, 6, 13], [0, 0.8, 0]], dash: [{ s: 'ray', yaw: 0.4, len: 7 }, [0.05, 0.2, 0.4, 0.6, 0.9, 1.2], [7, 3, 4], [-1, 0.6, -4]],
  step: [{ s: 'set' }, [0.03, 0.1, 0.2, 0.3, 0.4, 0.5], [3, 2, 3], [0, 0.6, 0]], soul: [{ e: 'step', s: 'hon', tx: -4, ty: 0, tz: -2 }, [0.1, 0.3, 0.5, 0.7, 0.8, 0.95], [6, 3, 6], [-2, 1, -1]], done: [{ s: 'set' }, [0.03, 0.12, 0.25, 0.4, 0.6, 0.8], [5, 3, 5], [0, 0.8, 0]], fail: [{ s: 'set' }, [0.03, 0.1, 0.2, 0.3, 0.45, 0.6], [4, 3, 4], [0, 0.5, 0]], beam: [{ s: 'guong' }, [0.1, 0.3, 0.6, 1, 1.4, 1.8], [5, 3, 3], [-1, 1, -6]],
};
// Hạt của game thay bằng điểm sáng đơn giản: trang này chỉ soi phần của việc riêng
const dots = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(3000), 3)).setAttribute('color', new THREE.BufferAttribute(new Float32Array(3000), 3)), new THREE.PointsMaterial({ size: 0.09, vertexColors: true })); dots.frustumCulled = false; scene.add(dots); let P = [];
const host = { burst(p, n, color, count, speed, size, life = 0.6, g = 10) { const c = new THREE.Color(color); for (let i = 0; i < count; i++) P.push({ p: p.clone(), v: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5).add(n.clone().multiplyScalar(0.6)).multiplyScalar(speed), c, t: life * (0.6 + Math.random() * 0.6), g }); }, shake() {} };
const E = new SideFx(host, () => false); scene.add(E.root); let now = clock + 1; for (let i = 0; i < 3; i++) { E.update(null, now, 0.03); cam.position.set(5, 3, 5); cam.lookAt(0, 0, 0); shoot(0, 0); }
const step = (dt, s) => { now += dt; E.update(s, now, dt); P = P.filter((o) => (o.t -= dt) > 0 && P.length < 990); const a = dots.geometry.attributes; P.forEach((o, i) => { o.v.y -= o.g * dt; o.p.addScaledVector(o.v, dt); if (o.p.y < 0.03) o.p.y = 0.03; a.position.setXYZ(i, o.p.x, o.p.y, o.p.z); a.color.setXYZ(i, o.c.r, o.c.g, o.c.b); }); dots.geometry.setDrawRange(0, P.length); a.position.needsUpdate = a.color.needsUpdate = true; };
fx.forEach((name, i) => {
  const row = looks.length + i, [ev, times, eye, at] = FX[name], s = side(ev.s, []); P = []; for (let k = 0; k < 40; k++) step(0.5, null); P = []; if (name !== 'beam') E.event({ k: 'side', e: name, x: 0, y: 0, z: 0, ...ev }, now); const t0 = now; let most = 0, idle = 0;
  if (name === 'chain') { s.nodes = [[-7, -5], [7, -5], [0, 7]].map(([x, z], id) => ({ id, x, y: 0, z, look: 'cuon' })); s.until = now + 9; }
  times.forEach((at1, col) => { while (now - t0 < at1) { if (name === 'beam') { const a = -0.2 + (now - t0) * 0.5; s.beam = [0, 1.7, 0, -Math.sin(a) * 15, 0.8, -Math.cos(a) * 15]; } step(Math.min(0.033, at1 - (now - t0) + 1e-4), s); } cam.fov = 50; cam.updateProjectionMatrix(); cam.position.set(...eye); cam.lookAt(...at); man.position.set(-1.6, 0.9, 0.6); const n = count(E.root)[1]; most = Math.max(most, n); shoot(row, col); tag(row, col, `${col ? '' : name + ' · '}${at1}s`); });
  for (let k = 0; k < 30; k++) step(0.4, null); idle = count(E.root)[1]; notes.push(`${name}: nhiều nhất ${most} lượt vẽ, xong còn ${idle}`);
});
window.__done = { w: C * W, h: rows * HH, notes: [`dựng cả kho ${built.toFixed(0)} ms`, ...notes], programs: renderer.info.programs.length };
