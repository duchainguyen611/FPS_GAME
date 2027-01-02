/**
 * Đo nhấp nháy trong trận thật, cả trong map lẫn cảnh ngoài map (map-flicker.mjs bỏ qua cảnh ngoài map và không chạy hậu kỳ).
 *   URL=http://localhost:5241/ node scripts/nhay-that.mjs <map> [mức đồ họa=high] [nhãn ảnh=do] [số góc=60] [số góc in ra=4]
 * Cần bản có window.__game: npm run dev, hoặc NODE_ENV=development npx vite build --mode development. Mỗi map khoảng 20 giây.
 * a*: máy quay nhích dưới 0,05 điểm ảnh mà màu đổi (hai mặt tranh nhau). w*: liếc 0,25 điểm ảnh mỗi khung mà sáng lên rồi tắt ngay.
 * In tên vật, chỗ, và bảng tắt từng phần để biết phần nào gây ra. Vọt lên bất thường ở một góc thì đo lại góc đó trước khi tin.
 * Ảnh (chấm hồng = chỗ nháy): thư mục OUT hoặc production/qa/evidence/nhay-that/<nhãn>_<map>_<mức>_<a|w><số>.jpg
 */
import { mkdirSync, writeFileSync } from 'node:fs'; import { chromium } from 'playwright'; import { rolldown } from 'rolldown';
const [map, quality = 'high', label = 'do', views = '60', top = '4'] = process.argv.slice(2), KIND = { sa_pa: 'teamdeathmatch', co_lang: 'infection', khe_vong: 'vucda' }, OUT = process.env.OUT ?? 'production/qa/evidence/nhay-that';
const bundle = await rolldown({ input: 'scripts/lib/nhayTrang.js' }), code = (await bundle.generate({ format: 'iife' })).output[0].code; await bundle.close();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(90000); p.on('pageerror', (e) => console.log('LỖI', map, e.stack?.slice(0, 300)));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await p.goto((process.env.URL ?? 'http://localhost:5241/') + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => document.getElementById('loading')?.classList.contains('hidden'));
const kind = KIND[map] ?? 'bomb'; await p.click(kind === 'bomb' ? '#tab-normal' : '#tab-fun'); if (kind === 'bomb') await p.evaluate((m) => { window.__game.settings.map = m; }, map); else await p.click('#' + kind); await p.click(kind === 'bomb' ? '#play' : '#dm-start');
await p.waitForFunction(() => { const g = window.__game; return g.running && !g.hold && !g.rehearsing && document.getElementById('match-load').classList.contains('hidden'); });
await p.addScriptTag({ content: code }); const t0 = Date.now(), run = (f, ...a) => p.evaluate(([f, a]) => window.__nhay[f](...a), [f, a]);
await run('setup'); for (let i = 0; i < Number(views) && Date.now() - t0 < 40000; i += 6) await run('scan', i, Math.min(Number(views), i + 6));
const r = await run('report', Number(top)); console.log(`${map} ${quality} ${label}: ${r.goc} góc | nhích ${r.nhich} điểm ảnh ở ${r.gocNhich} góc | đi ngang ${r.di} điểm ở ${r.gocDi} góc | ${((Date.now() - t0) / 1000).toFixed(0)} giây`);
mkdirSync(OUT, { recursive: true }); for (const [k, L] of [['a', r.A], ['w', r.W]]) for (const [i, f] of L.entries()) { console.log(` ${k}${i} ${f.n} tại ${f.v.join(' ')}\n    ${f.who.join(' | ')}\n    ${JSON.stringify(f.blame)}`); writeFileSync(`${OUT}/${label}_${map}_${quality}_${k}${i}.jpg`, Buffer.from((await run('shot', f.v, k)).split(',')[1], 'base64')); }
await b.close();
