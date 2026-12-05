// Sinh kho điểm ném cho bản đồ Phố Chợ (docs/AI_BOT_SPEC.md §8.2).
// Chạy: npm run gen:lineups  → ghi src/ai/lineups_pho_cho.json
// Nạp mã TypeScript của game qua Vite (không cần cài thêm tsx), dùng đúng vật lý lựu của game.
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { buildMapData } = await server.ssrLoadModule('/src/world/mapData.ts');
  const { NavGrid } = await server.ssrLoadModule('/src/world/nav.ts');
  const { generateLineups } = await server.ssrLoadModule('/src/ai/sim/genLineups.ts');
  const map = buildMapData();
  const nav = new NavGrid(map.boxes);
  const t0 = performance.now();
  const list = generateLineups(map, nav, { log: (m) => console.log(m) });
  const out = new URL('../src/ai/lineups_pho_cho.json', import.meta.url);
  writeFileSync(out, JSON.stringify(list, null, 1) + '\n');
  console.log(`\n${list.length} điểm ném, ${((performance.now() - t0) / 1000).toFixed(1)} giây → src/ai/lineups_pho_cho.json`);
} finally {
  await server.close();
}
