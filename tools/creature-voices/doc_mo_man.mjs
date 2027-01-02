// node tools/creature-voices/doc_mo_man.mjs <thư mục ra> [giọng thử thêm cho từng câu…]
// Đọc lời phim mở màn Vượt ải (src/game/vucDa/data/mo_man.json) bằng mô hình mở Kokoro-82M (Apache 2.0) chạy ngay trong Chrome, không cài gì: mỗi nhân vật một giọng.
// Ra giọng trần; lam_mo_man.py cân độ to, thêm chất bộ đàm cho phi công rồi ghi vào game.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const [out] = process.argv.slice(2), L = JSON.parse(fs.readFileSync('src/game/vucDa/data/mo_man.json', 'utf8'));
/** Tệp, câu, giọng, tốc độ. */
export const SAY = [['ready', L.ready[0], 'am_echo', 1.12], ['go', L.go[0], 'am_echo', 1.1], ['mate', L.mate[0], 'am_fenrir', 1.05], ['lead', L.lead[0], 'am_michael', 1.12], ['solo', L.solo[0], 'am_michael', 1.08]];
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage(); fs.mkdirSync(out, { recursive: true });
await p.route('http://localhost:59992/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>đọc</title>' })); await p.goto('http://localhost:59992/');
await p.evaluate(async () => { const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js'); window.tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm' }); });
for (const [name, text, voice, speed] of SAY) {
  const wav = await p.evaluate(async ([t, v, s]) => { const u = new Uint8Array((await window.tts.generate(t, { voice: v, speed: s })).toWav()); let r = ''; for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(r); }, [text, voice, speed]);
  fs.writeFileSync(path.join(out, name + '.wav'), Buffer.from(wav, 'base64')); console.log(name, voice, '|', text);
}
await b.close();
