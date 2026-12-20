// Đo thời gian tải + dựng mô hình bản đồ (loadMapModel: tải file, giải nén, tạo lưới) ở bản gốc và bản v2.
// Mỗi lượt mở trang mới (không dùng bộ nhớ đệm của trang trước), lấy số giữa.
// Chạy: node scripts/map-load-time.mjs [--map=da_nang] [--rounds=3] [--flag=diem-nong-danang-v2]
import { createServer } from 'vite';
import { chromium } from 'playwright';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const map = arg('map', 'da_nang'), rounds = Number(arg('rounds', 3)), flag = arg('flag', 'diem-nong-danang-v2');
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const res = { off: [], on: [] };
try {
  for (let r = 0; r < rounds; r++) for (const v of ['off', 'on']) {
    const ctx = await browser.newContext();
    const page = await ctx.newPage();
    await page.addInitScript(([k, v]) => localStorage.setItem(k, v), [flag, v]);
    await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
    const out = await page.evaluate(async (m) => {
      const a = await import('/src/game/assets.ts');
      const { MAPS } = await import('/src/world/mapData.ts');
      const t0 = performance.now();
      await a.loadMapModel(m);
      return { ms: performance.now() - t0, file: MAPS.find((x) => x.id === m).file, mem: performance.memory?.usedJSHeapSize };
    }, map);
    res[v].push(out.ms);
    console.log(v, out.file, out.ms.toFixed(0), 'ms');
    await ctx.close();
  }
} finally { await browser?.close(); await server.close(); }
const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
console.log(`${map}: gốc ${med(res.off).toFixed(0)} ms, v2 ${med(res.on).toFixed(0)} ms (số giữa ${rounds} lượt, máy chủ Vite cục bộ)`);
