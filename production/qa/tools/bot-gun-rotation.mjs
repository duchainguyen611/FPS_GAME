// QA: bot 5v5 đặt/gỡ bom, ép súng xoay vòng đủ 34 súng (không sửa src/).
// Chạy: node production/qa/tools/bot-gun-rotation.mjs <số vòng> --map=hue
// Mỗi vòng: khi vào pha live, mỗi bot i nhận súng GUNS[(round*10+i) % 34] (súng chính hoặc lục).
// Đo: số phát bắn (mag giảm), số lần nạp xong (mag tăng), lỗi trang, vòng kẹt, bot đứng im, AI p99.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const rounds = Number(process.argv[2] ?? 10);
const mapArg = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'hue';
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser; for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; } catch {} }
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}\n${(e.stack ?? '').split('\n').slice(0, 4).join('\n')}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.addInitScript((m) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m })); }, mapArg);
  await page.route('**/src/main.ts*', (route) => route.fulfill({ contentType: 'text/javascript', body: `
    import { Game, DEFAULT_SETTINGS } from './game/game.ts';
    import { newWeapon } from './game/character.ts';
    import { WEAPONS } from './game/weapons.ts';
    window.__newWeapon = newWeapon; window.__WEAPONS = WEAPONS;
    Game.prototype.frame = Game.prototype.prewarm = () => {};
    Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
    const settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('diem-nong-settings') || '{}') };
    window.__game = new Game(document.getElementById('game'), settings);` }));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(() => {
    const g = window.__game; document.body.style.display = 'none'; g.presentRoundStart = () => {};
    const sr = g.startRound.bind(g);
    g.startRound = () => {
      if (g.humans.length) { g.humans = []; g.player.human = g.player.isPlayer = false; g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty)); }
      sr();
    };
    g.startMatch();
  });
  const actual = await page.evaluate(() => window.__game.map.id);
  const out = await page.evaluate(async (rounds) => {
    const g = window.__game, NW = window.__newWeapon, W = window.__WEAPONS;
    const GUNS = Object.keys(W).filter((k) => ['rifle', 'smg', 'shotgun', 'sniper', 'pistol'].includes(W[k].kind));
    const stat = {}; for (const id of GUNS) stat[id] = { assigned: 0, shots: 0, reloads: 0, kills: 0 };
    const hk = g.hud.kill.bind(g.hud);
    g.hud.kill = (k, v, w, ...r) => { const id = k?.weapon?.def?.id; if (stat[id]) stat[id].kills++; return hk(k, v, w, ...r); };
    const CP = g.chars[0].constructor.prototype; const rs = CP.startReload, tw = CP.tickWeapon; const relStart = {}, relDone = {}, relLong = [];
    CP.startReload = function (t) { const id = this.weapon.def.id; const ok = rs.call(this, t); if (ok && stat[id]) { stat[id].reloadStart = (stat[id].reloadStart ?? 0) + 1; this.__rs = { id, t, need: this.weapon.def.reloadTime }; } return ok; };
    CP.tickWeapon = function (t, ...a) { const done = tw.call(this, t, ...a); const id = this.weapon.def.id; if (done && stat[id]) stat[id].reloadDone = (stat[id].reloadDone ?? 0) + 1;
      if (this.reloadEnd > 0 && this.__rs && t - this.__rs.t > this.__rs.need + 3 && !this.__rs.flag) { this.__rs.flag = true; relLong.push(this.name + ' ' + id + ' nạp quá ' + (this.__rs.need + 3).toFixed(1) + 's'); }
      if (this.reloadEnd === 0) this.__rs = null; return done; };
    const BotP = g.bots[0].constructor.prototype, TeamP = g.brains.blue.constructor.prototype;
    let cur = 0;
    for (const [P, n] of [[BotP, 'update'], [TeamP, 'update']]) { const f = P[n]; P[n] = function (...a) { const s = performance.now(); const r = f.apply(this, a); cur += performance.now() - s; return r; }; }
    const ai = [], tickMs = []; const res = []; const stuckRounds = []; let idle = 0; const idleLog = [];
    let played = 0, ticks = 0, lastPhase = '', roundTicks = 0, assignedRound = -1;
    const prevMag = new Map(); const still = new Map();
    while (played < rounds && ticks < 60 * 60 * 4 * rounds) {
      const m = g.match;
      if (m.phase === 'over') g.startMatch();
      if (m.phase === 'live' && assignedRound !== m.round) {
        assignedRound = m.round;
        g.chars.forEach((c, i) => {
          const id = GUNS[(played * 10 + i) % GUNS.length], d = W[id];
          const slot = d.kind === 'pistol' ? 'secondary' : 'primary';
          c.slots[slot] = NW(id); if (slot === 'secondary') delete c.slots.primary; c.current = slot; stat[id].assigned++;
          prevMag.set(c, { id, mag: c.slots[slot].mag });
        });
      }
      cur = 0; const t0 = performance.now();
      g.running = true; g.tick(1 / 60); g.running = false;
      tickMs.push(performance.now() - t0); ai.push(cur); ticks++; roundTicks++;
      if (m.phase === 'live') for (const c of g.chars) {
        const w = c.weapon, p = prevMag.get(c);
        if (c.alive && w && p && w.def.id === p.id) { if (w.mag < p.mag) stat[p.id].shots += p.mag - w.mag; else if (w.mag > p.mag) stat[p.id].reloads++; p.mag = w.mag; }
        else if (p && w && stat[w.def.id]) { p.id = w.def.id; p.mag = w.mag; }
        // bot đứng im > 20 s giữa vòng live khi chưa đặt bom (không tính phòng thủ giữ góc: ghi lại để xem)
        if (!c.alive) continue;
        const s = still.get(c) ?? { x: c.pos.x, z: c.pos.z, t: m.roundElapsed };
        if (Math.hypot(c.pos.x - s.x, c.pos.z - s.z) > 1) { s.x = c.pos.x; s.z = c.pos.z; s.t = m.roundElapsed; s.noted = false; }
        else if (m.roundElapsed - s.t > 25 && !s.noted) { s.noted = true; idle++; if (idleLog.length < 40) idleLog.push(`v${m.round} ${c.name} ${c.side ?? c.team} đứng im >25s ở (${c.pos.x.toFixed(1)},${c.pos.z.toFixed(1)}) bombPlanted=${m.bombPlanted}`); }
        still.set(c, s);
      }
      if (lastPhase !== 'end' && m.phase === 'end') { res.push(`v${m.round}: ${g.roundLog?.at(-1)?.reason ?? "?"} t=${m.roundElapsed?.toFixed?.(1)} ticks=${roundTicks}`); played++; roundTicks = 0; still.clear(); }
      if (roundTicks > 60 * 60 * 4) { stuckRounds.push(`v${m.round} phase=${m.phase} không kết thúc sau 4 phút`); played++; roundTicks = 0; }
      lastPhase = m.phase;
      if (ticks % 600 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    const pct = (a, q) => { const s = [...a].sort((x, y) => x - y); return s[Math.floor(s.length * q)] ?? 0; };
    return { relLong: relLong.slice(0, 20), res, stuckRounds, idle, idleLog, stat, ticks, ai: { mean: ai.reduce((a, b) => a + b, 0) / ai.length, p99: pct(ai, 0.99), max: Math.max(...ai) },
      tick: { mean: tickMs.reduce((a, b) => a + b, 0) / tickMs.length, p99: pct(tickMs, 0.99), max: Math.max(...tickMs), over16: tickMs.filter((x) => x > 16.7).length } };
  }, rounds);
  console.log(JSON.stringify({ map: actual, ...out, errors: errors.slice(0, 30), errorCount: errors.length }, null, 1));
} finally { await browser.close(); await server.close(); }
