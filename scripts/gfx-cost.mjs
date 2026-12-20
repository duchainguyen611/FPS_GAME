// Đo giá từng phần của một mức đồ họa: mở trang một lần, mỗi phương án đặt lại mức đồ họa rồi bớt đúng một phần
// (bóng ít tầng hơn, AO nửa độ phân giải…), đo thời gian vẽ mỗi khung. Các phương án đo xen kẽ nhau qua nhiều lượt
// (A B C … A B C …) rồi lấy số giữa, để máy bận việc khác giữa chừng không làm lệch riêng một phương án.
// Chạy: node scripts/gfx-cost.mjs [--map=da_nang] [--q=ultra] [--rounds=3] [--size=1920x1080] [--only=base,csm3]
// Ra: bảng ms/khung theo chỗ đứng × phương án (in ra) + production/qa/evidence/gfx-cost/<map>_<q>.json
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';

const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const map = arg('map', 'da_nang'), q = arg('q', 'ultra'), rounds = Number(arg('rounds', 3));
const [W, H] = arg('size', '1920x1080').split('x').map(Number);
const only = arg('only', '')?.split(',').filter(Boolean);

/**
 * Phương án: đoạn mã chạy trong trang sau khi đặt lại mức đồ họa (g = window.__game). Mỗi cái bớt một phần.
 * Bóng nhiều tầng đổi cấu hình phải biên dịch lại vật liệu: đo sau khi đã làm nóng.
 */
const VARIANTS = {
  base: '',
  csm3: 'g.shadows.configure({ cascades: 3, size: 2048, maxFar: 150 })',
  csm3_110: 'g.shadows.configure({ cascades: 3, size: 2048, maxFar: 110 })',
  csm4_1536: 'g.shadows.configure({ cascades: 4, size: 1536, maxFar: 150 })',
  ao50: 'g.postfx.aoScale = 0.5; g.postfx.resizeAo()',
  ao67: 'g.postfx.aoScale = 0.67; g.postfx.resizeAo()',
  msaa4: 'g.postfx.maxSamples = Math.min(g.postfx.maxSamples, 4); g.postfx.setPerf(0)',
  pr125: 'g.renderer.setPixelRatio(1.25); g.resize()',
  water_off: 'g.water.forceOff = true',
  // Gộp: phương án định chọn cho mức Cực cao mới
  ao67_msaa4: 'g.postfx.maxSamples = Math.min(g.postfx.maxSamples, 4); g.postfx.setPerf(0); g.postfx.aoScale = 0.67; g.postfx.resizeAo()',
  ao50_msaa4: 'g.postfx.maxSamples = Math.min(g.postfx.maxSamples, 4); g.postfx.setPerf(0); g.postfx.aoScale = 0.5; g.postfx.resizeAo()',
};

