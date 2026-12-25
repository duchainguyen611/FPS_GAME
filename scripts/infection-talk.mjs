// Đại Dịch: ghi lại câu bộ đàm và chat của bot qua vài vòng thật, thử người chơi gõ chat ở từng vai.
// Chạy: node scripts/infection-talk.mjs [số vòng=3] → ảnh ở production/qa/evidence/job-b-2026-12-25/dai_dich_chat_radio*.png
import { createServer } from 'vite';
import { chromium } from 'playwright';
const rounds = Number(process.argv[2] ?? 3), dir = 'production/qa/evidence/job-b-2026-12-25';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.setDefaultTimeout(60000);
  page.on('pageerror', (e) => { fails++; console.log('LỖI TRANG', e.stack?.slice(0, 400)); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'on', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const g = window.__game; window.__log = [];
    const at = (c) => ({ t: +g.time.toFixed(1), r: g.inf?.rules.round, who: c.name, id: c.id, side: c.team === 'blue' ? 'người' : 'quái', me: c.isPlayer });
    const chat = g.showChat.bind(g), radio = g.teamRadio.bind(g);
    g.showChat = (c, tx, sc, em) => { window.__log.push({ k: 'chat', ...at(c), tx, sc }); chat(c, tx, sc, em); };
    g.teamRadio = (c, en, pg, em, vi, ur) => { window.__log.push({ k: 'radio', ...at(c), tx: vi ?? '', en }); radio(c, en, pg, em, vi, ur); };
  });
  await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.inf);
  // Người chơi không bị cào cho tới lúc thử
  await page.evaluate(() => { const g = window.__game, r = g.inf.rules, id = g.player.id, f = r.claw.bind(r); r.get(id).startedZombie = 99; r.claw = (a, b) => (b === id && !window.__cào ? 'none' : f(a, b)); });
  const say = async (text, all = false) => {
    const n = await page.evaluate(() => window.__log.length);
    await page.keyboard.press('Enter'); await page.waitForTimeout(120);
    const open = await page.evaluate(() => window.__game.chat.open);
    if (all) await page.keyboard.press('Tab');
    await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(2600);
    return { open, lines: await page.evaluate((n) => window.__log.slice(n), n) };
  };
  const skip = () => page.evaluate(() => { const r = window.__game.inf.rules; if (r.phase === 'prep') r.timeLeft = Math.min(r.timeLeft, 0.3); });
  await page.waitForTimeout(3000); await skip();
  await page.waitForFunction(() => window.__game.inf.rules.phase === 'active');
  await page.waitForTimeout(2200); await page.screenshot({ path: `${dir}/dai_dich_chat_radio.png` });
  const a = await say('cứu tôi');
  ok(a.open, 'Enter mở chat khi là người'); ok(a.lines.some((l) => l.k === 'chat' && !l.me && l.sc === 'team' && l.side === 'người' && /ở |hạ/.test(l.tx)), `đồng đội đáp: ${a.lines.filter((l) => !l.me && l.k === 'chat').map((l) => `${l.who}: ${l.tx}`).join(' | ')}`);
  const b = await say('gg', true); ok(b.lines.some((l) => !l.me && l.sc === 'all' && /gg/.test(l.tx)), 'chat cả phòng có bot đáp');
  await page.screenshot({ path: `${dir}/dai_dich_chat_radio_2.png` });
  const ping = await page.evaluate(async () => { const g = window.__game; let n = 0; for (let i = 0; i < 6; i++) { const k = window.__log.length; g.lastPing.clear(); g.playerPing(g.player); await new Promise((d) => setTimeout(d, 1100)); if (window.__log.slice(k).some((l) => l.k === 'radio' && !l.me && /Rõ/.test(l.tx))) n++; } return n; });
  ok(ping > 0, `ping: bot đáp ${ping}/6 lần`);
  await page.evaluate(() => { const g = window.__game, s = g.inf.slot(g.player); s.role = 'hero'; s.hero = 'blade'; });
  ok((await say('ok')).open, 'Enter mở chat khi là Hero');
  await page.evaluate(() => { const s = window.__game.inf.slot(window.__game.player); s.role = 'human'; s.hero = null; });
  // Thành quái vật
  const inf = await page.evaluate(() => { const g = window.__game, r = g.inf.rules, z = g.chars.find((c) => g.inf.isZombie(c) && !g.inf.turning(c)); if (r.phase !== 'active' || !z) return r.phase; window.__cào = true; r.get(g.player.id).serum = false; return r.claw(z.id, g.player.id); });
  await page.waitForTimeout(4200);
  await page.evaluate(() => window.__game.infHud.close());
  const zr = await page.evaluate(() => window.__game.inf.role(window.__game.player));
  if (zr === 'zombie' || zr === 'respawning') {
    const z = await say('cứu tôi');
    ok(z.open, `Enter mở chat khi là quái vật (${inf}, ${zr})`); ok(z.lines.filter((l) => l.k === 'chat' && l.sc === 'team').every((l) => l.side === 'quái') && z.lines.some((l) => !l.me && l.k === 'chat' && l.sc === 'team'), `chat đội chỉ phe quái: ${z.lines.filter((l) => !l.me && l.k === 'chat').map((l) => `${l.who}: ${l.tx}`).join(' | ')}`);
    await page.screenshot({ path: `${dir}/dai_dich_chat_radio_quai.png` });
  } else ok(false, `chưa thử được vai quái vật (${inf}, ${zr})`);
  const dead = await page.evaluate(() => { const g = window.__game, s = g.inf.slot(g.player); if (g.inf.rules.phase !== 'active') return false; s.role = 'eliminated'; g.player.alive = false; g.player.health = 0; return true; });
  if (dead) { await page.waitForTimeout(500); ok((await say('nt')).open, 'Enter mở chat khi đã bị loại'); } else console.log('BỎ QUA chat khi bị loại: vòng đã hết');
  // Nghe tiếp cho tới hết số vòng
  const end = Date.now() + rounds * 110e3;
  while (Date.now() < end && await page.evaluate((n) => { const r = window.__game.inf.rules; return r.round < n || r.phase === 'prep' || r.phase === 'active'; }, rounds)) { await skip(); await page.waitForTimeout(500); }
  await page.waitForTimeout(3000);
  const log = await page.evaluate(() => window.__log), T = await page.evaluate(() => window.__game.time);
  for (const l of log) console.log(`  v${l.r} ${String(l.t).padStart(6)}s ${l.k === 'chat' ? `CHAT[${l.sc}]` : 'RADIO'} (${l.side}) ${l.who}: ${l.tx}${l.en ? `  «${l.en}»` : ''}`);
  const bot = log.filter((l) => !l.me), min = T / 60, rate = (f) => (bot.filter(f).length / min).toFixed(1);
  console.log(`${bot.length} câu bot trong ${min.toFixed(1)} phút: bộ đàm phe người ${rate((l) => l.k === 'radio' && l.side === 'người')}/phút, phe quái ${rate((l) => l.k === 'radio' && l.side === 'quái')}/phút, chat ${rate((l) => l.k === 'chat')}/phút`);
} finally { await browser.close(); await server.close(); }
console.log(fails ? `${fails} HỎNG` : 'TẤT CẢ ĐẠT'); process.exitCode = fails ? 1 : 0;
