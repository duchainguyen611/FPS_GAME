// Đại Dịch: vào trận thật từ sảnh trong trình duyệt thật, thử shop, lây nhiễm, chọn chủng, Hero, hạ zombie, bảng điểm, hết trận; đo nhịp khung hình.
// Chạy: node scripts/infection-check.mjs [số giây đo khung hình=20] → ảnh ở production/qa/evidence/infection/play/
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/infection/play', secs = Number(process.argv[2] ?? 20);
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of ['msedge', 'chrome', undefined]) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
let fails = 0; const errors = [];
const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
page.setDefaultTimeout(60000);
page.on('pageerror', (e) => { errors.push(e.message); console.log('LỖI TRANG', e.stack?.slice(0, 500)); });
page.on('console', (m) => { if (m.type() === 'error') { errors.push(m.text()); console.log('CONSOLE', m.text().slice(0, 300)); } });
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
const shot = (n) => page.screenshot({ path: `${dir}/${n}.png` }), ev = (f, a) => page.evaluate(f, a), wait = (ms) => page.waitForTimeout(ms);
/** Zombie yếu nhấp nháy, một bot người đâm bằng dao thật (tryFire) → loại hẳn. */
async function dao() {
  const r = await ev(async () => {
    const g = window.__game, m = g.inf, z = g.chars.find((c) => m.isZombie(c) && !m.turning(c)), h = g.chars.find((c) => m.isHuman(c));
    const f = g.player, y = f.pos.y; z.pos.set(f.pos.x - Math.sin(f.yaw) * 2.6, y, f.pos.z - Math.cos(f.yaw) * 2.6); z.spawnProtectedUntil = 0; z.health = 700; f.pitch = -0.05;
    h.pos.set(z.pos.x + 1.1, y, z.pos.z); h.yaw = Math.atan2(1, 0); h.pitch = -0.25; g.switchWeapon(h, 'knife'); window.__z = z; window.__h = h;
    const seen = new Set(); for (let i = 0; i < 40; i++) { seen.add(m.look(z)?.finish); await new Promise((d) => setTimeout(d, 20)); }
    return { finish: [...seen], ok: m.finishable(z) };
  });
  ok(r.ok && r.finish.includes('weak') && r.finish.includes('base'), `zombie còn ít máu nhấp nháy (${JSON.stringify(r)})`);
  await page.waitForFunction(() => window.__game.inf.look(window.__z)?.finish === 'weak', null, { polling: 'raf', timeout: 3000 }).catch(() => {}); await shot('16_nhap_nhay');
  const k = await ev(() => { const g = window.__game, h = window.__h, z = window.__z; h.pos.set(z.pos.x + 1.1, z.pos.y, z.pos.z); h.yaw = Math.atan2(1, 0); h.pitch = -0.25; h.drawEnd = h.nextFire = 0; h.semiReady = true; g.tryFire(h, true); return { vai: g.inf.role(z), máu: z.health, súng: h.weapon.def.id }; });
  ok(k.vai === 'eliminated', `một nhát dao kết liễu, không hồi sinh (${JSON.stringify(k)})`);
}
try {
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#tab-fun'); await page.click('#infection'); await wait(3500); await shot('01_sanh');
  await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.inf && window.__game.chars.length === 16, null, { timeout: 120000 });
  const s = await ev(() => { const g = window.__game, r = g.inf.rules; return { map: g.map.id, phase: r.phase, humans: r.survivors, left: r.timeLeft, names: new Set(g.chars.map((c) => c.name)).size }; });
  ok(s.map === 'co_lang' && s.phase === 'prep' && s.humans === 16 && s.names === 16, `vào trận: 16 người, Cổ Lăng, đang chuẩn bị (${JSON.stringify(s)})`);
  const looks = await ev(async () => { const { rosterOf } = await import('/src/game/roster.ts'); return new Set(window.__game.chars.map((c) => rosterOf(c.side === 'defend' ? 'police' : 'thief', c.id).id)).size; });
  ok(looks === 16, `16 nhân vật không trùng mẫu (${looks})`);
  await wait(1200); await shot('02_chuan_bi');
  await page.keyboard.press('KeyB'); await wait(400);
  ok(await ev(() => window.__game.infHud.panel === 'shop'), 'bấm B: mở cửa hàng'); await shot('03_cua_hang');
  const gun = await ev(() => { const b = [...document.querySelectorAll('#inf-hud [data-item]')].map((x) => x.dataset.item); window.__game.inf.act('equip', 'ak47'); return { n: b.length, prim: window.__game.player.slots.primary?.def.id }; });
  ok(gun.prim === 'ak47' && gun.n > 3, `đổi súng trong cửa hàng (${JSON.stringify(gun)})`);
  const tab = () => ev(() => document.querySelector('#inf-hud nav .on').textContent), prim = () => ev(() => window.__game.player.slots.primary?.def.id);
  const tabs = [await tab()]; for (const y of [100, 100, -100]) { await page.mouse.wheel(0, y); await wait(150); tabs.push(await tab()); }
  ok(tabs.join() === 'Súng trường,Tiểu liên,Súng săn,Tiểu liên', `lăn chuột đổi loại súng (${tabs.join(' → ')})`);
  await page.keyboard.press('Digit2'); await wait(200);
  ok(await ev(() => window.__game.player.slots.primary?.def.kind === 'smg'), `bấm số lấy ngay khẩu trong nhóm (${await prim()})`); await shot('03b_lan_chuot');
  await page.mouse.wheel(0, -100); await wait(150); await page.keyboard.press('Digit1'); await wait(150);
  await page.keyboard.press('KeyB'); await wait(200);
  // Hết chuẩn bị: người chơi giữ vai người, 3 zombie đầu
  // Bot không cào người chơi cho tới lúc thử (để kết quả lần nào cũng như nhau)
  await ev(() => { const r = window.__game.inf.rules, id = window.__game.player.id, f = r.claw.bind(r); r.get(id).startedZombie = 99; r.claw = (a, b) => (b === id && !window.__cào ? 'none' : f(a, b)); r.timeLeft = 0.1; });
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
  const z = await ev(() => { const r = window.__game.inf.rules; return { z: r.infectedLeft, boss: r.all().filter((x) => x.boss).length }; });
  ok(z.z === 3 && z.boss === 1, `bùng dịch: 3 zombie, 1 Chúa Dịch (${JSON.stringify(z)})`);
  ok(!(await ev(() => window.__game.inf.act('equip', 'awp') || window.__game.player.slots.primary?.def.id === 'awp')), 'đang đánh không đổi súng được');
  await wait(1500); await shot('04_bung_dich');
  // Đo khung hình khi bot đánh thật
  const fps = await ev((secs) => new Promise((done) => { const f = []; let l = performance.now(); const e = l + secs * 1000; const k = () => { const n = performance.now(); f.push(n - l); l = n; if (n < e) requestAnimationFrame(k); else { f.sort((a, b) => a - b); const q = (p) => +f[Math.floor(f.length * p)].toFixed(1); done({ fps: +(1000 / (f.reduce((a, b) => a + b, 0) / f.length)).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: +f.at(-1).toFixed(1), tren33: f.filter((x) => x > 33).length, khung: f.length, calls: window.__game.renderer.info.render.calls }); } }; requestAnimationFrame(k); }), secs);
  console.log('KHUNG HÌNH', JSON.stringify(fps)); await shot('05_dang_danh');
  await page.bringToFront(); await page.mouse.click(800, 450); await wait(300);
  await page.keyboard.down('Tab'); await wait(400);
  console.log('TAB', JSON.stringify(await ev(() => ({ isDown: window.__game.input.isDown('Tab'), focus: document.hasFocus(), lock: !!document.pointerLockElement, active: document.activeElement?.id }))));
  ok(await ev(() => !document.querySelector('.inf-board').classList.contains('hidden') && document.querySelectorAll('.inf-board tbody tr, .inf-board tr').length >= 16), 'giữ Tab: bảng 16 người'); await shot('06_bang_diem'); await page.keyboard.up('Tab');
  // Người chơi bị cào hai lần: mất huyết thanh rồi thành zombie tại chỗ
  await ev(() => { window.__game.infHud.event({ t: 'serum', id: window.__game.player.id, by: null }, window.__game.inf, window.__game.player); }); await wait(200); await shot('07c_trung_vuot');
  const inf = await ev(() => { const g = window.__game, m = g.inf, p = g.player; if (m.role(p) !== 'human') return { sẵn: m.role(p) }; g.__b = m.bots.update; m.bots.update = () => {}; window.__cào = true; const zb = g.chars.find((c) => m.isZombie(c) && !m.turning(c)), at = p.pos.clone(); const a = m.rules.claw(zb.id, p.id), b = m.rules.claw(zb.id, p.id); return { a, b, xê_dịch: p.pos.distanceTo(at) }; });
  await wait(150); ok(await ev(() => !!document.querySelector('.inf-scratch .inf-claw') && !!document.querySelector('.inf-kf .inf-claw')), 'bị cào: vệt cào trên màn hình, icon vết cào ở bảng hạ gục'); await shot('07b_vet_cao');
  await wait(350);
  const turn = await ev(() => { const g = window.__game, p = g.player; return { biến_đổi: g.inf.turning(p), bảng: g.infHud.panel, tốc_độ: p.speedMul, còn: +(g.inf.slot(p).turnUntil - g.inf.rules.time).toFixed(1) }; });
  ok(turn.biến_đổi && turn.bảng === 'class' && turn.tốc_độ === 0 && turn.còn > 0.8 && turn.còn < 3, `vừa bị cào: đứng biến đổi, bảng chọn chủng tự mở, đếm từ 3 giây (${JSON.stringify(turn)})`); await shot('07a_bien_doi');
  ok(await ev(() => { const g = window.__game; return g.inf.look(g.player)?.form === 'mutant' && document.getElementById('emblem').className === 'form zombie'; }), 'vừa bị cào đã là zombie số 1 (tay, ảnh đại diện), không còn tay người');
  await page.keyboard.press('KeyB'); await wait(120); await shot('07d_zombie_so_1'); await page.keyboard.press('KeyB');
  await page.keyboard.press('Digit7'); await wait(300);
  ok(await ev(() => { const g = window.__game; return !g.inf.turning(g.player) && g.inf.slot(g.player).cls === 'frenzy' && g.infHud.panel === null; }), 'bấm 7: hoá Cuồng Thi ngay, bảng đóng');
  await wait(200); ok(await ev(() => document.getElementById('emblem').className === 'form zombie'), 'ảnh đại diện đổi thành zombie');
  await wait(900); const role = await ev(() => { const g = window.__game; return { r: g.inf.role(g.player), hp: g.player.health }; });
  ok(role.r === 'zombie', `cào lần 1 mất huyết thanh, lần 2 hoá zombie (${JSON.stringify(inf)}, ${JSON.stringify(role)})`); ok(await ev(() => !document.querySelector('.inf-rage').innerHTML), 'thành zombie: thanh năng lượng mất'); await shot('07_la_zombie');
  await ev(() => { const g = window.__game; g.inf.skill(g.player, 'E'); g.inf.attack(g.player, false); }); await wait(180); await shot('08_zombie_cao');
  // Bị súng hạ: chọn chủng khi chờ, hồi sinh sau 5 giây
  await ev(() => { const g = window.__game, p = g.player, h = g.chars.find((c) => g.inf.isHuman(c)); p.spawnProtectedUntil = 0; g.applyDamage(h, p, h.weapon.def, 99999, 1, 'chest', 5); });
  await wait(700); ok(await ev(() => window.__game.inf.role(window.__game.player) === 'respawning'), 'súng hạ: chờ hồi sinh');
  if (!(await ev(() => window.__game.infHud.panel === 'class'))) await page.keyboard.press('KeyB'); await wait(300); await shot('09_chon_chung');
  await ev(() => window.__game.inf.act('class', 'ape'));
  await page.waitForFunction(() => window.__game.inf.role(window.__game.player) === 'zombie', null, { timeout: 9000 });
  ok(await ev(() => window.__game.inf.slot(window.__game.player).cls === 'ape'), 'hồi sinh đúng chủng đã chọn (Vượn Dịch)'); await wait(900); await shot('10_vuon_dich');
  // Vòng mới, ép còn 3 người gồm người chơi: cửa sổ Hero
  await ev(() => { window.__game.inf.rules.timeLeft = 0.05; });
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'result'); await wait(600); await shot('11_het_vong');
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'prep', null, { timeout: 12000 });
  await ev(() => { window.__game.inf.rules.timeLeft = 0.1; }); await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
  const hero = await ev(() => { const g = window.__game, m = g.inf, r = m.rules, me = g.player.id; const self = r.get(me); if (self.role === 'zombie') { self.role = 'human'; self.serum = true; self.boss = false; g.player.team = 'blue'; } for (const x of r.all()) x.turnUntil = 0; const zb = r.all().find((x) => x.role === 'zombie').id; for (const x of r.all()) if (x.role === 'human' && x.id !== me && r.survivors > 3) { r.claw(zb, x.id); r.claw(zb, x.id); } return r.survivors; });
  await page.waitForFunction(() => window.__game.inf.rules.get(window.__game.player.id).offer, null, { timeout: 5000 }).catch(() => ok(false, `không có cửa sổ Hero (còn ${hero})`));
  await wait(500); await shot('11b_thanh_day');   await page.keyboard.press('KeyE'); await wait(300); ok(await ev(() => window.__game.infHud.panel === 'hero'), 'còn 3 người, thanh đầy: bấm E mở chọn Hero'); await shot('12_chon_hero');
  await page.keyboard.press('KeyE'); await wait(250); ok(await ev(() => window.__game.infHud.panel === null && window.__game.inf.rules.get(window.__game.player.id).offer), 'bấm E lần nữa: đóng bảng, vẫn còn quyền biến hình');
  await page.keyboard.press('KeyE'); await wait(250); ok(await ev(() => window.__game.infHud.panel === 'hero'), 'bấm E lại: mở lại bảng Hero');
  await page.keyboard.press('Digit1'); await wait(1200);
  ok(await ev(() => window.__game.inf.isHero(window.__game.player) && window.__game.player.health === 2500), 'thành Hộ Vệ 2500 máu'); await shot('13_ho_ve');
  await ev(() => { const g = window.__game; g.inf.attack(g.player, false); }); await wait(170); await shot('14_ho_ve_chem');
  ok(await ev(() => document.getElementById('emblem').className === 'form hero'), 'ảnh đại diện đổi thành Hero');
  // Icon Hero chém: một nhát trúng, rồi một nhát hạ
  const cut = await ev(() => { const g = window.__game, m = g.inf, v = g.chars.find((c) => m.isZombie(c)); if (!v) return 'không có zombie'; m.rules.get(v.id).turnUntil = 0; v.spawnProtectedUntil = 0; v.health = 3000; m.hurtZombie(g.player, v, 300, 'hero', { id: 'dao', kind: 'knife', slot: 'knife', name: 'Dao' }, false); window.__v = v; return !!document.querySelector('.inf-cut .inf-sword'); });
  ok(cut === true, `Hero chém trúng: vệt chém ở tâm ngắm (${cut})`); await wait(90); await shot('14a_chem_trung');
  await wait(500); await ev(() => { const g = window.__game, v = window.__v; v.health = 10; v.spawnProtectedUntil = 0; g.inf.hurtZombie(g.player, v, 300, 'hero', { id: 'dao', kind: 'knife', slot: 'knife', name: 'Dao' }, false); });
  await wait(200); await shot('14b_ha_zombie'); ok(await ev(() => !!document.querySelector('.inf-cut .dead') && !!document.querySelector('#killfeed .inf-sword')), 'Hero hạ zombie: icon kiếm ở tâm ngắm và bảng hạ gục');
  const forms = await ev(async () => { const { creaturePortraitUrl } = await import('/src/game/portraits.ts'); const { FORMS } = await import('/src/game/infection/creature.ts'); const d = document.createElement('div'); d.id = '__f'; d.style.cssText = 'position:fixed;inset:0;z-index:999;background:#333;display:flex;flex-wrap:wrap;gap:12px;padding:20px'; d.innerHTML = FORMS.map((f) => `<div style="width:240px;color:#fff">${f}<br><img width="230" src="${creaturePortraitUrl(f)}"></div>`).join(''); document.body.append(d); return FORMS.every((f) => creaturePortraitUrl(f)); });
  await wait(200); await shot('17_anh_dai_dien'); await ev(() => document.getElementById('__f').remove()); ok(forms, 'đủ ảnh đại diện 8 chủng + 2 Hero');
  await dao();
  // Hero hạ → loại hẳn; hết vòng cuối → bảng kết quả
  const kill = await ev(() => { const g = window.__game, m = g.inf, v = m.rules.all().find((x) => x.role === 'zombie'); m.rules.zombieDown(v.id, g.player.id, 'hero'); return m.rules.get(v.id).role; });
  ok(kill === 'eliminated', `Hero hạ zombie: loại hẳn (${kill})`);
  await ev(() => { const r = window.__game.inf.rules; r.round = r.rounds; r.timeLeft = 0.05; });
  await page.waitForFunction(() => !window.__game.running || !document.getElementById('end')?.classList.contains('hidden'), null, { timeout: 30000 }).catch(() => {});
  await wait(1500); await shot('15_ket_qua'); ok(await ev(() => (document.getElementById('end-table')?.textContent ?? '').length > 50), 'bảng kết quả cuối trận có dữ liệu');
} catch (e) { fails++; console.log('HỎNG', e.message); await shot('99_loi').catch(() => {}); }
ok(!errors.length, `không lỗi trang (${errors.length})`);
console.log(fails ? `${fails} mục hỏng` : 'TẤT CẢ ĐẠT');
await browser.close(); await server.close(); process.exit(fails ? 1 : 0);
