/**
 * Kiểm phần chuẩn bị trước ở sảnh (src/game/prepareAhead.ts): đứng yên ở sảnh bao lâu thì trận sẵn sàng, bấm vào mất mấy giây, và
 * bấm qua lại trong sảnh lúc game đang chuẩn bị có khựng không.
 *   node scripts/serve-static.mjs 5391   rồi   node scripts/lobby-ahead-check.mjs [cảnh,…]
 * Cảnh: san (chờ xong rồi bấm), giua (bấm giữa chừng), doi (đang chuẩn bị thì chọn chế độ khác rồi bấm ngay), bam (bấm liên tục ở sảnh).
 * KIND=infection: chế độ cho cảnh "san", "ngay" (vừa thấy sảnh là bấm). URL=…: địa chỉ khác.
 */
import { chromium } from 'playwright';
const cases = (process.argv[2] ?? 'san,giua,doi,bam').split(','), url = process.env.URL ?? 'http://localhost:5391/play/?taihet', KIND = process.env.KIND ?? 'bomb';
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding'] });
const pick = async (p, kind) => { await p.click(kind === 'bomb' ? '#tab-normal' : kind === 'aim' ? '#open-aim' : '#tab-fun'); if (kind !== 'bomb' && kind !== 'aim') await p.click(`#${kind}`); };
const go = (p, kind) => p.click(kind === 'bomb' ? '#play' : kind === 'aim' ? '#aim .go' : '#dm-start');
/** Đo khoảng cách khung trong sảnh từ lúc gọi tới lúc `stop()`. */
const watch = (p) => p.evaluate(() => { const d = window.__gap = []; let l = performance.now(); window.__on = true; const f = () => { const n = performance.now(); d.push(n - l); l = n; if (window.__on) requestAnimationFrame(f); }; requestAnimationFrame(f); });
const gaps = (p) => p.evaluate(() => { window.__on = false; const d = window.__gap.sort((x, y) => y - x); return `khung chậm nhất ${d.slice(0, 5).map(Math.round).join(', ')} ms; ${d.filter((x) => x > 50).length} khung > 50 ms trên ${d.length}`; });
const entered = async (p, t) => {
  await p.waitForFunction(() => document.getElementById('match-load')?.classList.contains('hidden') && window.__game.running);
  const s = (Date.now() - t) / 1000;
  await watch(p); await p.waitForTimeout(4000);
  return `vào trận ${s.toFixed(1)} giây | 4 giây đầu: ${await gaps(p)}`;
};
for (const c of cases) {
  const p = await b.newPage({ viewport: { width: 1600, height: 900 } });
  p.setDefaultTimeout(50000);
  p.on('pageerror', (e) => console.log('LỖI', e.stack?.slice(0, 300)));
  p.on('console', (m) => { if (/Không|Chưa/.test(m.text())) console.log('   ·', m.text().slice(0, 200)); });
  await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0.3, difficulty: 'normal' })));
  await p.goto(url);
  await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
  const heap = () => p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6));
  if (c === 'san') {
    const h0 = await heap();
    if (KIND !== 'bomb') await pick(p, KIND);
    const t = Date.now(); await watch(p);
    await p.waitForFunction(() => performance.getEntriesByName('tran-san-sang').length > 0, null, { timeout: 45000 });   // game ghi mốc này khi chuẩn bị xong trận đang chọn
    console.log(`san ${KIND}: sẵn sàng sau ${((Date.now() - t) / 1000).toFixed(1)} giây ở sảnh, ${await gaps(p)}, bộ nhớ ${h0} -> ${await heap()} MB`);
    const at = Date.now(); await go(p, KIND); console.log('  ', await entered(p, at));
  } else if (c === 'giua') {
    await p.waitForTimeout(4000); const at = Date.now(); await go(p, 'bomb'); console.log('giua:', await entered(p, at));
  } else if (c === 'ngay') {
    if (KIND !== 'bomb') await pick(p, KIND);
    const at = Date.now(); await go(p, KIND); console.log(`ngay ${KIND} (vừa thấy sảnh là bấm):`, await entered(p, at));
  } else if (c === 'doi') {
    await p.waitForTimeout(3500); await pick(p, 'infection'); const at = Date.now(); await go(p, 'infection'); console.log('doi (Đặt lõi -> Đại Dịch):', await entered(p, at));
  } else {
    await p.waitForTimeout(1500); await watch(p); const slow = [];
    for (let i = 0; i < 24; i++) {
      const id = i % 2 ? '#tab-normal' : '#tab-fun';
      const ms = await p.evaluate((q) => new Promise((r) => { const t = performance.now(); document.querySelector(q).click(); requestAnimationFrame(() => requestAnimationFrame(() => r(performance.now() - t))); }), id);
      slow.push(ms); await p.mouse.move(400 + i * 10, 400); await p.waitForTimeout([200, 500, 900, 1900][i % 4]);
    }
    console.log(`bam: bấm -> vẽ xong chậm nhất ${slow.sort((x, y) => y - x).slice(0, 4).map(Math.round).join(', ')} ms | ${await gaps(p)}`);
  }
  await p.close();
}
await b.close();
