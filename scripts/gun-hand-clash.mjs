/**
 * Đo tay lún vào súng ở góc nhìn thứ nhất: mỗi khung hình (đồng hồ giả, đúng 1/60 giây mỗi bước nên không phụ thuộc máy nhanh chậm)
 * lấy điểm trên mặt bàn tay và ống tay, xét điểm nào nằm TRONG khối súng (thân, nòng, băng đạn, khóa nòng) và sâu bao nhiêu mm.
 * In theo pha: cầm yên, bắn, xem súng, rút, nạp. Tay = bàn tay + ngón, ống = cổ tay + tay áo.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-hand-clash.mjs <attack|defend> [--chi-tiet] [--nap: chỉ đo lúc nạp] [--xem hoặc --xem=k,k/vào/xong,…: chỉ đo lúc xem súng, thử từng mức LOOK_FORE] [--ong: chỉ đo lúc tháo rồi lắp ống giảm thanh; thêm --quet=x,x/y,y/z,z để thử nhiều độ vòng tay MUFFLE_GUN.bow] <mã súng…>   (máy chủ: scripts/shot-server.mjs)
 */
import { chromium } from 'playwright';
const args = process.argv.slice(2), detail = args.includes('--chi-tiet'), reloadOnly = args.includes('--nap'), tubeOnly = args.includes('--ong'), sweep = args.find((a) => a.startsWith('--quet='))?.slice(7), [side, ...guns] = args.filter((a) => !a.startsWith('--')), base = process.env.SHOT_URL ?? 'http://localhost:5199/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 180000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
await page.evaluate(async (side) => {
  const g = window.__game; g.startPractice('hue', 0, side); window.__newWeapon = (await import('/src/game/character.ts')).newWeapon;
  await new Promise((r) => setTimeout(r, 800));
  // Đồng hồ giả: vòng lặp game chỉ chạy khi gọi step()
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  window.__step = () => { now += 1000 / 60; g.frame(now); };
  const V3 = g.camera.position.constructor, M4 = g.camera.matrixWorld.constructor, CELL = 0.004;
  const AX = [[1, 2], [2, 0], [0, 1]];
  /** Khối súng: ba lưới 2D (nhìn dọc x, y, z) chứa tam giác, để đếm số lớp mặt bao quanh một điểm. */
  class Solid {
    constructor(node, root) { this.node = node; this.tri = []; this.grid = [new Map(), new Map(), new Map()]; node.updateWorldMatrix(true, true); const inv = new M4().copy(node.matrixWorld).invert(), m = new M4(), v = new V3();
      const add = (o) => { const p = o.geometry?.attributes.position; if (o.isMesh && p && o.visible) { m.multiplyMatrices(inv, o.matrixWorld); const ix = o.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { const t = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m); t.push(v.x, v.y, v.z); } this.add(t); } } for (const c of o.children) if (!root.moving.has(c)) add(c); }; add(node); }
    add(t) { const id = this.tri.push(t) - 1; for (let a = 0; a < 3; a++) { const [u, w] = AX[a], c = (k, f) => Math.floor(f(t[k], t[3 + k], t[6 + k]) / CELL); for (let i = c(u, Math.min); i <= c(u, Math.max); i++) for (let j = c(w, Math.min); j <= c(w, Math.max); j++) { const key = i * 100003 + j; let l = this.grid[a].get(key); if (!l) this.grid[a].set(key, (l = [])); l.push(id); } } }
    /** Độ sâu (m) của điểm p (hệ của node) trong khối; 0 = ở ngoài. */
    depth(p) { let best = Infinity, inside = 0;
      for (let a = 0; a < 3; a++) { const [u, w] = AX[a], l = this.grid[a].get(Math.floor(p[u] / CELL) * 100003 + Math.floor(p[w] / CELL)); if (!l) return 0; const hit = [];
        for (const id of l) { const t = this.tri[id], x0 = t[u] - p[u], y0 = t[w] - p[w], x1 = t[3 + u] - p[u], y1 = t[3 + w] - p[w], x2 = t[6 + u] - p[u], y2 = t[6 + w] - p[w], c0 = x1 * y2 - x2 * y1, c1 = x2 * y0 - x0 * y2, c2 = x0 * y1 - x1 * y0, s = c0 + c1 + c2; if (Math.abs(s) < 1e-12) continue; if ((c0 >= 0 && c1 >= 0 && c2 >= 0) || (c0 <= 0 && c1 <= 0 && c2 <= 0)) hit.push([(t[a] * c0 + t[3 + a] * c1 + t[6 + a] * c2) / s - p[a], Math.sign(s)]); }
        let wp = 0, wn = 0; for (const [d, s] of hit) { if (d > 0) wp += s; else wn -= s; } if (wp <= 0 || wn <= 0) continue; inside++;
        for (const dir of [1, -1]) { let n = dir > 0 ? wp : wn; for (const [d, s] of hit.filter((h) => h[0] * dir > 0).sort((x, y) => Math.abs(x[0]) - Math.abs(y[0]))) { n -= s * dir; if (n <= 0) { best = Math.min(best, Math.abs(d)); break; } } } }
      return inside >= 2 && best < 1 ? best : 0; }
  }
  /** Chỉ đo lúc xem súng (từng khung 1/60 giây); k: mức LOOK_FORE thử (null = giữ nguyên). */
  window.__look = async (id, k) => {
    const { LOOK_FORE } = await import('/src/game/fpHandRig.ts'); if (k !== null) { const [v, a, b, ...e] = k.split('/').map(Number); LOOK_FORE[id].elbow = e.length ? e : [0, 0, 0]; LOOK_FORE[id].k = v; if (b) LOOK_FORE[id].on = [a, b]; } window.__lookOnly = true; const rows = (await window.__clash(id)).xem, o = {};
    for (const [p, r] of rows) for (const [n, e] of Object.entries(r)) if (e.d > 0.5) { const x = (o[n] ??= { d: 0, k: 0 }); x.k++; if (e.d > x.d) { x.d = e.d; x.p = p; x.n = e.n; x.at = e.at; } if (/^ống/.test(n)) (o.ds ??= []).push(`${p.toFixed(2)}:${e.d.toFixed(0)}`); }
    const ds = o.ds; delete o.ds; return Object.entries(o).sort().map(([n, x]) => `${n} sâu ${x.d.toFixed(1)}mm (${x.n} điểm quá 3mm) @${x.p.toFixed(2)}s, ${x.k} khung, ${x.at}`).join(' · ') + (ds ? `\n     ống tay (giây:mm) ${ds.join(' ')}` : '') || 'sạch hẳn';
  };
  const MOVE = /^(Magazine|Bolt|Pump|Barrels|Shell|Suppressor)/;
  window.__clash = async (id) => {
    const me = g.player, w = window.__newWeapon(id), step = window.__step; me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
    const rows = { 'rút': [], 'cầm': [], 'bắn': [], 'xem': [], 'nạp': [] }; let solids = null, arm = null, hands = null;
    const build = () => { const v = g.viewmodel.guns.get(id).glb, roots = [v.gun, v.gunL].filter(Boolean); solids = []; for (const root of roots) { const moving = new Set(root.children.filter((c) => MOVE.test(c.name))); root.traverse((o) => { if (MOVE.test(o.name)) moving.add(o); }); solids.push(new Solid(root, { moving })); for (const m of moving) solids.push(new Solid(m, { moving: new Set([...moving].filter((x) => x !== m)) })); } solids = solids.filter((s) => s.tri.length);
      arm = []; hands = v.hands; g.viewmodel.guns.get(id).g.traverse((o) => { if (!o.isSkinnedMesh || !/^fp_arms/.test(o.name) || !o.visible) return; const p = o.geometry.attributes.position, sk = o.geometry.attributes.skinIndex, sw = o.geometry.attributes.skinWeight, ix = o.geometry.index, n = ix ? ix.count : p.count, hand = /hand/.test(o.name);
        for (let i = 0; i < n; i += 3) { const t = [0, 1, 2].map((k) => ix ? ix.getX(i + k) : i + k); let bi = 0; for (let k = 1; k < 4; k++) if (sw.getComponent(t[0], k) > sw.getComponent(t[0], bi)) bi = k; const bone = o.skeleton.bones[sk.getComponent(t[0], bi)].name, sd = hand ? o.name.slice(-1) : /_L$/.test(bone) ? 'L' : 'R'; if (!hand && /Hand|Upper/.test(bone) && /Upper/.test(bone)) continue; arm.push([o, t, (hand ? 'tay' : 'ống') + sd]); } }); };
    const N_HAND = [[1 / 3, 1 / 3], [0.15, 0.15], [0.7, 0.15], [0.15, 0.7]], N_ARM = []; for (let i = 0; i < 7; i++) for (let j = 0; j < 7 - i; j++) N_ARM.push([(i + 0.33) / 7.2, (j + 0.33) / 7.2]);
    const a = new V3(), b = new V3(), c = new V3(), q = new V3(), im = new M4();
    const measure = (phase, prog) => { const vg = g.viewmodel.guns.get(id).g; vg.updateWorldMatrix(true, true); const inv = solids.map((s) => new M4().copy(s.node.matrixWorld).invert()), r = {}; const sm = new Set(arm.map((x) => x[0])); for (const m of sm) m.skeleton.update();
      for (const [o, t, lab] of arm) { o.getVertexPosition(t[0], a).applyMatrix4(o.matrixWorld); o.getVertexPosition(t[1], b).applyMatrix4(o.matrixWorld); o.getVertexPosition(t[2], c).applyMatrix4(o.matrixWorld);
        for (const [x, y] of lab[0] === 't' ? N_HAND : N_ARM) { for (let s = 0; s < solids.length; s++) { if (!solids[s].node.visible) continue; q.set(a.x * (1 - x - y) + b.x * x + c.x * y, a.y * (1 - x - y) + b.y * x + c.y * y, a.z * (1 - x - y) + b.z * x + c.z * y).applyMatrix4(inv[s]); const d = solids[s].depth([q.x, q.y, q.z]) * 1000; if (d > 0) { const e = (r[lab] ??= { d: 0, n: 0, at: '' }); if (d > 3) e.n++; if (d > e.d) { e.d = d; e.at = `${solids[s].node.name.replace(/Weapon_.*_L$/, 'thân súng trái').replace(/Weapon_.*/, 'thân')}(${q.x.toFixed(3)},${q.y.toFixed(3)},${q.z.toFixed(3)})`; } } } } }
      rows[phase].push([prog, r]); };
    if (window.__lookOnly) { for (let i = 0; i < w.def.drawTime * 60 + 46; i++) step(); build(); g.viewmodel.inspect(); for (let i = 0; i < 160; i++) { step(); measure("xem", i / 60); } for (let i = 0; i < 30; i++) step(); return rows; }
    if (window.__tubeOnly) {
      for (let i = 0; i < w.def.drawTime * 60 + 46; i++) step();
      const out = { 'tháo': [], 'lắp': [] }; Object.assign(rows, out);
      if (window.__sweep) {   // --quet: thử nhiều độ vòng tay (MUFFLE_GUN.bow), in tổng điểm lún của từng bộ
        const { MUFFLE_GUN } = await import('/src/game/muffleSwap.ts'), G = MUFFLE_GUN[id], res = [], hold = (u) => { const m = me.muffle; m.start = g.time - u * 2; m.end = m.start + 2; me.drawEnd = m.end; step(); };
        me.startMuffle(g.time); step(); build();
        for (const bow of window.__sweep) { G.bow = bow; const p = []; rows['tháo'] = p; for (const u of [0.01, 0.02, 0.03, 0.04, 0.05, 0.06, 0.07, 0.08, 0.095, 0.11, 0.125, 0.14, 0.155, 0.17, 0.895, 0.915, 0.93, 0.945, 0.955, 0.965, 0.975, 0.985]) { hold(u); measure('tháo', u); } res.push([bow, p.reduce((s, [, r]) => s + (r['tayL']?.n ?? 0) + (r['ốngL']?.n ?? 0), 0), p.filter(([, r]) => (r['tayL']?.n ?? 0) > 1).map(([u, r]) => `${u}:${r['tayL'].n}/${r['tayL'].d.toFixed(0)}`).join(' ')]); }
        return res;
      }
      for (const ph of ['tháo', 'lắp']) { me.startMuffle(g.time); const m = me.muffle; step(); build(); while (me.muffle) { measure(ph, (g.time - m.start) / (m.end - m.start)); step(); } for (let i = 0; i < 40; i++) step(); }
      return out;
    }
    for (let i = 0; i < 3; i++) step(); build();
    const T = w.def.drawTime; if (window.__reloadOnly) for (let i = 0; i < T * 60 + 46; i++) step(); else { for (let i = 0; i < T * 60 + 6; i++) { step(); if (i % 3 === 0) measure('rút', i / (T * 60)); }
    for (let i = 0; i < 40; i++) step(); measure('cầm', 0); for (let i = 0; i < 20; i++) step(); measure('cầm', 1);
    g.viewmodel.onShot(); me.nextFire = g.time + 60 / w.def.rpm; for (let i = 0; i < Math.min(90, 3600 / w.def.rpm + 12); i++) { step(); if (i % 3 === 0) measure('bắn', i / 60); } for (let i = 0; i < 40; i++) step();
    g.viewmodel.inspect(); for (let i = 0; i < 200; i++) { step(); if (i % 6 === 0) measure('xem', i / 60); } for (let i = 0; i < 90; i++) step(); }
    me.weapon.mag = 1; me.startReload(g.time); const every = Math.max(1, Math.round(w.def.reloadTime * 60 / 60)); let k = 0; while (me.isReloading(g.time) && k < 600) { step(); if (k++ % every === 0 && me.isReloading(g.time)) measure('nạp', 1 - (me.reloadEnd - g.time) / w.def.reloadTime); } for (let i = 0; i < 12; i++) { step(); if (i % 3 === 0) measure('nạp', 1 + i / 100); }
    return rows;
  };
}, side);
if (tubeOnly) await page.evaluate(() => { window.__tubeOnly = true; });
if (sweep) await page.evaluate((s) => { const [x, y, z] = s.split('/').map((l) => l.split(',').map(Number)); window.__sweep = x.flatMap((a) => y.flatMap((b) => z.map((c) => [a, b, c]))); }, sweep);
const lookArg = args.find((a) => a.startsWith('--xem'))?.slice(6);
if (lookArg !== undefined) {
  for (const id of guns) for (const k of lookArg ? lookArg.split(',') : [null]) console.log(id, 'mức', k ?? 'đang dùng', await page.evaluate(([id, k]) => window.__look(id, k), [id, k]));
  await browser.close(); process.exit(0);
}
if (reloadOnly) await page.evaluate(() => { window.__reloadOnly = true; });
for (const id of guns) {
  const rows = await page.evaluate((id) => window.__clash(id), id), out = [];
  if (sweep) { rows.sort((a, b) => a[1] - b[1]); console.log(id); for (const r of rows.slice(0, 6)) console.log('  ', JSON.stringify(r[0]), r[1], 'điểm', r[2]); continue; }
  for (const [ph, list] of Object.entries(rows)) { const w = {}; for (const [p, r] of list) for (const [k, e] of Object.entries(r)) if (e.n > 0 && (!w[k] || e.n > w[k].n)) w[k] = { ...e, p }; const s = Object.entries(w).sort().map(([k, e]) => `${k} sâu ${e.d.toFixed(0)}mm ${e.n} điểm @${e.p.toFixed(2)}${detail ? ' ' + e.at : ''}`).join(' · '); out.push(`  ${ph}: ${s || 'sạch'}`);
    if (detail && (ph === 'nạp' || ph === 'bắn' || ph === 'xem' || ph === 'tháo' || ph === 'lắp')) out.push(...list.filter(([, r]) => Object.values(r).some((e) => e.n > 2)).map(([p, r]) => `     ${p.toFixed(2)} ${Object.entries(r).filter(([, e]) => e.n > 2).map(([k, e]) => `${k}:${e.d.toFixed(0)}mm/${e.n} ${e.at}`).join('  ')}`)); }
  console.log(id + '\n' + out.join('\n'));
}
await browser.close();
