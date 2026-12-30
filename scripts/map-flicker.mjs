// Quét chỗ nhấp nháy trên map bằng đúng camera và bóng đổ của game: ở mỗi góc nhìn vẽ ba khung chỉ xê dịch dưới 0,05 điểm ảnh. Mặt bình thường gần
// như không đổi màu; chỗ đổi mạnh là hai mặt tranh nhau ("mặt": vẫn nháy khi tắt bóng) hoặc sọc bóng đổ ("bóng").
// Chạy: node scripts/map-flicker.mjs <co_lang|hue|ha_noi|sai_gon|da_nang|sa_pa|khe_vong> [số góc=600] [số chỗ in ra=25] [thư mục ảnh] [sân của khe_vong]
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [id = 'co_lang', views = '600', top = '25', dir, stage] = process.argv.slice(2), count = Number(views);
let base = process.env.SHOT_URL, server;   // SHOT_URL=http://localhost:…/ để dùng máy chủ dev đang mở
if (!base) { server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen(); base = server.resolvedUrls.local[0]; }
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(150000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 400)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(base + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
const t0 = Date.now(), run = (f, ...a) => page.evaluate(async ([f, a]) => (await import('/scripts/map-flicker.page.js'))[f](...a), [f, a]);
console.log(JSON.stringify(await run('setup', id, Number(stage ?? 0))));
for (let i = 0; i < count && Date.now() - t0 < 60000; i += 25) await run('scan', i, Math.min(count, i + 25), count);
const r = await run('report', Number(top));
console.log(`${id}: ${r.spots} chỗ (${r.near10} chỗ thấy ở dưới 10 m), ${r.pixels} điểm ảnh (mặt ${r.facePx}, bóng ${r.pixels - r.facePx}), ${((Date.now() - t0) / 1000) | 0} giây`);
for (const [i, s] of r.out.entries()) {
  console.log(`${i + 1}. ${s.n} px (mặt ${s.face}), ${s.views} góc, gần nhất ${s.near} m, tại ${s.at}\n     ${s.faces.join('\n     ')}`);
  if (dir) { mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/${id}_${String(i + 1).padStart(2, '0')}.jpg`, Buffer.from((await run('shot', s.eye)).split(',')[1], 'base64')); }
}
await browser.close(); await server?.close();
