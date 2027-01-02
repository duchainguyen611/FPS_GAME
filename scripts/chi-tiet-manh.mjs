/**
 * Phần nháy còn lại là gì: chi tiết mảnh (dưới khoảng 4 điểm ảnh), mép vật, hay giữa mặt phẳng; của vật nào, cách bao xa; và bóng, AO, bloom góp bao nhiêu (`day`: bỏ phần làm dày thanh mảnh ở xa của thinFar.ts).
 *   URL=http://localhost:5241/ [TAT=ao,bong,bloom,day] node scripts/chi-tiet-manh.mjs <map> [mức đồ họa=high] [số góc=60]
 * Cần bản có window.__game như scripts/nhay-that.mjs. Mỗi map khoảng một phút.
 */
import { chromium } from 'playwright'; import { rolldown } from 'rolldown';
const [map, quality = 'high', views = '60'] = process.argv.slice(2), KIND = { sa_pa: 'teamdeathmatch', co_lang: 'infection', khe_vong: 'vucda' };
const bundle = await rolldown({ input: 'scripts/lib/manhTrang.js' }), code = (await bundle.generate({ format: 'iife' })).output[0].code; await bundle.close();
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }), p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(90000); p.on('pageerror', (e) => console.log('LỖI', map, e.stack?.slice(0, 300)));
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0, voice: 'off', music: 'off', ambient: 'off' })), quality);
await p.goto((process.env.URL ?? 'http://localhost:5241/') + 'play/', { waitUntil: 'commit' }); await p.waitForFunction(() => document.getElementById('loading')?.classList.contains('hidden'));
const kind = KIND[map] ?? 'bomb'; await p.click(kind === 'bomb' ? '#tab-normal' : '#tab-fun'); if (kind === 'bomb') await p.evaluate((m) => { window.__game.settings.map = m; }, map); else await p.click('#' + kind); await p.click(kind === 'bomb' ? '#play' : '#dm-start');
await p.waitForFunction(() => { const g = window.__game; return g.running && !g.hold && !g.rehearsing && document.getElementById('match-load').classList.contains('hidden'); });
await p.addScriptTag({ content: code }); const t0 = Date.now(), n = Number(views), run = (f, ...a) => p.evaluate(([f, a]) => window.__nhay[f](...a), [f, a]);
await run('setup'); for (let i = 0; i < n; i += 6) await run('scan', i, Math.min(n, i + 6));
const all = async () => { let a = 0, w = 0; for (let i = 0; i < n; i += 10) { const [x, y] = await run('total', i, Math.min(n, i + 10)); a += x; w += y; } return `${a}/${w}`; };
const out = [`đủ ${await all()}`]; for (const k of (process.env.TAT ?? 'ao').split(',').filter(Boolean)) { await run('toggle', k, false); out.push(`tắt ${k} ${await all()}`); await run('toggle', k, true); }
const r = await run('kinds'); console.log(`${map} ${quality} (nhích/đi ngang): ${out.join(' | ')} | ${((Date.now() - t0) / 1000).toFixed(0)} giây\n  mảnh ${r.sum.manh} (${r.sum.thanh ?? 0} là thanh được nới), mép ${r.sum.mep}, giữa mặt ${r.sum.phang}, giữa mặt có mặt sát sau ${r.sum.sat}, trời ${r.sum.troi}\n  ${r.top.join('\n  ')}`);
await b.close();
