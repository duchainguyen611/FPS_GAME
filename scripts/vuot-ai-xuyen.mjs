/**
 * Đo boss Vượt ải có xuyên tường, vật che hay sàn không, không cần trình duyệt: node scripts/vuot-ai-xuyen.mjs <boss,boss|all> [giây mỗi pha] [hạt giống]
 * Lấy đỉnh lưới thật của hình boss (bỏ phần phát sáng) so với hộp va chạm của sân, qua phim ra mắt, đi lại, mọi chiêu cả ba pha, lộ điểm yếu, chuyển pha, phim gục.
 * Người chơi bị dời ngẫu nhiên mỗi vài giây để boss phải đi và lao khắp sân. Phim: đo thêm máy quay có nằm trong khối, dưới sàn, hay bị che boss không.
 * In: chỗ xuyên theo từng trạng thái (phần thân chìm, sâu nhất, số giây) kèm một mốc để chụp lại. JSON=<file> để ghi đủ.
 */
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const [who = 'all', secs = '45', seed = '7'] = process.argv.slice(2), only = process.env.ONLY ?? '';
const blank = new Proxy(function () { /* rỗng */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 22) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
globalThis.document = { createElement: () => blank, createElementNS: () => blank };
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, cacheDir: `node_modules/.vite-xuyen` });
const load = (p) => server.ssrLoadModule(p);
const THREE = await load('three'), { bench, idle } = await load('/tests/vucDa/drive.ts'), { BOSS_VIEW } = await load('/src/game/vucDa/bosses/index.ts'), { BOSS_IDS } = await load('/src/game/vucDa/zodiac.ts');
const L = await load('/src/world/kheVong/layout.ts'), C = await load('/src/world/collision.ts'), F = await load('/src/game/vucDa/cutscene.ts'), D = await load('/src/game/vucDa/devices.ts'), { RULES } = await load('/src/game/vucDa/config.ts'), { BOSSES } = await load('/src/game/vucDa/config.ts');
const { BossRand } = { BossRand: (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; } };
const r2 = (v) => Math.round(v * 100) / 100, PAD = 0.15, out = [];