const names = Object.keys(VARIANTS).filter((n) => !only?.length || only.includes(n) || n === 'base');
const server = await createServer({ server: { port: 0, strictPort: false }, logLevel: 'error' });
await server.listen();
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) {
  try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-gpu-vsync'] }); break; }
  catch { /* thử trình duyệt tiếp theo */ }
}
if (!browser) throw new Error('Không mở được trình duyệt (cài: npx playwright install chromium)');
try {
  const page = await browser.newPage({ viewport: { width: W, height: H } });
  // --ls=khoá=giá trị[,khoá=giá trị]: ghi thêm localStorage trước khi tải (vd cờ bản v2 của map để so trước / sau)
    await page.addInitScript((kv) => { for (const [k, v] of kv) localStorage.setItem(k, v); }, (process.argv.find((a) => a.startsWith('--ls='))?.slice(5) ?? '').split(',').filter(Boolean).map((p) => p.split('=')));
    await page.addInitScript(([m, qq]) => {
    const k = 'diem-nong-settings';
    localStorage.setItem(k, JSON.stringify({ ...JSON.parse(localStorage.getItem(k) ?? '{}'), map: m, quality: qq, showFps: 'off' }));
  }, [map, q]);
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 180000 });
  await page.waitForFunction(() => !!window.__game, null, { timeout: 180000 });
  await page.addStyleTag({ content: '#hud, #crosshair, #fps { display: none !important; }' });
  await page.click('#play', { timeout: 120000 });
  await page.waitForFunction(() => window.__game.running, null, { timeout: 60000 });
  await page.waitForTimeout(3000);
  const gpu = await page.evaluate(() => window.__game.gpuName());
  // Chỗ đứng: chỗ xuất phát hai phe + tâm từng khu bom (nhìn về chỗ xuất phát phe Công)
  const spots = await page.evaluate(() => {
    const m = window.__game.map, P = (p) => ({ x: p.x, y: p.y ?? 0, z: p.z });
    const out = [{ name: 'xuatphat_cong', at: P(m.spawns.attack[0]), look: P(m.siteCenters[m.sites[0]]) },
      { name: 'xuatphat_thu', at: P(m.spawns.defend[0]), look: P(m.siteCenters[m.sites[m.sites.length - 1]]) }];
    for (const s of m.sites) out.push({ name: 'khu_' + s, at: P(m.siteCenters[s]), look: P(m.spawns.attack[0]) });
    return out;
  });
  const results = {};   // spot → variant → [ms mỗi lượt]
  for (const s of spots) {
    results[s.name] = {};
    for (let r = 0; r < rounds; r++) for (const v of names) {
      const ms = await page.evaluate(async ([s, code]) => {
        const g = window.__game, p = g.player, gl = g.renderer.getContext(), px = new Uint8Array(4);
        // đặt lại mọi thứ phương án trước đã đổi (applySettings không trả số mẫu MSAA tối đa của card)
        g.water.forceOff = false;
        g.__maxSamples ??= g.postfx.maxSamples;
        g.postfx.maxSamples = g.__maxSamples;
        g.applySettings();
        if (code) new Function('g', code)(g);
        const dx = s.look.x - s.at.x, dz = s.look.z - s.at.z, d = Math.hypot(dx, dz) || 1;
        p.pos.set(s.at.x - (dx / d) * 4, s.at.y, s.at.z - (dz / d) * 4);
        p.vel?.set?.(0, 0, 0);
        p.yaw = Math.atan2(-dx, -dz);
        p.pitch = Math.atan2((s.look.y ?? 0) - s.at.y, d) * 0.8 - 0.04;
        g.match.timeLeft = Math.max(g.match.timeLeft, 10);
        const frame = () => { g.render(1, 1 / 60); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); };
        for (let i = 0; i < 30; i++) frame();   // làm nóng (biên dịch lại shader sau khi đổi bóng)
        await new Promise((ok) => setTimeout(ok, 50));
        let best = Infinity;
        for (let k = 0; k < 3; k++) {
          const t0 = performance.now();
          for (let i = 0; i < 40; i++) frame();
          best = Math.min(best, (performance.now() - t0) / 40);
        }
        return best;
      }, [s, VARIANTS[v]]);
      (results[s.name][v] ??= []).push(ms);
    }
  }
  const info = await page.evaluate(() => { const g = window.__game; g.postfx.maxSamples = g.__maxSamples ?? g.postfx.maxSamples; g.water.forceOff = false; g.applySettings(); return { canvas: `${g.renderer.domElement.width}×${g.renderer.domElement.height}`, fx: g.postfx.describe() }; });
  const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)];
  console.log(`${map} · ${q} · ${info.canvas} · ${info.fx} · ${gpu} · ${rounds} lượt, số giữa (ms/khung; trong ngoặc: so với base)`);
  console.log('chỗ'.padEnd(16) + names.map((n) => n.padStart(16)).join(''));
  const avg = {};
  for (const [spot, row] of Object.entries(results)) {
    const b = med(row.base);
    console.log(spot.padEnd(16) + names.map((n) => { const m = med(row[n]); avg[n] = (avg[n] ?? 0) + m / spots.length; return `${m.toFixed(1)} (${n === 'base' ? '—' : `${m - b >= 0 ? '+' : ''}${(m - b).toFixed(1)}`})`.padStart(16); }).join(''));
  }
  console.log('trung bình'.padEnd(16) + names.map((n) => `${avg[n].toFixed(1)} ~${Math.round(1000 / avg[n])}fps`.padStart(16)).join(''));
  mkdirSync('production/qa/evidence/gfx-cost', { recursive: true });
  writeFileSync(`production/qa/evidence/gfx-cost/${map}_${q}.json`, JSON.stringify({ map, q, gpu, ...info, rounds, results }, null, 2));
} finally {
  await browser.close();
  await server.close();
}
