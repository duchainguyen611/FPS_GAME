// Đại Dịch: cửa hàng 7 nhóm, giọng đếm lùi, tiếng quái vật, phím B trong vòng; thêm ảnh sảnh giải trí. Trận thật trong trình duyệt thật.
// Chạy: node scripts/infection-shop-shots.mjs → production/qa/evidence/job-b-2026-12-25/ui_*.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) { try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ } }
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.on('pageerror', (e) => ok(false, e.stack?.slice(0, 400)));
page.setDefaultTimeout(120000);
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'on', music: 'off', ambient: 'off', volume: 0.5 })));
const shot = (n) => page.screenshot({ path: `${dir}/ui_${n}.png` }), ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms), key = async (k) => { await page.keyboard.press(k); await wait(180); };
try {
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.waitForSelector('#infection', { state: 'visible', timeout: 60000 }); await page.click('#infection'); await wait(6000); await shot('sanh_giai_tri_1600');
  await page.setViewportSize({ width: 1280, height: 720 }); await wait(600); await shot('sanh_giai_tri_1280'); await page.setViewportSize({ width: 1600, height: 900 });
  await ev(() => { const a = window.__game.audio; window.__said = []; window.__roar = 0; window.__siren = 0; const p = a.playAnnouncer.bind(a), r = a.monsterRoar.bind(a), s = a.siren.bind(a); a.playAnnouncer = async (n, g) => { const ok = await p(n, g); if (g !== 0) window.__said.push([n, ok]); return ok; }; a.monsterRoar = () => { window.__roar++; r(); }; a.siren = (n) => { window.__siren++; s(n); }; });
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.inf && window.__game.chars.length === 16, null, { timeout: 120000 });
  await wait(2500); await shot('dem_lui');
  const st = () => ev(() => ({ panel: window.__game.infHud.panel, title: document.querySelector('.inf-panel header b')?.textContent, n: document.querySelectorAll('.inf-guns button').length, gun: window.__game.player.slots.primary?.def.id, pistol: window.__game.player.slots.secondary?.def.id, nades: [...window.__game.player.grenades] }));
  await key('KeyB'); let a = await st(); ok(a.panel === 'shop' && a.n === 7, `B mở 7 nhóm (${JSON.stringify(a)})`); await shot('shop_7_nhom');
  await key('Digit1'); a = await st(); ok(a.title === 'SÚNG TRƯỜNG', `bấm 1 ra súng trường, ${a.n} khẩu`); await shot('shop_sung_truong');
  await key('Digit1'); const b = await st(); ok(b.n === 7 && b.gun !== a.gun, `bấm số lấy luôn ${b.gun}, về 7 nhóm`);
  await key('Digit6'); await shot('shop_sung_luc'); await key('Digit0'); a = await st(); ok(a.pistol && a.n === 7, `phím 0 lấy khẩu lục thứ 10: ${a.pistol}`);
  await key('Digit7'); await key('Digit1'); a = await st(); ok(a.nades.filter((x) => x === 'luuNo').length === 2 && a.nades.length === 4, `bấm thêm lựu nổ: ${a.nades}`); await key('Digit1'); a = await st(); ok(!a.nades.includes('luuNo'), `đủ 2 bấm nữa thì bỏ: ${a.nades}`); await key('Digit1'); await shot('shop_luu_dan'); await key('KeyB'); a = await st(); ok(a.panel === 'shop' && a.n === 7, 'B lùi về 7 nhóm'); await key('Digit3');
  await ev(() => { const i = [...document.querySelectorAll('.inf-guns button')]; i[1].click(); }); a = await st(); ok(a.gun === 'xm1014' || a.n === 7, `chuột bấm lấy ${a.gun}`);
  await key('KeyB'); a = await st(); ok(a.panel === null, 'B ở 7 nhóm: đóng');
  const all = await ev(async () => { const { SHOP_ITEMS } = await import('/src/ui/infectionHud.ts'), g = window.__game, bad = []; for (const id of SHOP_ITEMS.flat()) { const p = g.player; p.grenades = p.grenades.filter((x) => x !== id); g.inf.act('equip', id); if (![p.slots.primary?.def.id, p.slots.secondary?.def.id, ...p.grenades].includes(id)) bad.push(id); } return { n: SHOP_ITEMS.flat().length, bad }; });
  ok(!all.bad.length, `máy chủ nhận đủ ${all.n} món ${all.bad}`);
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'active', null, { timeout: 90000 }).catch(async () => console.log('KẸT', JSON.stringify(await ev(() => ({ ph: window.__game.inf.rules.phase, left: window.__game.inf.rules.timeLeft, paused: window.__game.paused, run: window.__game.running, fps: document.querySelector('#fps')?.textContent }))))); await wait(700); await shot('bung_dich');
  const v = await ev(() => ({ said: window.__said.filter((x) => x[0].startsWith('num')).map((x) => `${x[0].slice(4)}${x[1] ? '' : '!'}`), roar: window.__roar, siren: window.__siren }));
  ok(v.said.length >= 19 && v.said.at(-1) === '1' && !v.said.some((x) => x.endsWith('!')), `đọc lùi: ${v.said.join(' ')}`); ok(v.roar === 1 && v.siren === 0, `bùng dịch: gầm ${v.roar}, còi ${v.siren}`);
  await ev(() => { const g = window.__game, m = g.inf; if (!m.isHuman(g.player)) { const s = m.slot(g.player); s.role = 'human'; s.boss = false; } g.player.team = 'blue'; const f = m.rules.claw.bind(m.rules); m.rules.claw = (x, y, z) => (y === g.player.id ? 'none' : f(x, y, z)); });
  await key('KeyB'); ok((await st()).panel === null, 'đang là người trong vòng: B không mở bảng quái vật');
} catch (e) { ok(false, e.message); } finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} mục hỏng` : 'Đạt hết');
process.exit(fails ? 1 : 0);
