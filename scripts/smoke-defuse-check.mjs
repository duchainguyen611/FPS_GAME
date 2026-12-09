// Kiểm tra: Thủ khói phủ bom rồi gỡ → bot Công còn sống có nhớ chỗ bom, xả súng vào khói không.
// Chạy trận bot đấu bot; mỗi lần có người Thủ bắt đầu gỡ bom thì thả một quả khói lên bom,
// ghi lại: câu bộ đàm, số phát bắn của Công đang xả, người gỡ có bị hạ trong khói không.
// Chạy: node scripts/smoke-defuse-check.mjs [số lần cần quan sát=4] [--map=hue]
import { createServer } from 'vite';
import { chromium } from 'playwright';

const want = Number(process.argv[2] ?? 4);
const mapArg = process.argv.find((a) => a.startsWith('--map='))?.slice(6);
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch {}
}
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  if (mapArg) await page.addInitScript((m) => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m })), mapArg);
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForTimeout(300);
  const out = await page.evaluate(async (want) => {
    const g = window.__game;
    const BotClass = g.bots[0].constructor;
    const log = [];
    let ev = null;
    const events = [];
    const setup = () => {
      g.running = false; g.humans = []; g.player.human = false; g.player.isPlayer = false;
      g.bots.push(new BotClass(g.player, g.settings.difficulty, g.brains[g.player.team]));
      for (const t of ['blue', 'orange']) g.brains[t].onSay = (c, text) => { if (ev && /smoke|Spray|Tapping|Defus/i.test(text)) ev.say.push(`${c.name}: ${text}`); };
    };
    setup();
    const tf = g.tryFire.bind(g);
    g.tryFire = (c, press) => {
      if (ev && c.team !== ev.defTeam) { const b = g.bots.find((x) => x.c === c); if (b && g.time < b.sprayUntil) ev.sprayShots++; }
      return tf(c, press);
    };
    const origKill = g.hud.kill.bind(g.hud);
    g.hud.kill = (k, v, w, head, ...rest) => { if (ev && v === ev.defuser) ev.killed = `${k?.name} hạ ${v.name} (${w})`; return origKill(k, v, w, head, ...rest); };
    let ticks = 0, round = -1;
    while (events.length < want && ticks < 60 * 60 * 120) {
      if (g.match.phase === 'over') { g.startMatch(); setup(); }
      if (g.match.round !== round) { round = g.match.round; if (ev) { events.push(ev); ev = null; } }
      g.running = true; g.tick(1 / 60); g.running = false; ticks++;
      // Dựng tình huống: bom đặt được 4 giây, còn người Công canh trong 30 m → một người Thủ tới sát bom,
      // khói phủ bom, 1,3 giây sau (khói nở) bắt đầu gỡ
      if (!ev && g.bomb.state === 'planted' && g.match.bombTimeLeft < 36) {
        const atk = g.chars.filter((c) => c.alive && c.team === g.bombTeam?.() || (c.alive && g.brains[c.team].side === 'attack'));
        const near = atk.filter((c) => c.pos.distanceTo(g.bomb.pos) < 30);
        const d = g.chars.find((c) => c.alive && g.brains[c.team].side === 'defend');
        if (near.length && d) {
          d.pos.set(g.bomb.pos.x + 0.6, g.bomb.pos.y, g.bomb.pos.z);
          d.vel?.set?.(0, 0, 0);
          g.grenades.spawnSmoke(g.bomb.pos.clone(), g.time);
          ev = { round, defTeam: d.team, defuser: d, attackersAlive: atk.length, startAt: g.time + 1.3, started: false,
            attDist: near.map((c) => c.pos.distanceTo(g.bomb.pos).toFixed(0) + 'm').join(','), say: [], sprayShots: 0, killed: null, reason: null };
        }
      }
      if (ev && !ev.started && g.time >= ev.startAt && ev.defuser.alive) {
        ev.defuser.pos.set(g.bomb.pos.x + 0.6, g.bomb.pos.y, g.bomb.pos.z);
        ev.started = g.startAction(ev.defuser, 'defuse');
      }
      if (ev && g.match.phase === 'end' && !ev.reason) ev.reason = g.match.lastRound?.reason ?? '?';
    }
    if (ev) events.push(ev);
    return events.map(({ defuser, defTeam, ...e }) => ({ ...e, defuser: defuser.name }));
  }, want);
  for (const e of out) console.log(JSON.stringify(e));
} finally { await browser.close(); await server.close(); }
