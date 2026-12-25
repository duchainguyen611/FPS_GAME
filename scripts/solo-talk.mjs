// Tử chiến và Vua súng: ghi lại chat của bot trong trận thật, thử người chơi gõ chat, phút cuối và lúc hết trận.
// Chạy: node scripts/solo-talk.mjs [số giây nghe mỗi chế độ=75] → ảnh ở production/qa/evidence/job-b-2026-12-25/chat_{tu_chien,vua_sung}.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const secs = Number(process.argv[2] ?? 75), dir = 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
let fails = 0; const out = [];
async function run(name, start) {
  const o = [], ok = (c, m) => { if (!c) fails++; o.push(`${c ? 'ĐẠT ' : 'HỎNG'} ${name}: ${m}`); };
  const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
  page.setDefaultTimeout(90000);
  page.on('pageerror', (e) => { fails++; o.push('LỖI TRANG ' + e.stack?.slice(0, 400)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate((start) => {
    const g = window.__game, chat = g.showChat.bind(g); window.__log = []; window.__radio = 0;
    g.showChat = (c, tx, sc, em) => { window.__log.push({ t: +g.time.toFixed(1), who: c.name, me: c.isPlayer, tx, sc }); chat(c, tx, sc, em); };
    const emit = g.emit.bind(g); g.emit = (e) => { if (e.t === 'radio') window.__radio++; emit(e); };
    g[start]('hue'); document.getElementById('menu')?.classList.add('hidden');
  }, start);
  await page.waitForFunction(() => window.__game.running && window.__game.match.phase === 'live');
  const t0 = await page.evaluate(() => window.__game.time);
  await page.waitForTimeout(secs * 1000);
  const heard = await page.evaluate(() => ({ n: window.__log.filter((l) => !l.me).length, t: window.__game.time }));
  // Người chơi gõ
  await page.evaluate(() => window.__game.chat.start()); await page.waitForTimeout(150);
  await page.keyboard.type('gg'); await page.keyboard.press('Enter'); await page.waitForTimeout(2300);
  const i = await page.evaluate(() => window.__log.findIndex((l) => l.me));
  ok(i >= 0 && await page.evaluate((i) => window.__log.slice(i + 1).some((l) => /^gg/.test(l.tx)), i), 'người chơi gõ gg, có bot đáp');
  await page.screenshot({ path: `${dir}/chat_${name}.png` });
  await page.evaluate(() => { window.__game.match.timeLeft = 59; }); await page.waitForTimeout(3000);
  ok(await page.evaluate(() => window.__log.some((l) => /1 phút|phút cuối/.test(l.tx))), 'phút cuối có câu nhắc');
  const k = await page.evaluate(() => { window.__game.match.timeLeft = 5; return window.__log.length; }); await page.waitForTimeout(3500);
  ok((await page.evaluate((k) => window.__log.slice(k).filter((l) => /^gg/.test(l.tx)).length, k)) === 2, 'hết trận hai bot chào gg');
  const { log, radio } = await page.evaluate(() => ({ log: window.__log, radio: window.__radio }));
  ok(radio === 0 && log.every((l) => l.sc === 'all'), 'chỉ chat cả phòng, không bộ đàm');
  for (const l of log) o.push(`  ${String(l.t).padStart(6)}s ${l.me ? '*' : ' '}${l.who}: ${l.tx}`);
  o.push(`${name}: ${heard.n} câu bot trong ${(heard.t - t0).toFixed(0)} giây = ${(heard.n / ((heard.t - t0) / 60)).toFixed(1)} câu/phút`);
  out.push(o.join('\n'));
}
try { await Promise.all([run('tu_chien', 'startDeathmatch'), run('vua_sung', 'startGunGame')]); } finally { await browser.close(); await server.close(); }
console.log(out.join('\n')); console.log(fails ? `${fails} HỎNG` : 'TẤT CẢ ĐẠT'); process.exitCode = fails ? 1 : 0;
