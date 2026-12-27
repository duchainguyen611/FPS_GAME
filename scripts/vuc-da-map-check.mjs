/**
 * Soát bản đồ Vượt ải 2.3, 13 sân trong 3 khe mỏ.
 *   node scripts/vuc-da-map-check.mjs [--phan=a|b|ab] [--nhanh] [--san=1,3] [--json=<file>] [--het]
 * Phần A (không cần trình duyệt): chỗ kẹt, lối thoát ra ngoài, điểm đánh dấu, lưới đi lại, quái to có lọt không.
 * Phần B (hình thật lấy từ trang game, tính tia ngay trong tiến trình này): tường vô hình, hình không va chạm, vách hở,
 *   sàn lệch, đồ chắn miệng hang / thùng đạn, đồ lơ lửng, mặt trùng nhau.
 * --nhanh: dựng hình ngay trong Node, không mở trình duyệt (không cần khoá); cùng mã dựng hình nên kết quả như nhau.
 * --tu-kiem: cài lỗi giả rồi xem công cụ có bắt được không (chạy lại sau khi sửa công cụ).
 * --het: in mọi chỗ, không cắt bớt. --tia=ải,x,y,cao,hướng,ngước: liệt kê các mặt một tia đi qua.
 * --hop=ải,x,y,rộng,sâu,đáy,đỉnh;…: thử thêm hộp chặn mà chưa sửa layout, in xem người và bot còn tới bấm được không.
 * --buoc=2: rải điểm nhìn dày hơn (mặc định 3 m) khi tìm chỗ hở. Toạ độ in ra là toạ độ sân (x sang phải, y đi sâu, cao), dán vào VIEW của vuc-da-map-shots.mjs được;
 * y lớn hơn chiều sâu sân là hành lang nối sang sân sau. JSON: production/qa/evidence/vuc-da/map-check.json. Mã thoát 1 khi còn lỗi nặng.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';

const opt = Object.fromEntries(process.argv.slice(2).filter((a) => a.startsWith('--')).map((a) => { const [k, ...v] = a.slice(2).split('='); return [k, v.join('=') || '1']; }));
const PART = opt.phan ?? 'ab', ONLY = opt.san ? opt.san.split(',').map(Number) : null, FULL = !!opt.het, JSON_OUT = opt.json ?? 'production/qa/evidence/vuc-da/map-check.json';

/** Ngưỡng đo (m, trừ khi ghi khác). */
const C = {
  grid: 0.5, speed: 5, jumpV: 7, gravity: 20,
  eye: 1.65, ghost: 0.6, proud: 0.15,
  /** Dưới các độ cao này tia ra khỏi sân / hành lang phải gặp vách; cao hơn `low` thì chỉ là đỉnh vách thấp (thường ở hai bên cổng). */ wallRoom: 6, wallLink: 4, low: 4.5,
  /** Vách lùi xa nhất so với mép sân mà vẫn coi là vách của sân. */ rim: 14,
  /** Tia tìm chỗ hở: lưới điểm đứng, bước góc ngang (độ), góc ngước (độ). */ eyeStep: +(opt.buoc ?? 3), azStep: 2.5, up: [-3, 0, 2, 4, 6, 8, 10, 12], down: [-7, -14, -25, -40, -60, -82],
  /** Quái chỉ ra đòn khi lệch độ cao dưới chừng này (game/vucDa/mobs.ts). */ melee: 1.6,
  floor: 0.12, zGap: 0.003, floatGap: 0.12,
  crate: [1.45, 1, 1.2], use: 2.2, mouth: { half: 2.2, top: 3.4, front: 6 },
};
/** Chân đế từng loại máy (rộng x, sâu z sau khi đã quay về giữa sân), cao: đo trên hình của game/vucDa/mineProps.ts, phần cao trên 0,3 m. */
const FOOT = { F1: [0.8, 1.1, 1.7], F4: [0.8, 0.7, 1.6], V: [1.15, 0.9, 1.6], W: [2.4, 1.3, 1.7], A: [1.5, 1.3, 1] };
/** Hộp chặn của chính món đồ đặt ở mốc `p` (tâm trùng mốc, không to hơn 2,6 m): không tính là vật cản của nó. */
const ownBox = (b, p) => Math.abs((b.minX + b.maxX) / 2 - p.x) < 0.3 && Math.abs((b.minZ + b.maxZ) / 2 - p.z) < 0.3 && b.maxX - b.minX < 2.6 && b.maxZ - b.minZ < 2.6 && b.maxY - b.minY < 2.6;

const t0 = performance.now(), sec = () => ((performance.now() - t0) / 1000).toFixed(1) + ' s';
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null, ws: false }, appType: 'custom', logLevel: 'error', cacheDir: 'node_modules/.vite-soat', optimizeDeps: { noDiscovery: true } });
const load = (p) => server.ssrLoadModule(p);
const L = await load('/src/world/kheVong/layout.ts'), D = await load('/src/world/kheVong/data.ts'), col = await load('/src/world/collision.ts');
const { prepareMap } = await load('/src/world/mapAuto.ts'), { MOBS, BODY } = await load('/src/game/vucDa/config.ts');
const { YARDS } = await load('/src/game/vucDa/run.ts');
const kindsAt = (stage) => Object.keys(MOBS).filter((id) => Object.values(YARDS[MOBS[id].boss]).includes(stage));
const { map, nav: navGame } = prepareMap('khe_vong'), boxes = map.boxes, doors = D.mapDoors(boxes), gates = D.mapCaveGates(boxes);
const { ROOMS, CAVES, CAVE, LINK } = L, STEP = col.STEP_HEIGHT, R = BODY.radius, H = 1.8, stages = ROOMS.map((r) => r.id).filter((s) => !ONLY || ONLY.includes(s));
/** --hop=ải,x,y,rộng,sâu,đáy,đỉnh;…: thử thêm hộp chặn (chưa sửa layout) rồi đo lại kẹt, lưới đi lại, đường tới chỗ bấm. */
const TRY = (opt.hop ?? '').split(';').filter(Boolean).map((t) => t.split(',').map(Number));
for (const [s, x, y, w, d, y0, y1] of TRY) { const p = L.toWorld(s, x, y), b = { minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2, minY: y0, maxY: y1, kind: 'wall' }; boxes.push(b); map.shapes.push(b); }
const nav = TRY.length ? new (await load('/src/world/nav.ts')).NavGrid([...boxes, ...map.navBlocks]) : navGame;
const setGates = (up) => gates.forEach((g) => L.setCaveGate(g, up)), setDoors = (shut) => doors.forEach((d) => L.setDoor(d, shut));

// ───────────── Toạ độ và báo cáo ─────────────

/** Vùng được phép: sân và hành lang (thế giới). */
const RECTS = ROOMS.flatMap((r) => {
  const a = L.toWorld(r.id, 0, 0), b = L.toWorld(r.id, r.width, r.depth), out = [{ s: r.id, k: 'room', x0: a.x, x1: b.x, z0: b.z, z1: a.z }];
  if (L.nextRoom(r.id) || L.crosses(r.id, 'exit')) out.push({ s: r.id, k: 'link', x0: r.cx - LINK.half, x1: r.cx + LINK.half, z0: b.z - LINK.len, z1: b.z });
  if (L.crosses(r.id, 'entry')) out.push({ s: r.id, k: 'link', x0: r.cx - LINK.half, x1: r.cx + LINK.half, z0: a.z, z1: a.z + LINK.len });
  return out;
});
const outside = (x, z) => { let d = Infinity; for (const r of RECTS) d = Math.min(d, Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1))); return d; };
const rectAt = (x, z) => RECTS.find((r) => x >= r.x0 - 1e-6 && x <= r.x1 + 1e-6 && z >= r.z0 - 1e-6 && z <= r.z1 + 1e-6);
/** Sân gần nhất (hành lang tính vào sân trước nó). */
const stageAt = (x, z) => { let best = RECTS[0], bd = Infinity; for (const r of RECTS) { const d = Math.max(r.x0 - x, x - r.x1, r.z0 - z, z - r.z1); if (d < bd) { bd = d; best = r; } } return best.s; };
const caveAt = (x, z, pad = 0) => CAVES.find((c) => x > c.minX - pad && x < c.maxX + pad && z > c.minZ - pad && z < c.maxZ + pad);
const f1 = (v) => Math.round(v * 10) / 10;
const at = (x, z, y = 0, s = stageAt(x, z)) => { const p = L.toRoom(s, x, z); return [f1(p.x), f1(p.y), f1(y)]; };

const MUC = ['ghi chú', 'nhẹ', 'vừa', 'NẶNG'];
const found = new Map();
/** Gộp các chỗ cùng loại nằm gần nhau (ô `cell` m). muc: 0 ghi chú, 1 nhẹ, 2 vừa, 3 nặng. chu: file phải sửa. */
function report(loai, muc, chu, x, z, y, ghi, extra = {}, cell = 3, size = 0) {
  const s = extra.san ?? stageAt(x, z);
  if (ONLY && !ONLY.includes(s)) return;
  const k = `${s}|${loai}|${chu}|${Math.floor(x / cell)}|${Math.floor(z / cell)}|${extra.key ?? ''}`, o = found.get(k);
  delete extra.key; delete extra.san;
  if (!o) found.set(k, { san: s, loai, muc: MUC[muc], bac: muc, chu, cho: at(x, z, y, s), cao: [f1(y), f1(y)], n: 1, ghi, size, ...extra });
  else { o.n++; o.cao = [Math.min(o.cao[0], f1(y)), Math.max(o.cao[1], f1(y))]; if (muc > o.bac) { o.bac = muc; o.muc = MUC[muc]; } if (size > o.size) Object.assign(o, { size, cho: at(x, z, y, s), ghi, ...extra }); }
}

// ───────────── Đứng, đi ─────────────

