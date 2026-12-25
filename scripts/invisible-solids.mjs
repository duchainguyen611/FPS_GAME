// Soát hộp va chạm TÀNG HÌNH trên mọi map: chỗ người đi tới bị chặn (hoặc đứng lên được) mà không nhìn thấy gì.
// Với mỗi hộp chặn người: rải điểm trên 4 mặt bên và mặt trên, chỉ giữ điểm mà phía ngoài trống và có chỗ đứng gần đó, rồi bắn tia
// từ ngoài vào hình đang hiện. Tia phải gặp mặt tam giác QUAY VỀ phía người nhìn (mặt quay lưng bị ẩn khi vẽ nên cũng là tàng hình).
// Hộp `boundary` (biên bản đồ, chắn mép nước…) liệt kê riêng, không tính lỗi.
// Chạy: node scripts/invisible-solids.mjs [map...] → production/qa/invisible-solids-<map>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const ALL = ['co_lang', 'hue', 'ha_noi', 'sai_gon', 'da_nang', 'sa_pa'], maps = process.argv.length > 2 ? process.argv.slice(2) : ALL;
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ } }
mkdirSync('production/qa', { recursive: true });
let bad = 0;
for (const map of maps) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
  const five = map !== 'co_lang' && map !== 'sa_pa';
  await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), five ? map : 'hue');
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => window.__game?.mapRoot?.children.length > 0, null, { timeout: 180000 });
  await page.waitForTimeout(2500);
  if (map === 'co_lang') await page.evaluate(() => window.__game.startInfection());
  if (map === 'sa_pa') await page.evaluate(() => window.__game.startTeamDeathmatch('sa_pa'));
  await page.waitForFunction((m) => window.__game.map.id === m && window.__game.mapRoot.children.length > 0, map, { timeout: 120000 });
  await page.waitForTimeout(3000);
  const r = await page.evaluate(async () => {
    const g = window.__game, col = await import('/src/world/collision.ts');
    g.render = () => {}; g.update = () => {};
    // ── Tam giác đang hiện, chia ô 1 m theo mặt bằng ──
    const T = [], side = [], cells = new Map(), M0 = g.map.origin - 4, M1 = g.map.origin + g.map.size + 4;
    let mapRootAll = g.scene;
    mapRootAll.updateMatrixWorld(true);
    const skipRoots = new Set([...g.chars.map((c) => c.model?.root ?? c.root).filter(Boolean)]);
    const mapTop = g.mapRoot;
    const add = (o, mw) => {
      const pos = o.geometry.getAttribute('position'), idx = o.geometry.index, e = mw.elements, flip = mw.determinant() < 0;
      const mats = Array.isArray(o.material) ? o.material : [o.material], groups = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: idx ? idx.count : pos.count, materialIndex: 0 }];
      const W = (i) => { const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i); return [e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]]; };
      for (const q of groups) {
        const m = mats[q.materialIndex ?? 0];
        if (!m || m.visible === false || m.colorWrite === false || (m.transparent && m.opacity < 0.05)) continue;
        for (let t = q.start; t + 2 < q.start + Math.min(q.count, (idx ? idx.count : pos.count) - q.start); t += 3) {
          const p = [0, 1, 2].map((k) => W(idx ? idx.getX(t + k) : t + k));
          const x0 = Math.min(p[0][0], p[1][0], p[2][0]), x1 = Math.max(p[0][0], p[1][0], p[2][0]), z0 = Math.min(p[0][2], p[1][2], p[2][2]), z1 = Math.max(p[0][2], p[1][2], p[2][2]);
          if (x1 < M0 || x0 > M1 || z1 < M0 || z0 > M1 || !Number.isFinite(x0 + z0)) continue;
          const id = side.length;
          T.push(...p[0], ...p[1], ...p[2]); side.push(m.side === 2 ? 0 : (m.side === 1) !== flip ? -1 : 1);   // 0: hai mặt, 1: mặt trước, −1: mặt sau
          for (let i = Math.floor(Math.max(x0, M0)); i <= Math.floor(Math.min(x1, M1)); i++) for (let k = Math.floor(Math.max(z0, M0)); k <= Math.floor(Math.min(z1, M1)); k++) { const c = i * 100003 + k; let l = cells.get(c); if (!l) cells.set(c, l = []); l.push(id); }
        }
      }
    };
    mapTop.traverse((o) => {
      if (!o.isMesh || !o.geometry?.getAttribute('position')) return;
      for (let q = o; q; q = q.parent) if (!q.visible) return;
      if (o.isInstancedMesh) { const im = new o.matrixWorld.constructor(); for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, im); im.premultiply(o.matrixWorld); add(o, im); } } else add(o, o.matrixWorld);
    });
    /** 0: không gặp gì; 1: chỉ gặp mặt quay lưng; 2: thấy. */
    const see = (o, d, len) => {
      const ids = new Set(), n = Math.ceil(len / 0.4) + 1;
      for (let i = 0; i <= n; i++) for (const id of cells.get(Math.floor(o.x + d.x * len * i / n) * 100003 + Math.floor(o.z + d.z * len * i / n)) ?? []) ids.add(id);
      let best = 0;
      for (const id of ids) {
        const i = id * 9, e1x = T[i + 3] - T[i], e1y = T[i + 4] - T[i + 1], e1z = T[i + 5] - T[i + 2], e2x = T[i + 6] - T[i], e2y = T[i + 7] - T[i + 1], e2z = T[i + 8] - T[i + 2];
        const px = d.y * e2z - d.z * e2y, py = d.z * e2x - d.x * e2z, pz = d.x * e2y - d.y * e2x, det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-12) continue;
        const inv = 1 / det, sx = o.x - T[i], sy = o.y - T[i + 1], sz = o.z - T[i + 2], u = (sx * px + sy * py + sz * pz) * inv;
        if (u < 0 || u > 1) continue;
        const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = (d.x * qx + d.y * qy + d.z * qz) * inv;
        if (v < 0 || u + v > 1) continue;
        const t = (e2x * qx + e2y * qy + e2z * qz) * inv;
        if (t < 0 || t > len) continue;
        if (side[id] === 0 || det * side[id] > 0) return 2;
        best = 1;
      }
      return best;
    };
    const boxes = g.boxes.filter((b) => !b.shotOnly), solid = boxes.filter((b) => b.kind !== 'boundary');
    const G = 2, grid = new Map(), key = (x, z) => Math.floor(x / G) * 10007 + Math.floor(z / G);
    for (const b of boxes) for (let i = Math.floor((b.minX - 0.5) / G); i <= Math.floor((b.maxX + 0.5) / G); i++) for (let k = Math.floor((b.minZ - 0.5) / G); k <= Math.floor((b.maxZ + 0.5) / G); k++) { const c = i * 10007 + k; let l = grid.get(c); if (!l) grid.set(c, l = []); l.push(b); }
    const inBox = (x, y, z) => (grid.get(key(x, z)) ?? []).some((b) => col.insideSolid(b, x, y, z));
    // ── Loang từ chỗ hồi sinh: đi, bước bậc, nhảy tối đa 1,23 m (JUMP_V² / 2g) (cả ngồi khi nhảy), rơi xuống ──
    const C = 0.4, near = (x, z) => grid.get(key(x, z)) ?? [], feet = new Map(), ck = (i, k) => i * 100003 + k, queue = [];
    const visit = (i, k, y) => { const c = ck(i, k); let l = feet.get(c); if (!l) feet.set(c, l = []); if (l.some((v) => Math.abs(v - y) < 0.05)) return; l.push(y); queue.push([i, k, y]); };
    for (const q of [...g.chars.map((c) => c.pos), ...Object.values(g.map.spawns ?? {}).flat().map((q) => ({ y: 0, ...q, y: Math.max(q.y ?? 0, col.floorAt(q.x, q.z)) }))]) { visit(Math.round(q.x / C), Math.round(q.z / C), q.y); }
    while (queue.length) {
      const [i, k, y] = queue.pop();
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const x = (i + a) * C, z = (k + b) * C, nb = near(x, z), hs = [col.floorAt(x, z), ...nb.filter((q) => x > q.minX - 0.2 && x < q.maxX + 0.2 && z > q.minZ - 0.2 && z < q.maxZ + 0.2).map((q) => col.topIn(q, x, z, 0.3))];
        let drop = -99;
        for (const h of hs.sort((m, n) => m - n)) {
          if (h > y + 1.23 || h < -20 || col.blockedAt(nb, x, h + 0.03, z, 0.3, 1.2)) continue;
          if (h >= y - 0.5) { if (!col.blockedAt(nb, x, Math.max(h, y) + 0.05, z, 0.3, 1.2)) visit(i + a, k + b, h); } else drop = h;
        }
        if (drop > -50 && !col.blockedAt(nb, x, y + 0.05, z, 0.3, 1.2)) visit(i + a, k + b, drop);
      }
    }
    /** Có chỗ người tới được sát (x, z) mà thân người trùm độ cao y. */
    const touch = (x, y, z, lo, hi) => { const i = Math.round(x / C), k = Math.round(z / C); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) for (const f of feet.get(ck(i + a, k + b)) ?? []) if (y - f >= lo && y - f <= hi) return true; return false; };
    /** Chân đứng được gần (x, z) sao cho thân (cao 1,8 m) hoặc cú nhảy 1,2 m chạm tới độ cao y. */
    const reach = (x, y, z) => {
      const f = col.supportBelow(boxes, x, y + 0.05, z, 0.25, 0), ground = Math.max(Number.isFinite(f) ? f : -99, col.floorAt(x, z));
      return ground > -50 && y - ground <= 1.9 + 1.2 && !inBox(x, ground + 1, z) && !inBox(x, ground + 0.45, z);
    };
    const J = 0.1, IN = 0.35, OUT = 0.45, list = [];
    const jitter = (o, d, len) => { let w = 0; for (const [a, b] of [[0, 0], [J, 0], [-J, 0], [0, J], [0, -J]]) { const p = d.y ? { x: o.x + a, y: o.y, z: o.z + b } : { x: o.x + (d.z ? a : 0), y: o.y + b, z: o.z + (d.x ? a : 0) }; w = Math.max(w, see(p, d, len)); if (w === 2) break; } return w; };
    const cx = (b) => [(b.minX + b.maxX) / 2, (b.minZ + b.maxZ) / 2];
    for (const b of boxes) {
      const [mx, mz] = cx(b), c = { n: 0, miss: 0, back: 0, pts: [] };
      if (mx < g.map.origin || mx > g.map.origin + g.map.size || mz < g.map.origin || mz > g.map.origin + g.map.size) { if (b.kind !== 'boundary') continue; }
      const sweep = (lo, hi, st) => { const n = Math.max(1, Math.min(60, Math.ceil((hi - lo) / st))); return Array.from({ length: n }, (_, i) => lo + ((i + 0.5) * (hi - lo)) / n); };
      const test = (o, d, len, p) => { c.n++; const w = jitter(o, d, len); if (w === 2) return; if (w === 1) c.back++; c.miss++; if (c.pts.length < 4) c.pts.push([...p.map((v) => +v.toFixed(2)), w === 1 ? 'mặt lưng' : 'trống']); };
      const topAt = (x, z) => (b.ramp ? col.rampY(b, x, z) : b.maxY);
      for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const plane = nx ? (nx > 0 ? b.maxX : b.minX) : nz > 0 ? b.maxZ : b.minZ;
        for (const s of sweep(nx ? b.minZ : b.minX, nx ? b.maxZ : b.maxX, 0.4)) for (const y of sweep(b.minY, Math.min(b.maxY, b.minY + 8), 0.3)) {
          const x = nx ? plane : s, z = nx ? s : plane;
          if (y > topAt(x - nx * 0.02, z - nz * 0.02) - 0.03) continue;
          const o = { x: x + nx * OUT, y, z: z + nz * OUT };
          if (inBox(x + nx * 0.03, y, z + nz * 0.03) || inBox(o.x, y, o.z) || inBox(x + nx * 0.25, y, z + nz * 0.25) || !reach(o.x, y, o.z) || !touch(o.x, y, o.z, 0.45, 1.8)) continue;
          test(o, { x: -nx, y: 0, z: -nz }, OUT + Math.min(IN, 0.05 + (nx ? b.maxX - b.minX : b.maxZ - b.minZ)), [x, y, z]);
        }
      }
      // Mặt trên: đứng lên được
      for (const x of sweep(b.minX, b.maxX, 0.5)) for (const z of sweep(b.minZ, b.maxZ, 0.5)) {
        const y = topAt(x, z);
        if (y > 5.5 || inBox(x, y + 0.05, z) || inBox(x, y + 0.5, z) || inBox(x, y + 1.1, z) || !touch(x, y, z, -0.1, 0.1)) continue;
        test({ x, y: y + 0.5, z }, { x: 0, y: -1, z: 0 }, 0.5 + IN, [x, y, z]);
      }
      if (c.n && (c.miss || b.kind === 'boundary')) list.push({ kind: b.kind, noShot: !!b.noShot, crawl: !!b.crawl, box: [b.minX, b.minY, b.minZ, b.maxX, b.maxY, b.maxZ].map((v) => +v.toFixed(2)), n: c.n, miss: c.miss, back: c.back, pts: c.pts });
    }
    return { feet: feet.size, boxes: boxes.length, solid: solid.length, tris: side.length, list };
  });
  const inner = r.list.filter((x) => x.kind !== 'boundary'), hard = inner.filter((x) => x.miss >= 3 && x.miss / x.n >= 0.15).sort((a, b) => b.miss - a.miss), lim = r.list.filter((x) => x.kind === 'boundary' && x.miss);
  bad += hard.length;
  writeFileSync(`production/qa/invisible-solids-${map}.json`, JSON.stringify({ map, ...r, list: [...hard, ...inner.filter((x) => !hard.includes(x)), ...lim] }, null, 1));
  console.log(`\n${map}: ${r.solid} hộp, ${r.tris} tam giác, ${r.feet} ô tới được → ${hard.length} hộp tàng hình đáng kể, ${inner.length - hard.length} hộp lệch vặt, ${lim.length} hộp biên`);
  for (const x of hard.slice(0, 25)) console.log(`  ${x.kind}${x.noShot ? ' (chỉ chặn người)' : ''} [${x.box}] thiếu ${x.miss}/${x.n} (mặt lưng ${x.back}) ví dụ ${JSON.stringify(x.pts[0])}`);
  await page.close();
}
await browser.close(); await server.close();
console.log(`\nTổng ${bad} hộp`);
