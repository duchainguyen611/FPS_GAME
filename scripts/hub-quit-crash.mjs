// Vào một trận giải trí, thoát, đứng ở sảnh: theo dõi bộ nhớ và trang có sập không. URL=… Q=high M=infection NEXT=vucda NOMAPS=1 node scripts/hub-quit-crash.mjs
import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
const { URL: url = 'http://localhost:5318/', Q = 'high', M = 'infection', NEXT = 'vucda', NOMAPS, SHOT } = process.env, t0 = Date.now(), log = (...a) => console.log(((Date.now() - t0) / 1000).toFixed(1), ...a);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const p = await b.newPage({ viewport: { width: 1600, height: 900 } }); p.setDefaultTimeout(50000); let dead = false;
const cdp = await b.newBrowserCDPSession();
const mem = async (n) => { const ids = (await cdp.send('SystemInfo.getProcessInfo')).processInfo.filter((x) => /renderer|GPU/i.test(x.type)), o = execSync(`powershell -NoProfile -Command "Get-Process -Id ${ids.map((x) => x.id).join(',')} -EA 0 | % { $_.Id.ToString()+'='+[int]($_.PrivateMemorySize64/1MB) }; $o=Get-CimInstance Win32_OperatingSystem; 'ram '+[int]($o.FreePhysicalMemory/1KB)+' commit '+[int]($o.FreeVirtualMemory/1KB)"`).toString().trim().split(/\s*\n/).join(' '); log(n, ids.map((x) => `${x.type}:${x.id}`).join(' '), '|', o); };
p.on('crash', () => { dead = true; log('TRANG SẬP'); }); p.on('pageerror', (e) => log('LỖI', e.stack?.slice(0, 300))); p.on('console', (m) => { if (m.type() === 'error' || /Audio|CONTEXT/i.test(m.text())) log('·', m.text().slice(0, 200)); });
await p.addInitScript((q) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0.3 })), Q);
await p.goto(url + 'play/'); await p.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'));
if (!NOMAPS) await p.waitForFunction(() => ['da_nang', 'sai_gon', 'ha_noi', 'co_lang', 'sa_pa', 'khe_vong', 'hue'].every((id) => window.__game.mapBuilt(id)));
await mem('sảnh');
await p.click('#tab-fun'); await p.evaluate((m) => document.getElementById(m).click(), M); await p.waitForTimeout(800); await p.click('#dm-start'); await p.waitForFunction(() => window.__game.running); await p.waitForTimeout(2000); await mem('trong trận');
await p.evaluate(() => document.getElementById('quit').click()); await p.waitForTimeout(1500); await p.evaluate((m) => document.getElementById(m).click(), NEXT); await p.waitForTimeout(500);
if (SHOT) await p.screenshot({ path: SHOT });
log(await p.evaluate(() => { const r = document.getElementById('dm-start').getBoundingClientRect(), e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return `nút vào trận y=${Math.round(r.y)}-${Math.round(r.bottom)}, phần tử ở giữa nút: ${e.id || e.className}`; }));
if (process.env.AGAIN) { log('bấm vào trận 2'); const c = p.click('#dm-start', { timeout: 15000 }).then(() => log('đã bấm'), (e) => log('bấm hỏng', e.message.split('\n').slice(0, 12).join(' / '))); await c; }
for (let i = 0; i < 6 && !dead; i++) { await mem('đã thoát'); await new Promise((r) => setTimeout(r, 1200)); }
log(dead ? 'KẾT: SẬP' : 'KẾT: không sập'); await b.close(); process.exit(dead ? 1 : 0);
