// Đo sức của từng ấn Vượt ải: cả đội bot cùng mang một ấn, đánh trọn một ải, so với đội không mang gì (sức địch không tăng theo ấn).
// Dùng: node scripts/vuot-ai-an-do.mjs [số seed] [bac|vang|kim|mã ấn,…]
import { build } from 'vite';
import { spawn } from 'node:child_process';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
const [n = '6', what = ''] = process.argv.slice(2), outDir = join(tmpdir(), 'vuc-da-sim'), file = `an-${process.pid}.mjs`;
await build({ configFile: false, publicDir: false, logLevel: 'error', build: { ssr: 'scripts/vuot-ai-an-do-run.mjs', outDir, emptyOutDir: false, minify: false, target: 'node22', rollupOptions: { output: { entryFileNames: file } } }, ssr: { noExternal: true } });
const jobs = Math.max(1, Math.floor(availableParallelism() / 2)), rows = [];
await Promise.all(Array.from({ length: jobs }, (_, j) => new Promise((done, fail) => {
  const p = spawn(process.execPath, [join(outDir, file), n, what, j, jobs], { stdio: ['ignore', 'pipe', 'inherit'] }); let buf = '';
  p.stdout.on('data', (d) => { buf += d; }); p.on('close', (code) => { if (code) return fail(new Error(`tiến trình ${j} lỗi ${code}`)); for (const l of buf.split('\n')) if (l.startsWith('{')) rows.push(JSON.parse(l)); done(); });
})));
const avg = (l, k) => l.reduce((s, r) => s + r[k], 0) / l.length, of = (id, floor) => rows.filter((r) => r.id === id && r.floor === floor);
const out = [...new Set(rows.filter((r) => r.id).map((r) => r.id))].map((id) => {
  const l = rows.filter((r) => r.id === id), base = of('', l[0].floor);
  return { id, tier: l[0].tier, fast: avg(base, 'secs') / avg(l, 'secs'), took: avg(l, 'took') / avg(base, 'took'), downs: avg(l, 'downs') - avg(base, 'downs'), won: avg(l, 'won') };
}).sort((a, b) => (a.tier === b.tier ? b.fast - a.fast : a.tier.localeCompare(b.tier)));
for (const f of [4, 7, 10]) { const l = of('', f); if (l.length) console.log(`không ấn, ải ${f}: ${avg(l, 'secs').toFixed(0)} giây, mất ${avg(l, 'took').toFixed(0)} máu, gục ${avg(l, 'downs').toFixed(1)}`); }
for (const r of out) console.log(`${r.tier.padEnd(5)}${r.id.padEnd(16)} dọn ải nhanh ×${r.fast.toFixed(2)}  máu mất ×${r.took.toFixed(2)}  gục ${r.downs >= 0 ? '+' : ''}${r.downs.toFixed(1)}  qua ${(r.won * 100).toFixed(0)}%`);