/** Độ cao đứng được tại (x, z) trên mặt sàn / dốc / đảo; null: vướng, hố hoặc ngoài sân. */
function stand(x, z) {
  if (L.overHole(x, z)) return null;
  const y = col.supportBelow(boxes, x, 0.7, z, R, 0.75, 0);
  if (y === -Infinity || y > 0.65 || col.blockedAt(boxes, x, y + 0.01, z, R, H)) return null;
  return y;
}
const cells = [];   // điểm đứng được, lưới 0,5 m: [x, y, z]
const cellSet = new Map(), ck = (x, z) => Math.round(x / C.grid) * 4096 + Math.round(z / C.grid);
function buildCells() {
  setGates(true); setDoors(false);
  for (const r of RECTS) for (let x = Math.ceil(r.x0 / C.grid) * C.grid; x <= r.x1; x += C.grid) for (let z = Math.ceil(r.z0 / C.grid) * C.grid; z <= r.z1; z += C.grid) {
    if (cellSet.has(ck(x, z))) continue;
    const y = stand(x, z); if (y !== null) { cellSet.set(ck(x, z), y); cells.push([x, y, z, r.s, r.k]); }
  }
}
const nearCell = (x, z) => { for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) if (cellSet.has(ck(x + i * C.grid, z + j * C.grid))) return true; return false; };

// ───────────── PHẦN A ─────────────

const DIRS = Array.from({ length: 8 }, (_, k) => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)]);
/** Một hành động đúng vật lý nhân vật: đi 0,2 s hoặc nhảy tới khi chạm đất. null: rơi xuống khe (luật kéo về mép an toàn). */
function act(p, d, jump, dt = 1 / 60) {
  const pos = { ...p }, vel = { x: 0, y: jump ? C.jumpV : 0, z: 0 }; let ground = !jump;
  for (let t = 0; t < 120; t++) {   // đi ra khỏi mép khối thì rơi tới khi chạm đất
    vel.x = d[0] * C.speed; vel.z = d[1] * C.speed; vel.y -= C.gravity * dt;
    ground = col.moveCharacter(boxes, pos, vel, dt, R, H, ground);
    if (pos.y < -1.4) return null;
    if (ground && t >= (jump ? 4 : 11)) break;
  }
  return ground ? pos : null;
}
function partA() {
  const key = (p) => `${Math.round(p.x / 0.5)},${Math.round(p.z / 0.5)},${Math.round(p.y / 0.25)}`;
  const solid = map.shapes, nearSolid = (p) => solid.some((b) => p.x > b.minX - 1.6 && p.x < b.maxX + 1.6 && p.z > b.minZ - 1.6 && p.z < b.maxZ + 1.6 && b.maxY > p.y + 0.3) || L.overHole(p.x + 1.5, p.z) || L.overHole(p.x - 1.5, p.z);
  const reached = new Map();   // ô 0,5 m đã tới → độ cao
  let total = 0;
  for (const s of stages) {
    setGates(true); setDoors(true);
    for (const d of doors) if ((d.stage === s && d.end === 'exit') || (d.stage === L.nextRoom(s)?.id && d.end === 'entry')) L.setDoor(d, false);
    const st = new Map(), q = [], add = (p) => { const k = key(p); if (!st.has(k)) { st.set(k, { p, out: new Set() }); q.push(k); } return k; };
    for (const p of L.marks(s, 'P')) { const e = act({ x: p.x, y: p.y + 0.02, z: p.z }, [0, 0], false); if (e) add(e); else report('xuất phát rơi', 3, 'layout', p.x, p.z, p.y, 'điểm xuất phát không có sàn'); }
    const starts = [...st.keys()], next = L.nextRoom(s) ? L.toWorld(L.nextRoom(s).id, 0, 3).z : -Infinity;
    for (let i = 0; i < q.length; i++) {
      const v = st.get(q[i]), p = v.p;
      if (p.z < next) continue;   // đã sang sân sau: để lượt của sân đó xét
      const out = outside(p.x, p.z), c = caveAt(p.x, p.z);
      if (out > 0.3) { report(c ? 'người vào được hang' : 'lọt ra ngoài map', 3, 'layout', p.x, p.z, p.y, `đứng được ở ngoài mép sân ${out.toFixed(1)} m`, { san: s }); continue; }
      const jumps = nearSolid(p);
      for (const d of DIRS) { const e = act(p, d, false); if (e) v.out.add(add(e)); if (jumps) { const j = act(p, d, true); if (j) v.out.add(add(j)); } }
    }
    // Chỗ nào không quay lại được cổng ra (sân cuối: chỗ xuất phát)
    const goal = L.nextRoom(s) ? (L.marks(s, 'OUT')[0] ?? L.marks(s, 'P')[2]) : L.marks(s, 'P')[2], back = new Map();
    for (const [k, v] of st) for (const o of v.out) { let l = back.get(o); if (!l) back.set(o, l = []); l.push(k); }
    const ok = new Set([...st].filter(([, v]) => Math.hypot(v.p.x - goal.x, v.p.z - goal.z) < 1.2).map(([k]) => k)), w = [...ok];
    if (!ok.size) report('không tới được cổng ra', 3, 'layout', goal.x, goal.z, 0, `từ chỗ xuất phát không đi tới cổng ra của sân ${s}`);
    while (w.length) for (const b of back.get(w.pop()) ?? []) if (!ok.has(b)) { ok.add(b); w.push(b); }
    for (const [k, v] of st) {
      const p = v.p; if (p.z < next) continue;
      total++; reached.set(ck(p.x, p.z), Math.min(p.y, reached.get(ck(p.x, p.z)) ?? 99));
      if (!ok.has(k)) report('kẹt', 3, 'layout', p.x, p.z, p.y, 'vào được mà không quay lại cổng ra', { san: s });
      else if (p.y > 0.75) { const high = p.y - Math.max(0, col.supportBelow(boxes, p.x, 0.7, p.z, 1, 0.75, 0)) >= C.melee; report('leo lên được', high ? 3 : 0, 'layout', p.x, p.z, p.y, high ? `đứng được trên khối cao ${p.y.toFixed(2)} m: quái cận chiến không đánh tới (luật chỉ đánh khi lệch dưới ${C.melee} m)` : `đứng được trên khối cao ${p.y.toFixed(2)} m`, { san: s, key: p.y.toFixed(1) }, 12); }
    }
    if (starts.some((k) => !ok.has(k))) report('không tới được cổng ra', 3, 'layout', goal.x, goal.z, 0, 'có chỗ xuất phát không ra được');
    // Hai cửa đóng (lúc đang đánh) thì đứng trong sân có nhảy vượt được không: tường đầu sân cao 2 m, cửa cao tới trần
    setDoors(true);
    for (const d of doors.filter((o) => o.stage === s)) for (let x = L.room(s).cx - LINK.half - 0.2; x <= L.room(s).cx + LINK.half + 0.2; x += 0.2) if (!col.blockedAt(boxes, x, 0.02, d.z, 0.05, H)) report('cửa đóng còn khe', 3, 'layout', x, d.z, 0, 'cửa đã đóng mà vẫn lách qua được');
  }
  // Túi: đứng vừa người mà đi bộ / nhảy không tới (người bị đẩy vào là kẹt)
  setGates(true); setDoors(false);
  for (const [x, y, z, s] of cells) { if (!stages.includes(s) || reached.has(ck(x, z))) continue; let n = false; for (let i = -2; i <= 2 && !n; i++) for (let j = -2; j <= 2 && !n; j++) n = reached.has(ck(x + i * C.grid, z + j * C.grid)); if (!n) report('túi kín', 2, 'layout', x, z, y, 'đứng vừa người mà không có đường tới', {}, 4); }
  // Khe hẹp: đứng được một hàng ô nhưng hai bên đều chặn (thân 0,8 m trong khe < 1,1 m)
  for (const [x, y, z, s] of cells) {
    if (!stages.includes(s)) continue;
    const hit = (dx, dz) => col.blockedAt(boxes, x + dx, y + STEP + 0.02, z + dz, R, H - STEP - 0.05);
    if ((hit(0.3, 0) && hit(-0.3, 0)) || (hit(0, 0.3) && hit(0, -0.3))) report('khe hẹp', 1, 'layout', x, z, y, 'khe rộng dưới 1,1 m: hai người không qua nhau được', {}, 4);
  }
  // Rìa va chạm: đi dọc mép sân, ngay ngoài mép phải chặn (trừ miệng hang)
  setGates(false);
  for (const r of RECTS) for (const [ax, az, bx, bz, nx, nz] of [[r.x0, r.z0, r.x0, r.z1, -1, 0], [r.x1, r.z0, r.x1, r.z1, 1, 0], [r.x0, r.z0, r.x1, r.z0, 0, -1], [r.x0, r.z1, r.x1, r.z1, 0, 1]]) {
    const n = Math.max(1, Math.round(Math.hypot(bx - ax, bz - az) / 0.25));
    for (let i = 0; i <= n; i++) for (const h of [0.5, 2.5, 6]) {
      const x = ax + ((bx - ax) * i) / n + nx * 0.6, z = az + ((bz - az) * i) / n + nz * 0.6;
      if (outside(x, z) < 0.5 || (caveAt(x, z) && h < CAVE.height) || boxes.some((b) => !b.shotOnly && col.insideSolid(b, x, h, z, 0.02))) continue;
      report('rìa không chặn', 3, 'layout', x, z, h, 'ngoài mép sân không có hộp chặn');
    }
  }
  marksCheck(reached); navCheck();
  return { oTuiDuoc: total };
}

