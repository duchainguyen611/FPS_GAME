// Chụp menu mua bản có bảng đội và thử mua súng giúp đồng đội. Chạy: node scripts/buymenu-team-shots.mjs [map=hue]
// → production/qa/evidence/buymenu-v2/{1-team,2-for-mate,3-after}.png
// Kiểm tra: (a) phím G "Mua giúp" trên thẻ bot đang nhờ → bot có súng, mình mất tiền;
// (b) phím E chọn đồng đội rồi chọn súng bằng số → mua cho người đó; (c) mình nhờ mua → bot giàu mua giúp sau ECON.giftDelay.
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [map = 'hue'] = process.argv.slice(2);
const dir = 'production/qa/evidence/buymenu-v2';
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, strictPort: false, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
let fails = 0;
const check = (ok, what) => { console.log(ok ? 'PASS' : 'FAIL', what); if (!ok) fails++; };
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => console.log('pageerror', e.message));
  await page.addInitScript((map) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'attack', map, quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off', showFps: 'off' })), map);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction((map) => !!window.__game && window.__game.map.id === map, map, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(1500);
  const ids = await page.evaluate(() => {
    const g = window.__game;
    const mates = g.chars.filter((c) => c.team === g.player.team && c !== g.player);
    g.player.money = 9000;
    mates.forEach((c, i) => { c.money = [1100, 8300, 7050, 400][i] ?? 500; });
    // Bot 0 nhờ mua AK-47 (như bot tự nhờ sau khi mua đồ đầu vòng)
    mates[0].buyReq = { id: 'ak47', at: g.time };
    // Lựu đạn để kiểm tra icon trên thẻ: mình 2 quả, một đồng đội 3 quả
    g.player.grenades = ['luuKhoi', 'luuChop', 'luuMoi'];
    mates[1].grenades = ['luuNo', 'luuChay', 'luuChop'];
    g.buyMenu.show(true);
    return mates.map((c) => c.id);
  });
  await page.waitForTimeout(2000);
  // Cả 4 đồng đội cùng nhờ mua: thẻ giữ chiều cao cố định, bảng đội không tràn
  await page.evaluate(() => {
    const g = window.__game;
    const mates = g.chars.filter((c) => c.team === g.player.team && c !== g.player);
    ['awp', 'galil', 'ak47'].forEach((id, i) => { mates[i + 1].buyReq = { id, at: g.time }; });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${dir}/0-all-ask.png` });
  const fit = await page.evaluate(() => {
    const t = document.getElementById('bm-team');
    const last = [...t.querySelectorAll('.bm-card')].pop().getBoundingClientRect();
    const h = [...t.querySelectorAll('.bm-card')].map((c) => Math.round(c.getBoundingClientRect().height));
    return { over: t.scrollHeight > t.clientHeight + 1, lastBottom: Math.round(last.bottom), teamBottom: Math.round(t.getBoundingClientRect().bottom), h, gifts: t.querySelectorAll('.bm-gift').length };
  });
  check(!fit.over && fit.lastBottom <= fit.teamBottom && new Set(fit.h).size === 1 && fit.gifts === 4, `4 người nhờ mua, bảng đội không tràn: ${JSON.stringify(fit)}`);
  await page.evaluate(() => {
    const g = window.__game;
    g.chars.filter((c) => c.team === g.player.team && c !== g.player).slice(1).forEach((c) => { c.buyReq = null; });
  });
  await page.waitForTimeout(600);
  await page.screenshot({ path: `${dir}/1-team.png` });
  check(await page.$$eval('#bm-team .bm-card', (e) => e.length) === 5, 'bảng đội có 5 thẻ');
  const nades = await page.$$eval('#bm-team .bm-card', (els) => els.map((e) => e.querySelectorAll('.bm-nades img').length));
  check(nades[0] === 3 && nades[2] === 3 && nades[1] === 0, `icon lựu trên thẻ: ${nades}`);
  check(await page.$$eval('#bm-team .bm-bomb', (e) => e.length) === 0, 'không còn hình bom trên thẻ');

  /** Mua bằng phím như người chơi: số cột rồi số món. */
  const buy = async (id) => {
    const [col, n] = await page.evaluate((id) => { const b = document.querySelector(`.bm-item[data-id="${id}"]`); return [b.closest('.bm-col').querySelector('.bm-k').textContent, b.firstElementChild.textContent]; }, id);
    await page.keyboard.press(`Digit${col}`); await page.waitForTimeout(80); await page.keyboard.press(`Digit${n}`);
  };
  // (a) Mua giúp theo yêu cầu
  await page.keyboard.press('KeyG');
  await page.waitForTimeout(300);
  const a = await page.evaluate((id) => { const g = window.__game; const c = g.chars.find((x) => x.id === id); return { gun: c.slots.primary?.def.id, req: c.buyReq, me: g.player.money }; }, ids[0]);
  check(a.gun === 'ak47' && !a.req && a.me === 9000 - 2700, `mua giúp theo yêu cầu: ${JSON.stringify(a)}`);

  // (b) Chọn thẻ đồng đội rồi click súng
  while (await page.evaluate(() => window.__game.buyMenu.target) !== ids[3]) { await page.keyboard.press('KeyE'); await page.waitForTimeout(80); }
  await page.waitForTimeout(300);
  await page.screenshot({ path: `${dir}/2-for-mate.png` });
  await buy('galil');
  await page.waitForTimeout(300);
  const b = await page.evaluate((id) => { const g = window.__game; const c = g.chars.find((x) => x.id === id); return { gun: c.slots.primary?.def.id, mateMoney: c.money, me: g.player.money, mine: g.player.slots.primary?.def.id ?? null }; }, ids[3]);
  check(b.gun === 'galil' && b.mateMoney === 400 && !b.mine, `mua cho đồng đội đang chọn: ${JSON.stringify(b)}`);

  // (c) Mình nhờ mua → bot giàu nhất mua sau một nhịp
  await page.keyboard.press('Backspace');
  await page.keyboard.press('KeyF'); await page.waitForTimeout(80); await buy('ak47');
  await page.waitForTimeout(400);
  const pending = await page.evaluate(() => window.__game.player.buyReq?.id ?? null);
  check(pending === 'ak47', 'yêu cầu của mình hiện trên thẻ');
  const said = await page.$$eval('#radio .rd.me', (e) => e.map((x) => x.textContent));
  check(said.some((t) => t.includes('Tôi muốn mua khẩu')), `radio khi nhờ mua: ${JSON.stringify(said)}`);
  await page.screenshot({ path: `${dir}/3-request.png` });
  await page.waitForTimeout(2500);
  const c = await page.evaluate(() => { const g = window.__game; return { gun: g.player.slots.primary?.def.id, req: g.player.buyReq }; });
  check(c.gun === 'ak47' && !c.req, `bot mua giúp mình: ${JSON.stringify(c)}`);
  await page.screenshot({ path: `${dir}/4-after.png` });
  // (d) Chuột: rê mũi tên tới nút rồi bấm; chuột phải là nhờ mua
  const mouse = async (sel, button = 'left') => {
    if (!(await page.evaluate(() => window.__game.input.locked))) { await page.evaluate(() => window.__game.input.lock()); await page.waitForTimeout(300); }
    await page.evaluate((sel) => { const c = window.__game.panelCursor, r = document.querySelector(sel).getBoundingClientRect(); c.update(true, r.x + r.width / 2 - c.x, r.y + r.height / 2 - c.y, true); }, sel);
    await page.waitForTimeout(100); await page.mouse.down({ button }); await page.mouse.up({ button }); await page.waitForTimeout(250);
  };
  await page.evaluate(() => { const g = window.__game; g.player.money = 9000; g.input.consumeMouse = () => ({ x: 0, y: 0 }); /* chuột thật của máy không được xen vào */ g.match.timer = 60; g.buyMenu.show(true); });
  await page.waitForTimeout(200);
  await mouse('.bm-item[data-id="deagle"]');
  await page.screenshot({ path: `${dir}/5-mouse.png` });
  check(await page.evaluate(() => window.__game.player.slots.secondary?.def.id) === 'deagle', 'chuột trái mua súng lục');
  await mouse(`.bm-card[data-tid="${ids[1]}"]`);
  check(await page.evaluate(() => window.__game.buyMenu.target) === ids[1], 'bấm thẻ đồng đội: mua cho người đó');
  await mouse(`.bm-card[data-tid="${ids[1]}"]`);
  await mouse('.bm-item[data-id="awp"]', 'right');
  check(await page.evaluate(() => window.__game.player.buyReq?.id) === 'awp', 'chuột phải: nhờ mua');
  await page.close();
} finally { await browser.close(); await server.close(); }
process.exitCode = fails ? 1 : 0;
