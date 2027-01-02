/**
 * Đo thân boss Vượt ải có đi xuyên món nhiệm vụ của ải không (bàn cân, toa than, van, bia, bễ, gương, cổng mốc…), không cần trình duyệt:
 *   node scripts/vuot-ai-xuyen-viec.mjs [boss,boss|all] [giây mỗi hình thái] [hạt giống]
 * So đỉnh lưới thật của hình boss với hình thật của từng món, qua cả ba hình thái và lúc hoá điên; người chơi bị dời ngẫu nhiên để boss phải đi, lao khắp sân.
 * In mỗi món: số giây bị lấn, phần thân lấn vào nhiều nhất, lúc đó boss đang làm gì. Chia nhiều tiến trình thì đặt PHAN=0/4, 1/4… `CHI_TIET=1`: in thêm từng chiêu.
 */
import { createServer } from 'vite';
const [who = 'all', secs = '45', seed = '7'] = process.argv.slice(2), [part, of] = (process.env.PHAN ?? '0/1').split('/').map(Number);
const blank = new Proxy(function () { /* rỗng */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 1 : k === 'data' ? new Uint8ClampedArray(1 << 22) : k === 'width' || k === 'height' ? 256 : blank), set: () => true, apply: () => blank });
globalThis.document = { createElement: () => blank, createElementNS: () => blank };
const server = await createServer({ server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] }, cacheDir: `node_modules/.vite-xuyen-viec${part}` });
const load = (p) => server.ssrLoadModule(p);
const THREE = await load('three'), { bench } = await load('/tests/vucDa/drive.ts'), { BOSS_VIEW } = await load('/src/game/vucDa/bosses/index.ts'), { BOSS_IDS } = await load('/src/game/vucDa/zodiac.ts'), { SideScene } = await load('/src/game/vucDa/sideModels.ts');
const L = await load('/src/world/kheVong/layout.ts'), { BOSSES } = await load('/src/game/vucDa/config.ts');
const lcg = (s) => () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }, r2 = (v) => Math.round(v * 100) / 100, CELL = 0.15;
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

