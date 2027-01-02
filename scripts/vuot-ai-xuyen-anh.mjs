/**
 * Chụp trong game thật những khoảnh khắc boss xuyên vật do vuot-ai-xuyen.mjs ghi ra: node scripts/vuot-ai-xuyen-anh.mjs <thư mục json> <thư mục ảnh> [số cảnh mỗi boss] [boss,boss]
 * Đứng yên luật, đặt boss đúng chỗ, đúng tư thế rồi cho hình chạy tới đúng giây đó; mỗi cảnh hai góc nhìn, ghép thành một tờ cho mỗi boss.
 * BOSANG=1: bỏ các cảnh chìm xuống sàn (chuột đào đất, rắn trồi lên), chỉ xem xuyên vật.
 * PHIM=1: thay bằng chụp phim ra mắt và phim gục, mỗi nửa giây một khung, bằng đúng máy quay của phim (chỗ gục lấy theo lần đo, hoặc AT="sân.x,sân.y,xoay"; boss tự dời tới chỗ nằm như trong trận).
 */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [src, dir, top = '6', only = ''] = process.argv.slice(2), film = !!process.env.PHIM; mkdirSync(dir, { recursive: true });
const jobs = readdirSync(src).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(readFileSync(`${src}/${f}`, 'utf8'))[0]).filter((j) => !only || only.split(',').includes(j.kind));
const server = await createServer({ server: { port: +(process.env.PORT ?? 0), watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'hv'}` }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); let bad = 0;
async function shoot(list) {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => { bad++; console.log('LỖI TRANG', e.stack?.slice(0, 500)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
  await page.goto(server.resolvedUrls.local[0] + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.vuc); await page.waitForTimeout(1200);
  await page.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important} #hud,#hud *{visibility:hidden!important}' });
  for (const j of list) {
    const rows = film ? [] : j.rows.filter((r) => r.at && r.what !== 'lơ lửng' && (!process.env.BOSANG || r.what !== 'sàn')).slice(0, +top);
    // Để game tự chạy qua đúng sân (mở khe mỏ, dựng hình) rồi mới dừng luật
    await page.evaluate((k) => { const g = window.__game; g.paused = false; g.vuc.jump(1, k, 'boss'); g.vuc.boss.until += 60; for (const c of g.chars) c.pos.y = -50; }, j.kind); await page.waitForTimeout(1500);
    const out = await page.evaluate(async ([kind, rows, film, at]) => {
      const L = await import('/src/world/kheVong/layout.ts'), C = await import('/src/world/collision.ts'), F = await import('/src/game/vucDa/cutscene.ts'), Z = await import('/src/game/vucDa/config.ts'), g = window.__game, m = g.vuc, cam = g.camera; g.paused = true;
      await new Promise((r) => setTimeout(r, 150)); const s = m.stage, b = m.boss, vis = g.vucStage?.visuals ?? g.vuc3d?.visuals ?? Object.values(g).find((v) => v?.visuals?.updateBoss)?.visuals; if (!vis) throw new Error('không thấy visuals');
      for (const c of g.chars) c.pos.y = -50; b.update = () => {}; const cv = document.createElement('canvas'), W = 420, H = 236, cols = 4, N = film ? 26 : rows.length * 2; cv.width = W * cols; cv.height = H * Math.ceil(N / cols); const x2 = cv.getContext('2d'); x2.font = '13px sans-serif';
      const step = (dt) => { g.time += dt; vis.update(m, m.time, dt, g.chars, g.player); };
      const draw = (i, txt) => { cam.updateMatrixWorld(); g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(cam.position); const vm = g.viewmodel?.root; if (vm) vm.visible = false; for (const v of g.models.values()) v.root.visible = false; g.vmCamera.visible = false; g.postfx.render(true, performance.now() / 1000); const X = (i % cols) * W, Y = Math.floor(i / cols) * H; x2.drawImage(g.renderer.domElement, X, Y, W, H); x2.fillStyle = '#000b'; x2.fillRect(X, Y, W, 18); x2.fillStyle = '#fff'; x2.fillText(txt, X + 4, Y + 13); };
      if (film) {
        const T = Z.RULES; let i = 0;
        const run = (id, secs, pose) => { const fr = F.filmFrame(id, b, m.host.boxes, m.filmDevices), t0 = m.time; let next = 0.1; for (let t = 0; t < secs; t += 1 / 30) { pose(t); step(1 / 30); if (t >= next) { next += secs / 13; const c = F.sceneCam(id, t, fr); cam.position.set(c.x, c.y, c.z); cam.up.set(0, 1, 0); cam.rotation.order = 'YXZ'; cam.lookAt(c.lx, c.ly, c.lz); cam.fov = c.fov; cam.updateProjectionMatrix(); draw(i++, `${id} ${t.toFixed(2)} s`); } } void t0; };
        m.phase = 'boss'; run(kind, F.SCENES[kind].secs - 0.05, (t) => { b.state = 'intro'; b.until = m.time + F.SCENES[kind].secs - t; });
        if (at) { const w = L.toWorld(s, at[0], at[1]); b.x = w.x; b.z = w.z; b.yaw = at[2]; b.y = kind === 'hac_long_dia_tam' ? 0 : m.floorAt(w.x, w.z); }
        b.phase = 2; b.puzzle.load(2); m.mobs.clear(); b.layDown(); b.state = 'recover'; b.at = m.time; b.until = m.time + 9; b.action = ''; for (let q = 0; q < 30; q++) step(1 / 30); i = 13; const d0 = m.time; b.state = 'dead'; b.at = d0; b.hp = 0; run(`chet_${kind}`, T.slain - 0.05, () => {});
      } else rows.forEach((r, i) => {
        if (b.puzzle.phase !== r.at.pose.phase) b.puzzle.load(r.at.pose.phase); m.mobs.clear();
        const p = r.at.pose, w = L.toWorld(s, r.at.x, r.at.y), run = Math.min(2.5, -p.at); b.x = w.x; b.z = w.z; b.y = kind === 'hac_long_dia_tam' ? 0 : m.floorAt(w.x, w.z); b.yaw = r.at.yaw; b.phase = p.phase; b.hp = p.state === 'dead' ? 0 : b.max; b.locks && Object.assign(b.puzzle.s, { locks: p.locks }); b.look = p.look ? L.toWorld(s, p.look[0], p.look[1]) : null; b.ghosts = p.ghosts.map((q) => { const v = L.toWorld(s, q[0], q[1]); return { x: v.x, z: v.z, yaw: q[2], real: q[3] }; });
        if (p.state !== 'recover' && p.state !== 'ready') { b.state = 'recover'; b.action = ''; b.at = m.time; b.until = m.time + 5; for (let q = 0; q < 20; q++) step(1 / 30); }
        const end = m.time + run; Object.assign(b, { state: p.state, action: p.action, beat: p.beat, at: end + p.at, until: p.state === 'intro' ? end + p.until : end + p.until, beatAt: end + p.beatAt, beatFire: end + p.beatFire, beatEnd: end + p.beatEnd, weak: p.weak ? { id: 'weak', until: end + p.weak } : null });
        for (let q = 0; q < 120 && m.time < end - 1e-3; q++) step(Math.min(1 / 30, end - m.time));
        const q = r.at.box.split('@')[1]?.split(',').map(Number), bw = q ? L.toWorld(s, q[0], q[1]) : w, base = Math.atan2(bw.x - w.x, bw.z - w.z) || 0, tx = q && Math.hypot(bw.x - w.x, bw.z - w.z) < 9 ? (w.x + bw.x) / 2 : w.x, tz = q && Math.hypot(bw.x - w.x, bw.z - w.z) < 9 ? (w.z + bw.z) / 2 : w.z;
        const free = [...Array(24).keys()].map((k) => { const a = base + Math.PI / 2 + (k * Math.PI) / 12, D = 10, e = { x: tx + Math.sin(a) * D, y: 4.4, z: tz + Math.cos(a) * D }; return { a, e, ok: L.inRoom(s, e.x, e.z, 0.4) && !C.blockedAt(m.host.boxes, e.x, e.y, e.z, 0.4, 0.8) && C.lineOfSight(m.host.boxes, e, { x: w.x, y: 3.4, z: w.z }) }; }).filter((v) => v.ok), one = free[0], two = one && free.filter((v) => Math.abs(Math.atan2(Math.sin(v.a - one.a), Math.cos(v.a - one.a))) > 1.2).sort((a, c) => Math.abs(Math.cos(a.a - one.a)) - Math.abs(Math.cos(c.a - one.a)))[0];
        [one, two ?? one].forEach((v, k) => { if (!v) return; cam.position.set(v.e.x, v.e.y, v.e.z); cam.up.set(0, 1, 0); cam.rotation.order = 'YXZ'; cam.lookAt(tx, 1.7, tz); cam.fov = 58; cam.updateProjectionMatrix(); draw(i * 2 + k, `${r.tag} · ${r.at.box} chìm ${(r.part * 100).toFixed(0)}% sâu ${r.deep.toFixed(1)}`); });
      });
      return cv.toDataURL('image/jpeg', 0.88);
    }, [j.kind, rows, film, process.env.AT ? process.env.AT.split(',').map(Number) : ((d) => (d ? [d.at.x, d.at.y, d.at.yaw] : null))(j.rows.find((r) => r.at && r.tag?.startsWith('phim gục')))]);
    writeFileSync(`${dir}/${film ? 'phim_' : ''}${j.kind}.jpg`, Buffer.from(out.split(',')[1], 'base64')); console.log(j.kind, 'xong');
    await page.evaluate(() => { const g = window.__game; g.paused = false; }); await page.waitForTimeout(100);
  }
  await page.close();
}
const lots = [0, 1, 2].map((i) => jobs.filter((_, k) => k % 3 === i)).filter((l) => l.length), done = await Promise.allSettled(lots.map(shoot));
for (const r of done) if (r.status === 'rejected') { bad++; console.log('HỎNG', r.reason?.stack?.slice(0, 900)); }
console.log('lỗi', bad); await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