function marksCheck(reached) {
  setGates(true); setDoors(false);
  const inter = { A: 'thùng đạn', W: 'nguồn tời', V: 'van', F: 'máy / chốt' }, holeNear = (x, z, w, d) => [[-w, -d], [w, -d], [-w, d], [w, d]].some(([a, b]) => L.overHole(x + a / 2, z + b / 2));
  for (const s of stages) for (const m of L.room(s).marks) {
    const p = L.toWorld(s, m.x, m.y, m.h), name = `${m.id} (${m.x}, ${m.y})`;
    const solidIn = (w, d, y0, y1) => map.shapes.find((b) => !(inter[m.id] && ownBox(b, p)) && p.x + w / 2 > b.minX + 1e-3 && p.x - w / 2 < b.maxX - 1e-3 && p.z + d / 2 > b.minZ + 1e-3 && p.z - d / 2 < b.maxZ - 1e-3 && y1 > b.minY && y0 < (b.ramp ? col.topIn(b, p.x, p.z, Math.max(w, d) / 2) : b.maxY));
    if (m.id === 'R' || m.id === 'S') { if (!solidIn(0.4, 0.4, 0.5, 1)) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${name}: phải là khối che nhưng ở đó trống`); continue; }
    if (m.id === 'B') continue;
    if (outside(p.x, p.z) > 0) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${name}: nằm ngoài sân`);
    if (L.overHole(p.x, p.z)) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${name}: nằm trên hố`);
    if (inter[m.id]) {
      const [w, d, h] = m.id === 'F' ? FOOT[s === 4 ? 'F4' : 'F1'] : FOOT[m.id], hit = solidIn(w, d, p.y + 0.05, p.y + h);
      if (hit) report('điểm đánh dấu', 2, 'layout', p.x, p.z, p.y, `${inter[m.id]} ${name} chìm vào khối ${hit.kind} cao ${hit.maxY} m`);
      if (holeNear(p.x, p.z, w, d)) report('điểm đánh dấu', 2, 'layout', p.x, p.z, p.y, `${inter[m.id]} ${name} chìa ra miệng hố`);
      const rest = boxes.filter((b) => !ownBox(b, p)), fl = col.supportBelow(rest, p.x, p.y + 0.4, p.z, 0.05, 1);
      if (Math.abs(fl - p.y) > 0.05) report('điểm đánh dấu', 2, 'layout', p.x, p.z, p.y, `${inter[m.id]} ${name}: đặt cao ${p.y} m nhưng sàn ở ${fl.toFixed(2)} m`);
      let side = 0, any = 0;
      for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2; for (const r of [0.9, 1.4, 1.9]) { const x = p.x + Math.sin(a) * r, z = p.z + Math.cos(a) * r, y = reached.get(ck(x, z)); if (y === undefined || Math.abs(y - p.y) > 0.9 || stand(x, z) === null) continue; any++; if (col.lineOfSight(rest, { x, y: y + 1.4, z }, { x: p.x, y: p.y + 0.5, z: p.z })) { side++; break; } } }
      if (!any) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${inter[m.id]} ${name}: không ai đứng được trong tầm với ${C.use} m`);
      else if (side < 5) report('điểm đánh dấu', 1, 'layout', p.x, p.z, p.y, `${inter[m.id]} ${name}: chỉ với tới từ ${side}/16 hướng`);
      continue;
    }
    if (stand(p.x, p.z) === null) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${name}: không đứng được đúng chỗ`);
    else if (Math.abs(stand(p.x, p.z) - p.y) > 0.1) report('điểm đánh dấu', 1, 'layout', p.x, p.z, p.y, `${name}: ghi cao ${p.y} m nhưng sàn ở ${stand(p.x, p.z).toFixed(2)} m (vòng báo quái ra vẽ chìm dưới dốc)`);
    else if (m.id !== 'E' && !reached.has(ck(p.x, p.z))) report('điểm đánh dấu', 3, 'layout', p.x, p.z, p.y, `${name}: không đi tới được`);
  }
  // Đồ không va chạm của chế độ (thùng đạn, máy): người đi xuyên qua
  for (const s of stages) { const a = L.marks(s, 'A').filter((p) => !col.blockedAt(boxes, p.x, p.y + 0.02, p.z, 0.05, 0.5)); if (a.length) report('đi xuyên được', 1, 'visuals', a[0].x, a[0].z, a[0].y, `${a.length} thùng đạn cao 1 m không có hộp chặn: người và quái đi xuyên`, { san: s, key: 'A' }); }
  for (const [s, id, t] of [[1, 'F', 'cầu dao cao 1,6 m'], [3, 'V', 'van cao 1,1 m'], [4, 'F', 'chốt cao 1,3 m'], [5, 'W', 'tời cao 1,3 m']]) if (stages.includes(s)) { const a = L.marks(s, id).filter((p) => !col.blockedAt(boxes, p.x, p.y + 0.02, p.z, 0.05, 1)); if (a.length) report('đi xuyên được', 1, 'visuals', a[0].x, a[0].z, a[0].y, `${a.length} ${t} không có hộp chặn: người đi xuyên`, { san: s, key: id }); }
}

function navCheck() {
  setGates(false); setDoors(false);
  // Ô đi lại nằm trong khối, trên hố, ngoài sân: chỉ xét ô đi tới được từ chỗ xuất phát
  const live = new Uint8Array(nav.nodeY.length), todo = [];
  for (const s of ROOMS) for (const p of L.marks(s.id, 'P')) { const u = nav.nodeAt(nav.cellOf(p.x, p.z), p.y); if (u >= 0 && !live[u]) { live[u] = 1; todo.push(u); } }
  while (todo.length) { const u = todo.pop(); for (let e = nav.edgeStart[u]; e < nav.edgeStart[u + 1]; e++) { const v = nav.edgeTo[e]; if (!live[v]) { live[v] = 1; todo.push(v); } } }
  const used = live.reduce((n, v) => n + v, 0), junk = live.length - used, P0 = L.marks(1, 'P')[2];
  if (junk > used) report('lưới đi lại', 1, 'layout', P0.x, P0.z, 0, `${junk} trên ${live.length} ô không ai tới được (nóc hộp rìa cao ${L.KV.wallH} m, nắp hố): phình bộ nhớ, chậm lúc dựng`, { key: 'junk' });
  for (let u = 0; u < live.length; u++) if (live[u]) {
    const p = nav.centerOf(nav.nodeCell[u]), y = nav.nodeY[u];
    if (L.overHole(p.x, p.z)) report('lưới đi lại', 3, 'layout', p.x, p.z, y, 'ô đi lại nằm trên hố');
    else if (outside(p.x, p.z) > 0.01 && !caveAt(p.x, p.z)) { if (outside(p.x, p.z) < 4) report('lưới đi lại', 2, 'layout', p.x, p.z, y, 'ô đi lại nằm ngoài sân'); }
    else if (col.blockedAt(boxes, p.x, y + STEP + 0.02, p.z, R - 0.02, BODY.height - STEP)) report('lưới đi lại', 3, 'layout', p.x, p.z, y, 'ô đi lại nằm trong khối');
  }
  for (const s of stages) {
    const kinds = [...new Set(kindsAt(s))], P = L.marks(s, 'P')[2];
    const wide = kinds.reduce((a, b) => (MOBS[a].radius > MOBS[b].radius ? a : b)), tall = kinds.reduce((a, b) => (MOBS[a].height > MOBS[b].height ? a : b));
    // Loang theo thân quái to nhất từ giữa sân, hang mở
    const r = MOBS[wide].radius, seen = new Set(), key = (x, z) => ck(x, z), q = [[P.x, P.z]], free = (x, z) => (outside(x, z) < 0.01 || caveAt(x, z)) && stageAt(x, z) === s && !L.overHole(x, z) && !col.blockedAt(boxes, x, Math.max(0, col.supportBelow(boxes, x, 0.7, z, 0.1, 0.75, 0)) + STEP + 0.05, z, r, 1.2);
    seen.add(key(P.x, P.z));
    while (q.length) { const [x, z] = q.pop(); for (const [a, b] of [[C.grid, 0], [-C.grid, 0], [0, C.grid], [0, -C.grid]]) { const k = key(x + a, z + b); if (!seen.has(k) && free(x + a, z + b)) { seen.add(k); q.push([x + a, z + b]); } } }
    for (const c of L.cavesOf(s)) {
      const bx = Math.round(c.back.x * 2) / 2, bz = Math.round(c.back.z * 2) / 2, side = c.side < 0 ? 'trái' : 'phải', y = L.toRoom(s, c.wall, c.z).y;
      if (!nav.isFree(c.back.x, c.back.z, 0) || col.blockedAt(boxes, c.back.x, 0.02, c.back.z, R, BODY.height)) report('hang', 3, 'layout', c.back.x, c.back.z, 0, `hang ${side} y=${y.toFixed(1)}: chỗ quái ra đời bị vướng`, { san: s });
      for (const id of ['P', ...(L.nextRoom(s) ? ['OUT'] : ['W'])]) for (const to of L.marks(s, id)) { const path = nav.findPath(c.back.x, c.back.z, to.x, to.z, 0, to.y), e = path?.at(-1); if (!e || Math.hypot(e.x - to.x, e.z - to.z) > 1.6) report('hang', 3, 'layout', c.wall, c.z, 0, `hang ${side} y=${y.toFixed(1)}: không có đường tới ${id}`, { san: s, key: id }); }
      if (!seen.has(key(bx, bz))) report('hang', 2, 'layout', c.wall, c.z, 0, `hang ${side} y=${y.toFixed(1)}: ${MOBS[wide].name} (thân rộng ${(r * 2).toFixed(1)} m) không lọt ra sân`, { san: s, key: 'wide' });
      if (MOBS[tall].height > CAVE.height) report('hang', 2, 'layout', c.wall, c.z, CAVE.height, `trần hang ${CAVE.height} m thấp hơn ${MOBS[tall].name} cao ${MOBS[tall].height} m: đầu xuyên trần`, { san: s, key: 'tall' }, 1000);
    }
    // Chỗ người đứng được trên sàn mà quái không có đường tới gần (đứng đó là an toàn tuyệt đối)
    for (const [x, y, z, cs, k] of cells) if (cs === s && k === 'room' && !nav.isFree(x, z, y)) { let d = 9; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (nav.isFree(x + i, z + j, y)) d = Math.min(d, Math.hypot(i, j)); if (d > 1.5) report('quái không tới được', 1, 'layout', x, z, y, 'người đứng được, ô quái đi gần nhất cách hơn 1,5 m', {}, 6); }
  }
}

// ───────────── Hình: lấy từ trang game hoặc dựng ngay trong Node ─────────────

/** Chạy trong trang (hoặc trong Node): gom tam giác của một nhóm hình thành mảng số. */
function pull(group) {
  const out = []; group.updateMatrixWorld(true);
  group.traverse((o) => {
    if (!o.isMesh || !o.geometry?.getAttribute('position')) return;
    for (let q = o; q; q = q.parent) if (!q.visible) return;
    const pos = o.geometry.getAttribute('position'), idx = o.geometry.index, c = o.geometry.getAttribute('color'), mats = Array.isArray(o.material) ? o.material : [o.material], n = idx ? idx.count : pos.count;
    const groups = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups : [{ start: 0, count: n, materialIndex: 0 }], P = [], K = [];
    const list = o.isInstancedMesh ? Array.from({ length: o.count }, (_, i) => { const m = new o.matrixWorld.constructor(); o.getMatrixAt(i, m); return m.premultiply(o.matrixWorld); }) : [o.matrixWorld];
    for (const mw of list) for (const g of groups) {
      const m = mats[g.materialIndex ?? 0]; if (!m || m.visible === false || m.colorWrite === false) continue;
      const e = mw.elements, flip = (mw.determinant() < 0) !== (m.side === 1), end = Math.min(n, g.start + g.count);
      for (let t = g.start; t + 2 < end; t += 3) {
        const ids = flip ? [t, t + 2, t + 1] : [t, t + 1, t + 2]; let r = 0, gg = 0, b = 0;
        for (const k of ids) { const i = idx ? idx.getX(k) : k, x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); P.push(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); if (c) { r += c.getX(i); gg += c.getY(i); b += c.getZ(i); } }
        K.push(r / 3, gg / 3, b / 3);
      }
    }
    out.push({ name: o.name || o.parent?.name || '?', both: mats[0].side === 2, off: !!mats[0].polygonOffset, clear: !!mats[0].transparent || mats[0].alphaTest > 0 || /cay/.test(mats[0].name), P, K });
  });
  return out;
}
async function fromNode() {
  const g = new Proxy({}, { get: (_, k) => (k === 'createImageData' ? (w, h) => ({ width: w, height: h, data: { length: w * h * 4 } }) : k === 'getImageData' ? (_x, _y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) }) : k === 'measureText' ? () => ({ width: 10 }) : /Gradient|Pattern/.test(String(k)) ? () => ({ addColorStop() {} }) : () => {}), set: () => true });
  globalThis.document ??= { createElement: () => ({ width: 0, height: 0, style: {}, getContext: () => g }) };
  const { buildKheVongMeshes, kheVongView } = await load('/src/world/kheVong/build.ts'), root = buildKheVongMeshes();
  for (const s of stages) kheVongView().show(s);
  // Trong game mỗi lúc chỉ hiện một khe: bật khe khác thì núi xa của nó nằm lọt vào sân này và báo giả. Mỗi lần soi các sân của một khe.
  const used = new Set(stages.map((s) => L.gorgeOf(s).id));
  if (used.size > 1) console.log('LƯU Ý: đang soi nhiều khe cùng lúc, núi xa của khe này sẽ báo giả ở khe kia; hãy chạy --san theo từng khe (1,2,3,4,13 · 6,7,8,9 · 10,11,12,5).');
  root.children.forEach((o, i) => { o.visible = used.has(i); });
  return pull(root);
}
async function fromPage() {
  const { chromium } = await import('playwright');
  const web = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'soat-web'}` }); await web.listen();
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
  try {
    const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(90000); page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
    await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
    await page.goto(web.resolvedUrls.local[0] + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda'); await page.click('#dm-start');
    await page.waitForFunction(() => window.__game.running && window.__game.vuc && window.__game.scene.getObjectByName('khe-vong'));
    const list = await page.evaluate(async ([src, used]) => {
      window.__game.paused = true;
      const { kheVongView } = await import('/src/world/kheVong/build.ts');
      for (const s of [1, 6, 10]) kheVongView().show(s);
      window.__game.scene.getObjectByName('khe-vong').children.forEach((o, i) => { o.visible = used.includes(i); });
      const meshes = (0, eval)(`(${src})`)(window.__game.scene.getObjectByName('khe-vong')), b64 = (a) => { const u = new Uint8Array(new Float32Array(a).buffer); let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
      return meshes.map((m) => ({ ...m, P: b64(m.P), K: b64(m.K) }));
    }, [pull.toString(), [...new Set(stages.map((s) => L.gorgeOf(s).id))]]);
    const f32 = (s) => { const b = Buffer.from(s, 'base64'); return new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
    return list.map((m) => ({ ...m, P: f32(m.P), K: f32(m.K) }));
  } finally { await browser.close(); await web.close(); }
}

// ───────────── Cây hộp bao cho tia ─────────────

/** Lá cây, vũng nước, kính: vật liệu trong hoặc cắt lỗ nên không tính là vách; chỉ xét riêng ở miệng hang. */
let leaves = [];
let P, K, MESH, BOTH, N = 0, names = [], order, nb, nl, nc;
function setTris(list) {
  leaves = list.filter((m) => m.clear); list = list.filter((m) => !m.clear); names = list.map((m) => ({ name: m.name, off: m.off }));
  N = list.reduce((n, m) => n + m.P.length / 9, 0); P = new Float32Array(N * 9); K = new Float32Array(N * 3); MESH = new Uint16Array(N); BOTH = new Uint8Array(N);
  let o = 0; list.forEach((m, i) => { P.set(m.P, o * 9); K.set(m.K, o * 3); const n = m.P.length / 9; MESH.fill(i, o, o + n); if (m.both) BOTH.fill(1, o, o + n); o += n; });
  // Dựng cây: chia đôi theo SAH 12 ngăn
  order = Uint32Array.from({ length: N }, (_, i) => i); const B = new Float32Array(N * 6), M = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) for (let a = 0; a < 3; a++) { const u = P[i * 9 + a], v = P[i * 9 + 3 + a], w = P[i * 9 + 6 + a]; B[i * 6 + a] = Math.min(u, v, w); B[i * 6 + 3 + a] = Math.max(u, v, w); M[i * 3 + a] = (u + v + w) / 3; }
  nb = new Float32Array(N * 12 + 12); nl = new Uint32Array(N * 2 + 2); nc = new Uint32Array(N * 2 + 2); let used = 1; const stack = [[0, 0, N]], bins = 12;
  while (stack.length) {
    const [node, s, e] = stack.pop(), b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let k = s; k < e; k++) { const i = order[k]; for (let a = 0; a < 3; a++) { b[a] = Math.min(b[a], B[i * 6 + a]); b[a + 3] = Math.max(b[a + 3], B[i * 6 + 3 + a]); m[a] = Math.min(m[a], M[i * 3 + a]); m[a + 3] = Math.max(m[a + 3], M[i * 3 + a]); } }
    nb.set(b, node * 6);
    let ax = 0; for (let a = 1; a < 3; a++) if (m[a + 3] - m[a] > m[ax + 3] - m[ax]) ax = a;
    const lo = m[ax], ext = m[ax + 3] - lo; let split = -1;
    if (e - s > 4 && ext > 1e-6) {
      const cnt = new Uint32Array(bins), bb = Array.from({ length: bins }, () => [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]), of = (i) => Math.min(bins - 1, Math.floor(((M[i * 3 + ax] - lo) / ext) * bins));
      for (let k = s; k < e; k++) { const i = order[k], q = of(i), t = bb[q]; cnt[q]++; for (let a = 0; a < 3; a++) { t[a] = Math.min(t[a], B[i * 6 + a]); t[a + 3] = Math.max(t[a + 3], B[i * 6 + 3 + a]); } }
      const area = (t) => { const x = t[3] - t[0], y = t[4] - t[1], z = t[5] - t[2]; return x < 0 ? 0 : x * y + y * z + z * x; }, join = (p, q) => [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.min(p[2], q[2]), Math.max(p[3], q[3]), Math.max(p[4], q[4]), Math.max(p[5], q[5])];
      let best = Infinity, cut = -1; const right = Array(bins), rn = Array(bins); let acc = bb[bins - 1], n = cnt[bins - 1];
      for (let q = bins - 1; q > 0; q--) { right[q] = area(acc); rn[q] = n; acc = join(acc, bb[q - 1]); n += cnt[q - 1]; }
      acc = bb[0]; n = cnt[0]; for (let q = 1; q < bins; q++) { const c = area(acc) * n + right[q] * rn[q]; if (n && rn[q] && c < best) { best = c; cut = q; } acc = join(acc, bb[q]); n += cnt[q]; }
      if (cut > 0) { let i = s, j = e - 1; while (i <= j) { if (of(order[i]) < cut) i++; else { const t = order[i]; order[i] = order[j]; order[j--] = t; } } split = i; }
    }
    if (split <= s || split >= e) { nl[node] = s; nc[node] = e - s; continue; }
    const l = used; used += 2; nl[node] = l; nc[node] = 0; stack.push([l, s, split], [l + 1, split, e]);
  }
}
const hit = { t: Infinity, i: -1, bt: Infinity, bi: -1 }, st = new Uint32Array(256);
/** Tia tới mặt trước gần nhất (hit.t, hit.i) và mặt lưng gần nhất trước nó (hit.bt, hit.bi). `each`: gọi cho mọi chỗ cắt, không dừng sớm. */
function ray(ox, oy, oz, dx, dy, dz, max, each) {
  const ix = 1 / (dx || 1e-12), iy = 1 / (dy || 1e-12), iz = 1 / (dz || 1e-12); let best = max; hit.t = hit.bt = Infinity; hit.i = hit.bi = -1; let sp = 0; st[sp++] = 0;
  while (sp) {
    const n = st[--sp], q = n * 6; let a = (nb[q] - ox) * ix, b = (nb[q + 3] - ox) * ix, lo = a < b ? a : b, hi = a < b ? b : a;
    a = (nb[q + 1] - oy) * iy; b = (nb[q + 4] - oy) * iy; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
    a = (nb[q + 2] - oz) * iz; b = (nb[q + 5] - oz) * iz; if (a > b) { const t = a; a = b; b = t; } if (a > lo) lo = a; if (b < hi) hi = b;
    if (hi < 0 || lo > hi + 1e-5 || lo > best) continue;
    if (!nc[n]) { st[sp++] = nl[n]; st[sp++] = nl[n] + 1; continue; }
    for (let k = nl[n], e = k + nc[n]; k < e; k++) {
      const i = order[k], v = i * 9, e1x = P[v + 3] - P[v], e1y = P[v + 4] - P[v + 1], e1z = P[v + 5] - P[v + 2], e2x = P[v + 6] - P[v], e2y = P[v + 7] - P[v + 1], e2z = P[v + 8] - P[v + 2];
      const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz;
      if (det < 1e-14 && det > -1e-14) continue;
      const inv = 1 / det, sx = ox - P[v], sy = oy - P[v + 1], sz = oz - P[v + 2], u = (sx * px + sy * py + sz * pz) * inv; if (u < -1e-6 || u > 1.000001) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, w = (dx * qx + dy * qy + dz * qz) * inv; if (w < -1e-6 || u + w > 1.000001) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) * inv; if (t < 0 || t > best) continue;
      if (each) { each(t, i, det > 0 || BOTH[i]); continue; }
      if (det > 0 || BOTH[i]) { hit.t = best = t; hit.i = i; } else if (t < hit.bt) { hit.bt = t; hit.bi = i; }
    }
  }
  if (hit.bt >= hit.t) { hit.bt = Infinity; hit.bi = -1; }
  return hit.t;
}
const meshOf = (i) => (i < 0 ? '' : names[MESH[i]].name), owner = (i) => (/^khevong-(da|nui|cay)/.test(meshOf(i)) ? 'cliffs' : 'rooms');
const normal = (i) => { const v = i * 9, ax = P[v + 3] - P[v], ay = P[v + 4] - P[v + 1], az = P[v + 5] - P[v + 2], bx = P[v + 6] - P[v], by = P[v + 7] - P[v + 1], bz = P[v + 8] - P[v + 2], x = ay * bz - az * by, y = az * bx - ax * bz, z = ax * by - ay * bx, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l, l / 2]; };

