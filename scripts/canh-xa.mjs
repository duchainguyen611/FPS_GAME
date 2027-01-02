/**
 * Cảnh ngoài map trong trận thật của mọi map (trừ Vượt ải): phần của nó trong một khung hình (lệnh vẽ, tam giác, mili giây GPU) và ảnh nhìn ra ngoài.
 *   URL=http://localhost:5231/ node scripts/canh-xa.mjs <nhãn ảnh, - là không chụp> [map,…] [mức đồ họa=high] [số vòng đo=40]
 * Ảnh: production/qa/evidence/canh-xa/<nhãn>_<map>.jpg (bốn hướng từ giữa map, hai chỗ sát mép, một chỗ trên cao, một chỗ xuất phát).
 */
import { mkdirSync, writeFileSync } from 'node:fs'; import { chromium } from 'playwright';
const [label = '-', list = 'hue,ha_noi,sai_gon,da_nang,sa_pa,co_lang,truong_ban', quality = 'high', rounds = '40'] = process.argv.slice(2), dir = 'production/qa/evidence/canh-xa'; mkdirSync(dir, { recursive: true });
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
const KIND = { sa_pa: 'teamdeathmatch', co_lang: 'infection', truong_ban: 'aim' };
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(90000); p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 300)));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await p.goto((process.env.URL ?? 'http://localhost:5231/') + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => document.getElementById('loading')?.classList.contains('hidden'));
for (const map of list.split(',')) {
  const kind = KIND[map] ?? 'bomb', t0 = Date.now();
  await p.click(kind === 'bomb' ? '#tab-normal' : kind === 'aim' ? '#open-aim' : '#tab-fun'); if (kind === 'bomb') await p.evaluate((m) => { window.__game.settings.map = m; }, map); else if (kind !== 'aim') await p.click('#' + kind);
  await p.click(kind === 'bomb' ? '#play' : kind === 'aim' ? '#aim .go' : '#dm-start');
  await p.waitForFunction(() => { const g = window.__game; return g.running && !g.hold && !g.rehearsing && document.getElementById('match-load').classList.contains('hidden'); });
  const load = ((Date.now() - t0) / 1000).toFixed(1), r = await p.evaluate(async ([rounds, shoot]) => {
    const g = window.__game, gl = g.renderer.getContext(), ext = gl.getExtension('EXT_disjoint_timer_query_webgl2'), cam = g.camera, far = [];
    const keep = { frame: g.frame, render: g.render, advance: g.advance }; g.frame = g.render = g.advance = () => {};
    await new Promise((q) => setTimeout(q, 200));
    g.scene.traverse((o) => { if (/^(canh-ngoai|sapa-ngoai|colang-nui|colang-suong|colang-pine|colang-far)$/.test(o.name)) far.push(o); });
    const was = far.map((o) => o.visible); const hide = g.chars.map((c) => g.models.get(c.id)?.root ?? g.models.get(c)?.root).filter(Boolean); hide.push(...[...g.shieldRings.values()].filter((o) => o.visible)); hide.forEach((o) => { o.visible = false; });   // cả vòng bất tử: giấu người mà để vòng thì nhìn như lỗi
    const nav = g.nav, free = []; for (let i = 0; i < nav.nodeY.length; i++) { const c = nav.centerOf(nav.nodeCell[i]); if (nav.isFree(c.x, c.z, nav.nodeY[i])) free.push([c.x, nav.nodeY[i], c.z]); }
    const by = (f) => free.reduce((a, c) => (f(c) > f(a) ? c : a)), mid = by((c) => -Math.hypot(c[0], c[2])), n = by((c) => -c[2] - Math.abs(c[0]) * 0.3), s = by((c) => c[2] - Math.abs(c[0]) * 0.3), e = by((c) => c[0] - Math.abs(c[2]) * 0.3), hi = by((c) => c[1]), P = Math.PI;
    const V = [[mid, 0, 7], [mid, P / 2, 7], [mid, P, 7], [mid, -P / 2, 7], [n, 0, 0], [s, P, 0], [e, -P / 2, 0], [hi, P / 4, 0]];
    const place = ([q, a, up]) => { cam.position.set(q[0], q[1] + 1.64 + up, q[2]); cam.rotation.set(0.04, a, 0, 'YXZ'); cam.fov = 75; cam.updateProjectionMatrix(); cam.updateMatrixWorld(true); g.sky?.position.copy(cam.position); };
    const draw = () => { const q = gl.createQuery(); gl.beginQuery(ext.TIME_ELAPSED_EXT, q); g.renderer.info.autoReset = false; g.renderer.info.reset(); g.postfx.render(false, g.time); gl.endQuery(ext.TIME_ELAPSED_EXT); return q; };
    const T = [[], []], I = [[0, 0], [0, 0]], wait = []; for (const v of V) { place(v); draw(); draw(); }
    for (let k = 0; k < rounds; k++) for (const v of V) for (const on of [1, 0]) { far.forEach((o) => { o.visible = !!on; }); place(v); draw(); const q = draw(); I[on] = [g.renderer.info.render.calls, g.renderer.info.render.triangles]; wait.push([on, V.indexOf(v), q]);
      while (wait.length > 6) { const [o2, i2, q2] = wait[0]; if (!gl.getQueryParameter(q2, gl.QUERY_RESULT_AVAILABLE)) { await new Promise((z) => setTimeout(z, 0)); continue; } wait.shift(); (T[o2][i2] ??= []).push(gl.getQueryParameter(q2, gl.QUERY_RESULT) / 1e6); gl.deleteQuery(q2); } }
    far.forEach((o, i) => { o.visible = was[i]; });   // ảnh: đúng như mức đồ họa này vẽ
    const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1], avg = (l) => l.reduce((a, x) => a + med(x), 0) / l.length; let img = '';
    if (shoot) { const W = 960, H = 540, cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 4; const x = cv.getContext('2d'); V.forEach((v, i) => { place(v); g.postfx.render(false, g.time); g.postfx.render(false, g.time); x.drawImage(g.renderer.domElement, (i % 2) * W, (i >> 1) * H, W, H); }); img = cv.toDataURL('image/jpeg', 0.9); }
    Object.assign(g, keep); delete g.frame; delete g.render; delete g.advance; hide.forEach((o) => { o.visible = true; });
    return { id: g.map.id, luoi: far.map((o) => o.name), co: +avg(T[1]).toFixed(3), khong: +avg(T[0]).toFixed(3), lenh: I[1][0] - I[0][0], tam: Math.round((I[1][1] - I[0][1]) / 1000), tong: Math.round(I[1][1] / 1000), img };
  }, [Number(rounds), label !== '-']);
  if (r.img) writeFileSync(`${dir}/${label}_${map}.jpg`, Buffer.from(r.img.split(',')[1], 'base64'));
  console.log(`${r.id} ${quality}: vào trận ${load} giây | GPU ${r.co} ms, không cảnh ngoài ${r.khong} ms (cảnh ngoài ${(r.co - r.khong).toFixed(3)} ms) | cảnh ngoài ${r.lenh} lệnh vẽ, ${r.tam}k / ${r.tong}k tam giác | ${r.luoi}`);
  await p.evaluate(() => document.getElementById('quit').click()); await p.waitForTimeout(300);
}
await b.close();
