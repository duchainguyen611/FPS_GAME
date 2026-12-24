// Ảnh phòng chờ online: 4 chế độ × ít người / đông người, chủ phòng và khách. Người trong phòng là giả lập (thêm vào danh sách của phòng thật).
// Chạy: node scripts/lobby-shots.mjs [thư mục ảnh] [rộng] [cao]. Cần mạng (mã phòng PeerJS).
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[2] ?? 'production/qa/evidence/lobby16', W = Number(process.argv[3] ?? 1600), H = Number(process.argv[4] ?? 900);
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0;
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: W, height: H } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => ok(false, `lỗi trang: ${e.message}`));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.evaluate(async () => {
  const { HostSession } = await import('/src/net/session.ts');
  const names = ['Minh Anh', 'Tuấn', 'Hoàng Long 2009', 'Bé Na', 'Quang', 'Thảo', 'Đức Anh', 'Kiên', 'Trang', 'Bảo Ngọc', 'Phúc', 'Linh', 'NguyenVanTen16Ky', 'Hà', 'Sơn'];
  const p = HostSession.prototype.players;
  window.__fake = 0;
  HostSession.prototype.players = function () { return [...p.call(this), ...names.slice(0, window.__fake).map((name, i) => ({ key: `f${i}`, name, team: i % 2 ? 'blue' : 'orange' }))]; };
});
await page.click('#open-online'); await page.fill('#on-name', 'Chủ phòng Hải'); await page.click('#on-create');
await page.waitForFunction(() => document.getElementById('on-code-v')?.textContent?.length >= 5);
await page.waitForTimeout(1500);
for (const [mode, fakes] of [['bomb', [3]], ['dm', [3, 15]], ['gg', [6]], ['tdm', [4, 15]]]) for (const n of fakes) {
  await page.evaluate((n) => { window.__fake = Math.min(n, 0); }, n);
  await page.click(`#on-modeseg button[data-v="${mode}"]`);
  await page.evaluate((n) => { window.__fake = n; const o = document.querySelector('#on-diffseg button:not(.on)'); o.click(); }, n);
  await page.waitForTimeout(700);
  // Không ô nào bị cắt, không khối nào tràn khung
  const bad = await page.evaluate(() => {
    const vis = (e) => e.offsetParent !== null, out = [];
    for (const e of document.querySelectorAll('#on-lobby li, #on-lobby button, #on-lobby h3, #on-lobby .on-code')) {
      if (!vis(e)) continue;
      const r = e.getBoundingClientRect();
      if (r.bottom > innerHeight + 1 || r.right > innerWidth + 1 || r.top < 60) out.push(`${e.tagName}#${e.id}.${e.className} ngoài màn`);
      if (e.tagName === 'BUTTON' && e.scrollWidth > e.clientWidth + 1) out.push(`${e.textContent} tràn chữ`);
    }
    const s = document.querySelector('.on-side'); if (s.scrollHeight > s.clientHeight + 1) out.push(`cột trái phải cuộn (${s.scrollHeight}/${s.clientHeight})`);
    return out;
  });
  const seg = page.locator('#on-diffseg button');
  const seen = await seg.evaluateAll((b) => b.filter((x) => x.offsetParent).map((x) => x.textContent).join(', '));
  await page.click('#on-diffseg button[data-v="nightmare"]');
  const botDiff = await page.evaluate(() => [...new Set([...document.querySelectorAll('#on-lobby .on-diff-v')].filter((x) => x.offsetParent).map((x) => x.textContent))].join());
  ok(seen === 'Dễ, Thường, Khó, Ác mộng' && (botDiff === 'Ác mộng' || n === 15), `${mode}: chọn được độ khó bot (${seen}); bấm Ác mộng → bot ghi "${botDiff}"`);
  ok(!bad.length, `${mode} ${n + 1} người: không tràn, không cắt ${bad.slice(0, 5).join('; ')}`);
  await page.screenshot({ path: `${dir}/${W}_${mode}_${n + 1}.png` });
}
// Bỏ bot → ô trống có nút thêm lại; bấm thêm thì bot về
await page.evaluate(() => { window.__fake = 2; document.querySelector('#on-diffseg button:not(.on)').click(); });
const bots = () => page.locator('#on-orange li.bot').count();
const b0 = await bots();
await page.locator('#on-orange .on-kick').first().click(); await page.locator('#on-orange .on-kick').first().click();
ok(await bots() === b0 - 2 && await page.locator('#on-orange li.empty').count() === 2, 'bỏ 2 bot: còn 2 ô trống');
await page.mouse.move(5, 5); await page.waitForTimeout(200);
await page.screenshot({ path: `${dir}/${W}_tdm_o_trong.png` });
await page.locator('#on-orange .on-add').first().click();
ok(await bots() === b0 - 1, 'thêm lại 1 bot');
console.log(fails ? `CÓ ${fails} MỤC HỎNG` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close();
