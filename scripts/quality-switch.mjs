// Đổi mức đồ họa giữa trận (như người chơi chỉnh trong Cài đặt) và chụp ảnh sau mỗi lần đổi — soát lỗi hình khi đổi mức
// (vd. Cực cao → Cao làm hỏng che sáng môi trường GTAO).
// Chạy: node scripts/quality-switch.mjs <nhãn> [--map=ha_noi] [--seq=ultra,high,medium,low,high,ultra,high]
// Ra: production/qa/evidence/<nhãn>/<stt>_<mức>.png; in lỗi trang (nếu có).
import { mkdirSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const label = process.argv[2] ?? 'quality-switch';
const map = process.argv.find((a) => a.startsWith('--map='))?.slice(6) ?? 'ha_noi';
const seq = (process.argv.find((a) => a.startsWith('--seq='))?.slice(6) ?? 'ultra,high,medium,low,high,ultra,high').split(',');
const dir = `production/qa/evidence/${label}`;
mkdirSync(dir, { recursive: true });

const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
}
const errors = [];
const mismatches = [];
try {
  const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(`console: ${m.text()}`); });
  await page.addInitScript(([m, q]) => {
    localStorage.setItem('diem-nong-settings', JSON.stringify({ side: 'defend', quality: q, map: m, difficulty: 'normal', voice: 'off', music: 'off', ambient: 'off', volume: 0 }));
  }, [map, seq[0]]);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(2500);
  for (let i = 0; i < seq.length; i++) {
    const q = seq[i];
    if (i > 0) await page.evaluate((q) => { const g = window.__game; g.settings.quality = q; g.applySettings(); }, q);
    await page.waitForTimeout(1500);
    const st = await page.evaluate(() => {
      const g = window.__game, c = g.renderer.domElement, pf = g.postfx;
      const rt = pf.composer.renderTarget1, ao = pf.gtao;
      return { desc: pf.describe(), canvas: [c.width, c.height], scene: [rt.width, rt.height], ao: ao.enabled ? [ao.width, ao.height] : null, aoScale: pf.aoScale };
    });
    await page.screenshot({ path: `${dir}/${i}_${q}.png` });
    // Bộ đệm hậu kỳ phải cùng cỡ khung vẽ; bộ đệm AO = khung vẽ × tỉ lệ AO
    const aoWant = st.ao ? st.canvas.map((v) => Math.round(v * st.aoScale)) : null;
    const bad = st.scene[0] !== st.canvas[0] || st.scene[1] !== st.canvas[1] || (aoWant && (Math.abs(st.ao[0] - aoWant[0]) > 1 || Math.abs(st.ao[1] - aoWant[1]) > 1));
    if (bad) mismatches.push(`${i} ${q}`);
    console.log(`${i} ${q}: ${st.desc}; khung vẽ ${st.canvas.join('×')}, bộ đệm ${st.scene.join('×')}${st.ao ? `, AO ${st.ao.join('×')}` : ''}${bad ? '  ← LỆCH CỠ' : ''}`);
  }
  // --probe: tắt từng phần ở trạng thái cuối để khoanh vùng lỗi
  if (process.argv.includes('--probe')) {
    await page.evaluate(() => { window.__game.postfx.gtao.enabled = false; });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/probe_ao_off.png` });
    await page.evaluate(() => { const pf = window.__game.postfx; pf.gtao.enabled = true; pf.enabled = false; });
    await page.waitForTimeout(500);
    await page.screenshot({ path: `${dir}/probe_postfx_off.png` });
  }
} finally {
  await browser.close();
  await server.close();
}
if (errors.length) console.log('Lỗi trang:\n' + [...new Set(errors)].slice(0, 20).join('\n'));
if (mismatches.length) { console.log(`Bộ đệm lệch cỡ khung vẽ sau khi đổi mức: ${mismatches.join(', ')}`); process.exit(1); }
