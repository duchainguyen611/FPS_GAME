/**
 * Bộ đàm không cần mạng: vào trận thật, chặn mọi địa chỉ ngoài máy, giả máy không có giọng đọc nào, tải xong thì cắt hẳn mạng;
 * ghi lại chữ hiện ở radio và tiếng thật sự phát ra. Ảnh: production/qa/evidence/bo-dam-20270102.
 *   node scripts/radio-offline-check.mjs [loi|daidich|vuotai] [giây]
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const mode = process.argv[2] ?? 'loi', secs = Number(process.argv[3] ?? 45), dir = 'production/qa/evidence/bo-dam-20270102'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, ws: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-radio-${mode}` }); await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required'] });
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } }), page = await context.newPage(); page.setDefaultTimeout(90000); const outside = [];
page.on('pageerror', (e) => ok(false, e.stack?.slice(0, 300)));
await context.route('**/*', (r) => { const u = new URL(r.request().url()); if (/^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname) || u.protocol === 'data:' || u.protocol === 'blob:') return r.continue(); outside.push(u.hostname); return r.abort(); });
await page.addInitScript(() => { localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'on', music: 'off', ambient: 'off', volume: 0.5, difficulty: 'normal', map: 'da_nang' })); speechSynthesis.getVoices = () => []; speechSynthesis.speak = () => { (window.__device ??= []).push(1); }; });
try {
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => !!window.__game);
  await page.evaluate(() => {
    const g = window.__game, radio = g.hud.radio.bind(g.hud), talk = g.audio.talk.bind(g.audio), say = g.voice.say.bind(g.voice), tell = g.voice.announce.bind(g.voice); window.__radio = []; window.__said = []; window.__asked = [];
    g.hud.radio = (n, t, ...r) => { window.__radio.push(`${n}: ${t}`); radio(n, t, ...r); };
    g.audio.talk = (c, ...r) => { const q = talk(c, ...r); let top = 0; for (const { buf } of c) for (const v of buf.getChannelData(0)) top = Math.max(top, Math.abs(v)); window.__said.push({ who: window.__seat, secs: q?.secs ?? 0, top, n: c.length, t: performance.now() }); return q; };
    g.voice.say = (t, ...r) => { window.__asked.push(t); window.__seat = r[0]; say(t, ...r); }; g.voice.announce = (t) => { window.__asked.push('DẪN ' + t); return tell(t); };
  });
  if (mode === 'loi') await page.click('#play');
  else { await page.click('#tab-fun'); await page.click(mode === 'daidich' ? '#infection' : '#vucda'); await page.click('#dm-start'); }
  await page.waitForFunction(() => window.__game.running);
  const packs = await page.evaluate(async () => { const g = window.__game, t = performance.now(); g.paused = false; await g.voice.load(); return { ms: performance.now() - t, n: g.voice.bank.packs.size }; });
  // Vượt ải: câu đồng đội chỉ có trong trận boss, nên lấy sẵn vài câu để cho bot nói thử sau khi cắt mạng
  if (mode === 'vuotai') await page.evaluate(async () => { window.__lines = (await import('/src/audio/spokenLines.ts')).partsOf('boss').slice(0, 3); });
  await context.setOffline(true); ok(packs.n >= 5, `${packs.n} gói tiếng đã tải (${packs.ms.toFixed(0)} ms), cắt mạng`);
  await page.waitForTimeout(3500); await page.screenshot({ path: `${dir}/${mode}_dau_vong.png` });
  for (let i = 3; i < secs; i++) await page.waitForTimeout(1000);
  if (mode === 'loi') { await page.evaluate(() => { const g = window.__game; g.announce('Last round of the first half.'); }); await page.waitForTimeout(600); await page.evaluate(() => window.__game.announce('The core has been planted!')); await page.waitForTimeout(600); await page.screenshot({ path: `${dir}/${mode}_dan_tran.png` }); }
  if (mode === 'vuotai') for (let i = 0; i < 3; i++) { await page.evaluate((i) => { const g = window.__game; g.teamRadio(g.chars.filter((c) => !c.human)[i], window.__lines[i], null, true, 'câu thử', false); }, i); await page.waitForTimeout(3200); }
  const who = await page.evaluate(() => new Set(window.__radio.map((x) => x.split(':')[0])).size);
  const r = await page.evaluate(() => ({ radio: window.__radio, said: window.__said, asked: window.__asked, device: window.__device?.length ?? 0, voices: window.__game.audio.voices }));
  console.log(r.asked.slice(0, 40).join(' | ')); console.log(`${who} người nói`); console.log('RADIO', r.radio.slice(0, 40).join(' | '));
  ok(r.said.length > (mode === 'loi' ? 3 : 0) && r.said.every((s) => s.secs > 0.3 && s.top > 0.1 && s.top < 1.05), `phát ${r.said.length} câu thu sẵn trên ${r.asked.length} câu được gọi, dài ${Math.min(...r.said.map((s) => s.secs)).toFixed(1)}–${Math.max(...r.said.map((s) => s.secs)).toFixed(1)} giây, đỉnh cao nhất ${Math.max(...r.said.map((s) => s.top)).toFixed(2)}`);
  ok(!r.device, `số câu phải mượn giọng máy: ${r.device}`); ok(!outside.length, `địa chỉ ngoài máy bị gọi: ${[...new Set(outside)].join(', ') || 'không có'}`);
  const gap = r.said.slice(1).map((s, i) => (s.t - r.said[i].t) / 1000 - r.said[i].secs), cut = gap.filter((g) => g < -0.1).length; console.log(`      ${cut} lần câu sau cắt câu trước (dẫn trận hoặc người chơi gọi)`);
} finally { await browser.close(); await server.close(); }
process.exit();
