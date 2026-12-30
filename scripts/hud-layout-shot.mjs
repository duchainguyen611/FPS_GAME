// Ảnh bố cục HUD: Đại Dịch (người chưa / đã đầy năng lượng, Hero, 9 chủng quái vật) và cấp Vua súng, ở 1280×720 và 1920×1080, kèm khung chat đang mở.
// Chạy: node scripts/hud-layout-shot.mjs [số thứ tự lượt] [thư mục ra] → mặc định production/qa/evidence/job-b-2026-12-25/hud_*.png; in ra các ô đè lên nhau.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = process.argv[3] ?? 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
/** Các ô HUD đè lên nhau quá 2 px. */
const overlaps = () => {
  const textBox = (e) => { const r = document.createRange(); r.selectNodeContents(e); return r.getBoundingClientRect(); };
  const sel = ['#chat', '.inf-rage > div', '.inf-me > div', '.inf-line > div', '.inf-paw > div', '.inf-lv', '#gg-hud .gg-level', '#hudbar #vitals', '#hudbar #ammo', '#emblem', '#weaponbox', '#money-box', '#spectate', '#radio'];
  const box = sel.flatMap((s) => [...document.querySelectorAll(s)].map((e) => ({ s, r: s === '#spectate' ? textBox(e) : e.getBoundingClientRect(), t: e.textContent.trim() }))).filter((b) => b.r.width > 2 && b.r.height > 2 && (b.t || b.s === '#emblem'));
  const bad = [];
  for (let i = 0; i < box.length; i++) for (let j = i + 1; j < box.length; j++) { const a = box[i].r, b = box[j].r; if (box[i].s !== box[j].s && Math.min(a.right, b.right) - Math.max(a.left, b.left) > 2 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 2) bad.push(`${box[i].s} × ${box[j].s}`); }
  return bad.join(', ') || 'không';
};
const run = async (mode, w, h) => {
  const page = await browser.newPage({ viewport: { width: w, height: h } });
  page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 400)));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.setDefaultTimeout(90000); await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  await page.click('#tab-fun'); await page.click(mode); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
  await page.waitForTimeout(1500);
  const say = () => page.evaluate(() => { const g = window.__game; for (const t of ['cả đội giữ cửa điện nhé', 'có con đang trèo bên trái', 'ok']) g.showChat(g.chars[2], t, 'team'); });
  const shot = async (n) => { await page.waitForTimeout(350); await page.screenshot({ path: `${dir}/hud_${n}_${w}.png` }); console.log(n, w, 'đè nhau:', await page.evaluate(overlaps)); };
  if (mode !== '#infection') {
    await page.evaluate(() => { const g = window.__game; g.player.gg.level = 2; g.player.gg.kills = 3; g.player.roundKills = 4; });
    await say(); await page.waitForTimeout(6000); await shot('vua_sung');
    await page.evaluate(() => { const g = window.__game, p = g.player, a = g.chars.find((c) => c !== p && c.alive); p.isSpawnProtected = () => false; if (p.alive) g.applyDamage(a, p, a.weapon.def, 999, 1, 'chest', 5); });
    await page.waitForFunction(() => /Hồi sinh/.test(document.querySelector('#spectate').textContent), null, { timeout: 5000 }).catch(() => console.log('chưa thấy chữ hồi sinh')); await shot('vua_sung_hoi_sinh');
  } else {
    await page.evaluate(() => { const g = window.__game; g.paused = false; g.inf.bots.update = () => {}; const r = g.inf.rules; r.timeLeft = 0.05; });
    await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
    const as = (form, full) => page.evaluate(([form, full]) => {
      const g = window.__game, r = g.inf.rules, s = r.get(g.player.id), p = g.player, hero = ['guardian', 'blade', 'thunder'].includes(form);
      s.role = form === 'human' ? 'human' : hero ? 'hero' : 'zombie'; s.hero = hero ? form : null; s.cls = hero || form === 'human' ? 'mutant' : form; s.boss = form === 'boss'; s.offer = !!full; s.turnUntil = 0; [s.level, s.infections] = { mutant: [2, 3], shade: [3, 4], frenzy: [4, 7] }[form] ?? [1, 0]; s.readyE = form === 'ape' ? r.time + 8 : 0;
      p.team = s.role === 'zombie' ? 'orange' : 'blue'; p.alive = true; p.health = g.inf.maxHp(p) * (form === 'mist' ? 0.6 : 1); p.roundKills = 3; if (full) r.offerUntil = r.time + 15;
      document.querySelector('.inf-note').classList.remove('on');
    }, [form, full]);
    await say(); await as('human'); await shot('nguoi'); await as('human', true); await shot('nguoi_day_nang_luong'); 
    // Chiến Giáp: đủ kỹ năng, một kỹ năng đang hồi, một kỹ năng đang dùng
    await as('guardian'); await shot('hero_guardian');
    await as('blade'); await page.evaluate(() => { const r = window.__game.inf.rules, s = r.get(window.__game.player.id); s.readyE = r.time + 9; s.readyQ = 0; }); await shot('hero_blade');
    await as('thunder'); await page.evaluate(() => { const r = window.__game.inf.rules, s = r.get(window.__game.player.id); s.readyE = 0; s.activeQ = r.time + 5; }); await shot('hero_thunder');
    await page.evaluate(() => { const s = window.__game.inf.rules.get(window.__game.player.id); s.activeQ = s.readyQ = 0; });
    for (const f of w > 1300 ? ['boss', 'ape'] : ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy']) { await as(f); await shot(`quai_${f}`); }
  }
  await page.close();
};
// Lần lượt: ba trang cùng lúc làm trình duyệt nghẽn khi máy đang bận
const all = [['#infection', 1280, 720], ['#infection', 1920, 1080], ['#gungame', 1280, 720]];
for (const a of process.argv[2] ? [all[+process.argv[2]]] : all) await run(...a);
await browser.close(); await server.close();
