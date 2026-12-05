// Chạy nhiều mô phỏng song song rồi cộng dồn (giảm sai số khi so sánh tinh chỉnh).
// Các tiến trình khởi động lệch nhau 5 giây (tránh tranh nhau nạp trang lúc đầu).
// Chạy: npm run sim:par -- [số tiến trình=6] [số vòng mỗi tiến trình=60]
import { spawn } from 'node:child_process';

const procs = Number(process.argv[2] ?? 6);
const rounds = Number(process.argv[3] ?? 60);
const t0 = Date.now();
const runs = await Promise.all(Array.from({ length: procs }, (_, i) => new Promise((resolve) => setTimeout(resolve, i * 5000)).then(() => new Promise((resolve) => {
  const p = spawn(process.execPath, ['scripts/sim-browser.mjs', String(rounds), '--quiet', '--json'], { stdio: ['ignore', 'pipe', 'inherit'] });
  let out = '';
  p.stdout.on('data', (d) => (out += d));
  p.on('close', (code) => {
    const line = out.split('\n').find((l) => l.startsWith('SIMJSON '));
    if (!line) console.error(`Một tiến trình lỗi (mã ${code}):\n${out.slice(-2000)}`);
    resolve(line ? JSON.parse(line.slice(8)) : null);
  });
}))));
const ok = runs.filter(Boolean);
const sum = {};
for (const r of ok) for (const [k, v] of Object.entries(r.counts)) sum[k] = (sum[k] ?? 0) + v;
const n = sum.rounds || 1;
const plant = sum.planted / n, atk = sum.attackWins / n;
const se = (p) => Math.sqrt(p * (1 - p) / n);
const avg = (k) => ok.reduce((a, r) => a + r.metrics[k] * r.metrics.rounds, 0) / n;
console.log(`${ok.length}/${procs} tiến trình, ${n} vòng, ${((Date.now() - t0) / 60000).toFixed(1)} phút`);
console.log(`  tỉ lệ đặt bom      ${(plant * 100).toFixed(1)}% ± ${(se(plant) * 196).toFixed(1)}`);
console.log(`  Tấn công thắng     ${(atk * 100).toFixed(1)}% ± ${(se(atk) * 196).toFixed(1)}`);
console.log(`  không đặt: Công thắng trước khi đặt ${sum.attackElim}, người mang bom chết ${sum.carrierDied}, hết giờ ${sum.time}`);
console.log(`  người mang bom chết ${sum.carrierDeaths} (khi còn ≥3 đồng đội ${sum.carrierEarly})`);
console.log(`  ập khu trung bình  ${avg('meanExecuteAt').toFixed(1)} s, phản xạ ${avg('meanReactionMs').toFixed(0)} ms, trúng đầu ${(avg('headshotHitRate') * 100).toFixed(1)}%`);
const pre = {};
for (const r of ok) for (const [k, v] of Object.entries(r.preExec ?? {})) pre[k] = (pre[k] ?? 0) + v;
const preN = Object.values(pre).reduce((a, b) => a + b, 0);
console.log(`  Công chết trước khi ập khu: ${preN} (${(preN / n).toFixed(2)}/vòng); nhiều nhất: ${Object.entries(pre).sort((a, b) => b[1] - a[1]).slice(0, 4).map(([k, v]) => `${k} ${v}`).join(', ')}`);
