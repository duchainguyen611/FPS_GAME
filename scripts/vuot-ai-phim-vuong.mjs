/**
 * Phim ra mắt của 12 boss có vướng gì không, so với đúng hình đang vẽ (cổng, mái, cầu, vách đá), không phải hộp va chạm.
 *   node scripts/vuot-ai-phim-vuong.mjs [boss,…]     bỏ trống: cả 12, ba trình duyệt song song
 * Mỗi 1/20 giây: nối từ giữa thân tới các điểm trên da boss, đoạn nào cắt qua vật thì phần thân đó đang xuyên vật; nối từ máy quay tới các điểm trong khung, đoạn nào bị cắt thì chỗ đó bị che.
 * In từng quãng giây, phần thân xuyên hoặc bị che nhiều nhất, tên vật.
 */
import { spawn } from 'node:child_process'; import { BOSSES, openMatch } from './lib/vuot-ai-tran.mjs'; import { check, prepare } from './lib/vuot-ai-soi-vuong.mjs';
const list = process.argv[2]?.split(',') ?? BOSSES;
if (list.length > 3 && !process.env.CON) { const run = (l) => new Promise((d) => spawn(process.execPath, [process.argv[1], l.join(',')], { stdio: 'inherit', env: { ...process.env, CON: '1' } }).on('exit', d)); await Promise.all([0, 1, 2].map((i) => run(list.filter((_, j) => j % 3 === i)))); process.exit(0); }
const { p, server, browser } = await openMatch({ tag: list[0], width: 640, height: 360 });
await prepare(p);
for (const k of list) console.log(await check(p, k));
await browser.close(); await server.close(); process.exit(0);