const A = new THREE.Vector3(), B1 = new THREE.Vector3(), C1 = new THREE.Vector3(), key = (x, y, z) => `${Math.floor(x / CELL)},${Math.floor(y / CELL)},${Math.floor(z / CELL)}`;
/** Các ô 15 cm mà vỏ món `root` chiếm, toạ độ thế giới (món đứng yên suốt trận). */
function cells(root) {
  const set = new Set(), list = skin(root); root.updateMatrixWorld(true);
  for (const o of list) { if (!seen(o, root)) continue; const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count, at = (i, v) => v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(o.matrixWorld);
    for (let i = 0; i + 2 < n; i += 3) { at(i, A); at(i + 1, B1); at(i + 2, C1); const k = Math.max(1, Math.ceil(Math.max(A.distanceTo(B1), A.distanceTo(C1)) / (CELL * 0.8))); for (let u = 0; u <= k; u++) for (let v = 0; v <= k - u; v++) set.add(key(A.x + ((B1.x - A.x) * u + (C1.x - A.x) * v) / k, A.y + ((B1.y - A.y) * u + (C1.y - A.y) * v) / k, A.z + ((B1.z - A.z) * u + (C1.z - A.z) * v) / k)); } }
  return set;
}
function probe(kind) {
  const B = bench('thuong', +seed), m = B.mode, rnd = lcg(+seed * 977 + kind.length), rows = new Map(); m.jump(1, kind, 'boss');
  const view = BOSS_VIEW[kind](), root = view.root, list = skin(root), stage = m.stage, boss = m.boss, rooted = kind === 'hac_long_dia_tam', scene = new SideScene(); let step = 0, items = [], sig = '', watched = 0; boss.skipIntro(); view.reset();
  if (process.env.TAT) m.quest.solids = () => [];   // thử lại công cụ: bỏ vật cản thì phải thấy xuyên
  const env = { floorAt: (x, z) => m.floorAt(x, z), char: () => undefined, using: () => false, viewer: -1 };
  const look = (tag, dt) => {
    const l = m.strikes.filter((q) => q.owner === -1 && q.shape.k === 'strip' && q.src === `${boss.kind}:${boss.action}`).map((q) => q.shape.len); if (l.length) boss.lanes = l; else if (boss.state === 'warn' || boss.state === 'track') boss.lanes = [];
    if (rooted) { view.setLane(boss, m.strikes, false); view.update(boss, m.time, dt, undefined, null); } else view.update(boss, m.time, dt, (x, z) => m.floorAt(x, z), null);
    if (step++ % 3 || !m.side) return;
    const c = m.cart, now = m.side.nodes.filter((n) => n.look !== 'sot' && !(n.look === 'da' && n.state === 'off')), s = now.map((n) => `${n.id}${n.look}${n.x.toFixed(1)},${Math.round(n.y * 2)}`).join();
    if (s !== sig) { sig = s; scene.update(m.side, m.time, 0.05, env); items = now.map((n) => { const v = scene['live'].get(n.id); return { n, set: cells(v.body.parent ?? v.root) }; }); }
    root.updateMatrixWorld(true); watched += dt * 3; const near = items.filter((q) => Math.hypot(q.n.x - boss.x, q.n.z - boss.z) < 14); if (!near.length && !c) return;
    let n = 0; const hit = new Map();
    for (const v of verts(list, root)) { n++; const k = key(v.x, v.y, v.z); for (const q of near) if (q.set.has(k)) { const h = hit.get(q) ?? { n: 0, y: v.y - q.n.y, by: new Map() }; h.n++; const w = v.o.name || v.o.parent?.name || v.o.parent?.parent?.name || '?'; h.by?.set(w, (h.by.get(w) ?? 0) + 1); hit.set(q, h); }
      if (c) { const x = v.x - c.x, z = v.z - c.z, co = Math.cos(c.yaw), si = Math.sin(c.yaw), a = x * co - z * si, b = x * si + z * co; if (Math.abs(a) < 0.7 && Math.abs(b) < 1.2 && v.y > 0.35 && v.y < 1.5) { const h = hit.get('toa') ?? { n: 0, y: v.y }; h.n++; hit.set('toa', h); } } }
    for (const [q, h] of hit) { const share = h.n / n; if (share < 0.004) continue; const name = q === 'toa' ? 'toa trên ray' : `${q.n.look} ${q.n.id}`, k = `${name}|${tag}`, o = rows.get(k) ?? { name, tag, secs: 0, share: 0, y: 0, at: null }; o.secs += dt * 3; if (share > o.share) { o.share = share; o.by = h.by ? [...h.by].sort((x, y) => y[1] - x[1]).slice(0, 3).map(([w, c]) => `${w}×${c}`).join(' ') : ''; o.far = q.n ? r2(Math.hypot(q.n.x - boss.x, q.n.z - boss.z)) : 0; o.y = r2(h.y); const p = L.toRoom(stage, boss.x, boss.z); o.at = [r2(p.x), r2(p.y), r2(boss.yaw), r2(m.time)]; } rows.set(k, o); }
  };
  const spots = []; { const r = L.room(stage); for (let x = 1.5; x < r.width; x += 1.5) for (let y = 1.5; y < r.depth; y += 1.5) { const w = L.toWorld(stage, x, y); if (m.fits(w.x, m.floorAt(w.x, w.z), w.z) && !L.overHole(w.x, w.z)) spots.push(w); } }
  const T = BOSSES[kind].thresholds, HOLD = { warn: 'báo', active: 'đánh', track: 'ngắm', recover: 'đi lại', ready: 'đi lại', select: 'đi lại', solve: 'choáng', exposed: 'lộ yếu', shift: 'đổi hình', dead: 'gục' };
  for (let ph = 0; ph < 4; ph++) {
    if (ph === 3) { boss.hp = boss.max * 0.09; } else if (ph) { boss.hp = (boss.max * T[ph - 1]) / 100 - 1; boss.due = true; }
    let move = 0; const from = m.time;
    while (m.time < from + +secs) {
      if (m.time > move) { move = m.time + 4 + rnd() * 5; for (const c of m.host.chars) { const w = spots[Math.floor(rnd() * spots.length)]; c.pos.set(w.x, m.floorAt(w.x, w.z), w.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } }
      for (const c of m.host.chars) { const s = m.slot(c); s.guard = 1e9; if (c.health < 60) c.health = m.hpMax(c); }
      if (ph < 3) boss.hp = Math.max(boss.hp, ph < 2 ? (boss.max * T[ph]) / 100 + 40 : boss.max * 0.2);
      if (boss.fin && m.side) { m.side.got = Math.min(m.side.got, 0); m.quest.chore = () => null; }
      B.step(); if (m.boss !== boss) break; look(`${boss.fin ? 'điên' : `P${boss.phase + 1}`} ${boss.action || '-'} ${HOLD[boss.state] ?? boss.state}`, B.dt);
    }
  }
  return { kind, stage, watched, rows: [...rows.values()] };
}
for (const k of (who === 'all' ? BOSS_IDS : who.split(',')).filter((_, i) => i % of === part)) {
  const r = probe(k), by = new Map(); for (const q of r.rows) { const o = by.get(q.name) ?? { secs: 0, share: 0, worst: null }; o.secs += q.secs; if (q.share > o.share) { o.share = q.share; o.worst = q; } by.set(q.name, o); }
  console.log(`== ${k} · sân ${r.stage} · xem ${r.watched.toFixed(0)} giây · ${by.size ? [...by].sort((a, b) => b[1].secs - a[1].secs).map(([n, o]) => `${n}: ${o.secs.toFixed(1)}s, nhiều nhất ${(o.share * 100).toFixed(1)}% thân (${o.worst.tag}, cao ${o.worst.y} m, tại ${o.worst.at})`).join(' | ') : 'không chạm món nào'}`);
  if (process.env.CHI_TIET) for (const q of r.rows.sort((a, b) => b.secs - a.secs).slice(0, 14)) console.log(`   ${q.name.padEnd(12)} ${q.tag.padEnd(16)} ${q.secs.toFixed(1)}s ${(q.share * 100).toFixed(1)}% cao ${q.y} (${q.at}) cách ${q.far} m · ${q.by}`);
}
await server.close(); process.exit(0);