// ───────────── PHẦN B ─────────────

const all = (list, step, f) => { for (let i = 0; i < list.length; i += step) f(list[i]); };
const mine = () => cells.filter((c) => stages.includes(c[3]));

/** Chỗ hở của vách, khe chân vách, lỗ sàn, mặt đá nhìn từ mặt lưng. */
function holesCheck() {
  let rays = 0;
  const eyes = mine().filter(([x, , z]) => Math.round(x / C.grid) % (C.eyeStep / C.grid) === 0 && Math.round(z / C.grid) % (C.eyeStep / C.grid) === 0);
  const rects = [...RECTS, ...CAVES.map((c) => ({ s: c.stage, k: 'cave', x0: c.minX, x1: c.maxX, z0: c.minZ, z1: c.maxZ }))];
  /** Tia rời vùng đi lại ở đâu: đi nối tiếp qua sân → hành lang → sân sau, chui vào miệng hang nếu còn dưới trần hang. */
  const leave = (x, y, z, dx, dy, dz) => {
    let t = 0, kind = 'room';
    for (let go = true; go;) {
      go = false;
      for (const r of rects) {
        let a = -Infinity, b = Infinity; for (const [o, d, lo, hi] of [[x, dx, r.x0, r.x1], [z, dz, r.z0, r.z1]]) { if (Math.abs(d) < 1e-9) { if (o < lo || o > hi) b = -1; continue; } const p = (lo - o) / d, q = (hi - o) / d; a = Math.max(a, Math.min(p, q)); b = Math.min(b, Math.max(p, q)); }
        if (b <= t + 1e-4 || a > t + 1e-3 || a > b) continue;
        if (r.k === 'cave' && y + dy * Math.max(a, t) > CAVE.height) continue;
        t = b; kind = r.k; go = true;
      }
    }
    return { t, kind, h: y + dy * t };
  };
  eyes.forEach(([x, y, z], n) => {
    const ey = y + C.eye, turn = ((n * 0.618) % 1) * C.azStep;
    for (let a = turn; a < 360; a += C.azStep) for (const deg of C.up) {
      const e = (deg * Math.PI) / 180, ce = Math.cos(e), dx = Math.sin((a * Math.PI) / 180) * ce, dy = Math.sin(e), dz = Math.cos((a * Math.PI) / 180) * ce, t = ray(x, ey, z, dx, dy, dz, 900); rays++;
      const o = leave(x, ey, z, dx, dy, dz), need = o.kind === 'link' ? C.wallLink : o.kind === 'cave' ? 99 : C.wallRoom, ex = x + dx * o.t, ez = z + dz * o.t, from = { nhin_tu: at(x, z, ey), huong_do: Math.round(a), nguoc_do: deg };
      const far = t < 900 ? outside(x + dx * t, z + dz * t) : Infinity;
      if (hit.bi >= 0 && owner(hit.bi) === 'cliffs' && hit.bt < 200) { const bx = x + dx * hit.bt, bz = z + dz * hit.bt; const by = ey + dy * hit.bt, low = by < C.wallRoom; report('mặt lưng đá', t < 900 ? 1 : low ? 3 : 2, 'cliffs', bx, bz, by, t < 900 ? 'mặt đá quay lưng về phía sân nên không vẽ, thấy vật phía sau' : 'mặt đá quay lưng về phía sân nên không vẽ, thấy trời', { ...from, key: t < 900 ? 'v' : low ? 't' : 'c' }, 4); }
      if (o.h >= need || far <= C.rim) continue;
      const sky = t >= 900, h = o.h < 0 ? 0 : o.h;
      const low = h < C.low || o.kind === 'cave';
      // Báo nhầm hay gặp: tia lọt đúng mép hai tấm (dời 1,5 cm là bị chặn), hoặc nhìn qua cạnh khung cổng ra núi (tự nhiên)
      const thin = low && [-0.015, 0.015].some((k) => { const u = ray(x + dz * k, ey + 0.01, z - dx * k, dx, dy, dz, 900); return u < 900 && outside(x + dx * u, z + dz * u) <= C.rim; }), gate = low && !sky && Math.abs(Math.abs(ex - L.room(stageAt(ex, ez)).cx) - LINK.half) < 1.3 && doors.some((q) => Math.abs(ez - q.z) < 2.5);
      report(!low ? 'đỉnh vách thấp' : sky ? 'vách hở' : 'hở thấy ngoài rìa', !low ? (sky ? 1 : 0) : gate ? 0 : thin ? 1 : sky ? 3 : 2, 'cliffs', ex, ez, h, (thin ? 'khe mảnh dưới 3 cm: ' : gate ? 'cạnh khung cổng: ' : '') + (sky ? `thấy trời qua ${o.kind === 'link' ? 'vách hành lang' : o.kind === 'cave' ? 'lòng hang' : 'vách sân'} ở cao ${h.toFixed(1)} m` : `thấy ${meshOf(hit.i)} cách mép sân ${far.toFixed(0)} m`), from, 4, Math.max(0, need - h));
    }
    for (let a = turn * 3; a < 360; a += C.azStep * 3) for (const deg of C.down) {
      const e = (deg * Math.PI) / 180, ce = Math.cos(e), dx = Math.sin((a * Math.PI) / 180) * ce, dy = Math.sin(e), dz = Math.cos((a * Math.PI) / 180) * ce, t = ray(x, ey, z, dx, dy, dz, 400), g = ey / -dy; rays++;
      const gx = x + dx * g, gz = z + dz * g, d = outside(gx, gz), from = { nhin_tu: at(x, z, ey), huong_do: Math.round(a), nguoc_do: deg };
      if (L.overHole(gx, gz)) { if (t >= 400) report('đáy khe hở', 3, 'cliffs', gx, gz, 0, 'nhìn xuống khe thấy trời', from); continue; }
      if (t <= g + 0.6 / -dy) continue;   // gặp gì đó trước khi xuống quá −0,6 m
      const seam = [0.06, -0.06].some((e) => L.overHole(gx + e, gz) || L.overHole(gx, gz + e) || outside(gx + e, gz) || outside(gx, gz + e));   // đúng mép hai tấm: sai số tia
      if (d < 0.01) { if (!seam && ray(x + 0.013, ey, z + 0.017, dx, dy, dz, 400) > g + 0.6 / -dy) report('sàn hở', 3, 'rooms', gx, gz, 0, 'nhìn xuống sàn không có gì', from); } else if (d < 12 && !caveAt(gx, gz)) report('hở chân vách', t >= 400 ? 3 : 2, 'cliffs', gx, gz, 0, 'nhìn xuống chân vách thấy khoảng trống', from);
    }
  });
  return { diemNhin: eyes.length, tia: rays };
}

