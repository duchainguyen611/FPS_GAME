// Soi trong TRẬN THẬT: đặt / gỡ bom nhìn từ ngoài cạnh góc nhìn thứ nhất cùng mốc, và xác nằm trên cầu thang, dốc thật của map.
//   [SHOT_URL=http://localhost:5231/] node scripts/bomb-corpse-game.mjs [map=da_nang] [bom|xac|het] [thư mục ra]
// CHI=0: chỉ làm lại xác số 0, thêm một ảnh chụp gần. Ảnh ghép: production/qa/evidence/dat-go-bom-xac/. Số đo (cm) in ra màn hình.
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const map = process.argv[2] ?? 'da_nang', what = process.argv[3] ?? 'het', OUT = process.argv[4] ?? 'production/qa/evidence/dat-go-bom-xac';
mkdirSync(OUT, { recursive: true });
let server = null, url = process.env.SHOT_URL;
if (!url) { const { createServer } = await import('vite'); server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); url = server.resolvedUrls.local[0]; }
if (!url.endsWith('/')) url += '/';
let browser;
for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* kênh khác */ } }
const errs = [];
try {
  const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', quality: 'high', map, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 })), map);
  await page.goto(url + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.waitForSelector('#play', { state: 'visible', timeout: 180000 });
  await page.evaluate(() => { document.querySelector('#play')?.click(); if (!window.__game.running) window.__game.startMatch(); });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 90000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps, .hud { display: none !important; }' });
  await page.waitForTimeout(1500);
  await page.evaluate(async () => {
    const g = window.__game, T = window.__t = { pin: null, cam: null };
    g.updateActions = () => {}; g.bots.length = 0; T.C = await import('/src/game/character.ts'); T.G = await import('/src/game/bodyGround.ts'); T.K = await import('/src/world/collision.ts'); T.P = await import('/src/game/fpBombHands.ts');
    g.match.phase = 'live';
    const far = () => g.chars.forEach((c, i) => { if (c !== g.player && !c.keep) { c.pos.set(g.player.pos.x + 60, -30 - i, 0); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); } });
    const loop = () => {
      try {
        g.match.timeLeft = 90; g.match.phase = 'live'; for (const c of g.chars) c.spawnProtectedUntil = 0; far(); T.pin?.(g);
        if (T.cam) { const p = g.player; p.alive = true; p.health = 100; p.action = null; p.pos.copy(T.home); p.prevPos.copy(p.pos); p.vel.set(0, 0, 0); p.current = 'knife'; }
        g.vmScene.visible = !T.cam;
      } catch (e) { console.error(String(e)); }
      requestAnimationFrame(loop);
    };
    loop();
    T.home = g.player.pos.clone();
    // Máy quay tự do: đặt lại máy quay ngay sau khi game đặt xong (trước lúc vẽ), người chơi đứng yên ở chỗ xuất phát
    const vm = g.viewmodel, old = vm.update.bind(vm);
    vm.update = (...a) => { old(...a); if (T.cam) { const [x, y, z, tx, ty, tz] = T.cam; g.camera.position.set(x, y, z); g.camera.rotation.set(Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), Math.atan2(-(tx - x), -(tz - z)), 0, 'YXZ'); g.camera.updateMatrixWorld(); } };
    /** Chỗ máy quay cách `d` m nhìn thấy rõ điểm (x, y, z). */
    T.see = (x, y, z, d, up, from = 0) => { let best = null; for (let k = 0; k < 16; k++) { const a = from + k * Math.PI / 8, c = { x: x + Math.sin(a) * d, y: y + up, z: z + Math.cos(a) * d }; if (T.K.blockedAt(g.boxes, c.x, c.y - 0.2, c.z, 0.2, 0.4)) continue; const open = [[0, 0.3, 0], [0.6, 0.3, 0], [-0.6, 0.3, 0], [0, 0.3, 0.6], [0, 0.3, -0.6]].filter(([i, j, l]) => T.K.lineOfSight(g.boxes, c, { x: x + i, y: y + j, z: z + l })).length; if (!best || open > best.open) best = { ...c, open }; if (open === 5) break; } return best; };
  });
  const snap = async (ms = 350) => { await page.waitForTimeout(ms); return 'data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 88 })).toString('base64'); };
  const sheet = async (name, rows, w = 480, h = 300) => {
    const d = await page.evaluate(async ([rows, w, h]) => {
      const cv = document.createElement('canvas'); cv.width = w * Math.max(...rows.map((r) => r.length)); cv.height = h * rows.length; const g = cv.getContext('2d');
      for (const [j, r] of rows.entries()) for (const [i, [src, label]] of r.entries()) { const im = new Image(); im.src = src; await im.decode(); g.drawImage(im, i * w, j * h, w, h); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(i * w, j * h, w, 20); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(label, i * w + 6, j * h + 15); }
      return cv.toDataURL('image/jpeg', 0.88);
    }, [rows, w, h]);
    writeFileSync(`${OUT}/${name}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('ảnh', `${OUT}/${name}.jpg`);
  };

  if (what !== 'xac') {
    // Chỗ đặt: giữa khu bom, phẳng và trống
    const spot = await page.evaluate(() => {
      const g = window.__game, T = window.__t, V = g.camera.position.constructor, list = Object.values(g.map.plantSpots).flat(), n = new V();
      // Máy quay bên phải hoặc bên trái, phải nhìn thấy người (cả hộp va chạm lẫn hình thật không che)
      const clear = (c, p) => { const d = new V(p.x - c.x, p.y - c.y, p.z - c.z), l = d.length(); return T.K.lineOfSight(g.boxes, c, p) && g.effects.surfaces?.along(new V(c.x, c.y, c.z), d.divideScalar(l), l, n) === null; };
      for (const p of list) for (const sx of [1, -1]) {
        const y = p.y ?? 0, c = { x: p.x + 0.95 * sx, y: y + 1, z: p.z - 1.3 };
        if (T.K.blockedAt(g.boxes, c.x, c.y - 0.2, c.z, 0.2, 0.4) || T.G.clearAhead({ boxes: g.boxes, surfaces: null }, p.x, y, p.z, 0, -1, 1.2, 0.3) < 1.1) continue;
        if ([[0, 0.3, 0.2], [0, 0.9, 0], [0, 0.15, -0.35], [0.3, 0.4, 0], [-0.3, 0.4, 0]].every(([a, b, k]) => clear(c, { x: p.x + a, y: y + b, z: p.z + k }))) return { x: p.x, y, z: p.z, sx };
      }
      return null;
    });
    if (!spot) throw new Error('không tìm được chỗ đặt bom mà máy quay nhìn rõ');
    console.log('chỗ đặt', JSON.stringify(spot));
    for (const [name, kind, kit, ps] of [['tran_dat_bom', 'plant', false, [0.1, 0.24, 0.45, 0.7, 0.94]], ['tran_go_kim', 'defuse', false, [0.05, 0.12, 0.36, 0.6, 0.96]], ['tran_go_bo', 'defuse', true, [0.05, 0.14, 0.3, 0.6, 0.98]]]) {
      const rows = [[], []];
      for (const [r, who] of ['fp', 'tp'].entries()) for (const p of ps) {
        await page.evaluate(([who, kind, kit, p, s]) => {
          const g = window.__game, T = window.__t, d = kind === 'plant' ? 3 : kit ? 5 : 10, side = kind === 'plant' ? 'attack' : 'defend';
          const c = who === 'fp' ? g.player : T.actor?.side === side ? T.actor : (T.actor = g.chars.find((x) => x !== g.player && x.side === side));
          for (const x of g.chars) x.keep = x === c;
          T.cam = null;
          if (kind === 'plant') { g.bomb.state = 'carried'; g.bombMesh.visible = false; } else { g.bomb.state = 'planted'; g.bomb.pos.set(s.x, s.y, s.z); g.bombHiddenForVm = false; if (T.kind !== kind + who + kit) { T.P.plantSpot(g.bomb.pos, 0, g.bombMesh.position); g.bombMesh.rotation.y = 0; } g.bombMesh.visible = who === 'tp'; }
          T.kind = kind + who + kit;
          T.pin = () => {
            c.alive = true; c.health = 100; c.pos.set(s.x, s.y, s.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = 0; if (who === 'fp') c.pitch = -0.2; c.onGround = true; c.kit = kit;
            if (kind === 'plant') { c.slots.bomb ??= T.C.newWeapon('bom'); c.current = 'bomb'; } else { delete c.slots.bomb; c.current = 'knife'; }
            c.action = { kind, start: g.time - d * p, end: g.time + d * (1 - p) }; if (kind === 'defuse') g.bomb.defuser = c;
          };
          if (who === 'tp') T.cam = [s.x + 0.95 * s.sx, s.y + 1.0, s.z - 1.3, s.x, s.y + 0.36, s.z - 0.15];
        }, [who, kind, kit, p, spot]);
        const img = await snap(p === ps[0] ? 1100 : 420);
        if (who === 'tp') console.log(name, p, JSON.stringify(await page.evaluate(() => { const g = window.__game, m = g.models.get(window.__t.actor.id); return { hut_cm: +((m.work?.miss ?? -1) * 100).toFixed(1), quy: m.work?.k }; })));
        rows[r].push([img, `${who === 'fp' ? 'góc 1' : 'góc 3'} · ${kind === 'plant' ? 'đặt' : kit ? 'gỡ bộ' : 'gỡ kìm'} ${Math.round(p * 100)}%`]);
      }
      await sheet(`${name}_${map}`, rows);
    }
    await page.evaluate(() => { const g = window.__game, T = window.__t; T.pin = null; T.cam = null; for (const c of g.chars) { c.action = null; c.keep = false; delete c.slots.bomb; } g.bomb.state = 'none'; g.bomb.defuser = null; g.bombMesh.visible = false; });
  }

  if (what !== 'bom') {
    // Mọi cầu thang / dốc của map: mặt đất đổi độ cao đều trong 1,6 m mà không có tường
    const places = await page.evaluate(() => {
      const g = window.__game, T = window.__t, w = { boxes: g.boxes, surfaces: g.effects.surfaces }, out = [];
      const N = g.map.bounds ?? { minX: -80, maxX: 80, minZ: -80, maxZ: 80 };
      for (let x = N.minX; x < N.maxX; x += 0.7) for (let z = N.minZ; z < N.maxZ; z += 0.7) for (const y of [0, 1.2, 2.4, 3.6, 4.8]) {
        const c = T.G.groundY(w, x, y, z, 0.6, 0.6); if (c === null) continue;
        for (const [dx, dz] of [[1, 0], [0, 1]]) { const h = [-0.8, -0.4, 0.4, 0.8].map((s) => T.G.groundY(w, x + dx * s, c + 0.45 * s, z + dz * s, 0.35, 0.35)); if (h.some((v) => v === null)) continue; const up = h[3] - h[0]; if (Math.abs(up) < 0.55 || Math.abs(up) > 1.3 || Math.sign(h[1] - h[0] + 0.01 * up) !== Math.sign(up) || Math.sign(h[3] - h[2] + 0.01 * up) !== Math.sign(up)) continue;
          if ([-0.4, 0.4].some((s) => T.K.blockedAt(g.boxes, x + dz * s, c + 0.45, z + dx * s, 0.2, 1.2)) || T.K.blockedAt(g.boxes, x, c + 0.46, z, 0.25, 1.3)) continue;
          if (out.some((o) => Math.hypot(o.x - x, o.z - z) < 5 && Math.abs(o.y - c) < 2)) continue;
          const cam = T.see(x, c, z, 3.2, 1.9); if (!cam || cam.open < 4) continue; out.push({ x, y: c, z, slope: +(Math.atan2(Math.abs(up), 1.6) * 57.3).toFixed(0), cam }); }
      }
      return out;
    });
    console.log('chỗ dốc / thang tìm thấy', places.length);
    await page.evaluate(() => { window.__t.M = null; });
    await page.evaluate(async () => { window.__t.M = await import('/scripts/bomb-corpse-measure.js'); });
    const rows = [[], [], []], pick = places.length <= 6 ? places : Array.from({ length: 6 }, (_, i) => places[Math.floor(i * places.length / 6)]), all = [];
    for (let i = 0; i < 12 && pick.length; i++) {
      if (process.env.CHI && +process.env.CHI !== i) continue;
      const s = pick[i % pick.length];
      const r = await page.evaluate(async ([s, i]) => {
        const g = window.__game, T = window.__t, c = g.chars.filter((x) => x !== g.player)[i % (g.chars.length - 1)];
        T.cam = null; for (const x of g.chars) { x.keep = x === c; x.alive = true; x.health = 100; } T.cam = [s.cam.x, s.cam.y, s.cam.z, s.x, s.y + 0.2, s.z];
        T.pin = () => { if (c.alive) { c.pos.set(s.x, s.y, s.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = i * 2.3; c.onGround = true; } }; T.pin();
        await new Promise((k) => setTimeout(k, 450));
        c.alive = false; c.health = 0; c.deathTime = g.time;
        await new Promise((k) => setTimeout(k, 1900));
        const R = g.models.get(c.id).rest; if (window.__dbg) window.__dbg(g, c, R);
        return { ...T.M.measure(g, c), bo_giai: R && [+(R.sink * 100).toFixed(1), +(R.wall * 100).toFixed(1)], giai: Object.fromEntries(Object.entries(g.models.get(c.id).constructor.fallCost).map(([k, v]) => [k, +v.toFixed(2)])) };
      }, [s, i]);
      all.push(r); console.log(`xác ${i} (${s.x.toFixed(1)}, ${s.y.toFixed(1)}, ${s.z.toFixed(1)}) dốc ${s.slope}°`, JSON.stringify(r));
      rows[Math.floor(i / 4)].push([await snap(60), `${map} · dốc ${s.slope}° · lún ${r.lun} cm`]);
      if (process.env.CHI) { rows[0] = []; for (const [dx, dy, dz] of [[1.4, 0.9, 0.4], [-0.6, 0.7, 1.5], [0.2, 2.2, 0.1], [-1.4, 0.6, -0.6]]) { await page.evaluate(([s, d]) => { window.__t.cam = [s.x + d[0], s.y + d[1], s.z + d[2], s.x, s.y, s.z]; }, [s, [dx, dy, dz]]); rows[0].push([await snap(150), `${dx} ${dy} ${dz}`]); } }
    }
    if (all.length) { console.log('lún lớn nhất', Math.max(...all.map((a) => a.lun)), 'cm'); await sheet(`tran_xac_thang_${map}`, rows.filter((r) => r.length)); }
  }
  console.log('lỗi console', errs.length, JSON.stringify(errs.slice(0, 4)));
} finally { await browser?.close(); await server?.close(); }
