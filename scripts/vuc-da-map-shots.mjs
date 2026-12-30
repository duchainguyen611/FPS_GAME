/**
 * Ảnh soi bản đồ Vượt ải (12 sân) bằng máy quay tự do (tắt giao diện, dừng luật): node scripts/vuc-da-map-shots.mjs [tên góc, cách nhau dấu phẩy | all] [thư mục ra] [mức đồ họa]
 * Góc riêng: VIEW='{"ten":[ải,[x,y,cao],[x,y,cao]]}' (toạ độ sân: x sang phải, y đi sâu vào mỏ, cao so với sàn).
 * PORT, CACHE: cổng và thư mục cache Vite riêng khi nhiều người cùng chụp. SCENE=0 giữ cả quái và thùng đạn… (mặc định có).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [pick = 'all', dir = 'production/qa/evidence/vuc-da/map', quality = 'high'] = process.argv.slice(2); mkdirSync(dir, { recursive: true });
/** [ải, mắt, điểm nhìn] theo toạ độ sân. */
const VIEWS = {
  s1_vao: [1, [24, 2, 1.7], [24, 20, 2]], s1_hang: [1, [10, 20, 1.7], [0, 17.6, 1.6]], s1_goc: [1, [44, 33, 1.7], [12, 10, 2]], s1_tren: [1, [24, -6, 22], [24, 20, 0]], s1_sau: [1, [24, 30, 1.7], [24, 0, 4]],
  s2_vao: [2, [29, 2, 1.7], [29, 30, 2.5]], s2_hang: [2, [10, 26, 1.7], [0, 22.5, 1.6]], s2_goc: [2, [54, 5, 1.7], [10, 40, 2]], s2_tren: [2, [29, -8, 26], [29, 24, 0]],
  s3_vao: [3, [25, 2, 1.7], [25, 26, 1.6]], s3_hang: [3, [9, 24, 2.3], [0, 21.5, 1.6]], s3_goc: [3, [46, 41, 1.7], [8, 12, 2]], s3_tren: [3, [25, -8, 24], [25, 22, 0]],
  s5_vao: [5, [32, 2, 1.7], [32, 36, 3]], s5_hang: [5, [8, 27, 1.7], [0, 23.5, 1.6]], s5_goc: [5, [4, 45, 1.7], [44, 14, 3]], s5_tren: [5, [32, -6, 26], [32, 28, 0]], s5_gieng: [5, [32, 20, 2.2], [32, 34, -6]],
  noi_12: [1, [24, 34, 1.7], [24, 48, 2]], noi_23: [2, [29, 44, 1.7], [29, 58, 2]], noi_34: [3, [25, 42, 1.7], [25, 56, 2]],
  // Ải 6–13: cùng một bộ bốn góc (cửa vào, chéo góc, từ trên cao, nhìn lại) cho từng sân; `cb_`: sát vật che chính của sân
  ...Object.fromEntries(Object.entries({ 6: [52, 44], 7: [56, 48], 8: [52, 52], 9: [56, 44], 10: [64, 48], 11: [52, 48], 12: [56, 48], 13: [40, 38] }).flatMap(([s, [w, d]]) => [
    [`s${s}_vao`, [+s, [w / 2, 2, 1.7], [w / 2, d * 0.7, 2.2]]], [`s${s}_goc`, [+s, [w - 7, d - 9, 1.7], [w * 0.2, d * 0.25, 2]]], [`s${s}_tren`, [+s, [w / 2, -7, 24], [w / 2, d * 0.46, 0]]], [`s${s}_sau`, [+s, [w / 2, d - 5, 1.7], [w / 2, 0, 3.5]]],
  ])),
  s10_goc: [10, [50, 38, 1.7], [13, 12, 2]],   // góc chéo chung nằm trong vách cong của sân này
  cb_1: [1, [16.5, 15.5, 1.7], [10, 25, 1.6]], cb_2: [2, [18.5, 6.5, 1.7], [13.5, 11.5, 1.6]], cb_3: [3, [18, 7, 1.7], [30, 24, 1]], cb_5: [5, [18, 10.5, 1.7], [24, 16.5, 1.8]],
  cb_6: [6, [19.5, 9.5, 1.7], [13, 15, 1.4]], cb_7: [7, [16, 24, 1.7], [21, 30.5, 1.4]], cb_8: [8, [19.5, 8.5, 1.7], [13, 15, 1.4]], cb_9: [9, [19, 7, 1.7], [13.5, 11.5, 1.4]], cb_10: [10, [26, 9.5, 1.7], [19, 15, 1.4]], cb_11: [11, [18.5, 11.5, 1.7], [12.5, 16.5, 1.3]], cb_12: [12, [18.5, 9.5, 1.7], [11.5, 14.5, 1.3]], cb_13: [13, [16, 6.5, 1.7], [10.5, 11.5, 1.8]],
  ...(process.env.VIEW ? JSON.parse(process.env.VIEW) : {}),
};
const names = pick === 'all' ? Object.keys(VIEWS) : pick.split(',').flatMap((n) => Object.keys(VIEWS).filter((v) => v === n || v.startsWith(n + '_')));
const server = await createServer({ server: { port: +(process.env.PORT ?? 0), watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'vucda'}` }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] }); let bad = 0;
/** Mỗi khe mỏ một trang, chụp song song trên cùng máy chủ: một khe chỉ dựng một lần nên cả 12 sân xong trong khoảng một phút. */
const GORGE = [[1, 2, 3, 13], [6, 7, 8, 9], [10, 11, 12, 5]];
async function shoot(list) {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => { bad++; console.log('LỖI TRANG', e.stack?.slice(0, 500)); }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('CONSOLE', m.text().slice(0, 600)); } });
  await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), quality);
  await page.goto(server.resolvedUrls.local[0] + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.vuc); await page.waitForTimeout(1500);
  await page.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important} #hud,#hud *{visibility:hidden!important}' });
  let stage = 0;
  for (const n of list) {
    const [s, eye, at] = VIEWS[n];
    if (s !== stage) { stage = s; await page.evaluate((s) => { const g = window.__game, m = g.vuc; g.paused = false; m.moveTo(s); m.setPhase('prep', 1e6); for (const c of g.chars) c.pos.y = -50; }, s); await page.waitForFunction((s) => window.__game.shownYard === s, s); await page.evaluate(async () => (await import('/src/world/kheVong/skins.ts')).photosReady()); await page.waitForTimeout(400); await page.evaluate(() => { window.__game.paused = true; }); }
    const [b64, info] = await page.evaluate(async ([s, eye, at]) => {
      const { toWorld } = await import('/src/world/kheVong/layout.ts'), g = window.__game, c = g.camera, W = (p) => { const q = toWorld(s, p[0], p[1], p[2]); return [q.x, q.y, q.z]; };
      c.position.set(...W(eye)); c.lookAt(...W(at)); c.fov = 75; c.updateProjectionMatrix(); c.updateMatrixWorld();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position);
      g.shadows.track(g.scene, true); const vm = g.viewmodel?.root; if (vm) vm.visible = false; for (const v of g.models.values()) v.root.visible = false;
      g.vmCamera.visible = false; g.renderer.info.autoReset = false; g.renderer.info.reset(); g.postfx.render(true, performance.now() / 1000); g.vmCamera.visible = true;
      const r = g.renderer.info.render, out = [g.renderer.domElement.toDataURL('image/jpeg', 0.9), `${r.calls} lệnh vẽ, ${(r.triangles / 1000).toFixed(0)}k tam giác`]; g.renderer.info.autoReset = true; return out;
    }, [s, eye, at]);
    writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b64.split(',')[1], 'base64')); console.log(n, info);
  }
  await page.close();
}
const lots = GORGE.map((g) => names.filter((n) => g.includes(VIEWS[n][0])).sort((a, b) => VIEWS[a][0] - VIEWS[b][0])).filter((l) => l.length);
const done = await Promise.allSettled(lots.map(shoot)); for (const r of done) if (r.status === 'rejected') { bad++; console.log('HỎNG', r.reason?.stack?.slice(0, 600)); }
console.log('lỗi', bad); await browser.close(); await server.close(); if (bad) process.exitCode = 1;
