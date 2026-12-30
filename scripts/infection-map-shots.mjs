// Ảnh soi bản đồ Di Tích Cổ (Đại Dịch): node scripts/infection-map-shots.mjs [tên góc, cách nhau dấu phẩy] → production/qa/evidence/infection/map/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.env.OUT ?? 'production/qa/evidence/infection/map', only = process.argv[2]?.split(',');
mkdirSync(dir, { recursive: true });
/** [vị trí mắt, điểm nhìn] */
const VIEWS = {
  bi_dinh_tay: [[-19.4, 1.7, -17.4], [-23.5, 1.4, -11.5]], bi_dinh_dong: [[16.2, 1.7, -23.4], [20.5, 1.4, -18.5]], binh_phong: [[1.2, 1.7, -18.2], [0, 1.2, -13]],
  cong: [[0, 1.7, -32], [0, 3, -20]], san_chau: [[-12, 1.7, -21], [4, 2.5, 0]], dien_trong: [[-9, 1.7, 9], [6, 1.6, 1]], lau: [[-9.5, 5.2, 9.5], [6, 4.6, 0]],
  gac_chuong: [[17, 1.7, -17], [31, 4, -9]], ho_sen: [[-14.5, 2.2, 28.5], [-28, 0, 16]], gan_nuoc: [[-25, 1.9, 13], [-29, -0.2, 21]], ham: [[21, 1.6, 14], [33, 1.4, 21]], go_mo: [[12, 1.7, 30], [27, 2.5, 17]],
  cui_cua: [[8.8, 1.65, 23], [12.6, 1.35, 21.4]], cui: [[8.6, 3.4, 16.6], [15, 1.2, 21.4]], cui_trong: [[16.6, 1.65, 19.6], [10, 1.4, 21.6]], mieu: [[-27.5, 1.8, -27], [-36, 1.6, -30.6]], mieu_trong: [[-38.8, 1.65, -32.2], [-32, 1.5, -29.6]], nha_bia: [[28.6, 1.8, 26.4], [36, 1.6, 30.6]], cau: [[9, 5.2, 2.4], [24, 4.4, 2.6]],
  dao_sen: [[-21.6, 2, 24.5], [-31, 1.4, 20.5]], go_dong: [[35.6, 1.9, 6.4], [39.4, 2, 14]], lo_san: [[4.6, 1.7, 3.2], [9.6, 1.9, 7.6]], gieng: [[29.4, 5.2, 13.6], [32.2, 3.2, 17.8]],
  dai_cao: [[-14.5, 3.4, 29.5], [-5, 2.6, 21]], dai_cao_tren: [[-2.4, 4.6, 20.6], [-7.5, 3.6, 24]], be_san: [[5, 1.7, -14], [12.4, 1.4, -8]], be_nam: [[2.5, 1.9, 28.6], [-6, 1.6, 32]], be_dong: [[36, 1.8, -20.6], [28, 1.6, -24]], tuong_gap: [[-14, 1.8, 10.6], [-6, 1.8, 18]],
  v42_dai_tay: [[-14, 2.6, 17], [-8, 2, 23.5]], v42_be_san: [[19, 2.2, -11], [12.5, 1.3, -7]], v42_be_nam: [[1.5, 2, 27.8], [-5, 1.4, 31.6]], v42_be_dong: [[34.5, 2.2, -18.6], [29, 1.4, -23.8]], v42_go_dong: [[36, 2, 22], [38.4, 1.6, 15]], v42_cui_sau: [[18.6, 1.7, 25.6], [16, 1.3, 21.2]],
  // Chín tuyến nhảy (bộ nâng cấp 2026-12-26)
  pk_hien_tay: [[-13.6, 2.6, -13.6], [-6, 1.8, -3]], pk_hien_dong: [[13.4, 3.4, -14], [6, 1.8, -3]], pk_binh_phong: [[0, 4.6, -21.5], [0, 1.6, -11]], pk_cau_gio: [[29.6, 2.4, -3.2], [20.6, 2, -4.6]], pk_lau_chuong: [[19.6, 3.2, -13.6], [25.6, 2.4, -8]],
  pk_cua_nam: [[13.6, 2.4, 15.4], [2, 2, 11.4]], pk_cua_nam_cua: [[5.6, 1.65, 8.6], [5.2, 1.4, 14]], pk_lien_dai: [[-24.4, 2.6, 27.4], [-31, 1, 20.6]], pk_ho_sen: [[-13.4, 2.6, 26], [-20.6, 0.8, 19.4]], pk_tuong_tay: [[-23.6, 2.2, 5.4], [-34, 1.8, -0.4]],
  pk_tren_buc: [[-6.46, 3.75, -4.7], [-6, 3.2, 1.4]], pk_can_canh: [[-10.9, 1.8, -10.9], [-8.4, 0.6, -9.5]], pk_hien_dong_cua: [[7.2, 1.65, 2.6], [7, 1.5, -3]],
  dai_te: [[0, 1.7, 31.5], [0, 3, 16]], tuong_thanh: [[-37.5, 4.4, 5], [-12, 2, -14]], hanh_lang: [[-31.5, 1.7, 8.7], [-10, 1.6, 8.7]], toan_canh: [[-44, 26, -44], [0, 0, 0]],
};
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', ...(process.env.CACHE ? { cacheDir: `node_modules/.vite-${process.env.CACHE}` } : {}) });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(120000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('CONSOLE', m.text().slice(0, 300)); });
await page.addInitScript((quality) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality, voice: 'off', music: 'off', ambient: 'off', volume: 0 })), process.env.QUALITY ?? 'high');
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(4000);
const info = await page.evaluate(() => { const g = window.__game; g.inf.bots && (g.inf.update = () => {}); g.paused = true; const r = g.renderer.info; return { map: g.map.id, mode: !!g.match.infection, calls: r.render.calls, tris: r.render.triangles }; });
console.log(JSON.stringify(info));
await page.addStyleTag({ content: 'body>*:not(canvas):not(:has(canvas)){visibility:hidden!important} #hud,#hud *{visibility:hidden!important}' });
for (const [n, [p, t]] of Object.entries(VIEWS)) {
  if (only && !only.includes(n)) continue;
  const b64 = await page.evaluate(([p, t]) => {
    const g = window.__game, c = g.camera; c.position.set(...p); c.lookAt(...t); c.fov = 75; c.updateProjectionMatrix(); c.updateMatrixWorld();
    g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position);
    g.shadows.track(g.scene, true); const vm = g.viewmodel?.root; if (vm) vm.visible = false;
    g.vmCamera.visible = false; g.postfx.render(true, performance.now() / 1000); g.vmCamera.visible = true;
    return g.renderer.domElement.toDataURL('image/jpeg', 0.9);
  }, [p, t]).catch((e) => { console.log(n, e.message.slice(0, 400)); return null; });
  if (b64) (await import('node:fs')).writeFileSync(`${dir}/${n}.jpg`, Buffer.from(b64.split(',')[1], 'base64'));
}
await browser.close(); await server.close();
