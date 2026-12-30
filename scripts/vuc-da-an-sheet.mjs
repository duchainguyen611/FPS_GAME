/** Tờ soi 74 ấn Vượt ải: icon trong khung đúng mốc, cỡ to và cỡ thật trong game. node scripts/vuc-da-an-sheet.mjs */
import { mkdirSync, readFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const dir = 'production/qa/evidence/vuot-ai-an'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error', cacheDir: 'node_modules/.vite-vucda-ui' });
const { GIFTS, SEAL_TIERS } = await server.ssrLoadModule('/src/game/vucDa/an.ts'), { sealIcon, hasSkillIcon } = await server.ssrLoadModule('/src/ui/skillIcons.ts');
const css = readFileSync('src/ui/vucDaSeals.css', 'utf8'), all = Object.values(GIFTS);
const b = await chromium.launch({ channel: 'chrome', headless: true }), p = await b.newPage({ viewport: { width: 1500, height: 300 } });
const page = async (name, body) => { await p.setContent(`<style>${css} *{box-sizing:border-box} body{margin:0;padding:18px;background:#15191b;color:#fff;font:14px system-ui} h2{margin:4px 0 12px;font-size:20px} .g{display:grid;gap:12px} .c{display:grid;justify-items:center;gap:6px;text-align:center;font-size:14px;line-height:1.2} .c span{color:#aab;font-size:12px;line-height:1.25} .r{display:flex;gap:10px;align-items:center;justify-content:center}</style>${body}`); await p.screenshot({ path: `${dir}/ui_${name}.png`, fullPage: true }); };
for (const [tier, t] of Object.entries(SEAL_TIERS)) {
  const l = all.filter((g) => g.tier === tier);
  for (let i = 0; i < l.length; i += 15) await page(`icon_${tier}_${i / 15 + 1}`, `<h2>${t.name} · ${i + 1}–${Math.min(l.length, i + 15)} / ${l.length}</h2><div class="g" style="grid-template-columns:repeat(5,1fr)">${l.slice(i, i + 15).map((g) => `<div class="c"><div class="r"><div style="zoom:2">${sealIcon(g.id, tier)}</div><div style="display:grid;gap:8px"><div style="--s:40px">${sealIcon(g.id, tier).replace('<i ', '<i style="width:40px;height:40px" ')}</div>${sealIcon(g.id, tier).replace('<i ', '<i style="width:28px;height:28px" ')}</div></div><b>${g.name}${g.manual ? ' ⌨' : ''}</b><span>${g.effect}</span></div>`).join('')}</div>`);
}
await page('icon_tat_ca', Object.entries(SEAL_TIERS).map(([tier, t]) => `<h2>${t.name}</h2><div class="g" style="grid-template-columns:repeat(15,1fr);margin-bottom:22px">${all.filter((g) => g.tier === tier).map((g) => `<div class="c" style="font-size:11px">${sealIcon(g.id, tier)}${g.name}</div>`).join('')}</div>`).join(''));
const bad = all.filter((g) => !hasSkillIcon(g.id)), raw = new Map(); for (const g of all) { const s = sealIcon(g.id, ''); raw.set(s, [...(raw.get(s) ?? []), g.id]); }
const twin = [...raw.values()].filter((x) => x.length > 1); console.log(`${all.length} ấn, thiếu hình ${bad.length}, trùng hình ${twin.length}`, twin.flat().join(' ')); process.exitCode = bad.length || twin.length ? 1 : 0;
await b.close(); await server.close();
