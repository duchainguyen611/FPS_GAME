// Chạy trong trang game (dev): dựng cảnh bắn nhau bằng nhân vật + bản đồ + hiệu ứng thật rồi chụp bằng đúng bộ vẽ của game.
// Cảnh của từng chế độ: scenes.page.js. Chạy: node scripts/lobby-art.mjs
import * as THREE from 'three';
import { Character, newWeapon } from '/src/game/character.ts';
import { GlbCharacterModel } from '/src/game/glbCharacter.ts';
import { ZOMBIES } from '/src/game/infection/config.ts';

const _e = new THREE.Euler(), _q = new THREE.Quaternion();
/** Hệ toạ độ của cảnh: [ngang (dương = bên phải khung hình), về phía máy quay, cao] tính từ chỗ đứng `view` của bản đồ. */
export function frameOf(g, view) {
  g.lobbyView = view;
  const y0 = g.lobbyGround(view.x, view.z), c = Math.cos(view.yaw), s = Math.sin(view.yaw);
  const w = (r, f, h = 0) => new THREE.Vector3(view.x - c * r - s * f, y0 + h, view.z + s * r - c * f);
  return { w, y0, yaw: view.yaw, ground: (r, f) => { const p = w(r, f); return g.lobbyGround(p.x, p.z) - y0; } };
}

/** Dựng một người / quái vật đứng yên ở đúng dáng cần chụp. Xem các trường ở scenes.page.js. */
export function actor(g, F, o) {
  const c = new Character('', o.side === 'defend' ? 'blue' : 'orange', false);
  c.prepareRound(o.side ?? 'attack', false);
  if (o.weapon) {
    const w = newWeapon(o.weapon), k = w.def.kind, slot = k === 'knife' ? 'knife' : k === 'grenade' ? 'grenade' : k === 'pistol' ? 'secondary' : k === 'bomb' ? 'bomb' : 'primary';
    c.slots[slot] = w; c.current = slot;
  }
  const [r, f] = o.at, h = o.ground === false ? 0 : F.ground(r, f), p = F.w(r, f, h + (o.h ?? 0));
  c.pos.copy(p); c.prevPos.copy(p);
  c.yaw = F.yaw + (o.turn ?? 0);
  if (o.aim) {
    const t = F.w(...o.aim), dx = t.x - p.x, dz = t.z - p.z;
    c.yaw = Math.atan2(-dx, -dz); c.pitch = Math.atan2(t.y - (p.y + 1.45), Math.hypot(dx, dz));
  }
  if (o.pitch !== undefined) c.pitch = o.pitch;
  c.yaw += o.twist ?? 0;
  const m = new GlbCharacterModel(o.variant ?? 0);
  if (o.creature) {
    c.current = 'knife';
    const l = ZOMBIES[o.creature].look;
    m.creature = { form: o.creature, scale: l.scale, arm: l.arm, head: l.head, finish: o.finish ?? 'base', swing: o.swing ?? null, cast: o.cast ?? 0, guard: false };
  }
  let t = 50;
  // Hai tay bám súng, báng kẹp dưới nách (tpHands.ts) chỉ chạy khi nhân vật vừa được vẽ: ở đây chưa vẽ nên báo là đang nhìn gần
  const run = (sec) => { for (let i = Math.round(sec * 60); i > 0; i--) { t += 1 / 60; if (o.fire) c.lastShotTime = t - 0.04; if (m.tpHands) { m.tpHands.seenAge = 0; m.tpHands.seenDist = 3; } m.update(c, 1, 1 / 60, t); } };
  c.vel.set(o.speed ?? 0, 0, 0);
  if (o.pose === 'jump') c.onGround = false;
  if (o.pose === 'crouch') c.crouchAmt = 1;
  if (o.pose === 'plant' || o.pose === 'defuse') { c.action = { kind: o.pose, start: t, end: t + 5 }; c.kit = !!o.kit; }
  if (o.pose === 'die') {
    run(0.5);
    const rnd = Math.random; Math.random = () => (o.fall ?? 0) / 4 + 0.01; c.alive = false; run(0.02); Math.random = rnd;
  }
  run(o.time ?? 0.7);
  if (o.slash) { c.lastShotTime = t; c.nextFire = t + (o.stab ? 1 : 0.4); run(o.slash); }   // đang vung dao / ném lựu
  // Giơ cao tay phải: đặt hẳn hướng cánh tay trong hệ của người (không cộng thêm vào dáng cầm)
  if (o.raise) for (const [b, e] of [['UpperArm_R', [-2.7, 0, -0.55]], ['LowerArm_R', [-0.2, 0, 0.1]], ['Hand_R', [0.3, 0, 0]]]) m.root.getObjectByName(b).quaternion.setFromEuler(_e.set(...e));
  for (const [b, v] of Object.entries(o.bones ?? {})) m.root.getObjectByName(b)?.quaternion.multiply(_q.setFromEuler(_e.set(...v)));
  for (const [b, v] of Object.entries(o.abs ?? {})) m.root.getObjectByName(b)?.quaternion.setFromEuler(_e.set(...v));   // đặt hẳn hướng xương, bỏ dáng cầm
  if (o.abs) for (const w of m.guns?.values?.() ?? []) w.g.visible = false;   // tay buông: súng đã văng mất
  if (o.lean) m.root.rotation.set(o.lean[0], m.root.rotation.y + (o.lean[1] ?? 0), o.lean[2] ?? 0, 'YXZ');
  g.scene.add(m.root);
  m.root.updateMatrixWorld(true);
  if (o.raise) {   // vũ khí không nằm trong bàn tay (tay bám theo súng) → đặt lại vào nắm tay đang giơ, mũi chĩa lên
    const w = m.guns.get(c.weapon.def.id).g, hand = m.root.getObjectByName('Hand_R'), palm = hand.localToWorld(new THREE.Vector3(0, -0.07, 0.02));
    m.root.attach(w); w.position.copy(m.root.worldToLocal(palm)); w.rotation.set(-Math.PI / 2 - 0.12, 0, 0.25, 'ZXY'); w.scale.multiplyScalar(1.7); w.updateMatrixWorld(true);
  }
  const muzzle = new THREE.Vector3(); m.muzzleWorld(muzzle);
  const dir = new THREE.Vector3(-Math.sin(c.yaw) * Math.cos(c.pitch), Math.sin(c.pitch), -Math.cos(c.yaw) * Math.cos(c.pitch));
  const bone = (n) => m.root.getObjectByName(n)?.getWorldPosition(new THREE.Vector3()) ?? p.clone();
  return { o, c, m, root: m.root, muzzle, dir, bone };
}

