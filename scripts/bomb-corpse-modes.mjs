// Xác trong các chế độ khác dùng chung mã: Đấu đội (người), Đại Dịch (quái vật, Hero), nhiều người chết cùng một khung hình.
// Đo thời gian vẽ mỗi khung hình lúc bình thường và ngay sau khi cả đám cùng chết, độ lún, độ chồng nhau.
//   [SHOT_URL=http://localhost:5231/] node scripts/bomb-corpse-modes.mjs [dau_doi|dai_dich|het] [thư mục ra]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const what = process.argv[2] ?? 'het', OUT = process.argv[3] ?? 'production/qa/evidence/dat-go-bom-xac';
mkdirSync(OUT, { recursive: true });
let server = null, url = process.env.SHOT_URL;
if (!url) { const { createServer } = await import('vite'); server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' }); await server.listen(); url = server.resolvedUrls.local[0]; }
if (!url.endsWith('/')) url += '/';
let browser;
for (const channel of ['chrome', 'msedge', undefined]) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* kênh khác */ } }
const errs = [];
try {
  for (const mode of ['dau_doi', 'dai_dich']) {
    if (what !== 'het' && what !== mode) continue;
    const page = await browser.newPage({ viewport: { width: 960, height: 600 } });
    page.setDefaultTimeout(120000);
    page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
    await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
    await page.goto(url + 'play/', { waitUntil: 'load' });
    await page.waitForFunction(() => !!window.__game);
    await page.waitForSelector('#play', { state: 'visible' });
    await page.click('#tab-fun'); await page.click(mode === 'dau_doi' ? '#teamdeathmatch' : '#infection'); await page.waitForTimeout(500); await page.click('#dm-start');
    await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
    await page.waitForTimeout(2500);
    await page.addStyleTag({ content: '#hud, #inf-hud, #crosshair, #fps, .hud, .gg-picker, .overlay { display: none !important; }' });
    const n = await page.evaluate(async (mode) => {
      const g = window.__game, T = window.__t = { M: await import('/scripts/bomb-corpse-measure.js'), cam: null };
      g.paused = true; g.bots.length = 0; if (g.inf) { g.inf.bots.update = () => {}; Object.assign(g.inf.rules, { phase: 'active', timeLeft: 170 }); }
      const vm = g.viewmodel, old = vm.update.bind(vm);
      vm.update = (...a) => { old(...a); g.vmScene.visible = !T.cam; if (T.cam) { const [x, y, z, tx, ty, tz] = T.cam; g.camera.position.set(x, y, z); g.camera.rotation.set(Math.atan2(ty - y, Math.hypot(tx - x, tz - z)), Math.atan2(-(tx - x), -(tz - z)), 0, 'YXZ'); g.camera.updateMatrixWorld(); } };
      T.who = g.chars.filter((c) => c !== g.player);
      T.go = (frames) => { const out = []; for (let i = 0; i < frames; i++) { g.time += 1 / 60; const t = performance.now(); g.render(1, 1 / 60); out.push(performance.now() - t); } return out; };
      T.away = () => g.chars.forEach((c, i) => { c.alive = true; c.health = 100; c.action = null; c.vel.set(0, 0, 0); c.pos.set(g.player.pos.x, -40 - i, 0); if (c !== g.player) c.prevPos.copy(c.pos); });
      T.home = g.player.pos.clone();
      T.put = (c, x, y, z, yaw) => { c.pos.set(x, y, z); c.prevPos.copy(c.pos); c.yaw = yaw; c.pitch = 0; c.vel.set(0, 0, 0); c.onGround = true; c.spawnProtectedUntil = 0; };
      T.places = [T.M.spot(g, T.home.x, T.home.z, false), T.M.spot(g, T.home.x, T.home.z, true)];
      return { nguoi: g.chars.length, map: g.map.id, phang: !!T.places[0], thang: !!T.places[1] };
    }, mode);
    console.log(mode, JSON.stringify(n));
    const shots = [];
    const forms = mode === 'dau_doi' ? [null, null] : [['boss', 'mutant', 'armored', 'shade'], ['healer', 'mist', 'ape', 'frenzy'], ['guardian', 'blade', 'thunder', 'mutant']];
    for (const slope of [false, true]) for (const [round, set] of forms.entries()) {
      const r = await page.evaluate(([slope, round, set]) => {
        const g = window.__game, T = window.__t, s = T.places[+slope]; if (!s) return null;
        T.away(); const n = set ? set.length : [8, 15][round], who = T.who.slice(0, n);
        who.forEach((c, i) => {
          if (set) { const m = g.inf, sl = m.slot(c), f = set[i]; if (['guardian', 'blade', 'thunder'].includes(f)) { Object.assign(sl, { role: 'hero', hero: f, boss: false, serum: false }); m.makeHero(c); } else { Object.assign(sl, { role: 'zombie', hero: null, boss: f === 'boss', cls: f, nextCls: f }); m.makeZombie(c, false); } }
          // Đứng sát nhau như cả nhóm dồn một góc: cách nhau 0,55 m (quái 0,9 m)
          const k = set ? 0.95 : 0.6, col = Math.ceil(Math.sqrt(n)), x = s.x + ((i % col) - (col - 1) / 2) * k, z = s.z + (Math.floor(i / col) - (col - 1) / 2) * k;
          T.put(c, x, T.M.ground(g, x, s.y, z), z, i * 1.9 + round);
        });
        T.cam = [s.cam.x, s.cam.y, s.cam.z, s.x, s.y + 0.2, s.z];
        const idle = T.go(60).slice(20);
        for (const c of who) { c.alive = false; c.health = 0; c.deathTime = g.time; }
        const fall = T.go(130), q = (a, p) => +[...a].sort((x, y) => x - y)[Math.min(a.length - 1, Math.floor(a.length * p))].toFixed(1);
        const lun = who.map((c) => T.M.measure(g, c)); let chong = 0; for (const a of who) for (const b of who) if (a !== b) chong = Math.max(chong, T.M.overlap(g, a, b));
        // Hồi sinh: đứng dậy bình thường, không còn dính dáng nằm
        const c0 = who[0]; c0.alive = true; c0.health = 100; T.go(20); const m0 = g.models.get(c0.id); m0.root.updateMatrixWorld(true); const e = m0.root.getObjectByName('Head').matrixWorld.elements, dau = +(e[13] - c0.pos.y).toFixed(2); c0.alive = false; c0.deathTime = g.time; T.go(110);
        return { n, ai: set ? who.map((c) => g.models.get(c.id).creature?.form).join(' ') : 'người', thuong_ms: { giua: q(idle, 0.5), p95: q(idle, 0.95), max: q(idle, 1) }, chet_ms: { giua: q(fall, 0.5), p95: q(fall, 0.95), max: q(fall, 1), khung: fall.indexOf(Math.max(...fall)) }, lunMax: Math.max(...lun.map((l) => l.lun)), lun: lun.map((l) => l.lun), than_cao_cm: who.map((c) => T.M.height(g, c)), sat_cm: lun.map((l) => l.sat), tuong: Math.max(...lun.map((l) => l.thoThanhBe)), chong, dau_hoi_sinh: dau };
      }, [slope, round, set]);
      if (!r) { console.log(mode, slope ? 'thang' : 'phẳng', 'không có chỗ hợp trên map'); continue; }
      console.log(mode, slope ? 'thang' : 'phẳng', JSON.stringify(r));
      await page.evaluate(() => window.__t.go(1));
      shots.push(['data:image/jpeg;base64,' + (await page.screenshot({ type: 'jpeg', quality: 90 })).toString('base64'), `${slope ? 'thang' : 'phẳng'} · ${r.n} ${r.ai} · lún ${r.lunMax} cm · chồng ${r.chong} cm`]);
    }
    const d = await page.evaluate(async (list) => {
      const w = 800, h = 500, cv = document.createElement('canvas'), col = 2; cv.width = w * col; cv.height = h * Math.ceil(list.length / col); const g = cv.getContext('2d');
      for (const [i, [src, label]] of list.entries()) { const im = new Image(); im.src = src; await im.decode(); const x = (i % col) * w, y = Math.floor(i / col) * h; g.drawImage(im, x, y, w, h); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, w, 22); g.fillStyle = '#fff'; g.font = '15px sans-serif'; g.fillText(label, x + 6, y + 16); }
      return cv.toDataURL('image/jpeg', 0.9);
    }, shots);
    writeFileSync(`${OUT}/che_do_${mode}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log('ảnh', `${OUT}/che_do_${mode}.jpg`);
    await page.close();
  }
  console.log('lỗi console', errs.length, JSON.stringify(errs.slice(0, 4)));
} finally { await browser?.close(); await server?.close(); }
