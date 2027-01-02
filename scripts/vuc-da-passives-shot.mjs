/** Hàng icon nhỏ của ấn tự chạy ở góc nhìn thứ nhất: nạp đạn thật rồi chụp lúc ấn có hiệu lực, lúc hồi, xem có đè ô nào không: node scripts/vuc-da-passives-shot.mjs */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuot-ai/icon-an-tu-chay'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(90000); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
await p.waitForFunction(() => { const g = window.__game, m = g.vuc; if (!g.running || !m || !(m.openT > 0.3)) return false; g.paused = false; g.input.locked = true; m.openEnd = 0; return true; }, null, { polling: 50 }); await p.waitForFunction(() => !document.body.classList.contains('vuc-scene'));   // bỏ qua phim mở màn: đang chiếu phim thì HUD ẩn
await p.evaluate(() => {
  const g = window.__game, m = g.vuc; m.jump(5); m.startWave(0); m.slot(g.player).took = ['hot_swap', 'iron_fan', 'boar_arm', 'snake_shed', 'sun_crest', 'rat_coin', 'bull_horn', 'med_beacon'];
  setInterval(() => { g.paused = false; g.input.locked = true; for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.vuc.time + 9; }, 50);
});
const row = () => p.evaluate(() => [...document.querySelectorAll('.vd-pas > div')].map((e) => `${e.dataset.id}:${e.className}${e.querySelector('b').textContent}`).join(' '));
await p.waitForTimeout(400); ok((await row()).split(' ').every((v) => v.endsWith(':idle')), 'chưa có gì chạy: icon nào cũng tối ' + await row());
await p.evaluate(() => { window.__game.player.weapon.mag = 2; }); await p.keyboard.press('KeyR', { delay: 80 });
ok(await p.waitForFunction(() => document.querySelector('.vd-pas .on[data-id=hot_swap]'), null, { timeout: 12000 }).then(() => true, () => false), 'nạp đạn xong: icon Bật Khóa sáng'); console.log('  ', await row());
const all = () => p.evaluate(() => { const g = window.__game, m = g.vuc, s = m.slot(g.player), t = m.time, set = (id, v) => Object.assign(m.gifts.of(s, id), v); set('hot_swap', { until: t + 2.6, cd: t + 9 }); set('iron_fan', { n: 1 }); set('boar_arm', { cd: t + 7.4, until: 0 }); set('snake_shed', { cd: t + 17.5, until: 0 }); set('sun_crest', { until: t + 4 }); });
for (const [w, h] of [[1920, 1080], [1366, 768], [1280, 720]]) {
  await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(700); await all(); await p.waitForTimeout(500); await p.screenshot({ path: `${dir}/${w}x${h}.png` });
  const hit = await p.evaluate(() => { const r = (q) => [...document.querySelectorAll(q)].map((e) => e.getBoundingClientRect()).filter((v) => v.width && v.height), a = r('.vd-pas > div'); return ['.vd-bag', '.vd-skills > div', '.vd-tip', '.vd-use', '#vitals', '#ammo', '#emblem', '#weaponbox', '#chat-row', '#radio', '.vd-obj', '#crosshair'].filter((q) => r(q).some((v) => a.some((u) => u.left < v.right && u.right > v.left && u.top < v.bottom && u.bottom > v.top))); });
  ok(!hit.length, `${w}x${h}: ${await row()} · không đè ô nào ${hit}`);
}
await p.evaluate(() => { const g = window.__game, m = g.vuc, s = m.slot(g.player); for (const id of s.took) Object.assign(m.gifts.of(s, id), { cd: 0, until: 0, n: 0 }); }); await p.waitForTimeout(1500); ok((await row()).split(' ').every((v) => /:idle( back)?$/.test(v) || v === 'back'), 'hồi hết: icon lại tối');
// Phím H: bảng ấn của riêng mình, đủ 11 ấn kèm mô tả; ~ là bảng của đội. Bấm phím thật
await p.evaluate(async () => { const { GIFTS } = await import('/src/game/vucDa/an.ts'), g = window.__game, long = Object.keys(GIFTS).sort((a, b) => GIFTS[b].effect.length - GIFTS[a].effect.length), s = g.vuc.slot(g.player); g.vuc.run.seals = 11; s.took = [...long.filter((i) => GIFTS[i].manual).slice(0, 4), ...long.filter((i) => !GIFTS[i].manual).slice(0, 7)]; });
const panel = () => p.evaluate(() => window.__game.vucHud.panel), key = async (k) => { await p.keyboard.press(k, { delay: 80 }); await p.waitForTimeout(350); };
for (const [w, h] of [[1280, 720], [1366, 768], [1920, 1080]]) {
  await p.setViewportSize({ width: w, height: h }); await key('KeyH'); await p.waitForTimeout(400); await p.screenshot({ path: `${dir}/H_${w}x${h}.png` });
  const f = await p.evaluate(() => { const e = document.querySelector('.vd-panel'), r = e.getBoundingClientRect(); return { n: e.querySelectorAll('.ts-own').length, cut: e.scrollHeight - e.clientHeight, out: r.top < 0 || r.bottom > innerHeight, wide: [...e.querySelectorAll('.ts-own *')].some((q) => q.scrollWidth > q.clientWidth + 1 && q.clientWidth) }; });
  ok(await panel() === 'mine' && f.n === 11 && f.cut <= 1 && !f.out && !f.wide, `${w}x${h}: H mở ấn của bạn ${JSON.stringify(f)}`); await key('Backquote'); ok(await panel() === 'seals', '~ đổi sang bảng của đội'); await key('KeyH'); ok(await panel() === 'mine', 'H đổi lại'); await key('KeyH'); ok(await panel() === null, 'H lần nữa thì đóng');
}
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
