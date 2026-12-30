/** Vượt ải thật: ghi lại giọng đếm lùi game phát ra ở chuẩn bị, nghỉ giữa hiệp, trước boss, chọn ấn, và tiếng của vài súng mới. Dùng: node scripts/vuot-ai-dem-giong.mjs */
import { chromium } from 'playwright';
import { createServer } from 'vite';
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' }); await server.listen();
const base = `http://localhost:${server.httpServer.address().port}/`;
let b; for (const channel of ['msedge', undefined, 'chrome']) { try { b = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] }); break; } catch {} }
let bad = 0; const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
try {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(180000); page.on('pageerror', (e) => ok(false, 'lỗi trang: ' + e.message));
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'on', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(base + 'play/'); await page.waitForFunction(() => !!window.__game); await page.click('#tab-fun'); await page.click('#vucda');
  await page.evaluate(() => { const a = window.__game.audio, f = a.playAnnouncer.bind(a); window.__said = []; a.playAnnouncer = async (n, g) => { const r = await f(n, g); if (g !== 0) window.__said.push(`${n.replace('num_', '')}${r ? '' : '(thiếu file)'}`); return r; }; });
  await page.click('#dm-start'); await page.waitForFunction(() => window.__game.running && window.__game.vuc);
  await page.evaluate(() => { const g = window.__game; g.input.locked = true; setInterval(() => { g.paused = false; for (const c of g.chars) g.vuc.slot(c).guard = g.time + 9; }, 50); });
  const heard = async (name, want, arrange) => {
    if (arrange) await page.evaluate(arrange);
    const from = await page.evaluate((k) => { if (k) window.__said.length = 0; return window.__game.vuc.phase; }, !!arrange);
    await page.waitForFunction((p) => window.__game.vuc.phase !== p, from); await page.waitForTimeout(500);
    const got = await page.evaluate(() => window.__said.splice(0).join(' ')); ok(got === want, `${name}: ${got}`);
  };
  const down = (n) => Array.from({ length: n }, (_, i) => n - i).join(' ');
  await heard('chuẩn bị', `${down(20)} go`);
  await heard('nghỉ giữa hiệp', `${down(8)} go`, () => { const m = window.__game.vuc; m.wave = 0; m.setPhase('gap', 8); });
  await heard('trước boss', down(10), () => { window.__game.vuc.setPhase('station', 11); });
} catch (e) { ok(false, e.message); } finally { await b.close(); await server.close(); }
console.log(bad ? `${bad} mục hỏng` : 'Đạt hết'); process.exit(bad ? 1 : 0);
