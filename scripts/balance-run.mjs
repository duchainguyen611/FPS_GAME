// Chạy bộ kịch bản cân bằng: 4 map × 5 hạt giống × 50 trận = 1.000 trận, song song.
// Chạy: node scripts/balance-run.mjs <nhãn: truoc|sau> [--par=8] [--matches=50] [--seeds=5] [--maps=hue,ha_noi]
import { spawn } from 'node:child_process';
const label = process.argv[2] ?? 'truoc';
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.slice(k.length + 3) ?? d;
const par = Number(arg('par', 8)), matches = Number(arg('matches', 50)), seeds = Number(arg('seeds', 5));
const maps = arg('maps', 'hue,ha_noi,sai_gon,da_nang').split(',');
const jobs = maps.flatMap((m) => Array.from({ length: seeds }, (_, i) => ({ m, s: i + 1 })));
const t0 = Date.now();
let next = 0, fail = 0;
async function worker() {
  while (next < jobs.length) {
    const { m, s } = jobs[next++];
    const code = await new Promise((res) => {
      const p = spawn(process.execPath, ['scripts/balance-study.mjs', `--map=${m}`, `--matches=${matches}`, `--seed=${s}`, `--out=production/qa/balance/raw/${label}/${m}_${s}.json`], { stdio: ['ignore', 'inherit', 'inherit'] });
      p.on('close', res);
    });
    if (code) { fail++; console.error(`LỖI ${m} hạt ${s} (mã ${code})`); }
  }
}
await Promise.all(Array.from({ length: par }, worker));
console.log(`Xong ${jobs.length - fail}/${jobs.length} việc trong ${((Date.now() - t0) / 60000).toFixed(1)} phút`);
