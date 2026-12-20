// Ghép ảnh trước / sau cùng góc (tp_side, tp_34, shop_icon, fp_police_idle) thành một ảnh để so màu.
// Chạy: node scripts/weapon-color-compare.mjs <súng>... → production/qa/evidence/weapon-realism-<súng>/compare_color.png
import { readFileSync, existsSync } from 'node:fs';
import { chromium } from 'playwright';
const guns = process.argv.slice(2);
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel }); break; } catch {} }
try {
  for (const gun of guns) {
    const dir = `production/qa/evidence/weapon-realism-${gun}`;
    const img = (tag, n) => { const f = `${dir}/${tag}/${n}.png`; return existsSync(f) ? `data:image/png;base64,${readFileSync(f).toString('base64')}` : ''; };
    const rows = ['tp_side', 'tp_34', 'shop_icon', 'fp_police_idle'].map((n) =>
      `<tr><td>${n}</td><td><img src="${img('before', n)}"></td><td><img src="${img('after', n)}"></td></tr>`).join('');
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    await page.setContent(`<style>body{background:#222;color:#ddd;font:14px sans-serif;margin:6px}img{width:760px;display:block}td{vertical-align:top;padding:3px}</style>
      <h3>${gun}: trước (trái) / sau (phải)</h3><table>${rows}</table>`);
    await page.screenshot({ path: `${dir}/compare_color.png`, fullPage: true }); await page.close();
    console.log('ghi', `${dir}/compare_color.png`);
  }
} finally { await browser.close(); }
