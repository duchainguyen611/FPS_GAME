// So não bot: não CŨ (src/ai/bot.ts + teamBrain.ts) đấu não MỚI theo cẩm nang (src/ai/pro/) — 5 đấu 5 toàn bot,
// chạy bằng logic game thật, không vẽ hình. Trận chẵn: não mới ở đội Cam; trận lẻ: đổi màu áo (công bằng khi
// người chơi / tên bot / điểm xuất phát khác nhau). Mỗi trận vẫn đổi phe sau vòng 12 như luật thường.
// Chạy: node scripts/brain-duel.mjs [số trận=2] [--map=hue|ha_noi|sai_gon] [--diff=easy|normal|hard]
import { createServer } from 'vite';
import { chromium } from 'playwright';

const matches = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 2);
const mapArg = process.argv.find((a) => a.startsWith('--map='))?.slice(6);
const diff = process.argv.find((a) => a.startsWith('--diff='))?.slice(7) ?? 'hard';

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch { /* thử trình duyệt khác */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
const total = { classic: { matches: 0, rounds: 0, atk: 0, def: 0, kills: 0, plants: 0, saves: 0 }, pro: { matches: 0, rounds: 0, atk: 0, def: 0, kills: 0, plants: 0, saves: 0 }, draws: 0 };
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript(({ m, d }) => {
    const k = 'diem-nong-settings';
    const cur = JSON.parse(localStorage.getItem(k) ?? '{}');
    localStorage.setItem(k, JSON.stringify({ ...cur, ...(m ? { map: m } : {}), difficulty: d, volume: 0, music: 'off', voice: 'off', ambient: 'off' }));
  }, { m: mapArg, d: diff });
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForTimeout(300);

  for (let i = 0; i < matches; i++) {
    const proTeam = i % 2 === 0 ? 'orange' : 'blue';
    const t0 = Date.now();
    const r = await page.evaluate(({ proTeam }) => {
      const g = window.__game;
      g.running = false;
      g.brainKinds = { blue: proTeam === 'blue' ? 'pro' : 'classic', orange: proTeam === 'orange' ? 'pro' : 'classic' };
      g.startMatch();
      // Nhân vật người chơi cũng do bot của đội đó điều khiển (5 đấu 5 toàn bot)
      g.humans = [];
      g.player.human = false;
      g.player.isPlayer = false;
      g.bots.push(g.brains[g.player.team].createBot(g.player, g.settings.difficulty));
      const kind = (t) => g.brains[t].kind;
      const stat = { classic: { kills: 0, saves: 0 }, pro: { kills: 0, saves: 0 } };
      const killFn = g.kill.bind(g);
      g.kill = (att, vic, ...rest) => { if (att && att.team !== vic.team) stat[kind(att.team)].kills++; return killFn(att, vic, ...rest); };
      // Đếm số lần đội bắt đầu save (startSave của não cũ và não mới)
      for (const t of ['blue', 'orange']) {
        const b = g.brains[t], ss = b.startSave.bind(b);
        b.startSave = (...a) => { if (!b.saving) stat[b.kind].saves++; return ss(...a); };
      }
      let ticks = 0;
      while (g.match.phase !== 'over' && ticks < 60 * 60 * 120) {
        g.running = true; g.tick(1 / 60); g.running = false; ticks++;
      }
      g.kill = killFn;
      const rounds = g.match.history.map((h) => ({ brain: kind(h.winner), side: h.winnerSide, planted: h.bombPlanted, reason: h.reason }));
      return { score: { classic: g.match.score[proTeam === 'blue' ? 'orange' : 'blue'], pro: g.match.score[proTeam] }, winner: g.match.matchWinner ? kind(g.match.matchWinner) : null, rounds, stat, map: g.map.id };
    }, { proTeam });
    const sec = ((Date.now() - t0) / 1000).toFixed(0);
    console.log(`Trận ${i + 1} (${r.map}, não mới = đội ${proTeam === 'blue' ? 'Xanh' : 'Cam'}): Cũ ${r.score.classic} – ${r.score.pro} Mới → ${r.winner === 'pro' ? 'MỚI thắng' : r.winner === 'classic' ? 'CŨ thắng' : 'hòa / dừng'}  [${sec}s]`);
    for (const k of ['classic', 'pro']) {
      const T = total[k];
      if (r.winner === k) T.matches++;
      for (const rd of r.rounds) {
        if (rd.brain !== k) continue;
        T.rounds++;
        if (rd.side === 'attack') T.atk++; else T.def++;
      }
      T.kills += r.stat[k].kills;
      T.saves += r.stat[k].saves;
    }
    for (const rd of r.rounds) if (rd.planted) { const atkBrain = rd.side === 'attack' ? rd.brain : rd.brain === 'pro' ? 'classic' : 'pro'; total[atkBrain].plants++; }
    if (!r.winner) total.draws++;
  }
  const row = (name, T) => `${name.padEnd(5)} | ${String(T.matches).padStart(4)} | ${String(T.rounds).padStart(5)} | ${String(T.atk).padStart(6)} | ${String(T.def).padStart(6)} | ${String(T.kills).padStart(5)} | ${String(T.plants).padStart(6)} | ${String(T.saves).padStart(4)}`;
  console.log('\nNão   | Trận | Vòng  | Vòng Công | Vòng Thủ | Hạ    | Đặt bom | Save');
  console.log(row('Cũ', total.classic));
  console.log(row('Mới', total.pro));
  if (total.draws) console.log(`Trận chưa phân thắng thua: ${total.draws}`);
} finally {
  if (errors.length) console.log('\nLỖI TRANG:\n' + errors.slice(0, 10).join('\n'));
  await browser.close();
  await server.close();
}
