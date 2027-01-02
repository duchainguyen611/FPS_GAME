/** Súng tạo tác là khẩu cộng thêm: nhận ấn, bấm phím 1 thật hai lần, chụp tay và cột vũ khí; rồi hạ 8 quái con xem tiếng gục. node scripts/vuot-ai-sung-tao-tac.mjs [mã súng] */
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const id = process.argv[2] ?? 'forge_drum', dir = 'production/qa/evidence/vuot-ai/sung-tao-tac'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 5192, strictPort: true, watch: null, hmr: false }, logLevel: 'error', cacheDir: 'node_modules/.vite-vucda' }); await server.listen();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(90000); let bad = 0;
const ok = (c, m, more = '') => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m, more); };
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 400)); });
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda');
await p.waitForTimeout(2500); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
await p.evaluate(() => { setInterval(() => { const g = window.__game; g.paused = false; g.input.locked = true; if (g.vuc) for (const c of g.chars) g.vuc.slot(c).guard = g.vuc.time + 9; }, 50); });
const press = async (k) => { await p.keyboard.press(k, { delay: 80 }); };
const now = () => p.evaluate(() => { const c = window.__game.player, w = (q) => q && [q.def.id, q.mag, q.reserve]; return { cam: w(c.slots.primary), cat: w(c.stowed), o: c.current, rows: [...document.querySelectorAll('.wr')].map((e) => e.dataset.id + ':' + e.querySelector('kbd').textContent + ':' + (e.querySelector('b')?.textContent ?? '')) }; });
const shot = (n) => p.screenshot({ path: `${dir}/${id}_${n}.png` });
await p.waitForFunction(() => { const m = window.__game.vuc; return m.phase === 'prep' && m.time > 3; }); await p.waitForTimeout(1500);
await p.evaluate((id) => { const g = window.__game, m = g.vuc, s = m.slot(g.player); g.vucHud.close(); g.vucHud.seenRest = ''; m.jump(3); s.took = []; m.reward(); m.setPhase('gift', 25); s.offer = [id, ...s.offer.filter((x) => x !== id).slice(0, 3)]; }, id);
const old = (await now()).cam[0]; await p.waitForFunction((id) => window.__game.vucHud.panel === 'up' && document.querySelectorAll('.vd-panel .an-card').length === 4 && window.__game.vuc.slot(window.__game.player).offer[0] === id, id); await p.waitForTimeout(500); await shot('0-chon-an'); await press('Digit1');
await p.waitForFunction((id) => window.__game.vuc.slot(window.__game.player).took.includes(id), id, { timeout: 40000 }); await p.waitForTimeout(1800);
const a = await now(); ok(a.cam[0] === id && a.cat?.[0] === old && a.o === 'primary', 'nhận ấn: cầm súng tạo tác, cất súng cũ', JSON.stringify(a)); await shot('1-vua-nhan');
await press('Digit1'); await p.waitForTimeout(1500); const c = await now(); ok(c.cam[0] === old && c.cat[0] === id, 'bấm 1 lần nhất: về súng thường', JSON.stringify(c)); await shot('2-bam-1');
await press('Digit1'); await p.waitForTimeout(1500); const d = await now(); ok(d.cam[0] === id && d.cat[0] === old, 'bấm 1 lần hai: lại súng tạo tác', JSON.stringify(d.rows)); await shot('3-bam-1-lan-hai');
await press('Digit3'); await p.waitForTimeout(700); await press('Digit1'); await p.waitForTimeout(900); const e = await now(); ok(e.cam[0] === id && e.o === 'primary', 'cầm dao rồi bấm 1: rút khẩu dùng gần nhất');
for (let i = 0; i < 9; i++) await p.keyboard.press('Digit1', { delay: 25 }); await p.waitForTimeout(1200); const f = await now(); ok(new Set([f.cam[0], f.cat[0]]).size === 2 && f.cam[1] + f.cat[1] === d.cam[1] + d.cat[1], 'bấm dồn 9 lần: còn đủ hai khẩu và đạn', `${f.cam} | ${f.cat}`);
// Tám con gục cùng một khung
const cries = await p.evaluate(async () => { const g = window.__game, m = g.vuc, au = g.audio, real = au.mobCry, log = []; m.startWave(0); m.groups = []; m.mobs.clear(); await new Promise((r) => setTimeout(r, 1500));
  au.mobCry = function (...x) { log.push([+(performance.now() / 1000).toFixed(3), x[0], x[4]]); return real.apply(this, x); };
  const q = g.player.pos, l = []; for (let i = 0; i < 8; i++) { const o = m.mobs.add(Object.keys((await import('/src/game/vucDa/config.ts')).MOBS).find((k) => k.startsWith(m.kind)), q.x + 2 + (i % 4) * 0.8, q.z + 2 + Math.floor(i / 4)); o.lair = -1; l.push(o); }
  log.length = 0; const t = performance.now() / 1000; const def = g.player.weapon.def; for (const o of l) { o.hp = 1; m.shot(g.player, { kind: 'mob', id: o.id, part: 'body', t: 3 }, def, 1, { x: 0, z: -1 }); }
  await new Promise((r) => setTimeout(r, 1500)); au.mobCry = real; return { chet: l.filter((o) => o.hp <= 0).length, kind: m.kind, keu: log.map((x) => [+(x[0] - t).toFixed(2), x[1], x[2]]) }; });
ok(cries.chet === 8 && cries.keu.length >= 3 && cries.keu.length <= 4 && cries.keu.every((x) => x[2] === true && x[1] === cries.kind), '8 con gục cùng lúc: kêu cách nhau, đúng loài, nhường bộ định vị', JSON.stringify(cries));
console.log(bad ? `HỎNG ${bad}` : 'ĐẠT HẾT'); await b.close(); await server.close(); process.exit(bad ? 1 : 0);