/** Sàn hình và sàn va chạm có trùng nhau không; hố có bị hình che thành sàn giả không. */
function floorCheck() {
  setGates(true); setDoors(false);
  for (const [x, , z] of mine()) {
    // Năm điểm quanh chân, lấy điểm giữa: bỏ qua cục than, viên sỏi lẻ và đúng đường mép khối
    const five = [[0, 0], [0.2, 0.11], [-0.2, -0.11], [0.11, -0.2], [-0.11, 0.2]].map(([a, b]) => { const y = Math.max(0, col.supportBelow(boxes, x + a, 0.7, z + b, 0.02, 0.75, 0)), t = ray(x + a, y + 1.1, z + b, 0, -1, 0, 30); return { y, t, i: hit.i, d: t > 29 ? 99 : 1.1 - t }; }).sort((a, b) => a.d - b.d), m = five[2], gap = Math.abs(m.d);
    if (gap > C.floor) report('sàn lệch', gap > 0.3 ? 3 : gap > 0.2 ? 2 : 1, m.i < 0 ? 'rooms' : owner(m.i), x, z, m.y, m.i < 0 ? 'đứng được mà không có hình sàn' : `hình sàn cao ${(m.y + m.d).toFixed(2)} m (${meshOf(m.i)}), chân đứng ở ${m.y.toFixed(2)} m`, {}, 3, Math.min(gap, 9));
  }
  for (const h of L.holes()) { const s = stageAt((h.minX + h.maxX) / 2, (h.minZ + h.maxZ) / 2); if (stages.includes(s)) for (let x = h.minX + 0.3; x < h.maxX; x += 0.5) for (let z = h.minZ + 0.3; z < h.maxZ; z += 0.5) { if (col.blockedAt(boxes, x, 0.4, z, 0.05, 1)) continue; const t = ray(x, 2.5, z, 0, -1, 0, 30); if (2.5 - t > -0.8) report('sàn giả trên hố', 2.5 - t < -0.2 && outside(x, z - 0.6) + outside(x, z + 0.6) + outside(x - 0.6, z) + outside(x + 0.6, z) > 0 ? 1 : 3, owner(hit.i), x, z, 0, `hình ${meshOf(hit.i)} che miệng hố ở cao ${(2.5 - t).toFixed(1)} m, bước lên là rơi`); } }
}

