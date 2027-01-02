// Sinh kho điểm ném cho một bản đồ (docs/AI_BOT_SPEC.md §8.2).
// Chạy: npm run gen:lineups -- [hue | ha_noi | sai_gon | da_nang]  → ghi src/ai/lineups_<bản đồ>.json
// Nạp mã TypeScript của game qua Vite (không cần cài thêm tsx), dùng đúng vật lý lựu của game.
// Bản đồ tự tính chiến thuật (Hà Nội, Sài Gòn): sinh theo chỗ giữ / tuyến đường / lựu của prepareMap.
// Mỗi mục tiêu tính độc lập nên chia cho vài tiến trình con (LUONG=4) rồi ghép theo đúng thứ tự mục tiêu: kết quả y hệt chạy một luồng.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const id = process.argv[2] ?? 'hue', part = process.argv[3]?.split('/').map(Number), to = process.argv[4];
if (part) {
  const { createServer } = await import('vite');
  const server = await createServer({ server: { middlewareMode: true, watch: null, hmr: false }, appType: 'custom', logLevel: 'error' });
  const { isMapId } = await server.ssrLoadModule('/src/world/mapData.ts');
  if (!isMapId(id)) throw new Error(`Không có bản đồ "${id}"`);
  const { prepareMap } = await server.ssrLoadModule('/src/world/mapAuto.ts');
  const { generateLineups, lineupTargets } = await server.ssrLoadModule('/src/ai/sim/genLineups.ts');
  // Vài mô-đun tự nạp thêm mã ở nền. Phải nạp xong trước: phần tính dưới đây chặn luồng quá 60 giây là Vite báo hết giờ
  await new Promise((r) => setTimeout(r, 6000));
  const { map, nav } = prepareMap(id), out = {}, n = lineupTargets(map).length;
  for (let k = part[0]; k < n; k += part[1]) {
    let i = 0;
    out[k] = generateLineups(map, nav, { only: () => i++ === k, log: (m) => console.log(m) });
    await new Promise((r) => setTimeout(r, 0));   // nhả luồng cho Vite
  }
  writeFileSync(to, JSON.stringify({ n, out }));
  await server.close();
  process.exit(0);
}
const N = Number(process.env.LUONG ?? 4), dir = mkdtempSync(join(tmpdir(), 'lineups-')), t0 = performance.now(), self = fileURLToPath(import.meta.url);
const codes = await Promise.all(Array.from({ length: N }, (_, i) => new Promise((ok) => spawn(process.execPath, [self, id, `${i}/${N}`, join(dir, `${i}.json`)], { stdio: 'inherit' }).on('exit', ok))));
const files = codes.map((_, i) => join(dir, `${i}.json`));
if (codes.some((c) => c) || !files.every(existsSync)) { console.error(`Tiến trình con lỗi (mã ${codes.join(', ')}): giữ nguyên kho cũ`); process.exit(1); }
const parts = files.map((f) => JSON.parse(readFileSync(f, 'utf8'))), all = Object.assign({}, ...parts.map((p) => p.out)), list = [];
for (let k = 0; k < parts[0].n; k++) list.push(...all[k]);
writeFileSync(new URL(`../src/ai/lineups_${id}.json`, import.meta.url), JSON.stringify(list, null, 1) + '\n');
console.log(`\n${list.length} điểm ném, ${((performance.now() - t0) / 1000).toFixed(1)} giây → src/ai/lineups_${id}.json`);
