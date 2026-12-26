// Chạy thử tự động chế độ Vực Đá bằng 5 bot, không cần trình duyệt; chia seed cho nhiều tiến trình.
// Dùng: node scripts/vuc-da-sim.mjs [de|thuong|kho] [số seed] [seed đầu] [file json ra]
import { build } from 'vite';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const [tier = 'thuong', n = '3', from = '1', out = ''] = process.argv.slice(2);
const outDir = join(tmpdir(), 'vuc-da-sim'), file = `sim-${process.pid}.mjs`;
await build({ configFile: false, logLevel: 'error', build: { ssr: 'scripts/vuc-da-sim-run.mjs', outDir, emptyOutDir: false, minify: false, target: 'node22', rollupOptions: { output: { entryFileNames: file } } }, ssr: { noExternal: true } });
const jobs = Math.min(+n, Math.max(1, Math.floor(availableParallelism() / 2))), rows = [];
await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((done, fail) => {
  const seeds = Array.from({ length: +n }, (_, i) => +from + i).filter((_, i) => i % jobs === j);
  const p = spawn(process.execPath, [join(outDir, file), tier, seeds.join(',')], { stdio: ['ignore', 'pipe', 'inherit'] });
  let buf = '';
  p.stdout.on('data', (d) => { buf += d; });
  p.on('close', (code) => { if (code) return fail(new Error(`tiến trình ${j} lỗi ${code}`)); for (const l of buf.split('\n')) if (l.startsWith('{')) rows.push(JSON.parse(l)); done(); });
})));
rows.sort((a, b) => a.seed - b.seed);
if (+n <= 4) for (const r of rows) console.log(JSON.stringify({ ...r, times: r.times.map((x) => `${x.s}=${x.t}`).join(' ') }));
const N = rows.length, avg = (k) => (rows.reduce((s, r) => s + (r[k] || 0), 0) / N).toFixed(1);
const each = (k) => { const o = {}; for (const r of rows) for (const [i, v] of Object.entries(r[k])) o[i] = (o[i] || 0) + v / N; return Object.entries(o).sort((a, b) => b[1] - a[1]).map(([i, v]) => `${i} ${v.toFixed(1)}`).join(', '); };
const w = rows.filter((r) => r.won).length, p = w / N, z = 1.96, c = (p + (z * z) / (2 * N)) / (1 + (z * z) / N), h = (z * Math.sqrt((p * (1 - p)) / N + (z * z) / (4 * N * N))) / (1 + (z * z) / N);
console.log(`${tier}: thắng ${w}/${N} (${(p * 100).toFixed(0)}%, khoảng tin cậy 95% ${((c - h) * 100).toFixed(0)}–${((c + h) * 100).toFixed(0)}%), không mất vé ${rows.filter((r) => r.first).length}, kẹt trận ${rows.filter((r) => r.stuck).map((r) => `#${r.seed} ${r.stuck}`).join(' | ') || 0}`);
console.log(`  phút ${avg('min')}, chơi lại ${avg('retries')}, cứu ${avg('rescues')}, lao ${avg('rush')} trúng cột ${avg('pillar')}, xả điện ${avg('discharge')} ngắt tủ ${avg('cabinet')}, tời ${avg('winch')} hụt ${avg('miss')}, bỏ lượt ${avg('skipped')}, rơi ${avg('falls')}, cạn đạn ${avg('dry')}, quái kẹt ${avg('mobStuck')}, bot kẹt ${avg('botStuck')}`);
console.log('  gục mỗi trận:', each('downs')); console.log('  trúng mỗi trận:', each('hits')); console.log('  cả đội gục mỗi trận:', each('wipes'));
const lose = {}; for (const r of rows) if (!r.won) { const k = `${r.stage}/${r.boss || r.at}`; lose[k] = (lose[k] || 0) + 1; } console.log('  thua ở', JSON.stringify(lose));
const tm = {}; for (const r of rows) for (const y of r.times) if (/hạ|wave/.test(y.s)) (tm[y.s] ??= []).push(y.t);
console.log(' ', Object.entries(tm).map(([k, v]) => `${k.replace('wave', '')} ${(v.reduce((a, b) => a + b) / v.length).toFixed(0)}s`).join(' · '));
if (out) writeFileSync(out, JSON.stringify(rows, null, 1));