/** Tường vô hình: chỗ thân người bị chặn mà hình ở xa hơn hộp quá 0,6 m. */
function ghostCheck() {
  setGates(true); setDoors(false);
  // Máy và thùng đạn do chế độ dựng hình (mineProps.ts), lúc soát chỉ nạp hình bản đồ nên không tính hộp của chúng
  const props = new Set(D.mapPropBoxes(boxes).map((p) => p.box)), list = boxes.filter((b) => !props.has(b) && !b.shotOnly && b.maxY > 0.3), HS = [0.5, 1.2, 1.7]; let n = 0;
  const caveGhost = new Map();
  for (const [x, y, z] of mine()) for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    let s = 0; while (s < C.grid + 0.05 && !col.blockedAt(boxes, x + dx * s, y + STEP + 0.02, z + dz * s, R, H - STEP - 0.04)) s += 0.05;
    if (s >= C.grid + 0.05) continue;
    n++;
    const near = list.filter((b) => b.minX < x + 2.2 && b.maxX > x - 2.2 && b.minZ < z + 2.2 && b.maxZ > z - 2.2);
    const gap = HS.map((h) => {
      const o = { x, y: y + h, z }, d = { x: dx, y: 0, z: dz }; let c = 2.2; for (const b of near) { const t = col.rayAABB(o, d, b, c); if (t >= 0) c = Math.min(c, t); }
      if (c > s + R + C.ghost) return 0;   // tia giữa không gặp hộp vừa chặn: chỉ quệt góc
      let v = Infinity; for (const w of [-0.37, -0.23, -0.09, 0.03, 0.14, 0.26, 0.38]) v = Math.min(v, ray(x + dz * w, y + h, z + dx * w, dx, 0, dz, 60));
      return Math.min(v, 60) - c;
    });
    const wx = x + dx * (s + R), wz = z + dz * (s + R), c = dx && CAVES.find((q) => Math.abs(wx - q.wall) < 0.5 && z > q.minZ && z < q.maxZ);
    if (c) { const g = caveGhost.get(c) ?? { n: 0, max: 0 }; g.n++; g.max = Math.max(g.max, ...gap); caveGhost.set(c, g); continue; }
    const k = gap.map((g) => g > C.ghost), max = Math.max(...gap);
    if (!k.some(Boolean)) continue;
    const text = `bị chặn mà hình còn cách ${HS.map((h, i) => (k[i] ? `${gap[i] >= 50 ? 'rất xa' : gap[i].toFixed(1) + ' m'} (cao ${h})` : '')).filter(Boolean).join(', ')}`;
    if (k[0] && k[1]) report('tường vô hình', 3, 'cliffs', wx, wz, y + 1.2, text, {}, 4, max); else if (k[0] || k[1]) report('tường vô hình', 2, 'cliffs', wx, wz, y + 1.2, text, {}, 4, max); else report('vách lùi sau lan can', max > 1.6 ? 1 : 0, 'cliffs', wx, wz, y + 1.7, text, {}, 8, max);
  }
  for (const [c, g] of caveGhost) report('lưới chắn miệng hang (cố ý)', 0, 'layout', c.wall, c.z, 0, `hình sâu tới ${g.max.toFixed(1)} m sau lưới chắn`, { san: c.stage });
  return { choBiChan: n };
}

/** Hình cao hơn 0,3 m trong vùng đi được mà không có hộp va chạm (nhô ra khỏi hộp quá 0,15 m). */
function solidCheck() {
  setGates(true); setDoors(false);
  const test = (x, y, z, i) => {
    if (outside(x, z) > 0 || !stages.includes(stageAt(x, z)) || !nearCell(x, z)) return;
    const f = Math.max(0, col.supportBelow(boxes, x, 0.7, z, 0.02, 0.75, 0)), h = y - f;
    if (h < 0.3 || h > H || col.blockedAt(boxes, x, y - 0.01, z, C.proud, 0.02)) return;
    const k = R - C.proud; if (![[0, 0], [k, 0], [-k, 0], [0, k], [0, -k], [k, k], [-k, k], [k, -k], [-k, -k]].some(([a, b]) => stand(x + a, z + b) !== null)) return;   // hộp khác đã giữ người cách ra
    report('đi xuyên được', stand(x, z) !== null ? 2 : 1, owner(i), x, z, y, `${meshOf(i)} cao ${h.toFixed(1)} m không có hộp va chạm${stand(x, z) !== null ? '' : ' (thân lấn vào mép)'}`, { key: MESH[i] }, 2, h);
  };
  for (const r of RECTS.filter((q) => stages.includes(q.s))) for (const y of [0.35, 0.6, 0.9, 1.2, 1.5, 1.75, 2.05, 2.35]) {
    for (let z = r.z0 + 0.05; z < r.z1; z += 0.1) ray(r.x0, y, z, 1, 0, 0, r.x1 - r.x0, (t, i) => test(r.x0 + t, y, z, i));
    for (let x = r.x0 + 0.05; x < r.x1; x += 0.1) ray(x, y, r.z0, 0, 0, 1, r.z1 - r.z0, (t, i) => test(x, y, r.z0 + t, i));
  }
}

/** Miệng hang: có đồ chắn không, lòng hang có hình không, trần có đủ cao cho quái của ải không. Thùng đạn: có hình nào đâm vào không. */
function cavesCheck() {
  const sum = [];
  for (const c of CAVES.filter((q) => stages.includes(q.stage))) {
    const s = c.stage, yr = L.toRoom(s, c.wall, c.z).y, tag = `hang ${c.side < 0 ? 'trái' : 'phải'} y=${f1(yr)}`, x0 = c.wall - c.side * C.mouth.front, seen = new Map(), M = C.mouth;
    for (let y = 0.35; y < M.top; y += 0.15) for (let w = -M.half + 0.05; w < M.half; w += 0.15) ray(x0, y, c.z + w, c.side, 0, 0, M.front - 0.05, (t, i) => { if (col.blockedAt(map.shapes, x0 + c.side * t, y - 0.01, c.z + w, 0.06, 0.02)) return; const k = meshOf(i), o = seen.get(k) ?? { n: 0, i, x: x0 + c.side * t, z: c.z + w, y0: y, y1: y, d: 9 }; o.n++; o.y0 = Math.min(o.y0, y); o.y1 = Math.max(o.y1, y); o.d = Math.min(o.d, M.front - t); seen.set(k, o); });
    for (const [k, o] of seen) if (o.n > 2) report('đồ chắn miệng hang', o.d < 1.5 && o.n < 40 ? 1 : 2, owner(o.i), o.x, o.z, o.y0, `${tag}: ${k} chắn ở cao ${o.y0.toFixed(1)}–${o.y1.toFixed(1)} m, cách miệng ${o.d.toFixed(1)} m (${o.n} tia)`, { san: s, key: `${k}${yr}` });
    let leaf = 0; for (const m of leaves) for (let k = 0; k < m.P.length; k += 9) { const x = (m.P[k] + m.P[k + 3] + m.P[k + 6]) / 3, y = (m.P[k + 1] + m.P[k + 4] + m.P[k + 7]) / 3, z = (m.P[k + 2] + m.P[k + 5] + m.P[k + 8]) / 3, d = (c.wall - x) * c.side; if (y > 0.5 && y < 2.6 && Math.abs(z - c.z) < 1.8 && d > -1 && d < M.front) leaf++; }
    if (leaf > 8) report('đồ chắn miệng hang', 1, 'cliffs', c.wall, c.z, 1, `${tag}: ${leaf} tam giác lá / kính trước miệng, cao 0,5–2,6 m`, { san: s, key: `la${yr}` });
    // Lòng hang: tia ngang từ ngoài miệng đi vào phải đi sâu; trần, sàn đo từ tim hang
    let open = 0, all = 0, block = null; for (const y of [0.4, 1.2, 2, 2.8]) for (const w of [-1.4, -0.7, 0, 0.7, 1.4]) { all++; const t = ray(c.wall - c.side * 0.35, y, c.z + w, c.side, 0, 0, 60); if (t > 0.35 + 3.5) open++; else block ??= meshOf(hit.i); }
    const mx = c.wall + c.side * 2.5, up = Math.min(...[-1, 0, 1].map((w) => ray(mx, 0.5, c.z + w, 0, 1, 0, 40) + 0.5)), dn = 0.5 - ray(mx, 0.5, c.z, 0, -1, 0, 20), wide = ray(mx, 1.2, c.z, 0, 0, 1, 20) + ray(mx, 1.2, c.z, 0, 0, -1, 20), kinds = kindsAt(s), tall = Math.max(...kinds.map((k) => MOBS[k].height));
    sum.push({ san: s, hang: tag, thong: `${open}/${all}`, tran: f1(up), san_hinh: f1(dn), rong: f1(wide) });
    if (open < all * 0.5) { report('hang bị bịt', 3, 'cliffs', c.wall, c.z, 1.2, `${tag}: chỉ ${open}/${all} tia vào được lòng hang (chắn: ${block}); chưa có hình hang hoặc đá che miệng`, { san: s, key: tag }); continue; }
    if (up < tall) report('trần hang thấp', 2, 'cliffs', mx, c.z, up, `${tag}: trần hình cao ${up.toFixed(1)} m, quái cao nhất của ải ${tall} m`, { san: s, key: tag });
    if (Math.abs(dn) > 0.15) report('sàn hang lệch', 2, 'cliffs', mx, c.z, dn, `${tag}: sàn hình ở ${dn.toFixed(2)} m, chân quái ở 0`, { san: s, key: tag });
    if (wide < 2.2) report('hang hẹp', 2, 'cliffs', mx, c.z, 1.2, `${tag}: lòng hình rộng ${wide.toFixed(1)} m`, { san: s, key: tag });
  }
  for (const s of stages) for (const p of L.marks(s, 'A')) {
    const [w, h, d] = C.crate; let n = 0, who = -1;
    for (let y = p.y + 0.12; y < p.y + h; y += 0.12) for (let a = -d / 2 + 0.03; a < d / 2; a += 0.1) ray(p.x - w / 2, y, p.z + a, 1, 0, 0, w, (_t, i) => { n++; who = i; });
    if (n) report('hình đâm vào thùng đạn', 2, owner(who), p.x, p.z, p.y, `${meshOf(who)} nằm trong lòng thùng đạn (${n} tia)`);
    let free = 0; for (let k = 0; k < 16; k++) { const a = (k / 16) * 6.2832, x = p.x + Math.sin(a) * 1.8, z = p.z + Math.cos(a) * 1.8, y = cellSet.get(ck(x, z)); if (y === undefined) continue; const dx = p.x - x, dy = p.y + 0.6 - y - C.eye, dz = p.z - z, l = Math.hypot(dx, dy, dz); if (ray(x, y + C.eye, z, dx / l, dy / l, dz / l, l - 0.5) === Infinity) free++; }
    if (free < 4) report('thùng đạn bị che', 2, 'rooms', p.x, p.z, p.y, `chỉ thấy từ ${free}/16 hướng`);
  }
  return sum;
}