/** Vệt đạn: cùng màu, cùng kiểu cộng sáng với vệt đạn trong trận, chỉ dày hơn 1 điểm ảnh để ảnh lớn vẫn thấy. */
function streak(cam, a, b, color, width) {
  const d = b.clone().sub(a), len = d.length(); d.normalize();
  const side = d.clone().cross(cam.position.clone().sub(a)).normalize(), up = side.clone().cross(d);
  const geo = new THREE.PlaneGeometry(1, 1, 1, 6), pos = geo.getAttribute('position'), col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const t = pos.getY(i) + 0.5, k = Math.sin(Math.min(1, t * 1.6 + 0.1) * Math.PI / 2) * (1 - t * 0.55); col.set([k, k, k], i * 3); }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.15), vertexColors: true, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  m.matrixAutoUpdate = false;
  m.matrix.makeBasis(side.multiplyScalar(width), d.multiplyScalar(len), up).setPosition(a.clone().add(b).multiplyScalar(0.5));
  m.frustumCulled = false; return m;
}

/** Độ sáng lửa nòng và quầng sáng so với trong trận. */
const FLAME = 0.36, GLOW = 0.4;
/** Hiệu ứng của chính game đặt vào cảnh đứng yên; `clear()` gỡ hết sau khi chụp. */
export function battleFx(g) {
  const fx = g.effects, cam = g.camera, own = [], flashes = [];
  // Ảnh đứng yên, máy quay sát người: lửa nòng ở độ sáng trong trận (chỉ chớp 0,05 giây) nhìn chói (người dùng 2026-12-29) → dịu và nhỏ lại
  const flames = [fx.flashes[0].mesh.material]; fx.prongs[0].g.traverse((o) => { if (o.isMesh && !flames.includes(o.material)) flames.push(o.material); });
  const bright = flames.map((m) => m.color.clone());
  const add = (o) => { g.scene.add(o); own.push(o); return o; };
  return {
    /** Người `a` nổ súng: lửa nòng, ánh lửa chiếu lên người và đất, khói đầu nòng, vệt đạn tới `to` (hoặc bay thẳng theo nòng). */
    shot(a, { to, big = false, color = 0xffe6a0, pellets = 1, light = 0.45 } = {}) {
      const dir = to ? to.clone().sub(a.muzzle).normalize() : a.dir.clone(), end = to ?? a.muzzle.clone().addScaledVector(dir, 45);
      const dist = a.muzzle.distanceTo(end), w = 0.013;
      for (let i = 0; i < pellets; i++) {
        const e = pellets === 1 ? end : a.muzzle.clone().add(dir.clone().add(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.12)).normalize().multiplyScalar(dist));
        add(streak(cam, a.muzzle.clone().addScaledVector(dir, 0.12), e, color, w * (pellets > 1 ? 0.7 : 1)));
      }
      const l = add(new THREE.PointLight(0xffb050, light, 5, 2)); l.position.copy(a.muzzle).addScaledVector(dir, 0.12);
      flashes.push([a.muzzle, dir, big]);
    },
    burst: (p, n, ...o) => fx.burst(p, n, ...o),
    impact: (p, n, kind) => fx.impact(p, n, kind, false, true),
    add,
    /** Cho hạt bay thêm `sec` giây rồi mới bật lửa nòng (lửa nòng chỉ sống 0,05 giây). */
    settle(sec) {
      fx.setViewport(g.renderer.domElement.height, cam.fov);
      for (let t = 0; t < sec; t += 1 / 120) fx.update(1 / 120);
      flames.forEach((m) => m.color.multiplyScalar(FLAME));
      for (const [p, d, big] of flashes) { fx.muzzleFlash(p, cam, d, big); fx.flashes[(fx.flashIdx - 1) % fx.flashes.length].mesh.scale.multiplyScalar(0.6); }
      for (let t = 0; t < 0.024; t += 0.012) fx.update(0.012);
      fx.light.intensity = 0;   // mỗi người bắn đã có đèn riêng ở trên
    },
    clear() { flames.forEach((m, i) => m.color.copy(bright[i])); for (const o of own) { o.removeFromParent(); o.geometry?.dispose(); o.material?.dispose(); } fx.update(5); fx.clearDecals(); },
  };
}
let seed = 1;
export const reseed = (n) => { seed = n >>> 0 || 1; };
/** Số ngẫu nhiên lặp lại được: chạy lại ra đúng ảnh cũ. */
export function rnd() { seed = (seed + 0x6d2b79f5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

/** Vẽ một khung bằng đúng bộ vẽ của game (bóng, hậu kỳ, màu của bản đồ) rồi chép ra canvas W×H. */
export function shoot(g, W, H, expo = 1) {
  const r = g.renderer, cam = g.camera, e0 = r.toneMappingExposure, ao = g.postfx.gtao, bloom = g.postfx.bloom, b0 = bloom.strength;
  bloom.strength = b0 * GLOW;
  ao.updateGtaoMaterial({ radius: 0.45 });   // máy quay sát người: bán kính 1,5 m của trận để lại vệt đen giữa hai chân
  cam.aspect = W / H; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  g.shadows.updateFrustums?.();
  const go = () => { r.shadowMap.needsUpdate = true; g.nextShadowAt = 0; r.toneMappingExposure = e0 * expo; g.render(1, 0); };
  go(); go();   // lần đầu gắn bóng cho người mới thêm, lần sau mới chụp
  const cv = document.createElement('canvas'), src = r.domElement; cv.width = W; cv.height = H;
  const c = cv.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, W, H);
  r.toneMappingExposure = e0; bloom.strength = b0; ao.updateGtaoMaterial({ radius: 1.5 });
  return cv;
}
