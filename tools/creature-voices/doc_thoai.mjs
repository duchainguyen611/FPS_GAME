// node tools/creature-voices/doc_thoai.mjs <thư mục ra> [phần/tổng]
// Đọc thoại của boss Vượt ải (src/game/vucDa/data/thoai.json, thoai_chieu.json) và câu bộ đàm của quái vật Đại Dịch (HORDE_LINES) bằng mô hình mở
// Kokoro-82M (Apache 2.0) chạy ngay trong Chrome, không cài gì. Ghi giọng người thường; doi_giong.mjs rồi make_talk.py biến thành giọng quái.
// Câu có sẵn trong thư mục ra thì bỏ qua: đổi lời câu nào thì xóa file cũ của câu đó.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright'; import { createServer } from 'vite';
const [out, part = '0/1'] = process.argv.slice(2), [k, n] = part.split('/').map(Number);
const vite = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
const { HORDE_LINES, OPENING } = await vite.ssrLoadModule('/src/game/infection/talk.ts'), { hordeLine } = await vite.ssrLoadModule('/src/audio/monster.ts');
const { LINES, LAST_WORDS, TAUNTS, tauntLine } = await vite.ssrLoadModule('/src/game/vucDa/lines.ts');
await vite.close();
const say = [...Object.entries(LINES).flatMap(([id, l]) => l.map(([en], i) => [`${id}_${i}`, en, i === LAST_WORDS ? 0.95 : 1.12])), ...Object.entries(TAUNTS).flatMap(([id, by]) => Object.entries(by).flatMap(([c, l]) => l.map(([en], i) => [tauntLine(id, c, i).slice(4), en, 1.12]))), ...HORDE_LINES.map((en) => [hordeLine(en).slice(4), en, 1.1]), [OPENING.file, OPENING.en, 1.05]].filter(([f], i) => i % n === k && !fs.existsSync(path.join(out, f + '.wav')));
const b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.route('http://localhost:59991/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>đọc</title>' })); await p.goto('http://localhost:59991/');
await p.evaluate(async () => { const { KokoroTTS } = await import('https://cdn.jsdelivr.net/npm/kokoro-js@1.2.1/dist/kokoro.web.js'); window.tts = await KokoroTTS.from_pretrained('onnx-community/Kokoro-82M-v1.0-ONNX', { dtype: 'q8', device: 'wasm' }); });
fs.mkdirSync(out, { recursive: true });
for (const [name, text, speed] of say) {
  const wav = await p.evaluate(async ([t, s]) => { const u = new Uint8Array((await window.tts.generate(t, { voice: 'am_fenrir', speed: s })).toWav()); let r = ''; for (let i = 0; i < u.length; i += 8192) r += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(r); }, [text, speed]);
  fs.writeFileSync(path.join(out, name + '.wav'), Buffer.from(wav, 'base64')); console.log(name, '|', text);
}
await b.close();