/** Mảnh hình không chạm vào gì. */
function floatCheck() {
  const id = new Map(), V = new Uint32Array(N * 3); let nv = 0; const q = (v) => Math.round((v + 260) * 500);
  for (let i = 0; i < N * 3; i++) { const k = (q(P[i * 3]) * 262144 + q(P[i * 3 + 2])) * 262144 / 8 + q(P[i * 3 + 1]); let v = id.get(k); if (v === undefined) id.set(k, v = nv++); V[i] = v; }
  const up = Uint32Array.from({ length: nv }, (_, i) => i), root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; }, join = (a, b) => { a = root(a); b = root(b); if (a !== b) up[a] = b; };
  for (let i = 0; i < N; i++) { join(V[i * 3], V[i * 3 + 1]); join(V[i * 3], V[i * 3 + 2]); }
  const comp = new Map(), of = new Int32Array(N), list = [];
  for (let i = 0; i < N; i++) { const r = root(V[i * 3]); let c = comp.get(r); if (c === undefined) { comp.set(r, c = list.length); list.push({ t: [], b: [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity] }); } of[i] = c; const o = list[c]; o.t.push(i); for (let k = 0; k < 9; k++) { const a = k % 3; o.b[a] = Math.min(o.b[a], P[i * 9 + k]); o.b[a + 3] = Math.max(o.b[a + 3], P[i * 9 + k]); } }
  const g = Uint32Array.from({ length: list.length }, (_, i) => i), gr = (a) => { while (g[a] !== a) a = g[a] = g[g[a]]; return a; };
  // Chạm: cạnh của mảnh xuyên qua (hoặc kề trong 5 cm) tam giác của mảnh khác
  const big = (o) => Math.max(o.b[3] - o.b[0], o.b[5] - o.b[2]) > 12 && o.t.length > 60;
  list.forEach((o, c) => {
    if (big(o) || o.t.length > 6000) return;
    const step = Math.max(1, Math.floor(o.t.length / 160));
    all(o.t, step, (i) => { for (let k = 0; k < 3; k++) {
      const a = i * 9 + k * 3, b = i * 9 + ((k + 1) % 3) * 3; let dx = P[b] - P[a], dy = P[b + 1] - P[a + 1], dz = P[b + 2] - P[a + 2]; const l = Math.hypot(dx, dy, dz); if (l < 1e-5) continue; dx /= l; dy /= l; dz /= l; const e = C.floatGap;
      ray(P[a] - dx * e, P[a + 1] - dy * e, P[a + 2] - dz * e, dx, dy, dz, l + 2 * e, (_t, j) => { if (of[j] !== c) { const x = gr(c), y = gr(of[j]); if (x !== y) g[x] = y; } });
    } const n = normal(i), cx = (P[i * 9] + P[i * 9 + 3] + P[i * 9 + 6]) / 3, cy = (P[i * 9 + 1] + P[i * 9 + 4] + P[i * 9 + 7]) / 3, cz = (P[i * 9 + 2] + P[i * 9 + 5] + P[i * 9 + 8]) / 3; ray(cx - n[0] * C.floatGap, cy - n[1] * C.floatGap, cz - n[2] * C.floatGap, n[0], n[1], n[2], 2 * C.floatGap, (_t, j) => { if (of[j] !== c) { const x = gr(c), y = gr(of[j]); if (x !== y) g[x] = y; } }); });
  });
  const sets = new Map(); list.forEach((o, c) => { const r = gr(c); let v = sets.get(r); if (!v) sets.set(r, v = { b: [...o.b], n: 0, big: false, low: false, i: o.t[0] }); v.n += o.t.length; if (big(o)) v.big = true; if (o.b[1] < 0.08) v.low = true; for (let a = 0; a < 3; a++) { v.b[a] = Math.min(v.b[a], o.b[a]); v.b[a + 3] = Math.max(v.b[a + 3], o.b[a + 3]); } });
  let n = 0;
  for (const v of sets.values()) {
    if (v.big || v.low) continue;
    n++; const [x0, y0, z0, x1, y1, z1] = v.b, x = (x0 + x1) / 2, z = (z0 + z1) / 2, size = Math.max(x1 - x0, y1 - y0, z1 - z0);
    report('đồ lơ lửng', size > 0.6 && outside(x, z) < 12 && !caveAt(x, z, 1) ? 2 : 1, owner(v.i), x, z, y0, `${meshOf(v.i)} ${(x1 - x0).toFixed(1)} × ${(y1 - y0).toFixed(1)} × ${(z1 - z0).toFixed(1)} m, đáy cao ${y0.toFixed(1)} m, không chạm gì`, { key: MESH[v.i] }, 6, size);
  }
  return { manh: list.length, cum: sets.size, loLung: n };
}

/** Hai mặt cùng hướng, khác màu / vật liệu, chồng nhau trong 3 mm. */
function flickerCheck() {
  let n = 0;
  for (let i = 0; i < N; i++) {
    if (names[MESH[i]].off) continue;
    const [nx, ny, nz, area] = normal(i); if (area < 0.004) continue;
    const v = i * 9, g = [0, 1, 2].map((a) => (P[v + a] + P[v + 3 + a] + P[v + 6 + a]) / 3); if (g[1] > 9 || outside(g[0], g[2]) > 8) continue;
    for (const k of [-1, 0, 1, 2]) {
      const p = k < 0 ? g : g.map((c, a) => c * 0.35 + P[v + k * 3 + a] * 0.65), e = C.zGap; let bad = -1;
      ray(p[0] - nx * e, p[1] - ny * e, p[2] - nz * e, nx, ny, nz, 2 * e, (_t, j) => { if (j === i || names[MESH[j]].off) return; const m = normal(j); if (m[3] < area || (m[3] === area && j < i)) return;   // tính ở mặt nhỏ hơn
        if (m[0] * nx + m[1] * ny + m[2] * nz < 0.9995 && !(BOTH[i] || BOTH[j])) return; if (Math.abs(m[0] * nx + m[1] * ny + m[2] * nz) < 0.9995) return; if (MESH[i] === MESH[j] && Math.abs(K[i * 3] - K[j * 3]) + Math.abs(K[i * 3 + 1] - K[j * 3 + 1]) + Math.abs(K[i * 3 + 2] - K[j * 3 + 2]) < 0.03) return; bad = j; });
      if (bad < 0) continue;
      ray(p[0] + nx * 0.004, p[1] + ny * 0.004, p[2] + nz * 0.004, nx, ny, nz, 3); if (hit.bi >= 0) continue;   // nằm trong lòng vật kín, không ai thấy
      n++; report('mặt trùng nhau', area > 0.05 ? 2 : 1, owner(i) === owner(bad) ? owner(i) : 'cliffs+rooms', p[0], p[2], p[1], `${meshOf(i)} trùng ${meshOf(bad)}, hướng (${nx.toFixed(0)}, ${ny.toFixed(0)}, ${nz.toFixed(0)})`, { key: `${MESH[i]}-${MESH[bad]}` }, 5, area); break;
    }
  }
  return { tamGiacTrung: n };
}

// ───────────── Chạy ─────────────

