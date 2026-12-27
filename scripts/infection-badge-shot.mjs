// Ảnh huy hiệu hạ gục Đại Dịch trong trận thật + đo đè HUD, qua đúng đường sự kiện của game (infectionKill, onEvent).
// Chạy: node scripts/infection-badge-shot.mjs [rộng] [cao] → production/qa/evidence/infection/huy-hieu/
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/infection/huy-hieu', w = +(process.argv[2] ?? 1280), h = +(process.argv[3] ?? 720);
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
await page.waitForTimeout(1200);
await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; g.inf.rules.timeLeft = 0.05; });
await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
/** Các ô HUD đè huy hiệu quá 2 px. */
const hit = () => {
  const a = document.querySelector('.inf-badge'), out = [];
  if (a.hidden) return 'KHÔNG HIỆN';
  const A = a.getBoundingClientRect();
  for (const s of ['.inf-me > *', '.inf-line > *', '.inf-lv > *', '.inf-paw > *', '.inf-rage > *', '.inf-top > *', '.inf-alert > *', '#hudbar #vitals', '#hudbar #ammo', '#weaponbox', '#chat', '#spectate', '#killfeed', '#radar', '#emblem'])
    for (const e of document.querySelectorAll(s)) { const b = e.getBoundingClientRect(); if (b.width > 2 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && Math.min(A.right, b.right) - Math.max(A.left, b.left) > 2 && Math.min(A.bottom, b.bottom) - Math.max(A.top, b.top) > 2) out.push(s); }
  return `${Math.round(A.left)},${Math.round(A.top)} ${Math.round(A.width)}×${Math.round(A.height)} | đè: ${out.join(', ') || 'không'}${document.querySelector('#killbanner.show') ? ' | CÒN BIỂU TƯỢNG CŨ' : ''}`;
};
const as = async (form) => { await page.evaluate((form) => {
  const g = window.__game, r = g.inf.rules, p = g.player, s = r.get(p.id), hero = ['guardian', 'blade', 'thunder'].includes(form);
  s.role = form === 'human' ? 'human' : hero ? 'hero' : 'zombie'; s.hero = hero ? form : null; s.cls = hero || form === 'human' ? 'mutant' : form; s.boss = form === 'boss'; s.turnUntil = 0;
  p.team = s.role === 'zombie' ? 'orange' : 'blue'; p.alive = true; p.health = g.inf.maxHp(p);
  document.querySelector('.inf-note').classList.remove('on'); g.infHud.badges.clear();
}, form); await page.waitForTimeout(400); };
const act = async (name, fn, arg) => {
  await page.evaluate(fn, arg); await page.waitForTimeout(330);
  const m = await page.evaluate(hit); await page.screenshot({ path: `${dir}/${name}_${w}.png` }); console.log(name, m); await page.waitForTimeout(1300);
};
const kill = ([gun, head]) => { const g = window.__game, W = g.inf.g.weaponDef?.(gun) ?? null; const p = g.player, z = g.chars.find((c) => c !== p && c.alive); const s = g.inf.rules.get(z.id); s.role = 'zombie'; s.cls = 'mutant'; z.team = 'orange'; g.infectionKill(p, z, W ?? { id: gun, name: gun, kind: gun === 'dao' ? 'knife' : gun === 'he' ? 'grenade' : 'rifle', slot: 'primary' }, head, false); };
const infect = (hero) => { const g = window.__game, p = g.player, v = g.chars.find((c) => c !== p && c.alive); g.inf.onEvent({ t: 'infected', id: v.id, by: p.id, wasHero: hero, how: 'claw' }); };
await as('human');
await act('1_ban_ha', kill, ['ak47', false]);
await act('2_headshot', kill, ['ak47', true]);
await page.evaluate(kill, ['ak47', false]); await page.waitForTimeout(420); await act('3_chuoi', kill, ['ak47', true]);
await act('4_dao_nguoi', kill, ['dao', false]);
await as('guardian'); await act('5_chem_ha', kill, ['dao', false]);
await as('boss'); await act('6_lay_nhiem', infect, false);
await as('frenzy'); await act('7_ha_chien_giap', infect, true);
// Quái bị hạ bởi người khác: không được hiện
await as('human');
console.log('người khác hạ:', await page.evaluate(() => { const g = window.__game, o = g.chars.filter((c) => c !== g.player && c.alive), z = o[1]; g.inf.rules.get(z.id).role = 'zombie'; z.team = 'orange'; o[0].team = 'blue'; g.inf.rules.get(o[0].id).role = 'human'; g.infectionKill(o[0], z, { id: 'ak47', name: 'AK', kind: 'rifle', slot: 'primary' }, true, false); return document.querySelector('.inf-badge').hidden ? 'không hiện (đúng)' : 'HIỆN SAI'; }));
// Giảm hiệu ứng: chỉ mờ vào / mờ ra; và hết giờ thì tự ẩn
await as('human');
console.log('giảm hiệu ứng:', await page.evaluate(async (src) => {
  const g = window.__game; g.settings.reducedFx = 'on'; g.infHud.reduced = true; (0, eval)(`(${src})`)(['ak47', true]);
  const b = document.querySelector('.inf-badge'), n = b.getAnimations({ subtree: true }).length, shown = !b.hidden; await new Promise((r) => setTimeout(r, 1500));
  g.settings.reducedFx = 'off'; g.infHud.reduced = false; return `${shown ? 'hiện' : 'KHÔNG HIỆN'}, ${n} hoạt ảnh, sau 1,5 s ${b.hidden ? 'đã ẩn' : 'CÒN HIỆN'}`;
}, kill.toString()));
// Biển Quái Trùm đứng giữa màn hình: vệt chém và vết cào phải nhạt đi
await as('guardian');
console.log('biển tên giữa màn hình:', await page.evaluate(async () => {
  const g = window.__game, p = g.player, z = g.chars.find((c) => c !== p && c.alive), s = g.inf.rules.get(z.id); s.role = 'zombie'; s.cls = 'boss'; s.boss = true; s.turnUntil = 0; z.team = 'orange'; z.health = 9999;
  const root = document.getElementById('inf-hud'), was = root.classList.contains('plate-mid');
  const hold = setInterval(() => { z.pos.set(p.pos.x - Math.sin(p.yaw) * 9, p.pos.y, p.pos.z - Math.cos(p.yaw) * 9); p.pitch = 0; }, 8);
  await new Promise((r) => setTimeout(r, 500)); clearInterval(hold);
  return `trước ${was}, khi có biển ${root.classList.contains('plate-mid')}, độ rõ vệt chém ${getComputedStyle(root.querySelector('.inf-cut')).opacity}`;
}));
await browser.close(); await server.close();
