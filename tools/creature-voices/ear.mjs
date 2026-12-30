// node ear.mjs <file.wav …>: YAMNet chấm từng file, in các nhãn cao nhất (trung bình theo thời gian và lúc cao nhất)
import { createRequire } from 'node:module'; import fs from 'node:fs'; import path from 'node:path';
const { chromium } = createRequire('file:///D:/Code/FPSGame/FPS_GAME/package.json')('playwright');
const files = process.argv.slice(2), b = await chromium.launch({ channel: 'chrome' }), p = await b.newPage();
await p.route('http://ear.local/', (r) => r.fulfill({ contentType: 'text/html', body: '<title>ear</title>' }));
await p.goto('http://ear.local/');
await p.evaluate(async () => {
  const base = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-audio@0.10.0';
  const m = await import(base + '/audio_bundle.mjs').catch(() => import(base + '/+esm'));
  const fs = await m.FilesetResolver.forAudioTasks(base + '/wasm');
  window.ear = await m.AudioClassifier.createFromOptions(fs, { baseOptions: { modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/audio_classifier/yamnet/float32/1/yamnet.tflite' }, maxResults: 40, scoreThreshold: 0.01 });
});
for (const f of files) {
  const r = await p.evaluate(async (b64) => {
    const buf = await new OfflineAudioContext(1, 1, 16000).decodeAudioData(Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer);
    let x = buf.getChannelData(0); if (x.length < 16000) { const y = new Float32Array(16000); y.set(x); x = y; }
    const top = {}; const R = window.ear.classify(x, 16000);
    for (const w of R) for (const c of w.classifications[0].categories) { const t = top[c.categoryName] ??= [0, 0]; t[0] = Math.max(t[0], c.score); t[1] += c.score / R.length; }
    return Object.entries(top).sort((a, b) => b[1][0] - a[1][0]).slice(0, 9).map(([k, v]) => `${k} ${v[0].toFixed(2)}`);
  }, fs.readFileSync(f).toString('base64'));
  console.log(path.basename(f).padEnd(28), r.join(' · '));
}
await b.close();