/** Tên hộp: mảnh nào của sân phủ lên tâm hộp. */
const nameOf = (stage, b) => { const p = L.toRoom(stage, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), q = L.room(stage).pieces.filter((v) => v.kind !== 'paint' && v.kind !== 'floor' && Math.abs(p.x - v.x) < 0.1 && Math.abs(p.y - v.y) < 0.1)[0]; return `${q?.name ?? (b.kind === 'boundary' ? 'vách' : b.kind)}@${Math.round(p.x)},${Math.round(p.y)}`; };
function solids(m) { return m.host.boxes.filter((b) => b.maxY > 0.3 && !b.noShot && !b.ramp && !b.shotOnly && !(b.kind === 'boundary' && b.minY > 0.3) && b.maxX > -1e3); }
/** Đỉnh lưới của hình boss đang hiện, bỏ phần phát sáng / trong suốt. */
function skin(root) {
  const l = [];
  root.traverse((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return; const mt = Array.isArray(o.material) ? o.material[0] : o.material; if (!mt || mt.transparent || mt.blending === THREE.AdditiveBlending || mt.depthWrite === false) return; l.push(o); });
  return l;
}
const seen = (o, root) => { for (let q = o; q; q = q.parent) { if (!q.visible) return false; if (q === root) return true; } return true; };
const P = new THREE.Vector3(), I = new THREE.Matrix4();
function* verts(list, root) {
  for (const o of list) { if (!seen(o, root)) continue; const n = o.geometry.attributes.position.count, k = Math.max(1, Math.floor(n / (+process.env.DAY || 140))), many = o.isInstancedMesh ? o.count : 1;
    for (let q = 0; q < many; q += Math.max(1, Math.floor(many / 8))) { if (o.isInstancedMesh) { o.getMatrixAt(q, I); I.premultiply(o.matrixWorld); } for (let i = 0; i < n; i += k) { o.getVertexPosition(i, P); P.applyMatrix4(o.isInstancedMesh ? I : o.matrixWorld); P.o = o; yield P; } } }
}
function probe(kind) {
  const B = bench('thuong', +seed), m = B.mode, rnd = BossRand(+seed * 977 + kind.length), rows = new Map(), cams = []; m.jump(1, kind, 'boss');
  const view = BOSS_VIEW[kind](), root = view.root, list = skin(root), stage = m.stage, boss = m.boss; let step = 0; const lie = { x: [], z: [] }, span = (l) => { l.sort((a, b) => a - b); return [r2(l[Math.floor(l.length * 0.004)] ?? 0), r2(l[Math.floor(l.length * 0.996)] ?? 0)]; };
  const near = solids(m).filter((b) => { const p = L.toRoom(stage, (b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2), r = L.room(stage); return b.kind === 'boundary' || (p.x > -8 && p.x < r.width + 8 && p.y > -8 && p.y < r.depth + 8); });
  const names = new Map(near.map((b) => [b, nameOf(stage, b)])), rooted = kind === 'hac_long_dia_tam';
  const path = (o, top) => { const l = []; for (let q = o; q && q !== top && l.length < 3; q = q.parent) if (q.name) l.push(q.name); return l.join('<') || `#${list.indexOf(o)} màu ${(Array.isArray(o.material) ? o.material[0] : o.material)?.color?.getHexString?.()} ${o.geometry.attributes.position.count} đỉnh ${o.constructor.name}`; };
  /** Tư thế lúc xấu nhất, giờ tính từ khung đó, để dựng lại đúng cảnh trong game. */
  const snap = (what, mesh) => { const p = L.toRoom(stage, boss.x, boss.z), t = m.time, k = boss.look && L.toRoom(stage, boss.look.x, boss.look.z), rel = (v) => r2(v - t); return { box: what, mesh, x: r2(p.x), y: r2(p.y), yaw: r2(boss.yaw), t: r2(t - boss.at), pose: { state: boss.state, phase: boss.phase, action: boss.action, beat: boss.beat, at: rel(boss.at), until: rel(boss.until), beatAt: rel(boss.beatAt), beatFire: rel(boss.beatFire), beatEnd: rel(boss.beatEnd), look: k && [r2(k.x), r2(k.y)], weak: boss.weak ? rel(boss.weak.until) : 0, locks: { ...boss.locks }, ghosts: boss.ghosts.map((g) => { const q = L.toRoom(stage, g.x, g.z); return [r2(q.x), r2(q.y), g.yaw, g.real]; }) } }; };
  const look = (tag, dt) => {
    { const l = m.strikes.filter((q) => q.owner === -1 && q.shape.k === 'strip' && q.src === `${boss.kind}:${boss.action}`).map((q) => q.shape.len); if (l.length) boss.lanes = l; else if (boss.state === 'warn' || boss.state === 'track') boss.lanes = []; }
    if (rooted) { view.setLane(boss, m.strikes, false); view.update(boss, m.time, dt, undefined, null); } else view.update(boss, m.time, dt, (x, z) => m.floorAt(x, z), null);
    if (step++ % 3) return; root.updateMatrixWorld(true);
    let n = 0; const hit = new Map(); let low = 0, lowN = 0, base = 1e9;
    const dead = tag === 'phim gục', cy = Math.cos(boss.yaw), sy = Math.sin(boss.yaw);
    for (const v of verts(list, root)) { n++;
      if (dead && v.y < boss.y + 4 && v.y > boss.y - 0.1) { const dx = v.x - boss.x, dz = v.z - boss.z; lie.x.push(dx * cy - dz * sy); lie.z.push(dx * sy + dz * cy); }
      if (!rooted && !L.overHole(v.x, v.z)) { const f = m.floorAt(v.x, v.z); if (v.y < f - 0.3) { lowN++; low = Math.max(low, f - v.y); } }
      for (const b of near) { if (v.x < b.minX + PAD || v.x > b.maxX - PAD || v.z < b.minZ + PAD || v.z > b.maxZ - PAD || v.y > b.maxY - PAD || v.y < b.minY) continue; const d = Math.min(v.x - b.minX, b.maxX - v.x, v.z - b.minZ, b.maxZ - v.z, b.maxY - v.y), h = hit.get(b) ?? { n: 0, d: 0, o: null }; h.n++; if (d > h.d) { h.d = d; h.o = v.o; } hit.set(b, h); }
      if (v.y < base) base = v.y; }
    { const a = m.floorAt(boss.x, boss.z), gap = base - a; if (!rooted && gap > 0.35 && !/phim|vồ/.test(tag)) { const key = `${tag}|lơ lửng`, o = rows.get(key) ?? { tag, what: 'lơ lửng', secs: 0, part: 0, deep: 0, at: null }; o.secs += dt * 3; if (gap > o.deep) { o.deep = gap; o.part = 0.01; o.at = snap(''); } rows.set(key, o); } }
    const add = (what, k, d, mesh) => { const key = `${tag}|${what.replace(/@.*/, '')}`, o = rows.get(key) ?? { tag, what: what.replace(/@.*/, ''), secs: 0, part: 0, deep: 0, at: null }; o.secs += dt * 3; if (k > o.part) { o.part = k; o.at = snap(what, mesh); } o.deep = Math.max(o.deep, d); rows.set(key, o); };
    for (const [b, h] of hit) if (h.d > 0.25 && h.n / n > 0.004) add(names.get(b), h.n / n, h.d, path(h.o, root));
    if (lowN / n > 0.01) add('sàn', lowN / n, low);
  };
  const tag = () => (boss.state === 'intro' ? 'phim ra mắt' : boss.state === 'dead' ? 'phim gục' : `P${boss.phase + 1} ${boss.action ? boss.action + ' ' : ''}${{ warn: 'báo', active: 'đánh', track: 'ngắm', recover: 'đi lại', ready: 'đi lại', select: 'đi lại', solve: 'chờ', exposed: 'lộ yếu', shift: 'chuyển pha' }[boss.state]}`);
  /** Máy quay phim: trong khối, dưới sàn, ra ngoài sân, và có gì che từ máy tới điểm ngắm. */
  const film = (id, dur) => {
    const boxes = [...m.host.boxes, ...D.deviceBoxes(m.filmDevices)], at = F.filmFrame(id, boss, m.host.boxes, m.filmDevices);
    let inside = 0, under = 0, away = 0, veil = 0, n = 0; const when = [];
    for (let t = 0; t < dur; t += 0.05) { const c = F.sceneCam(id, t, at); n++; const a = C.blockedAt(boxes, c.x, c.y - 0.15, c.z, 0.2, 0.3), u = c.y < m.floorAt(c.x, c.z) + 0.12, w = !L.inRoom(stage, c.x, c.z, 0.2) && !L.inJoint(stage, c.x, c.z, 0), dx = c.lx - c.x, dy = c.ly - c.y, dz = c.lz - c.z, l = Math.hypot(dx, dy, dz) || 1, h = C.raycastWorld(boxes.filter((b) => !b.noShot), c, { x: dx / l, y: dy / l, z: dz / l }, Math.max(0.2, l - 1.8)), v = !!h && h.t < l - 1.8; inside += a; under += u; away += w; veil += v; if (a || u || w || v) when.push(`${t.toFixed(2)}${a ? 'K' : ''}${u ? 'S' : ''}${w ? 'N' : ''}${v ? 'C' : ''}`); }
    const p = at && L.toRoom(stage, boss.x, boss.z); cams.push({ id, turn: at ? r2(at.yaw - boss.yaw) : 0, inside, under, away, veil, n, when, boss: p && [r2(p.x), r2(p.y)] });
  };
  view.reset(); film(kind, F.SCENES[kind].secs);
  while (boss.state === 'intro') { B.time += B.dt; m.tick(B.dt); look(tag(), B.dt); }
  const spots = []; { const r = L.room(stage); for (let x = 1.5; x < r.width; x += 1.5) for (let y = 1.5; y < r.depth; y += 1.5) { const w = L.toWorld(stage, x, y); if (m.fits(w.x, m.floorAt(w.x, w.z), w.z) && !L.overHole(w.x, w.z)) spots.push(w); } }
  const fast = [0, '', 0, ''], T = BOSSES[kind].thresholds; let jumps = 0, spins = 0, was = { x: boss.x, z: boss.z, yaw: boss.yaw };
  for (let ph = 0; ph < 3 && !only; ph++) {
    if (ph) { boss.hp = (boss.max * T[ph - 1]) / 100 - 1; boss.due = true; }
    let move = 0; const from = m.time;
    while (m.time < from + +secs) {
      if (m.time > move) { move = m.time + 4 + rnd() * 5; for (const c of m.host.chars) { const w = spots[Math.floor(rnd() * spots.length)]; c.pos.set(w.x, m.floorAt(w.x, w.z), w.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } }
      for (const c of m.host.chars) { const s = m.slot(c); s.guard = 1e9; if (c.health < 60) c.health = m.hpMax(c); }
      boss.hp = Math.max(boss.hp, ph < 2 ? (boss.max * T[ph]) / 100 + 40 : 400);
      B.step(); if (!m.boss || m.boss !== boss) break; look(tag(), B.dt);
      const v = Math.hypot(boss.x - was.x, boss.z - was.z) / B.dt; if (v > 16.5) { jumps++; if (v > fast[0]) { fast[0] = v; fast[1] = `P${boss.phase + 1}${boss.action} ${boss.state} khung ${v.toFixed(0)} m/s`; } } const w = Math.abs(Math.atan2(Math.sin(boss.yaw - was.yaw), Math.cos(boss.yaw - was.yaw))) / B.dt; if (w > 9 && boss.state !== 'shift') { spins++; if (w > fast[2]) { fast[2] = w; fast[3] = `P${boss.phase + 1}${boss.action} ${boss.state}`; } } was = { x: boss.x, z: boss.z, yaw: boss.yaw };
    }
  }
  boss.hp = 0; m.mobs.list?.splice?.(0); if (boss.state !== 'dead') { boss.hp = 1; boss.hurt(1e9); boss.state = 'dead'; }
  film(`chet_${kind}`, RULES.slain); const end = m.time; while (m.time < end + RULES.slain - 0.1 && m.boss === boss) { B.time += B.dt; m.tick(B.dt); look('phim gục', B.dt); }
  return { kind, stage, rows: [...rows.values()].sort((a, b) => b.part * b.deep - a.part * a.deep), cams, jumps, spins, fast, lie: [span(lie.x), span(lie.z)], opened: m.stats.opened, skipped: m.stats.skipped, used: Object.fromEntries(Object.entries(m.stats.used).filter(([k]) => k.startsWith(kind))) };
}
for (const k of who === 'all' ? BOSS_IDS : who.split(',')) {
  const t0 = performance.now(), r = probe(k); out.push(r);
  console.log(`\n== ${k} · sân ${r.stage} · ${((performance.now() - t0) / 1000).toFixed(0)} s · ${Object.entries(r.used).map(([a, n]) => a.split(':')[1] + n).join(' ')}${r.jumps ? ` · nhảy cóc ${r.jumps} khung, nhanh nhất ${r.fast[1]}` : ''}${r.spins ? ` · xoay giật ${r.spins} khung, ${r.fast[2].toFixed(0)} rad/s ${r.fast[3]}` : ''}`);
  console.log(`  chỗ ngã x ${r.lie[0]} z ${r.lie[1]}; giải giáp ${JSON.stringify(r.opened)}, hoãn chiêu ${r.skipped}`);
  for (const q of r.rows.slice(0, +(process.env.TOP ?? 26))) console.log(`  ${q.tag.padEnd(16)} ${q.what.padEnd(9)} chìm ${(q.part * 100).toFixed(1).padStart(5)}% sâu ${q.deep.toFixed(2)} m, ${q.secs.toFixed(1)} s  (${q.at.x}, ${q.at.y}) xoay ${q.at.yaw} lúc ${q.at.t} s ${q.at.box} ${q.at.mesh ?? ''}`);
  for (const c of r.cams) console.log(`  máy ${c.id}: xoay ${c.turn}; trong khối ${c.inside}, dưới sàn ${c.under}, ngoài sân ${c.away}, bị che ${c.veil} / ${c.n}  ${c.when.slice(0, 40).join(' ')}`);
}
if (process.env.JSON) writeFileSync(process.env.JSON, JSON.stringify(out)); await server.close(); process.exit(0);
