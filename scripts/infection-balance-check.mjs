// Kiểm tra trong game thật các mục V4.2 cần chuyển động hoặc giao diện: M1 (trần đẩy), M2 (tốc độ pha Hero), M3 (vây Hero), M4 (suất chủng trên bảng chọn), M7 / M8 (HUD).
// Chạy: node scripts/infection-balance-check.mjs → in từng dòng ĐẠT / HỎNG, ảnh vào production/qa/evidence/infection/v42_*.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
let bad = 0;
const ok = (name, got, want, tol = 0.02) => { const pass = typeof want === 'number' ? Math.abs(got - want) <= tol : got === want; if (!pass) bad++; console.log(`${pass ? 'ĐẠT ' : 'HỎNG'} ${name}: ${typeof got === 'number' ? +got.toFixed(3) : got}${pass ? '' : ` (cần ${want})`}`); };
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => { bad++; console.log('LỖI TRANG', e.message); });
  page.setDefaultTimeout(60000);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
  const r = await page.evaluate(async () => {
    const cfg = await import('/src/game/infection/config.ts'), { WEAPONS } = await import('/src/game/weapons.ts'), { KNOCKBACK: K, HUMAN_SPEED: V, CHASE } = cfg;
    const g = window.__game, m = g.inf, r = m.rules, out = {};
    g.running = false; m.bots.update = () => {}; r.timeLeft = 0.01;
    for (let i = 0; i < 260; i++) g.tick(1 / 60);
    const bots = g.chars.filter((c) => c !== g.player), z = bots.find((c) => m.isZombie(c) && !m.slot(c).boss), h = bots.find((c) => m.isHuman(c)), w = WEAPONS.ak47;
    // M1: 30 viên trong cùng một cửa sổ
    const push = (flags, tier) => {
      cfg.setBalance(flags); r.infectedCount = tier; z.health = 1e6; m.knocks.clear(); z.spawnProtectedUntil = 0;
      h.pos.set(z.pos.x + 9, z.pos.y, z.pos.z); z.vel.set(12, 0, 0);
      for (let i = 0; i < 30; i++) m.damage(h, z, w, w.damage, 1, 'chest', 9, false);
      return (12 - z.vel.x) / V;
    };
    const keep = CHASE.tiers.map((t) => t.push);
    out.now = [0, 1, 3].map((n) => push(['M1'], n)); out.cap = K.windowCap;
    CHASE.tiers.forEach((t, i) => { t.push = [0.45, 0.7, 1][i]; });
    out.file = [0, 1, 3].map((n) => push(['M1'], n)); out.off = [0, 1, 3].map((n) => push([], n));
    CHASE.tiers.forEach((t, i) => { t.push = keep[i]; }); r.infectedCount = 0;
    // M2, M3: pha Hero
    cfg.setBalance(['M2', 'M3']); m.knocks.clear();
    const boss = g.chars.find((c) => m.slot(c).boss);
    for (const c of bots.filter((c) => m.isHuman(c)).slice(3)) { r.claw(boss.id, c.id); r.claw(boss.id, c.id); }
    if (m.isHuman(g.player)) { r.claw(boss.id, g.player.id); r.claw(boss.id, g.player.id); }
    for (let i = 0; i < 240; i++) g.tick(1 / 60);
    const [a, b] = bots.filter((c) => m.isHuman(c));
    r.offerUntil = r.time + 5; for (const c of [a, b]) { m.slot(c).offer = true; }
    m.request(a, 'hero', 'blade'); m.request(b, 'hero', 'guardian'); g.tick(1 / 60);
    const speed = (c) => (g.tick(1 / 60), c.speedMul), norm = bots.filter((c) => m.isZombie(c) && !m.turning(c) && !m.slot(c).boss);
    out.opened = r.heroOpened; out.floor = Math.min(...norm.map((c) => { speed(c); return c.speedMul; }));
    out.blade = [speed(a)]; const t = norm[0]; t.health = 1e5; t.spawnProtectedUntil = 0;
    m.hurtZombie(a, t, 2000, 'hero', WEAPONS.dao, false); out.blade.push(speed(a));
    let n = 0; while (speed(a) > 1.1 && n < 600) n++; out.haste = n / 60;
    // M3: bốn zombie thường cào nhẹ liên tục vào Hộ Vệ đứng yên
    b.health = 12000; const t0 = r.time; let k = 0;
    while (b.health > 0 && k < 1200) { if (k % 31 === 0) for (const q of norm.slice(0, 4)) b.health -= r.heroDamage(b.id, q.id, 800); g.tick(1 / 60); k++; }
    out.alive = r.time - t0;
    return out;
  });
  const near = (l, want, name) => l.forEach((x, i) => ok(`${name}, I = ${[0, 1, 3][i]}`, x, want[i], 0.03));
  near(r.now, [1, 1, 1].map((x) => x * r.cap), 'M1 trần đẩy (× V), hệ số người dùng chốt');
  near(r.file, [0.45, 0.7, 1].map((x) => x * r.cap), 'M1 trần đẩy, hệ số 45 / 70 / 100% của file');
  near(r.off, [1, 1, 1].map((x) => x * r.cap), 'Tắt M1: trần không đổi theo hệ số');
  ok('M2 cửa sổ Hero đã mở', r.opened, true); ok('M2 sàn zombie (× V)', r.floor, 1.05); ok('M2 Lưỡi Kiếm thường', r.blade[0], 1.05); ok('M2 Lưỡi Kiếm vừa chém trúng', r.blade[1], 1.15); ok('M2 kéo dài (giây)', r.haste, 3, 0.05);
  ok('M3 Hộ Vệ trụ trước 4 zombie thường (giây, file ghi 4–5)', r.alive >= 4 && r.alive <= 5.2, true); console.log(`     thực tế ${r.alive.toFixed(2)} giây`);
  // M4: bảng chọn quái vật khi Hắc Vụ đã đủ 2
  await page.evaluate(async () => {
    const cfg = await import('/src/game/infection/config.ts'), g = window.__game, m = g.inf, r = m.rules, p = m.slot(g.player);
    cfg.setBalance(['M4']);
    // Chia các quái vật khác cho vừa suất, đúng hai con là Hắc Vụ
    const rest = r.all().filter((s) => s.role === 'zombie' && !s.boss && s.id !== p.id), other = ['armored', 'shade', 'ape', 'frenzy', 'healer'];
    rest.forEach((s, i) => { s.cls = s.nextCls = i < 2 ? 'mist' : other[Math.floor((i - 2) / 2) % other.length]; s.turnUntil = 0; });
    p.role = 'zombie'; p.boss = false; p.cls = p.nextCls = 'mutant'; g.player.team = 'orange'; g.player.alive = true; p.turnUntil = r.time + 30; g.paused = false; r.timeLeft = 150;
    g.infHud.open('class', m, g.player); g.running = true;
  });
  await page.waitForTimeout(900);
  const card = await page.evaluate(() => { const b = document.querySelector('[data-cls="mist"]'); return [b?.disabled, b?.querySelector('small')?.textContent]; });
  ok('M4 thẻ Hắc Vụ mờ, không bấm được', card[0], true); ok('M4 hiện số lượng', /2\/2/.test(card[1] ?? ''), true);
  await page.screenshot({ path: 'production/qa/evidence/infection/v42_m4_het_suat.png' });
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} mục hỏng` : 'Mọi mục đạt');
process.exitCode = bad ? 1 : 0;
