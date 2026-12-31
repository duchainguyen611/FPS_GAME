// Chụp sẵn chân dung, toàn thân, icon bàn vuốt / vũ khí của mọi quái vật / Chiến Giáp (Đại Dịch) → public/assets/ui/infection/forms/*.webp
// Chạy lại khi đổi mô hình: node scripts/creature-portraits.mjs [dạng,dạng] [thư mục ra] [chỉ ảnh có tên kết thúc bằng: weapon,hand,full,face]
// Bàn vuốt và vũ khí (hand, weapon) là icon nét: chụp từ lưới bo mịn thì rối nét, hình lại không đổi, nên giữ ảnh cũ; đổi dáng thân thì chỉ chụp full,face.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const only = process.argv[2]?.split(','), dir = process.argv[3] ?? 'public/assets/ui/infection/forms', kinds = process.argv[4]?.split(',');
mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 800, height: 600 } });
page.on('pageerror', (e) => console.log('LỖI TRANG', e.message));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ map: 'hue', quality: 'high', volume: 0, voice: 'off', music: 'off', ambient: 'off' })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { timeout: 180000 });
await page.waitForFunction(() => window.__game && document.getElementById('loading').classList.contains('hidden'), null, { timeout: 180000 });
const shots = await page.evaluate(async ([only, kinds]) => {
  const { FORMS, isHeroForm } = await import('/src/game/infection/creature.ts'), P = await import('/src/game/portraits.ts'), out = {};
  const webp = async (url) => { const i = new Image(); i.src = url; await i.decode(); const c = document.createElement('canvas'); c.width = i.width; c.height = i.height; c.getContext('2d').drawImage(i, 0, 0); return c.toDataURL('image/webp', 0.92); };
  const want = (k) => !kinds || kinds.includes(k);
  for (const f of FORMS) {
    if (only && !only.includes(f)) continue;
    if (want('face')) out[f] = await webp(P.shootCreature(f));
    if (want('full')) out[`${f}_full`] = await webp(P.shootCreature(f, true));
    if (!isHeroForm(f)) { if (want('hand')) out[`${f}_hand`] = await webp(P.shootCreatureHand(f)); continue; }
    if (want('weapon')) out[`${f}_weapon`] = await webp(P.shootHeroWeapon(f));
  }
  return out;
}, [only, kinds]);
for (const [n, u] of Object.entries(shots)) { const b = Buffer.from(u.split(',')[1], 'base64'); writeFileSync(`${dir}/${n}.webp`, b); console.log(n, Math.round(b.length / 1024), 'KB'); }
await browser.close(); await server.close(); process.exit();
