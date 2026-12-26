// Chiến Giáp (Đại Dịch): biến hình không giới hạn thời gian và biển tên trên đầu, nhìn từ cả hai phe, xuyên tường.
// Chạy: node scripts/infection-armor-shot.mjs → production/qa/evidence/infection/armor/*.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const dir = 'production/qa/evidence/infection/armor';
mkdirSync(dir, { recursive: true });
let bad = 0;
const ok = (v, t) => { console.log(v ? 'ĐẠT ' : 'HỎNG', t); if (!v) bad++; };
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => ok(false, `lỗi trang ${e.stack?.slice(0, 300)}`));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  page.setDefaultTimeout(60000);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
  const wait = (t) => page.waitForTimeout(t), shot = (n) => page.screenshot({ path: `${dir}/${n}.png` }), ev = (f, a) => page.evaluate(f, a);
  await ev(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; g.inf.rules.timeLeft = 0.05; });
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
  // Người chơi và hai bot là ba Chiến Binh cuối; số còn lại là quái vật, đưa ra xa
  await ev(() => {
    const g = window.__game, m = g.inf, r = m.rules, p = g.player, keep = [p.id, ...g.chars.filter((c) => c !== p).slice(0, 2).map((c) => c.id)];
    for (const s of r.all()) if (s.role === 'zombie' && keep.includes(s.id)) { s.role = 'human'; s.boss = false; m.makeHuman?.(m.char(s.id)); m.char(s.id).team = 'blue'; }
    for (const s of r.all()) if (s.role === 'human' && !keep.includes(s.id)) r.infect(null, s, 'claw');
    if (!r.all().some((s) => s.boss)) { const z = r.all().find((s) => s.role === 'zombie'); z.boss = true; z.cls = 'boss'; }
    for (const s of r.all()) s.turnUntil = 0;
  });
  await page.waitForFunction(() => window.__game.inf.slot(window.__game.player).offer);
  await wait(600); await shot('1_day_nang_luong');
  await wait(6000);   // luật cũ: quá 5 giây là mất lượt
  ok(await ev(() => window.__game.inf.slot(window.__game.player).offer), 'sau 6 giây vẫn biến được');
  await page.keyboard.press('KeyE'); await wait(300);
  ok(await ev(() => window.__game.infHud.panel === 'hero'), 'E mở bảng'); await shot('2_bang');
  await ev(() => document.querySelector('.inf-panel [data-keep]').dispatchEvent(new MouseEvent('click', { bubbles: true })));
  await ev(() => { const h = window.__game.infHud; if (h.panel) h.press(document.querySelector('.inf-panel [data-keep]')); });
  await wait(300); ok(await ev(() => !window.__game.infHud.panel && window.__game.inf.slot(window.__game.player).offer), '"Để sau" đóng bảng mà không mất lượt');
  await page.keyboard.press('KeyE'); await wait(300); await page.keyboard.press('Digit1'); await wait(500);
  ok(await ev(() => window.__game.inf.isHero(window.__game.player)), 'biến thành Hộ Vệ'); await wait(1500);
  // Một bot thành Chiến Giáp, đứng trước mặt rồi ra xa sau tường
  const place = (d) => ev((d) => {
    const g = window.__game, m = g.inf, p = g.player, r = m.rules, hero = r.all().find((s) => s.role === 'hero' && s.id !== p.id) ?? r.all().find((s) => s.role === 'human' && s.offer);
    if (hero.role !== 'hero') m.request(m.char(hero.id), 'hero', 'thunder');
    const c = m.char(hero.id); p.pitch = 0; c.pos.set(p.pos.x - Math.sin(p.yaw) * d, p.pos.y, p.pos.z - Math.cos(p.yaw) * d); c.vel.set(0, 0, 0);
    window.__h = c.id;
  }, d);
  const badge = () => ev(() => [...document.querySelectorAll('.inf-marks > div')].filter((e) => e.style.display !== 'none' && e.querySelector('.armor')).length);
  await place(5); await wait(700); await shot('3_dong_doi_gan'); ok(await badge() === 1, 'Chiến Giáp thấy biển tên của đồng đội');
  await place(45); await wait(300); await shot('4_xa_xuyen_tuong'); ok(await badge() === 1, 'cách 45 m vẫn thấy');
  // Đổi mắt nhìn sang quái vật: thường và Quái Trùm
  for (const boss of [false, true]) {
    await ev((boss) => { const g = window.__game, s = g.inf.slot(g.player); s.role = 'zombie'; s.hero = null; s.cls = boss ? 'boss' : 'mutant'; s.boss = boss; g.player.team = 'orange'; }, boss);
    await place(12); await wait(400); await shot(boss ? '6_quai_trum_nhin' : '5_quai_vat_nhin');
    ok(await badge() === 1, `${boss ? 'Quái Trùm' : 'quái vật'} thấy biển tên Chiến Giáp`);
    if (boss) ok(await ev(() => { const m = window.__game.inf, n = window.__game.chars.filter((c) => c.alive && m.isHuman(c)).length; return [...document.querySelectorAll('.inf-marks > .prey')].filter((e) => e.style.display !== 'none').length <= n; }), 'Chiến Giáp không có thêm icon người đè lên');
  }
  await page.keyboard.down('Tab'); await wait(300); await shot('7_bang_diem'); await page.keyboard.up('Tab');
  await ev(() => { window.__game.inf.char(window.__h).alive = false; }); await wait(300); ok(await badge() === 0, 'ngã thì biển tên mất');
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} mục hỏng` : 'Tất cả đạt'); process.exit(bad ? 1 : 0);
