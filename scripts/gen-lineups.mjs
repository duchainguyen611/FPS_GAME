// Sinh kho điểm ném cho một bản đồ (docs/AI_BOT_SPEC.md §8.2).
// Chạy: npm run gen:lineups -- [hue | ha_noi | sai_gon]  → ghi src/ai/lineups_<bản đồ>.json
// Nạp mã TypeScript của game qua Vite (không cần cài thêm tsx), dùng đúng vật lý lựu của game.
// Bản đồ tự tính chiến thuật (Hà Nội, Sài Gòn): sinh theo chỗ giữ / tuyến đường / lựu của prepareMap.
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const id = process.argv[2] ?? 'hue';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { isMapId } = await server.ssrLoadModule('/src/world/mapData.ts');
  if (!isMapId(id)) throw new Error(`Không có bản đồ "${id}"`);
  const { prepareMap } = await server.ssrLoadModule('/src/world/mapAuto.ts');
  const { generateLineups } = await server.ssrLoadModule('/src/ai/sim/genLineups.ts');
  // Vài mô-đun tự nạp thêm mã ở nền. Phải nạp xong trước: phần tính dưới đây chặn luồng, Phố Biển lâu hơn 60 giây là Vite báo hết giờ
  await new Promise((r) => setTimeout(r, 6000));
  const { map, nav } = prepareMap(id);
  const t0 = performance.now();
  const list = generateLineups(map, nav, { log: (m) => console.log(m) });
  const out = new URL(`../src/ai/lineups_${id}.json`, import.meta.url);
  writeFileSync(out, JSON.stringify(list, null, 1) + '\n');
  console.log(`\n${list.length} điểm ném, ${((performance.now() - t0) / 1000).toFixed(1)} giây → src/ai/lineups_${id}.json`);
} finally {
  await server.close();
}
