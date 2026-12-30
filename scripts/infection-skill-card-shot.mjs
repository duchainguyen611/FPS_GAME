// Ô kỹ năng góc phải dưới của Chiến Giáp và quái vật (Đại Dịch): bấm E / Q thật trong trận, chụp mảng đen hồi chiêu chạy, lúc hồi xong sáng lên;
// kèm icon dao của Chiến Binh trong bảng hạ gục. Chạy: node scripts/infection-skill-card-shot.mjs [rộng] [cao] [dạng,dạng] → production/qa/evidence/infection/o-ky-nang/
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/infection/o-ky-nang', w = +(process.argv[2] ?? 1280), h = +(process.argv[3] ?? 720), forms = (process.argv[4] ?? 'guardian,blade,thunder,boss,shade').split(',');
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.setDefaultTimeout(80000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 400)));
page.on('response', (r) => { if (r.status() >= 400) console.log('THIẾU FILE', r.url()); });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(1000);
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; g.inf.rules.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
const as = async (form) => { await page.evaluate((form) => {
  const g = window.__game, r = g.inf.rules, p = g.player, s = r.get(p.id), hero = ['guardian', 'blade', 'thunder'].includes(form);
  s.role = form === 'human' ? 'human' : hero ? 'hero' : 'zombie'; s.hero = hero ? form : null; s.cls = hero || form === 'human' ? 'mutant' : form; s.boss = form === 'boss'; s.turnUntil = 0; s.readyE = s.readyQ = s.activeE = s.activeQ = 0;
  p.team = s.role === 'zombie' ? 'orange' : 'blue'; p.alive = true; p.health = g.inf.maxHp(p); p.drawEnd = p.nextFire = 0; /* ép vai thẳng nên bỏ luôn thời gian rút súng của vai trước, nếu không E bị khoá */ r.timeLeft = 170; document.querySelector('.inf-note').classList.remove('on');
}, form); await page.waitForTimeout(500); };
const read = () => page.evaluate(() => { const r = window.__game.inf.rules, s = r.get(window.__game.player.id); return [...document.querySelectorAll('.inf-paw .card')].map((c, i) => {
  const a = c.getBoundingClientRect(), b = c.querySelector('i').getBoundingClientRect(), left = (i ? s.readyQ : s.readyE) - r.time;
  return `${c.querySelector('header b').textContent}: ${c.className.slice(5)}, chữ "${c.querySelector('em').textContent}", còn ${Math.max(0, left).toFixed(1)} giây, mảng đen ${b.width ? Math.round(Math.max(0, 1 - (b.left - a.left) / a.width) * 100) : 0}%`; }).join(' | '); });
/** Cỡ cụm ô kỹ năng và icon, để so Chiến Giáp với quái vật. */
const size = () => page.evaluate(() => { const b = [...document.querySelectorAll('.inf-paw .card')].map((c) => c.getBoundingClientRect()), i = document.querySelector('.inf-paw .hand img').getBoundingClientRect(); return `cụm kỹ năng ${Math.round(b[0].width)}×${Math.round(b.at(-1).bottom - b[0].top)}, icon ${Math.round(i.width)}×${Math.round(i.height)}`; });
const clip = { x: w - Math.max(360, w * 0.27), y: h - 330, width: Math.max(360, w * 0.27), height: 330 };
const shot = async (n, full) => { console.log(n, '→', await read()); await page.screenshot({ path: `${dir}/${n}_${w}.png`, ...(full ? {} : { clip }) }); };
for (const f of forms) {
  await as(f);
  // Vừa vào trận trang có thể còn đứng khung: chờ HUD đổi đúng vai và chạy đều rồi mới bấm phím
  await page.waitForFunction((f) => document.querySelector('.inf-paw .hand img')?.src.includes(`/${f}_`), f);
  await page.evaluate(() => new Promise((ok) => { let n = 0, last = performance.now(); const tick = (t) => { n = t - last < 60 ? n + 1 : 0; last = t; if (n > 20) ok(); else requestAnimationFrame(tick); }; requestAnimationFrame(tick); }));
  console.log(f, await size()); await shot(`${f}_1_san_sang`, true);
  await page.keyboard.press('KeyE'); await page.waitForTimeout(100); if (['guardian', 'blade', 'thunder'].includes(f)) { await page.waitForFunction(() => { const r = window.__game.inf.rules, s = r.get(window.__game.player.id); return s.activeE > 0 && r.time > s.activeE + 0.15; }); await page.keyboard.press('KeyQ'); }
  await page.waitForTimeout(400); await shot(`${f}_2_vua_dung`);
  await page.waitForTimeout(3200); await shot(`${f}_3_dang_hoi`);
  // Tua sát lúc hồi xong rồi bắt khoảnh khắc loé sáng
  await page.evaluate(() => { const r = window.__game.inf.rules, s = r.get(window.__game.player.id); s.activeE = s.activeQ = 0; s.readyE = r.time + 0.25; if (s.readyQ) s.readyQ = r.time + 5; });
  await page.waitForFunction(() => document.querySelector('.inf-paw .card.just')); await shot(`${f}_4_vua_hoi_xong`);
}
await as('human');
await page.evaluate(() => { const g = window.__game, p = g.player, z = g.chars.find((c) => c !== p && c.alive), s = g.inf.rules.get(z.id); s.role = 'zombie'; s.cls = 'mutant'; z.team = 'orange'; g.infectionKill(p, z, { id: 'dao', name: 'Dao', kind: 'knife', slot: 'knife' }, false, false); });
await page.waitForTimeout(250);
console.log('bảng hạ gục bằng dao:', await page.evaluate(() => [...document.querySelectorAll('#killfeed .kf')].pop()?.querySelector('.w img')?.className));
await page.screenshot({ path: `${dir}/dao_ha_quai_${w}.png`, clip: { x: w - 420, y: 0, width: 420, height: 160 } });
await browser.close(); await server.close(); process.exit();
