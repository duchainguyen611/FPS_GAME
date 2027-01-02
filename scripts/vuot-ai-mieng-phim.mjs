/**
 * Phim ra mắt boss Vượt ải trong game thật: miệng có khớp giọng không, mặt có trong khung suốt câu không.
 *   node scripts/vuot-ai-mieng-phim.mjs [boss,boss…]      (bỏ trống: cả 12, chạy ba trình duyệt song song, khoảng một phút)
 * Đo ở từng khung hình: góc hàm đang vẽ so với độ to của đúng đoạn tiếng tai nghe (đã trừ độ trễ của loa), chỗ miệng trên màn hình, góc giữa mặt và máy quay.
 * Ảnh: production/qa/evidence/vuot-ai/mieng-phim/<boss>_0…7.jpg, chụp rải đều trong câu.
 */
import { spawn } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const ALL = ['than', 'thiet_giac', 'ti_snake', 'dau', 'ty_rat', 'suu', 'dan', 'mao', 'ngo', 'mui', 'tuat', 'hac_long_dia_tam'], list = process.argv[2]?.split(',') ?? ALL, dir = 'production/qa/evidence/vuot-ai/mieng-phim', SHOTS = 8;
mkdirSync(dir, { recursive: true });
if (list.length > 4) { const run = (l) => new Promise((d) => spawn(process.execPath, [process.argv[1], l.join(',')], { stdio: 'inherit' }).on('exit', d)), codes = await Promise.all([0, 1, 2].map((i) => run(list.filter((_, j) => j % 3 === i)))); process.exit(Math.max(...codes)); }
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-mieng-${list[0]}` }); await server.listen();
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding'] });
const p = await browser.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(60000); let bad = 0;
const ok = (c, m) => { if (!c) bad++; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
p.on('pageerror', (e) => ok(false, e.stack?.slice(0, 300)));
await p.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'on', music: 'off', ambient: 'off', volume: 0.5, difficulty: 'normal' })));
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => { const g = window.__game, m = g.vuc; if (!g.running || !m || !(m.openT > 0.3)) return false; g.paused = false; g.input.locked = true; m.openEnd = 0; return true; }, null, { polling: 50 });
await p.evaluate(async () => {
  const g = window.__game, a = g.audio, say = a.bossSay.bind(a); setInterval(() => { g.paused = false; g.input.locked = true; }, 50);
  const [{ faceOf }, E] = await Promise.all([import('/src/game/vucDa/talkCam.ts'), import('/src/game/vucDa/entrance.ts')]); window.__E = E; window.__said = []; window.__rows = []; window.__body = [];
  a.bossSay = (k, l) => { const done = say(k, l); window.__said.push({ l, done, at: a.ctx.currentTime, film: g.vucStage.scene?.t ?? -1 }); return done; };
  const update = g.vucStage.camera.bind(g.vucStage);
  g.vucStage.camera = () => {   // ngay sau khi đặt hình và máy quay của khung này
    const r = update(), s = window.__said.at(-1), v = g.vucStage.visuals.boss, f = v && g.vuc.boss?.state === 'intro' && faceOf(v); if (!f) return r;
    v.root.updateMatrixWorld(true); const mid = f.jaw.position.clone().set(0, 0, 0), one = mid.clone(); let n0 = 0; v.root.traverse((o) => { if (o.isBone || o.isMesh) { mid.add(o.getWorldPosition(one)); n0++; } }); mid.multiplyScalar(1 / n0); const e0 = f.head.getWorldDirection(one); window.__body.push([a.ctx.currentTime, window.__game.vuc.boss.x, 0, window.__game.vuc.boss.z, Math.asin(e0.y) * 57.3]); if (!s) return r;
    const buf = a.cries.get(s.l), c = g.camera, t = a.ctx.currentTime - Math.min(0.4, a.ctx.outputLatency || a.ctx.baseLatency || 0) - s.at; if (!buf?.getChannelData) return r;
    v.root.updateMatrixWorld(true); c.updateMatrixWorld(); const q = f.jaw.quaternion.clone(), h = q.clone(), m = f.jaw.position.clone(), n = m.clone(), d = buf.getChannelData(0), from = Math.floor((t - 0.015) * buf.sampleRate), len = Math.floor(0.03 * buf.sampleRate); let e = 0;
    for (let j = Math.max(0, from); j < Math.min(d.length, from + len); j++) e += d[j] * d[j];
    f.jaw.getWorldQuaternion(q); f.head.getWorldQuaternion(h); f.jaw.getWorldPosition(m); n.set(0, 0, -1).applyQuaternion(h); const to = c.position.clone().sub(m).normalize(), face = Math.acos(Math.min(1, Math.max(-1, n.dot(to)))); m.project(c);
    window.__rows.push([t, h.angleTo(q), Math.sqrt(e / len), a.mouths.get(s.l)?.[Math.max(0, Math.round(t * 100))] ?? 0, m.x, m.y, face, g.vucStage.scene?.t ?? -1, g.vucStage.talkCam.arm]); return r;
  };
});
for (const k of list) {
  const info = await p.evaluate((k) => { const m = window.__game.vuc, E = window.__E; m.jump(3, k, 'boss'); m.boss.until = m.time + E.introSecs(k) - Math.max(0, E.realAt(k, E.standAt(k)) - 0.6); window.__said = []; window.__rows = []; window.__body = []; return { secs: E.hushed(k) - E.saidAfter(k), long: E.introSecs(k), say: E.saidAfter(k), stood: E.realAt(k, E.standAt(k)) }; }, k);
  if (!(await p.waitForFunction(() => window.__said.length, null, { timeout: 15000, polling: 20 }).then(() => true, () => false))) { ok(false, `${k}: không nói câu nào trong phim`); continue; }
  for (let i = 0; i < SHOTS; i++) { await p.waitForFunction((t) => { const a = window.__game.audio, s = window.__said[0]; return a.ctx.currentTime - s.at >= t; }, ((i + 0.5) / SHOTS) * info.secs, { polling: 15 }); await p.screenshot({ path: `${dir}/${k}_${i}.jpg`, type: 'jpeg', quality: 82 }); }
  await p.waitForFunction(() => window.__game.vucStage.scene === null || window.__game.vuc.boss.state !== 'intro', null, { timeout: 8000 }).catch(() => {});
  const r = await p.evaluate(() => ({ rows: window.__rows, said: window.__said, body: window.__body.map((v) => [v[0] - window.__said[0].at, ...v.slice(1)]) })), rows = r.rows.filter((v) => v[0] >= 0 && v[0] < info.secs), after = r.rows.filter((v) => v[0] > info.secs + 0.25 && v[7] < 7.1);
  if (rows.length < 30) { ok(false, `${k}: chỉ đo được ${rows.length} khung`); continue; }
  const at = (i, t) => { let j = rows.findIndex((v) => v[0] >= t); if (j < 0) j = rows.length - 1; const b = rows[j], a = rows[Math.max(0, j - 1)], u = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * Math.min(1, Math.max(0, u)); };
  const corr = (i, lag, pow = 1) => { const x = [], y = []; for (let t = 0.2; t < info.secs - 0.2; t += 0.01) { x.push(at(1, t + lag)); y.push(at(i, t) ** pow); } const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length; let sx = 0, sy = 0, s = 0; x.forEach((v, j) => { sx += (v - mx) ** 2; sy += (y[j] - my) ** 2; s += (v - mx) * (y[j] - my); }); return s / Math.sqrt(sx * sy || 1); };
  let best = [0, -2]; for (let l = -200; l <= 200; l += 10) { const c = corr(3, l / 1000); if (c > best[1]) best = [l, c]; }
  const jaw = rows.map((v) => v[1]), lo = Math.min(...jaw), hi = Math.max(...jaw); let up = false, opens = 0; for (const v of jaw) { const u = (v - lo) / (hi - lo); if (!up && u > 0.5) { up = true; opens++; } else if (up && u < 0.25) up = false; }
  const out = rows.filter((v) => Math.abs(v[4]) > 0.75 || v[5] > 0.75 || v[5] < -0.55).length / rows.length, turned = rows.filter((v) => v[6] > 1.55).length / rows.length, gape = after.length ? Math.max(...after.map((v) => (v[1] - lo) / (hi - lo))) : 0, deg = (v) => (v * 57.3).toFixed(0);
  const still = r.body.filter((v) => v[0] > -0.45 && v[0] < info.secs), head = still.map((v) => v[4]); let walk = 0, nod = 99; for (let i = 0, j = 0; i < still.length; i++) { while (still[i][0] - still[j][0] > 0.2) j++; if (still[i][0] - still[j][0] > 0.15) walk = Math.max(walk, Math.hypot(still[i][1] - still[j][1], still[i][2] - still[j][2], still[i][3] - still[j][3]) / (still[i][0] - still[j][0])); }
  for (let t = 0; t + 1.5 < info.secs; t += 0.25) { const w = still.filter((v) => v[0] >= t && v[0] < t + 1.5).map((v) => v[4]); nod = Math.min(nod, Math.max(...w) - Math.min(...w)); }
  ok(walk < 1 && nod > 1 && info.say >= info.stood + 0.45 && r.said.length === 1 && r.said[0].done && Math.abs(best[0]) <= 60 && best[1] > 0.85 && opens >= info.secs && out < 0.03 && turned < 0.1 && gape < 0.35, `${k}: đứng lại ở giây ${info.stood.toFixed(1)}, nói từ ${info.say.toFixed(1)} tới ${(info.say + info.secs).toFixed(1)}, phim ${info.long.toFixed(1)} giây; lúc nói chân rời chỗ ${walk.toFixed(1)} m/giây, đầu động ít nhất ${nod.toFixed(1)}° mỗi 1,5 giây; hàm lệch ${best[0]} ms, khớp ${best[1].toFixed(2)} (với độ to thô ${corr(2, best[0] / 1000, 0.65).toFixed(2)}); há ${deg(lo)}° → ${deg(hi)}°, ${opens} lần; miệng ngoài khung ${(out * 100).toFixed(0)} %, mặt quay khỏi máy quá 89° ${(turned * 100).toFixed(0)} %; nói xong còn há ${(gape * 100).toFixed(0)} %; máy lại gần nhất ${Math.min(...rows.map((v) => v[8])).toFixed(2)}; ${(rows.length / info.secs).toFixed(0)} khung/giây`);
}
await browser.close(); await server.close(); process.exit(bad ? 1 : 0);
