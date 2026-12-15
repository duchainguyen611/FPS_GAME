// npm run sim:balance -- 120
// Chạy tuần tự để không nạp cả bốn bản đồ vào bộ nhớ cùng lúc.
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const rounds = Number(process.argv[2] ?? 120);
if (!Number.isSafeInteger(rounds) || rounds < 1) throw new Error('Số vòng phải là số nguyên dương');
const sim = fileURLToPath(new URL('./sim-browser.mjs', import.meta.url));
const percent = n => (100 * n / rounds).toFixed(1) + '%';
for (const map of ['hue', 'ha_noi', 'sai_gon', 'da_nang']) {
  console.log(`Đang chạy ${map} • ${rounds} vòng`);
  const stdout = execFileSync(process.execPath, [
    sim, String(rounds), '--map=' + map, '--lite', '--quiet', '--json',
  ], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024, stdio: ['ignore', 'pipe', 'inherit'] });
  const line = stdout.split('\n').find(s => s.startsWith('SIMJSON '));
  if (!line) throw new Error(`Thiếu kết quả ${map}`);
  const result = JSON.parse(line.slice(8));
  const { attackWins, planted } = result.counts;
  if (result.map !== map || result.counts.rounds !== rounds) throw new Error(`Sai dữ liệu ${map}`);
  console.log(`Công ${attackWins} (${percent(attackWins)}) • Thủ ${rounds - attackWins} (${percent(rounds - attackWins)}) • Đặt bom ${percent(planted)} • Cảnh báo kẹt ${result.stuckCount}`);
}
