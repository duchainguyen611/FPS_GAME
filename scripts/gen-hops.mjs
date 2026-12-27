// Dò sẵn mọi nóc nhảy tới được trên Di Tích Cổ cho bot Đại Dịch → src/game/infection/hops.data.json (vào trận khỏi phải dò).
// Chạy lại khi sửa map Di Tích Cổ, vật lý nhảy hay AI.hop / AI.jumpSteer: npm run gen:hops (tests/infectionJumps.test.ts báo nếu quên).
import { writeFileSync } from 'node:fs';
import { createServer } from 'vite';
const server = await createServer({ server: { middlewareMode: true, hmr: false, watch: null }, appType: 'custom', logLevel: 'error' });
const { scanHops } = await server.ssrLoadModule('/src/game/infection/hops.ts'), { prepareMap } = await server.ssrLoadModule('/src/world/mapAuto.ts');
const { map, nav } = prepareMap('co_lang'), t = performance.now(), list = scanHops(nav, map.boxes);
writeFileSync('src/game/infection/hops.data.json', `[\n${list.map((p) => JSON.stringify(p)).join(',\n')}\n]\n`);
console.log(`${list.length} nóc, dò ${Math.round(performance.now() - t)} ms`);
await server.close(); process.exit();
