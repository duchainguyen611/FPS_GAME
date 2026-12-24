// Bot chơi thử các chế độ giải trí (Vua súng / Tử chiến / Phòng tập) trên 4 map.
// Chạy: node production/qa/tools/bot-modes-test.mjs <gungame|deathmatch|practice> [giây=90] [map,map...]
// Ghi: pageerror, console error, khung (p50/p95/p99), hồi sinh treo, súng không bắn/nạp, đổi súng sai, kết thúc trận.
// Vua súng: sau phần chơi tự nhiên, ép mỗi súng trong LEVELS lên bot/người chơi, bắn hết băng và nạp lại.
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { writeFileSync, mkdirSync } from 'node:fs';
const mode = process.argv[2] ?? 'gungame';
const secs = Number(process.argv[3] ?? 90);
const maps = (process.argv[4] ?? 'hue,ha_noi,sai_gon,da_nang').split(',');
const MAP_IDX = { hue: 0, ha_noi: 1, sai_gon: 2, da_nang: 3 };
const server = await createServer({ server: { port: 0, hmr: false, watch: { ignored: ['**/*'] } }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, headless: false, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows', '--disable-background-timer-throttling'] }); break; } catch { /* thử tiếp */ }
}
const results = [];
try {
  for (const map of maps) {
    const errs = [];
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
    page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
    await page.addInitScript((m) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0, map: m })); }, map);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'commit', timeout: 300000 });
    await page.waitForFunction(() => !!window.__game, null, { timeout: 400000 });
    const t0 = Date.now();
    if (mode === 'practice') {
      await page.waitForSelector('#loading', { state: 'hidden', timeout: 400000 }).catch(() => {});
      await page.click('#practice'); await page.waitForTimeout(300);
      await page.selectOption('#practice-map', map);
      await page.click('#practice-start');
      await page.waitForFunction(() => window.__game?.running && window.__game.match.practice, null, { timeout: 180000 });
    } else {
      // Tử chiến/Vua súng chọn map ngẫu nhiên bằng Math.random: ép giá trị lúc bấm để chọn đúng map
      await page.click(mode === 'gungame' ? '#gungame' : '#deathmatch'); await page.waitForTimeout(300);
      await page.evaluate((i) => { window.__rnd = Math.random; Math.random = () => (i + 0.5) / 4; }, MAP_IDX[map]);
      await page.click('#dm-start');
      await page.waitForFunction(() => window.__game?.running && window.__game.match.phase === 'live', null, { timeout: 180000 });
      await page.evaluate(() => { if (window.__rnd) Math.random = window.__rnd; });
    }
    const loadMs = Date.now() - t0;
    await page.waitForTimeout(2000);
    await page.evaluate(() => {
      const g = window.__game, P = (window.__qa = { frames: [], fired: {}, reloads: {}, equips: {}, equipBad: [], respawnSlow: [], deadSince: {}, timeLeft: [], ggMaxLevel: 0, kills: 0 });
      const wrapC = (n, fn) => { const f = g[n]; if (typeof f !== 'function') return; g[n] = function (...a) { const r = f.apply(this, a); try { fn(a, r); } catch (e) { P.hookErr = String(e); } return r; }; };
      const fb = g.fireBullet; g.fireBullet = function (c, ...a) { const id = c.weapon.def.id; P.fired[id] = (P.fired[id] ?? 0) + 1; return fb.call(this, c, ...a); };
      const ml = g.melee; g.melee = function (c, ...a) { P.fired.dao = (P.fired.dao ?? 0) + 1; return ml.call(this, c, ...a); };
      const tg = g.throwGrenade; g.throwGrenade = function (c, ...a) { const id = c.weapon.def.id; P.fired[id] = (P.fired[id] ?? 0) + 1; return tg.call(this, c, ...a); };
      wrapC('startReload', ([c]) => { if (c.reloadEnd > 0) { const id = c.weapon.def.id; P.reloads[id] = (P.reloads[id] ?? 0) + 1; } });
      wrapC('ggEquip', ([c]) => { const { LEVELS } = P; const want = c.ggPick?.[c.gg.level]; const id = c.weapon?.def?.id; P.equips[id] = (P.equips[id] ?? 0) + 1; if (want && id !== want) P.equipBad.push({ who: c.name, want, got: id, lv: c.gg.level }); });
      wrapC('kill', () => { P.kills++; });
      let last = performance.now();
      const loop = (t) => { P.frames.push(t - last); last = t; requestAnimationFrame(loop); }; requestAnimationFrame(loop);
      P.iv = setInterval(() => {
        if (!g.running) return;
        P.timeLeft.push(+g.match.timeLeft.toFixed(1));
        for (const c of g.chars) {
          if (g.gunGame) P.ggMaxLevel = Math.max(P.ggMaxLevel, c.gg?.level ?? 0);
          if (!c.alive) { P.deadSince[c.id] ??= g.time; if (g.time - P.deadSince[c.id] > 12 && !c.isPlayer && (g.deathmatch || g.match.practice)) { P.respawnSlow.push({ who: c.name, dead: +(g.time - P.deadSince[c.id]).toFixed(1) }); P.deadSince[c.id] = g.time; } }
          else delete P.deadSince[c.id];
        }
      }, 1000);
      g.player.isSpawnProtected = () => true;
    });
    await page.waitForTimeout(secs * 1000);
    // Ép phủ súng: mỗi súng của Vua súng (hoặc kho súng thường) gắn cho bot, bắn hết băng rồi nạp
    let forced = null;
    if (mode !== 'practice') forced = await page.evaluate(async () => {
      const g = window.__game, out = { tested: 0, noFire: [], noReload: [], equipWrong: [], errs: [] };
      const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
      // Lấy danh sách cấp từ ggPick qua ggEquip: tìm LEVELS bằng cách thử từng cấp
      const ids = [['ak47', 'm4a1s', 'm4a4', 'galil', 'famas', 'sg553', 'aug'], ['m249', 'negev'], ['awp', 'ssg08', 'g3sg1', 'scar20'], ['mp7', 'mp9', 'mac10', 'bizon', 'mp5sd', 'ump45', 'p90'], ['nova', 'xm1014', 'mag7', 'sawedoff'], ['deagle', 'glock18', 'usp_s', 'p2000', 'p250', 'tec9', 'cz75', 'five_seven', 'dual_berettas', 'r8']];
      const list = ids.flatMap((ws, lv) => ws.map((w) => [lv, w]));
      const bots = g.chars.filter((c) => !c.isPlayer);
      for (let i = 0; i < list.length; i += bots.length) {
        const batch = list.slice(i, i + bots.length).map(([lv, w], k) => ({ lv, w, c: bots[k] }));
        for (const b of batch) {
          try {
            const c = b.c; if (!c.alive) g.respawnDeathmatch(c);
            c.gg ??= { level: 0, kills: 0 }; c.gg.level = b.lv; c.ggPick[b.lv] = b.w; g.ggEquip(c);
            if (c.weapon.def.id !== b.w) out.equipWrong.push(`${b.w}->${c.weapon.def.id}`);
            b.mag0 = c.weapon.mag; b.max = c.weapon.def.mag; c.spawnProtectedUntil = g.time + 30;
          } catch (e) { out.errs.push(b.w + ': ' + e.message); }
        }
        // bắn 1.5 s: gọi tryFire mỗi khung cho đến khi hết băng
        const tEnd = performance.now() + 2500;
        while (performance.now() < tEnd) { for (const b of batch) { try { b.c.semiReady = true; g.tryFire(b.c, true); } catch (e) { out.errs.push(b.w + ' fire: ' + e.message); } } await sleep(16); }
        if (!out.dbg) { const c = batch[0].c; out.dbg = { alive: c.alive, action: c.action ?? null, nf: +(c.nextFire - g.time).toFixed(2), de: +(c.drawEnd - g.time).toFixed(2), mag: c.weapon.mag, phase: g.match.phase, paused: g.paused, re: c.reloadEnd - g.time }; }
        for (const b of batch) { b.mag1 = b.c.weapon.mag; if (b.c.weapon.def.id === b.w && b.mag1 >= b.mag0) out.noFire.push(`${b.w}(mag ${b.mag0}->${b.mag1})`); try { g.startReload(b.c); b.started = b.c.reloadEnd > 0; } catch (e) { out.errs.push(b.w + ' reload: ' + e.message); } }
        await sleep(6000);
        for (const b of batch) { out.tested++; if (b.c.weapon.def.id === b.w && b.mag1 < b.max && !(b.started || b.c.weapon.mag > b.mag1)) out.noReload.push(`${b.w}(mag ${b.mag1}->${b.c.weapon.mag}/${b.max}, reserve ${b.c.weapon.reserve})`); }
      }
      return out;
    });
    // Kết thúc trận: tua thời gian còn 3 s, kiểm màn kết thúc hiện
    let ended = null;
    if (mode !== 'practice') {
      await page.evaluate(() => { window.__game.match.timeLeft = 3; });
      ended = await page.waitForFunction(() => !window.__game.running || window.__game.match.phase === 'over' || !document.getElementById('end-screen')?.classList.contains('hidden'), null, { timeout: 40000 }).then(() => true).catch(() => false);
    }
    const r = await page.evaluate(() => {
      const P = window.__qa, f = P.frames.slice(30).sort((a, b) => a - b), n = f.length, sum = f.reduce((a, b) => a + b, 0);
      const q = (p) => +f[Math.min(n - 1, Math.floor(n * p))].toFixed(1);
      const tl = P.timeLeft; let frozen = 0; for (let i = 1; i < tl.length; i++) if (tl[i] === tl[i - 1]) frozen++;
      return { frames: n, fps: +(n * 1000 / sum).toFixed(1), p50: q(0.5), p95: q(0.95), p99: q(0.99), max: Math.round(f[n - 1]), over33: f.filter((x) => x > 33).length, over50: f.filter((x) => x > 50).length,
        kills: P.kills, fired: P.fired, reloads: P.reloads, equipBad: P.equipBad.slice(0, 10), equipBadN: P.equipBad.length, respawnSlow: P.respawnSlow.slice(0, 10), respawnSlowN: P.respawnSlow.length, timerFrozenSamples: frozen, ggMaxLevel: P.ggMaxLevel, hookErr: P.hookErr, map: window.__game.map?.id ?? null, chars: window.__game.chars.length };
    });
    const row = { mode, loadMs, ...r, map, actualMap: r.map, forced, ended, errs: [...new Set(errs)].slice(0, 20), errN: errs.length };
    results.push(row);
    console.log(JSON.stringify(row));
    await page.close();
  }
} finally {
  mkdirSync('.scratch/qa', { recursive: true });
  writeFileSync(`.scratch/qa/bot-modes-${mode}-${maps.join('_')}.json`, JSON.stringify(results, null, 1));
  await browser?.close(); await server.close();
}
