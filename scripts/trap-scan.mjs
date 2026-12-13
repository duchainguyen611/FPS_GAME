// Soát chỗ kẹt người chơi: thả người chơi ảo (đúng vật lý Character: bán kính, chiều cao, trọng lực, nhảy, bước bậc)
// đi khắp bản đồ từ hai bãi xuất phát (đi 8 hướng, nhảy 8 hướng). Chỗ KẸT = tới được nhưng từ đó không quay về bãi
// xuất phát được (rơi vào hố, khe giữa hai hộp, ô kín giữa các vật). In các cụm chỗ kẹt lớn nhất kèm toạ độ.
// Chạy: node scripts/trap-scan.mjs [map] → production/qa/trap-scan-<map>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';

const mapId = process.argv[2] ?? 'da_nang';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { buildMapData } = await server.ssrLoadModule('/src/world/mapData.ts');
  const { moveCharacter } = await server.ssrLoadModule('/src/world/collision.ts');
  const { RADIUS, STAND_H } = await server.ssrLoadModule('/src/game/character.ts');
  const map = buildMapData(mapId);
  const boxes = map.boxes;
  const G = 20, JUMP_V = 7, SPEED = 5, DT = 1 / 60, Q = 0.5, QY = 0.25;
  const key = (p) => `${Math.round(p.x / Q)},${Math.round(p.z / Q)},${Math.round(p.y / QY)}`;
  const dirs = [];
  for (let k = 0; k < 8; k++) dirs.push([Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
  /** Một hành động từ p: đi (12 khung) hoặc nhảy (tới khi chạm đất) theo hướng d. Trả về chỗ đứng cuối (đang trên đất) hoặc null. */
  function act(p, d, jump) {
    const pos = { ...p }, vel = { x: d[0] * SPEED, y: jump ? JUMP_V : 0, z: d[1] * SPEED };
    let ground = !jump;
    for (let t = 0; t < (jump ? 90 : 12); t++) {
      vel.x = d[0] * SPEED; vel.z = d[1] * SPEED;
      vel.y -= G * DT;
      ground = moveCharacter(boxes, pos, vel, DT, RADIUS, STAND_H, ground);
      if (jump && t > 3 && ground) break;
      if (pos.y < -5) return null;
    }
    return ground ? pos : null;
  }
  const states = new Map();   // key → { p, out: Set<key> }
  const queue = [];
  const add = (p) => { const k = key(p); if (!states.has(k)) { states.set(k, { p, out: new Set() }); queue.push(k); } return k; };
  const spawnKeys = new Set();
  for (const side of ['attack', 'defend']) for (const s of map.spawns[side]) {
    const p = { x: s.x, y: (s.y ?? 0) + 0.05, z: s.z };
    const e = act(p, [0, 0], false);
    if (e) spawnKeys.add(add(e));
  }
  let n = 0;
  while (queue.length) {
    const k = queue.shift(), st = states.get(k);
    for (const d of dirs) for (const jump of [false, true]) {
      const e = act(st.p, d, jump);
      if (!e) continue;
      st.out.add(add(e));
    }
    if (++n % 20000 === 0) console.log(`  ${n} chỗ đã thử, còn ${queue.length}`);
  }
  // Quay về được: lan ngược từ bãi xuất phát
  const back = new Map();
  for (const [k, st] of states) for (const o of st.out) { if (!back.has(o)) back.set(o, []); back.get(o).push(k); }
  const ok = new Set(spawnKeys), q2 = [...spawnKeys];
  while (q2.length) { const k = q2.pop(); for (const b of back.get(k) ?? []) if (!ok.has(b)) { ok.add(b); q2.push(b); } }
  const traps = [...states.keys()].filter((k) => !ok.has(k));
  // Gom cụm theo ô 2 m
  const clusters = new Map();
  for (const k of traps) {
    const p = states.get(k).p, ck = `${Math.floor(p.x / 2)},${Math.floor(p.z / 2)}`;
    if (!clusters.has(ck)) clusters.set(ck, { x: 0, y: 0, z: 0, n: 0 });
    const c = clusters.get(ck); c.x += p.x; c.y += p.y; c.z += p.z; c.n++;
  }
  const list = [...clusters.values()].map((c) => ({ x: +(c.x / c.n).toFixed(2), y: +(c.y / c.n).toFixed(2), z: +(c.z / c.n).toFixed(2), n: c.n })).sort((a, b) => b.n - a.n);
  console.log(`${mapId}: ${states.size} chỗ tới được, ${traps.length} chỗ kẹt trong ${list.length} cụm`);
  for (const c of list.slice(0, 40)) console.log(`  (${c.x}, ${c.y}, ${c.z}) × ${c.n}`);
  // Túi: điểm đứng vừa người (lưới 0,2 m, tầm mặt đường) mà ô của nó chưa từng tới — khe hẹp vừa thân người, góc kẹt
  // giữa các hộp (người chơi lách vào được bằng tay nhưng bước quét thô không vào). Thử thoát từng điểm bằng bước nhỏ.
  const { blockedAt, supportBelow } = await server.ssrLoadModule('/src/world/collision.ts');
  const reachedXZ = new Set([...states.values()].map((s) => `${Math.round(s.p.x / Q)},${Math.round(s.p.z / Q)}`));
  const [ylo, yhi] = (process.env.YBAND ?? '3.5,4.6').split(',').map(Number);
  const pockets = [];
  const fine = [];
  for (let k = 0; k < 16; k++) fine.push([Math.cos((k * Math.PI) / 8), Math.sin((k * Math.PI) / 8)]);
  const stepFine = (p, d) => {
    const pos = { ...p }, vel = { x: 0, y: 0, z: 0 };
    let ground = true;
    for (let t = 0; t < 4; t++) { vel.x = d[0] * SPEED; vel.z = d[1] * SPEED; vel.y -= G * DT; ground = moveCharacter(boxes, pos, vel, DT, RADIUS, STAND_H, ground); }
    return pos;
  };
  for (let x = map.bounds?.minX ?? -80; x <= 80; x += 0.2) for (let z = -80; z <= 80; z += 0.2) {
    if (reachedXZ.has(`${Math.round(x / Q)},${Math.round(z / Q)}`)) continue;
    const y = supportBelow(boxes, x, yhi, z, RADIUS, yhi - ylo);
    if (y === -Infinity || blockedAt(boxes, x, y + 0.01, z, RADIUS, STAND_H)) continue;
    // thoát: BFS bước nhỏ tới khi chạm ô đã tới được
    const seen = new Set(), q = [{ x, y: y + 0.01, z }];
    let out = false;
    while (q.length && seen.size < 400 && !out) {
      const p = q.shift();
      for (const d of fine) {
        const e = stepFine(p, d), kk = key(e);
        if (reachedXZ.has(`${Math.round(e.x / Q)},${Math.round(e.z / Q)}`)) { out = true; break; }
        if (!seen.has(kk)) { seen.add(kk); q.push(e); }
      }
    }
    pockets.push({ x: +x.toFixed(1), y: +y.toFixed(2), z: +z.toFixed(1), out });
  }
  const stuck = pockets.filter((p) => !p.out);
  const pc = new Map();
  for (const p of stuck) { const ck = `${Math.floor(p.x / 2)},${Math.floor(p.z / 2)}`; const c = pc.get(ck) ?? { x: p.x, y: p.y, z: p.z, n: 0 }; c.n++; pc.set(ck, c); }
  const plist = [...pc.values()].sort((a, b) => b.n - a.n);
  console.log(`túi: ${pockets.length} điểm đứng được chưa tới (${pockets.length - stuck.length} thoát ra được), ${stuck.length} điểm kẹt trong ${plist.length} cụm`);
  for (const c of plist.slice(0, 40)) console.log(`  (${c.x}, ${c.y}, ${c.z}) × ${c.n}`);
  mkdirSync('production/qa', { recursive: true });
  writeFileSync(`production/qa/trap-scan-${mapId}.json`, JSON.stringify({ reach: states.size, traps: list, pockets: plist }, null, 1));
} finally {
  await server.close();
}