const info = { luc: new Date().toISOString(), phan: PART };
function runA() { const t = performance.now(); Object.assign(info, partA()); info.giayA = +((performance.now() - t) / 1000).toFixed(1); }
function runB(tris) {
  const t = performance.now(), step = (k, f) => { const a = performance.now(), r = f(); (info.giay ??= {})[k] = +((performance.now() - a) / 1000).toFixed(1); return r; };
  setTris(tris); info.tamGiac = N; info.tamGiacLa = leaves.reduce((n, m) => n + m.P.length / 9, 0); info.luoi = names.length;
  Object.assign(info, step('ho', holesCheck)); step('san', floorCheck); Object.assign(info, step('voHinh', ghostCheck)); step('xuyen', solidCheck); info.hang = step('hang', cavesCheck); Object.assign(info, step('loLung', floatCheck)); Object.assign(info, step('trung', flickerCheck));
  info.giayB = +((performance.now() - t) / 1000).toFixed(1);
}
/** --tu-kiem: cài sẵn lỗi giả vào hộp va chạm và hình rồi xem công cụ có bắt được đúng loại, đúng chỗ không. */
function selfTest(tris) {
  const W = (s, x, y, h = 0) => L.toWorld(s, x, y, h), add = (s, x, y, w, d, y0, y1, solid = true) => { const p = W(s, x, y), b = { minX: p.x - w / 2, maxX: p.x + w / 2, minZ: p.z - d / 2, maxZ: p.z + d / 2, minY: y0, maxY: y1, kind: 'wall' }; if (solid) { boxes.push(b); map.shapes.push(b); } return b; };
  const mesh = (name, b, c = 0.9) => { const { minX: a, maxX: d, minY: e, maxY: f, minZ: g, maxZ: h } = b, Q = [[[a, e, h], [d, e, h], [d, f, h], [a, f, h]], [[d, e, g], [a, e, g], [a, f, g], [d, f, g]], [[a, e, g], [a, e, h], [a, f, h], [a, f, g]], [[d, e, h], [d, e, g], [d, f, g], [d, f, h]], [[a, f, h], [d, f, h], [d, f, g], [a, f, g]], [[a, e, g], [d, e, g], [d, e, h], [a, e, h]]]; const P = Q.flatMap(([p, q, r, s]) => [p, q, r, p, r, s].flat()); return { name, both: false, off: false, clear: false, P, K: Array(36).fill(c) }; };
  const near = (s, x, y, types, d = 5) => [...found.values()].filter((o) => o.san === s && types.includes(o.loai) && Math.hypot(o.cho[0] - x, o.cho[1] - y) <= d).reduce((n, o) => n + o.n, 0);
  const box = L.marks(1, 'A')[0], A = L.toRoom(1, box.x, box.z);   // thùng đạn sân 1, theo layout hiện hành
  const CASES = [
    ['bỏ hộp rìa vách', 1, 0, 24, ['rìa không chặn', 'lọt ra ngoài map']], ['ô kín cao 2 m có bậc trèo vào', 2, 29, 12, ['kẹt', 'túi kín']], ['khối đè thùng đạn', 1, A.x, A.y, ['điểm đánh dấu']],
    ['khoét thủng vách đá', 1, 48, 24, ['vách hở', 'hở thấy ngoài rìa', 'mặt lưng đá']], ['hộp chặn không có hình', 2, 29, 26, ['tường vô hình']], ['khối hình không va chạm', 2, 22, 26, ['đi xuyên được']],
    ['khối lơ lửng', 5, 32, 8, ['đồ lơ lửng']], ['tấm trùng mặt sàn', 5, 32, 18, ['mặt trùng nhau']], ['cột chắn miệng hang', 5, 3, 44, ['đồ chắn miệng hang']], ['tấm sàn nổi 0,4 m', 5, 9, 38, ['sàn lệch']],
  ];
  partA(); runB(tris); const before = CASES.map(([, s, x, y, t]) => near(s, x, y, t)); found.clear();
  // Cài lỗi
  for (const b of boxes) if (b.kind === 'boundary' && b.maxX === ROOMS[0].width / -2 && b.minZ < W(1, 0, 24).z && b.maxZ > W(1, 0, 24).z) b.minY = b.maxY = -60;
  for (const [x, y, w, d] of [[29, 10.75, 3, 0.5], [29, 13.25, 3, 0.5], [27.75, 12, 0.5, 2], [30.25, 12, 0.5, 2]]) add(2, x, y, w, d, 0, 2);
  add(2, 29, 9.75, 3, 1.5, 0, 0.9); add(1, A.x, A.y + 0.6, 1, 1, box.y, box.y + 1); add(2, 29, 26, 1.2, 1.2, 0, 2);
  const o = W(1, 47.6, 24), holed = (m, i) => { const c = [0, 1, 2].map((a) => (m.P[i * 9 + a] + m.P[i * 9 + 3 + a] + m.P[i * 9 + 6 + a]) / 3); return c[0] > o.x && Math.abs(c[2] - o.z) < 1.5 + (c[0] - o.x) * 0.5 && c[1] > 0.8 && c[1] < 4 + (c[0] - o.x) * 0.5; };   // đường hầm loe dần xuyên vách phải
  const cut = tris.map((m) => { const P = [], K = []; for (let i = 0; i < m.P.length / 9; i++) if (!holed(m, i)) { for (let k = 0; k < 9; k++) P.push(m.P[i * 9 + k]); for (let k = 0; k < 3; k++) K.push(m.K[i * 3 + k]); } return { ...m, P, K }; });
  cut.push(mesh('thu-khoi', add(2, 22, 26, 1, 1, 0.01, 1.5, false)), mesh('thu-lo-lung', add(5, 32, 8, 1, 1, 3, 3.6, false)), mesh('thu-trung', { ...add(5, 32, 18, 1, 1, -0.4, 0.001, false) }), mesh('thu-cot', add(5, 2, 44, 0.4, 0.4, 0, 3, false)), mesh('thu-san', add(5, 9, 38, 4, 4, 0.36, 0.4, false)));
  cells.length = 0; cellSet.clear(); buildCells(); partA(); runB(cut);
  let miss = 0; CASES.forEach(([name, s, x, y, t], i) => { const n = near(s, x, y, t), ok = n > before[i]; if (!ok) miss++; console.log(`${ok ? 'bắt được' : 'SÓT     '} · ${name} · sân ${s} (${x}, ${y}): ${before[i]} → ${n} lần`); });
  console.log(`Tự kiểm: ${CASES.length - miss}/${CASES.length} · ${sec()}`); process.exitCode = miss ? 1 : 0;
}
buildCells(); info.oDungDuoc = cells.length;
for (const [s, x, y, , , y0] of TRY) {   // người và bot có tới đủ gần để bấm không (bot dừng khi cách dưới 1,7 m, người bấm trong 2,2 m)
  const p = L.toWorld(s, x, y), n = cells.filter((c) => c[3] === s && Math.abs(c[1] - y0) < 0.9 && Math.hypot(c[0] - p.x, c[2] - p.z) < C.use).length;
  const d = L.marks(s, 'P').map((q) => { const e = nav.findPath(q.x, q.z, Math.round(p.x * 2) / 2, Math.round(p.z * 2) / 2, q.y, y0)?.at(-1); return e ? Math.hypot(e.x - p.x, e.z - p.z) : Infinity; });
  console.log(`hộp thử sân ${s} (${x}, ${y}): ${n} ô người đứng bấm được, bot dừng cách ${Math.max(...d).toFixed(2)} m`);
}
if (opt.tia) {   // --tia=ải,x,y,cao,hướng,ngước: liệt kê mọi mặt mà một tia đi qua
  setTris(await fromNode());
  const [q, x, y, h, az, el] = opt.tia.split(',').map(Number), p = L.toWorld(q, x, y, h), a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], hits = [];
  for (const back of [false, true]) ray(p.x, p.y, p.z, d[0], d[1], d[2], 200, (t, i) => { if (!hits.some((o) => o[1] === i)) hits.push([t, i, back]); });
  hits.sort((m, n) => m[0] - n[0]); for (const [t, i] of hits.slice(0, 12)) { const c = L.toRoom(q, p.x + d[0] * t, p.z + d[2] * t), n = normal(i), face = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0; console.log(`${t.toFixed(3)} m  (${f1(c.x)}, ${f1(c.y)}, ${f1(p.y + d[1] * t)})  ${meshOf(i)}  ${face ? 'mặt trước' : 'mặt lưng'}`); }
  if (!hits.length) console.log('không trúng gì'); await server.close(); process.exit();
}
if (opt['tu-kiem']) { selfTest(await fromNode()); await server.close(); process.exit(); }
if (PART.includes('a')) runA();
if (PART.includes('b')) {
  const t = performance.now(), tris = opt.nhanh ? await fromNode() : await fromPage(); info.nguonHinh = opt.nhanh ? 'dựng trong Node' : 'trang game (Chrome)'; info.giayLayHinh = +((performance.now() - t) / 1000).toFixed(1);
  if (!tris.length) throw new Error('không lấy được hình khe-vong');
  runB(tris);
}
await server.close();

const list = [...found.values()].sort((a, b) => a.san - b.san || b.bac - a.bac || a.loai.localeCompare(b.loai) || b.n - a.n), dem = [0, 1, 2, 3].map((k) => list.filter((o) => o.bac === k).length);
mkdirSync(dirname(JSON_OUT), { recursive: true }); writeFileSync(JSON_OUT, JSON.stringify({ ...info, dem: { nang: dem[3], vua: dem[2], nhe: dem[1], ghiChu: dem[0] }, loi: list.map(({ bac, size, ...o }) => o) }, null, 1));
for (const s of stages) {
  const l = list.filter((o) => o.san === s); if (!l.length) { console.log(`\nSÂN ${s}: sạch`); continue; }
  console.log(`\nSÂN ${s} · ${L.room(s).name} (${L.room(s).width}×${L.room(s).depth} m)`);
  const by = new Map(); for (const o of l) { const k = `${o.muc}|${o.loai}|${o.chu}`; if (!by.has(k)) by.set(k, []); by.get(k).push(o); }
  for (const [k, a] of by) {
    const [m, t, c] = k.split('|'); console.log(`  [${m}] ${t} (${c}): ${a.length} chỗ, ${a.reduce((n, o) => n + o.n, 0)} lần`);
    for (const o of a.slice(0, FULL ? 1e9 : m === 'ghi chú' ? 1 : 4)) console.log(`      (${o.cho.join(', ')}) ×${o.n}  ${o.ghi}${o.cao[1] - o.cao[0] > 0.25 ? ` [cao ${o.cao[0]}–${o.cao[1]} m]` : ''}${o.nhin_tu ? `  ← nhìn từ (${o.nhin_tu.join(', ')}) hướng ${o.huong_do}°, ngước ${o.nguoc_do}°` : ''}`);
    if (!FULL && a.length > 4) console.log(`      … còn ${a.length - 4} chỗ, xem JSON hoặc thêm --het`);
  }
}
console.log(`\nNặng ${dem[3]}, vừa ${dem[2]}, nhẹ ${dem[1]}, ghi chú ${dem[0]} · ${JSON.stringify({ ...info, hang: undefined })}\n${JSON_OUT} · ${sec()}`);
process.exitCode = dem[3] ? 1 : 0;
