// Bắn và chém dao vào thân cây, tán lá bằng đúng luật của game rồi soi vết: thân phải có vết, lá không được có (người dùng 2026-12-30).
// Chạy: SHOT_URL=http://localhost:5231/ node scripts/tree-mark-shots.mjs [ảnh ra] → exit 1 nếu có chỗ sai.
import { mkdirSync, writeFileSync } from 'node:fs'; import { dirname } from 'node:path'; import { chromium } from 'playwright';
const url = (process.env.SHOT_URL ?? 'http://localhost:5231/') + 'play/', out = process.argv[2] ?? 'production/qa/evidence/cay-trong-map/vet_dan_vet_dao.jpg';
// [tên, súng hay dao, chỗ đứng x y z, ngắm tới x y z, mong đợi: 'than' có vết trên vỏ cây | 'la' không vết trên lá]
const CASES = {
  hue: [['Cung Đình: bắn thân phượng', 'sung', [6.6, 0.2, -6.2], [9.45, 1.7, -9.02], 'than'], ['Cung Đình: bắn tán phượng', 'sung', [6.6, 0.2, -6.2], [8.4, 6, -9.6], 'la'], ['Cung Đình: chém thân phượng', 'dao', [8.75, 0.2, -8.3], [9.45, 1.5, -9.02], 'than']],
  ha_noi: [['Ngõ Nhỏ: bắn thân liễu', 'sung', [46.6, 0.2, 8.6], [50.28, 1.7, 11.78], 'than'], ['Ngõ Nhỏ: bắn mành liễu', 'sung', [46.6, 0.2, 8.6], [49.4, 3.6, 11.2], 'la'], ['Ngõ Nhỏ: bắn thân đa', 'sung', [-7, 0.2, 5], [-2.3, 2.9, 1.2], 'than']],
  sai_gon: [['Thành Phố: bắn thân dầu', 'sung', [5.4, 0.2, -39.2], [2, 1.7, -42], 'than'], ['Thành Phố: chém cây chậu', 'dao', [20.45, 0.2, 20.7], [20.45, 0.95, 19.4], 'la'], ['Thành Phố: chém thân dầu', 'dao', [2.8, 0.2, -41.2], [2, 1.5, -42], 'than']],
  da_nang: [['Phố Biển: bắn thân dừa', 'sung', [7.6, 4.2, -60.6], [10.02, 6, -63.98], 'than'], ['Phố Biển: bắn tàu dừa', 'sung', [7.6, 4.2, -60.6], [9.4, 11.3, -62.6], 'la'], ['Phố Biển: bắn dừa ngoài bãi', 'sung', [-6, 4.2, -64], [-12.46, 6, -80.45], 'than'], ['Phố Biển: chém thân dừa', 'dao', [9.35, 4.2, -63.1], [10.02, 5.4, -63.98], 'than']],
};
const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }), all = [], one = process.env.MAP?.split(',');
const run = async (map) => {
  const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.on('pageerror', (e) => console.log(map, 'LỖI TRANG', e.message));
  await p.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), map);
  await p.goto(url, { waitUntil: 'load', timeout: 180000 }); await p.waitForFunction((m) => window.__game?.map.id === m, map, { timeout: 180000 });
  await p.evaluate(() => { document.querySelector('#play')?.click(); if (!window.__game.running) window.__game.startMatch(); }); await p.waitForFunction(() => window.__game.running && window.__game.effects.surfaces?.ready, null, { timeout: 90000 });
  const res = await p.evaluate(async (cases) => {
    const g = window.__game, me = g.player, E = g.effects, V = g.camera.position.constructor, out = []; window.requestAnimationFrame = () => 0; g.mouseLook = () => {}; g.adaptResolution = () => {}; g.paused = false;
    const marks = []; const kindAt = (p, n) => E.surfaces.what(p, n) ?? 'không rõ';
    for (const f of ['hole', 'scar']) { const old = E[f].bind(E); E[f] = (q, n, ...r) => { marks.push([f, kindAt(q, n), q.toArray().map((v) => +v.toFixed(2))]); return old(q, n, ...r); }; }
    let leafHits = 0; const lv = E.leaves.bind(E); E.leaves = (...a) => { leafHits++; return lv(...a); };
    for (const [name, how, at, to, want] of cases) {
      g.match.phase = 'live'; g.match.timeLeft = 90; for (const c of g.chars) if (c !== me) { c.pos.set(0, -80, 0); c.prevPos.copy(c.pos); }
      
      me.pos.set(...at); me.prevPos.copy(me.pos); me.vel.set(0, 0, 0); marks.length = leafHits = 0;
      const aim = (dx, dy) => { const e = new V(); me.eye(e); const x = to[0] + dx - e.x, y = to[1] + dy - e.y, z = to[2] - e.z; me.yaw = Math.atan2(-x, -z); me.pitch = Math.atan2(y, Math.hypot(x, z)); };
      const step = (n) => { for (let i = 0; i < n; i++) { g.match.phase = 'live'; for (const c of g.chars) if (c !== me) c.vel.set(0, 0, 0); g.render(g.advance(1 / 60), 1 / 60); } };
      step(10);
      const slot = how === 'dao' ? 'melee' : 'secondary'; let err = null;
      for (let i = 0; i < (how === 'dao' ? 2 : 6); i++) {
        try { const idx = Object.entries(me.slots ?? {}).find(([, w]) => w && (how === 'dao' ? w.def.kind === 'knife' : w.def.slot === slot)); if (idx) me.current = idx[0]; } catch (e) { err = e.message; }
        me.nextFire = me.drawEnd = 0; me.semiReady = true; me.recoil && (me.recoil.x = me.recoil.y = 0); me.weapon.mag = Math.max(me.weapon.mag, 5); if (how === 'sung') aim((i % 3 - 1) * 0.09, (i >> 1) * 0.16 - 0.16); else aim(0, i * 0.25);
        const w = me.weapon.def.id; if ((how === 'dao') !== (me.weapon.def.kind === 'knife')) err = 'đang cầm ' + w; g.tryFire(me, true); step(how === 'dao' ? 40 : 14);
      }
      step(20); const e = new V(); me.eye(e); const c = g.camera.clone(); c.position.copy(e); c.lookAt(new V(...to)); c.fov = how === 'dao' ? 60 : want === 'la' ? 50 : 24; c.aspect = 16 / 9; c.updateProjectionMatrix(); c.updateMatrixWorld();
      const vis = g.viewmodel.root.visible, hid = []; g.scene.traverse((o) => { if (/^char/i.test(o.name) && o.visible) { hid.push(o); o.visible = false; } }); g.viewmodel.root.visible = false; for (let i = 0; i < 2; i++) g.renderer.render(g.scene, c); const img = g.renderer.domElement.toDataURL('image/jpeg', 0.9); g.viewmodel.root.visible = vis; for (const o of hid) o.visible = true;
      out.push({ name, want, how, err, stood: me.pos.toArray().map((v) => +v.toFixed(2)), leafHits, marks: marks.slice(), img });
    }
    return out;
  }, CASES[map]);
  await p.close(); all.push(...res);
};
const names = Object.keys(CASES).filter((m) => !one || one.includes(m)); for (let i = 0; i < names.length; i += 2) await Promise.all(names.slice(i, i + 2).map(run));
let bad = 0;
for (const r of all) { const onBark = r.marks.filter((m) => m[1] === 'bark' || (/ngoài bãi/.test(r.name) && m[2][2] < -79)).length, onLeaf = r.marks.filter((m) => m[1] === 'leaf').length, ok = !r.err && onLeaf === 0 && (r.want === 'la' ? r.how === 'sung' || r.leafHits > 0 : onBark > 0); if (!ok) bad++; console.log(ok ? 'ĐÚNG' : 'SAI ', r.name, '| vết trên vỏ', onBark, '| trên lá', onLeaf, '| chỗ khác', r.marks.length - onBark - onLeaf, '| lá bay', r.leafHits, r.err ?? '', ok ? '' : JSON.stringify([r.stood, r.marks.slice(0, 4)])); }
const p = await b.newPage(), order = Object.values(CASES).flat(1).map((c) => c[0]); all.sort((x, y) => order.indexOf(x.name) - order.indexOf(y.name));
const jpg = await p.evaluate(async (l) => { const W = 640, H = 360, C = 3, c = document.createElement('canvas'); c.width = W * C; c.height = H * Math.ceil(l.length / C); const g = c.getContext('2d'); for (const [i, s] of l.entries()) { const im = new Image(); im.src = s.img; await im.decode(); const x = (i % C) * W, y = Math.floor(i / C) * H; g.drawImage(im, x, y, W, H); g.font = '17px Arial'; g.fillStyle = '#000b'; g.fillRect(x, y, 300, 24); g.fillStyle = '#fff'; g.fillText(s.name, x + 6, y + 18); } return c.toDataURL('image/jpeg', 0.88); }, all);
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, Buffer.from(jpg.split(',')[1], 'base64')); await b.close(); process.exit(bad ? 1 : 0);
