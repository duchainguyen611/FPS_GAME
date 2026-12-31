// Thử bộ trộn êm tai (src/audio/mix.ts) trong trận Vượt ải thật: vào ải là bật, ra là tắt, không lỗi, không vượt ngưỡng loa. Chạy: node scripts/vuot-ai-tron-game.mjs [ải=2]
import { createServer } from 'vite'; import { chromium } from 'playwright';
const n = Number(process.argv[2] ?? 2), server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda-tron' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding', '--disable-background-timer-throttling'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(40000); p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 400)));
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'on', music: 'off', ambient: 'off', volume: 0.7, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500);
const before = await p.evaluate(() => window.__game.audio.calm); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(2500);
const r = await p.evaluate(async (n) => {
  const { BOSS_IDS } = await import('/src/game/vucDa/zodiac.ts'), g = window.__game, m = g.vuc, A = g.audio, wait = (s) => new Promise((k) => setTimeout(k, s * 1000)), said = {}, tally = (o, k) => { const f = o[k].bind(o); o[k] = (...a) => { said[k] = (said[k] ?? 0) + 1; return f(...a); }; };
  for (const k of ['shot', 'bossSkill', 'bossSay', 'duck', 'explosion', 'mobSkill']) tally(A, k);
  g.paused = false; m.jump(n, BOSS_IDS[n - 1], 'boss'); m.boss.skipIntro(); m.scene = null; m.hurt = () => false;
  const keep = setInterval(() => { m.boss.hp = Math.max(m.boss.hp, m.boss.max * 0.8); for (const c of g.chars) c.health = 100; }, 50);
  // Thêm quái con đủ loại quanh người chơi; đếm số tiếng quái con kêu cùng lúc nhiều nhất
  const { MOBS } = await import('/src/game/vucDa/config.ts'), kinds = Object.keys(MOBS).filter((k) => MOBS[k].boss === BOSS_IDS[n - 1]); let together = 0, warned = 0;
  const ms = A.mobSkill.bind(A); A.mobSkill = (...a) => { if (a[3]) warned++; ms(...a); together = Math.max(together, A.mobSkills.filter((s) => s.end > A.ctx.currentTime).length); };
  const feed = setInterval(() => { const mid = m.midYard(); for (let i = m.mobs.list.length; i < 6; i++) m.mobs.add(kinds[Math.floor(Math.random() * kinds.length)], mid.x + i - 3, mid.z + 3); for (const o of m.mobs.list) o.hp = 1e6; }, 500);
  const an = A.ctx.createAnalyser(); an.fftSize = 32768; A.limiter.trim.connect(an); const a = new Float32Array(32768); let peak = 0, cut = 0, own = [9, 0], squad = [9, 0];
  for (let i = 0; i < 50; i++) { await wait(0.4); an.getFloatTimeDomainData(a); for (const v of a) peak = Math.max(peak, Math.abs(v)); cut = Math.min(cut, A.limiter.comp.reduction); for (const [k, r] of [['own', own], ['squad', squad]]) { const v = A.buses[k].gain.value; r[0] = Math.min(r[0], v); r[1] = Math.max(r[1], v); } }
  clearInterval(keep); clearInterval(feed); const on = A.calm; g.clearVucDa(); return { on, off: A.calm, limiter: !!A.limiter, state: A.ctx.state, said, together, warned, peak: +peak.toFixed(2), cut: +cut.toFixed(1), own: own.map((v) => +v.toFixed(2)), squad: squad.map((v) => +v.toFixed(2)), con: A.voices };
}, n);
console.log(JSON.stringify({ truoc: before, ...r })); await b.close(); await server.close(); process.exit(0);
