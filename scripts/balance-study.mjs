// Nghiên cứu cân bằng map bằng mô phỏng bot đấu bot (logic game thật, không vẽ hình).
// Mỗi tiến trình chạy N trận trọn vẹn (đổi phe giữa hiệp, bot tự chọn lối đánh mỗi vòng) trên một map,
// số ngẫu nhiên cố định theo --seed nên chạy lại sau khi sửa map là CÙNG bộ kịch bản.
// Chạy: node scripts/balance-study.mjs --map=hue --matches=50 --seed=1 --out=production/qa/balance/raw/hue_1.json
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const map = arg('map', 'hue');
const matches = Number(arg('matches', 2));
const seed = Number(arg('seed', 1));
const out = arg('out', `production/qa/balance/raw/${map}_${seed}.json`);

const server = await createServer({ server: { port: 0, strictPort: false, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const url = server.resolvedUrls.local[0] + 'play/';
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--mute-audio'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt');
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  await page.addInitScript(([m, s]) => {
    localStorage.clear();
    localStorage.setItem('diem-nong-settings', JSON.stringify({ map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
    // Số ngẫu nhiên cố định (mulberry32) để cùng hạt giống → cùng kịch bản
    let a = s >>> 0;
    Math.random = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }, [map, seed * 7919 + 13]);
  await page.route('**/src/main.ts*', (route) => route.fulfill({
    contentType: 'text/javascript',
    body: `
      import { Game, DEFAULT_SETTINGS } from './game/game.ts';
      Game.prototype.frame = Game.prototype.prewarm = () => {};
      Game.prototype.buildMapScene = function () { return new this.scene.constructor(); };
      const settings = { ...DEFAULT_SETTINGS, ...JSON.parse(localStorage.getItem('diem-nong-settings') || '{}') };
      window.__game = new Game(document.getElementById('game'), settings);
    `,
  }));
  await page.goto(url, { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.evaluate(() => {
    const g = window.__game;
    document.body.style.display = 'none';
    g.presentRoundStart = () => {};
    const startRound = g.startRound.bind(g);
    g.startRound = () => {
      if (g.humans.length) {
        g.humans = [];
        g.player.human = g.player.isPlayer = false;
        g.bots.push(g.brains[g.player.team].createBot(g.player, g.botDifficulty));
      }
      startRound();
    };
    g.startMatch();
  });
  const actual = await page.evaluate(() => window.__game.map.id);
  if (actual !== map) throw new Error(`Muốn ${map}, nạp ${actual}`);

  const data = await page.evaluate(async (matches) => {
    const g = window.__game;
    g.running = false;
    const M = g.map;
    const CELL = 2;
    const N = Math.ceil(M.size / CELL);
    const cell = (x, z) => Math.max(0, Math.min(N - 1, Math.floor((x - M.origin) / CELL))) * N + Math.max(0, Math.min(N - 1, Math.floor((z - M.origin) / CELL)));
    const grid = () => new Array(N * N).fill(0);
    const G = { fights: grid(), deathAtk: grid(), deathDef: grid(), killFromAtk: grid(), killFromDef: grid() };
    const midZone = M.zones.find((z) => z.id === 'mid');
    const inRect = (r, x, z, pad = 0) => x >= r.minX - pad && x <= r.maxX + pad && z >= r.minZ - pad && z <= r.maxZ + pad;
    const rounds = [];
    const deaths = [];   // [x, z, phe nạn nhân 0 công/1 thủ, t, kx, kz, đứng yên, trả đòn, tiếp cận góc]
    let R = null;
    const atkTeam = () => (g.brains.blue.side === 'attack' ? 'blue' : 'orange');
    const side = (c) => (c.team === atkTeam() ? 0 : 1);
    // Lịch sử vị trí mỗi 0,5 s (để biết ai đứng yên khi bắn) và sát thương qua lại gần đây
    const hist = new Map();
    const lastHurtBy = new Map();   // `${vic}:${att}` → thời gian
    const ad = g.applyDamage.bind(g);
    g.applyDamage = (att, vic, def, base, pen, group, ...rest) => {
      if (R && att && vic && att !== vic && att.team !== vic.team && vic.alive && def.slot !== 'grenade' && !vic.isSpawnProtected(g.time)) {
        const t = g.match.roundElapsed;
        if (R.firstContact === null) { R.firstContact = t; R.fcX = (att.pos.x + vic.pos.x) / 2; R.fcZ = (att.pos.z + vic.pos.z) / 2; }
        G.fights[cell(att.pos.x, att.pos.z)]++; G.fights[cell(vic.pos.x, vic.pos.z)]++;
        lastHurtBy.set(`${vic.id}:${att.id}`, g.time);
      }
      return ad(att, vic, def, base, pen, group, ...rest);
    };
    const kf = g.kill.bind(g);
    g.kill = (att, vic, def, ...rest) => {
      if (R && vic.alive) {
        const s = side(vic), t = g.match.roundElapsed;
        (s === 0 ? G.deathAtk : G.deathDef)[cell(vic.pos.x, vic.pos.z)]++;
        let still = 0, back = 0, facing = 0;
        if (att && att !== vic && att.team !== vic.team) {
          (side(att) === 0 ? G.killFromAtk : G.killFromDef)[cell(att.pos.x, att.pos.z)]++;
          const h = hist.get(att.id);
          if (h && h.length >= 6) { const o = h[h.length - 6]; still = Math.hypot(att.pos.x - o[0], att.pos.z - o[1]) < 1.5 ? 1 : 0; }
          const lb = lastHurtBy.get(`${att.id}:${vic.id}`);
          back = lb !== undefined && g.time - lb < 5 ? 1 : 0;
          // Nạn nhân có quay mặt về phía kẻ bắn không (lệch < 45°)
          const dx = att.pos.x - vic.pos.x, dz = att.pos.z - vic.pos.z;
          const fx = -Math.sin(vic.yaw), fz = -Math.cos(vic.yaw);
          facing = (dx * fx + dz * fz) / (Math.hypot(dx, dz) || 1) > Math.cos(Math.PI / 4) ? 1 : 0;
          deaths.push([+vic.pos.x.toFixed(1), +vic.pos.z.toFixed(1), s, +t.toFixed(1), +att.pos.x.toFixed(1), +att.pos.z.toFixed(1), still, back, facing]);
        } else deaths.push([+vic.pos.x.toFixed(1), +vic.pos.z.toFixed(1), s, +t.toFixed(1), null, null, 0, 0, 0]);
      }
      return kf(att, vic, def, ...rest);
    };
    let hooked = null;
    const hookMatch = () => {
    hooked = g.match;
    const pl = g.match.plant.bind(g.match);
    g.match.plant = (...a) => {
      const ok = pl(...a);
      if (ok && R && R.plantT === null) {
        const car = g.chars.find((c) => c.alive && c.team === atkTeam() && g.inBombsite(c.pos.x, c.pos.z));
        R.plantT = g.match.roundElapsed; R.plantSite = car ? g.inBombsite(car.pos.x, car.pos.z) : null;
        // Thủ còn sống ở ngoài khu: theo dõi thời gian xoay về
        R.rot = g.chars.filter((c) => c.alive && c.team !== atkTeam() && !(R.plantSite && inRect(M.bombsites[R.plantSite], c.pos.x, c.pos.z, 3))).map((c) => ({ id: c.id, t: null }));
      }
      return ok;
    };
    const me = g.match;
    const er = me.endRound.bind(me);
    me.endRound = (winner, reason, ev) => {
      if (R) {
        R.winSide = me.sideOf[winner]; R.reason = reason; R.end = me.roundElapsed;
        R.rotTimes = R.rot.map((r) => r.t).filter((t) => t !== null);
        R.rotFail = R.rot.filter((r) => r.t === null).length;
        delete R.rot;
        rounds.push(R); R = null; played++;
      }
      return er(winner, reason, ev);
    };
    };
    const newRound = () => {
      const ab = g.brains[atkTeam()], db = g.brains[atkTeam() === 'blue' ? 'orange' : 'blue'];
      const routes = {};
      for (const b of g.bots) if (b.c.team === ab.team) {
        const as = ab.assignments.get(b.c.id);
        const via = as?.route?.length ? as.route[Math.floor(as.route.length / 2)] : null;
        const key = `${as?.site ?? '?'} qua ${via ? ab.placeName(via.x, via.z) : 'thẳng'}`;
        routes[key] = (routes[key] ?? 0) + 1;
      }
      R = { atkTeam: ab.team, atkPlay: ab.play, defPlay: db.play, routes, arrive: {}, firstContact: null, fcX: null, fcZ: null, plantT: null, plantSite: null, rot: [], half: g.match.round <= 12 ? 1 : 2 };
    };
    let played = 0, matchesDone = 0, ticks = 0, lastPhase = '';
    while (matchesDone < matches && ticks < 60 * 60 * 60 * 3 * matches) {
      if (g.match !== hooked) hookMatch();
      if (g.match.phase === 'over' && lastPhase !== 'over') { matchesDone++; if (matchesDone >= matches) break; g.startMatch(); if (g.match !== hooked) hookMatch(); }
      if (g.match.phase === 'live' && lastPhase !== 'live') newRound();
      lastPhase = g.match.phase;
      g.running = true; g.tick(1 / 60); g.running = false;
      ticks++;
      if (R && g.match.phase === 'live' && ticks % 15 === 0) {
        const t = g.match.roundElapsed;
        for (const c of g.chars) {
          if (!c.alive) continue;
          const h = hist.get(c.id) ?? []; if (ticks % 30 === 0) { h.push([c.pos.x, c.pos.z]); if (h.length > 8) h.shift(); } hist.set(c.id, h);
          if (c.team === R.atkTeam) {
            for (const s of M.sites) if (R.arrive[s] === undefined && inRect(M.bombsites[s], c.pos.x, c.pos.z)) R.arrive[s] = +t.toFixed(1);
            if (midZone && R.arrive.mid === undefined && inRect(midZone, c.pos.x, c.pos.z)) R.arrive.mid = +t.toFixed(1);
          } else if (midZone && R.arrive.midDef === undefined && inRect(midZone, c.pos.x, c.pos.z)) R.arrive.midDef = +t.toFixed(1);
        }
        if (R.plantSite) for (const r of R.rot) if (r.t === null) {
          const c = g.chars.find((x) => x.id === r.id);
          if (c?.alive && inRect(M.bombsites[R.plantSite], c.pos.x, c.pos.z, 3)) r.t = +(t - R.plantT).toFixed(1);
        }
      }
      if (g.match.phase !== 'live') hist.clear();
      if (ticks % 1200 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    return {
      map: M.id, origin: M.origin, size: M.size, cell: CELL, n: N, sites: M.sites,
      bombsites: M.bombsites, mid: midZone ?? null,
      shapes: M.boxes.filter((b) => b.maxY > 1.2 && b.maxY - b.minY > 0.8).map((b) => [+b.minX.toFixed(1), +b.minZ.toFixed(1), +b.maxX.toFixed(1), +b.maxZ.toFixed(1), +b.maxY.toFixed(1)]),
      callouts: M.callouts.map((c) => [c.name, c.x, c.z]),
      matches: matchesDone, rounds, deaths, grids: G,
    };
  }, matches);
  data.seed = seed;
  data.errors = errors.slice(0, 20);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, JSON.stringify(data));
  console.log(`${map} hạt ${seed}: ${data.matches} trận, ${data.rounds.length} vòng, lỗi trang ${errors.length} → ${out}`);
} finally {
  await browser.close();
  await server.close();
}
