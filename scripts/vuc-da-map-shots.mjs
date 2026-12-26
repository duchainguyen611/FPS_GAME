/**
 * Ảnh soi bản đồ Khe Vọng bằng máy quay tự do (tắt giao diện, dừng luật): node scripts/vuc-da-map-shots.mjs [tên góc, cách nhau dấu phẩy | all] [thư mục ra] [mức đồ họa]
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
  s4_vao: [4, [14, 2, 1.7], [14, 40, 2]], s4_hang: [4, [8, 22, 1.7], [0, 20, 1.6]], s4_giua: [4, [20, 48, 1.7], [4, 72, 2]], s4_khe: [4, [11, 30, 1.7], [6, 36, -3]], s4_tren: [4, [14, 20, 24], [14, 60, 0]],
  s5_vao: [5, [32, 2, 1.7], [32, 36, 3]], s5_hang: [5, [8, 27, 1.7], [0, 23.5, 1.6]], s5_goc: [5, [4, 45, 1.7], [44, 14, 3]], s5_tren: [5, [32, -6, 26], [32, 28, 0]], s5_gieng: [5, [32, 20, 2.2], [32, 34, -6]],
  noi_12: [1, [24, 34, 1.7], [24, 48, 2]], noi_23: [2, [29, 44, 1.7], [29, 58, 2]], noi_34: [3, [25, 42, 1.7], [25, 56, 2]], noi_45: [4, [14, 98, 1.7], [14, 112, 2]],
  ...(process.env.VIEW ? JSON.parse(process.env.VIEW) : {}),
};
const names = pick === 'all' ? Object.keys(VIEWS) : pick.split(',').flatMap((n) => Object.keys(VIEWS).filter((v) => v === n || v.startsWith(n + '_')));
const server = await createServer({ server: { port: +(process.env.PORT ?? 0), watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-${process.env.CACHE ?? 'vucda'}` }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } }); page.setDefaultTimeout(120000); let bad = 0;
page.on('pageerror', (e) => { bad++; console.log('LỖI TRANG', e.stack?.slice(0, 500)); }); page.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('CONSOLE', m.text().slice(0, 600)); } });
await page.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })), quality);
await page.goto(server.resolvedUrls.local[0] + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.vuc); await page.waitForTimeout(3000);
await page.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important} #hud,#hud *{visibility:hidden!important}' });
let stage = 0;
for (const n of names) {
  const [s, eye, at] = VIEWS[n];
  if (s !== stage) { stage = s; await page.evaluate((s) => { const g = window.__game, m = g.vuc; g.paused = false; m.attempt = 0; m.phase = 'wave'; m.enterStage(s, true); m.groups = []; for (const c of g.chars) c.pos.y = -50; }, s); await page.waitForTimeout(250); await page.evaluate(() => { window.__game.paused = true; }); }
  const [b64, info] = await page.evaluate(([s, eye, at]) => {
    const g = window.__game, c = g.camera, R = g.vuc.constructor && window.__rooms?.[s - 1], W = (p) => { const W = [48, 58, 50, 28, 64][s - 1], F = [0, 46, 102, 156, 266][s - 1]; return [p[0] - W / 2, p[2], 157 - F - p[1]]; };
    c.position.set(...W(eye)); c.lookAt(...W(at)); c.fov = 75; c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position);
    g.shadows.track(g.scene, true); const vm = g.viewmodel?.root; if (vm) vm.visible = false;
    g.vmCamera.visible = false; g.renderer.info.autoReset = false; g.renderer.info.reset(); g.postfx.render(true, performance.now() / 1000); g.vmCamera.visible = true;
    const r = g.renderer.info.render, out = [g.renderer.domElement.toDataURL('image/jpeg', 0.9), `${r.calls} lệnh vẽ, ${(r.triangles / 1000).toFixed(0)}k tam giác`]; g.renderer.info.autoReset = true; return out;
  }, [s, eye, at]);
  writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b64.split(',')[1], 'base64')); console.log(n, info);
}
console.log('lỗi', bad); await browser.close(); await server.close();
