/**
 * Dựng phim ra mắt của 12 boss Vượt ải từ game thật, 60 khung mỗi giây, có hình, chữ và tiếng, rồi dựng trang xem (người dùng 2027-01-01).
 * Không quay màn hình: đồng hồ của trang bị giữ lại, game bước từng 1/60 giây, mỗi bước chụp một khung, nên máy bận cũng không rớt khung. Tiếng thu riêng ở một lượt chiếu thật ngay trước đó.
 *   node scripts/vuot-ai-quay-phim.mjs [boss,boss…]     dựng phim; bỏ trống là cả 12, ba trình duyệt song song
 *   ANH=24 node scripts/vuot-ai-quay-phim.mjs than      chỉ chụp 24 khung rải đều thành một ảnh .scratch/anh-than.jpg để soát cảnh; ANH=24:1.5:3 là từ giây 1,5 tới giây 3, ANH=12:noi là đúng lúc boss đứng nói
 *   THE=A,B,C node scripts/vuot-ai-quay-phim.mjs than   thử các thế ra oai lúc nói (boast.ts): mỗi chiêu hai khung, ra .scratch/the-than.jpg
 *   CHET=1 node scripts/vuot-ai-quay-phim.mjs [boss…]   phim chết thay cho phim xuất hiện (ra chet_<boss>.mp4; kèm ANH=… thì ra .scratch/anh-chet_<boss>.jpg)
 *   TIENG=thư_mục node scripts/vuot-ai-quay-phim.mjs [boss…]   chỉ thu lại tiếng, không dựng hình (cho vuot-ai-ghep-phim.mjs)
 *   node scripts/vuot-ai-quay-phim.mjs trang            chỉ dựng lại trang
 * Ra: production/qa/evidence/vuot-ai/phim-ra-mat/<boss>.mp4 và xem-phim.html (bấm đúp để mở).
 */
import { spawn } from 'node:child_process'; import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const PET = { than: 'Khỉ', thiet_giac: 'Lợn', ti_snake: 'Rắn', dau: 'Gà', ty_rat: 'Chuột', suu: 'Trâu', dan: 'Hổ', mao: 'Mèo', ngo: 'Ngựa', mui: 'Dê', tuat: 'Chó', hac_long_dia_tam: 'Rồng' }, ALL = Object.keys(PET);   // đúng thứ tự ải
const dir = 'production/qa/evidence/vuot-ai/phim-ra-mat', W = 1280, H = 720, CHET = !!process.env.CHET, TEN = CHET ? 'chet_' : '', arg = process.argv[2], list = arg && arg !== 'trang' ? arg.split(',') : [...ALL]; mkdirSync(dir, { recursive: true });
if (CHET && list.includes('hac_long_dia_tam')) list.push(...list.splice(list.indexOf('hac_long_dia_tam'), 1));   // gục boss cuối là hết trận, quay sau nó chỉ thấy bảng thắng
function page() {
  const data = (f) => JSON.parse(readFileSync(`src/game/vucDa/data/${f}`, 'utf8')), names = Object.fromEntries(data('zodiac.json').bosses.map((b) => [b.id, b.name.split(' · ').at(-1)])), say = data('thoai.json');
  const film = (f, ten) => existsSync(`${dir}/${f}.mp4`) ? `<figure><video controls preload="metadata" playsinline poster="${f}.jpg?${Date.now()}" src="${f}.mp4?${Date.now()}"></video><figcaption>${ten}</figcaption></figure>` : '';
  const card = (k, i) => `<section><h2>${PET[k]}<small>Ải ${i + 1} · ${names[k]}</small></h2><div class="doi">${film(k, `Xuất hiện: “${say[k][0][1]}”`)}${film(`chet_${k}`, `Chết: “${say[k].at(-1)[1]}”`)}</div></section>`;
  writeFileSync(`${dir}/xem-phim.html`, `<!DOCTYPE html>
<html lang="vi"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Phim của 12 boss Vượt ải</title>
<style>:root{--nen:#14171a;--the:#1c2125;--vien:#2e353b;--chu:#e6e3dc;--mo:#9aa3a8;--nhan:#e8874a}*{box-sizing:border-box}body{margin:0;background:var(--nen);color:var(--chu);font:16px/1.5 "Segoe UI",system-ui,sans-serif}main{max-width:1500px;margin:0 auto;padding:24px 20px 80px}
header{display:flex;flex-wrap:wrap;gap:10px 24px;align-items:center;margin-bottom:18px}h1{font-size:28px;line-height:1.2;margin:0}button{font:inherit;font-weight:600;background:var(--nhan);color:#1a1008;border:0;border-radius:6px;padding:8px 18px;cursor:pointer}button:focus-visible{outline:2px solid var(--chu);outline-offset:2px}
#ds{display:grid;gap:18px}section{background:var(--the);border:1px solid var(--vien);border-radius:8px;overflow:hidden}.doi{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,480px),1fr));gap:2px}figure{margin:0;min-width:0}figure.dang figcaption{color:var(--nhan)}figcaption{padding:8px 16px 12px;font-size:15px}h2{font-size:22px;margin:0;padding:10px 16px;display:flex;flex-wrap:wrap;gap:2px 14px;align-items:baseline}small{font-size:14px;font-weight:400;color:var(--mo)}video{display:block;width:100%;aspect-ratio:16/9;background:#000}p{margin:0;padding:10px 16px 12px}p span{display:block;color:var(--mo);font-size:14px}</style></head><body><main>
<header><h1>Phim của 12 boss Vượt ải</h1><button id="het">Xem lần lượt tất cả</button></header><div id="ds">${ALL.filter((k) => existsSync(`${dir}/${k}.mp4`)).map((k) => card(k, ALL.indexOf(k))).join('')}</div>
</main><script>const v = [...document.querySelectorAll('video')], nut = document.getElementById('het'); let chuoi = false;
v.forEach((e, i) => { e.volume = 0.8; e.onplay = () => { v.forEach((o) => { if (o !== e) o.pause(); o.parentElement.classList.toggle('dang', o === e); }); }; e.onended = () => { if (chuoi && v[i + 1]) phat(v[i + 1]); else dung(); }; });
function phat(e) { e.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); e.currentTime = 0; e.play(); }
function dung() { chuoi = false; nut.textContent = 'Xem lần lượt tất cả'; }
nut.onclick = () => { if (chuoi) { v.forEach((e) => e.pause()); dung(); } else { chuoi = true; nut.textContent = 'Dừng'; phat(v[0]); } };</script></body></html>
`);
  console.log(`trang: ${dir}/xem-phim.html, ${ALL.filter((k) => existsSync(`${dir}/${k}.mp4`)).length} phim`);
}
if (arg === 'trang') { page(); process.exit(0); }
if (list.length > 3 && !process.env.CON) { const n = 3, run = (l) => new Promise((d) => spawn(process.execPath, [process.argv[1], l.join(',')], { stdio: 'inherit', env: { ...process.env, CON: '1' } }).on('exit', d)), codes = await Promise.all(Array.from({ length: n }, (_, i) => run(list.filter((_, j) => j % n === i)))); if (!process.env.ANH) page(); process.exit(Math.max(...codes)); }
const { openMatch } = await import('./lib/vuot-ai-tran.mjs'), t0 = Date.now(), step = (m) => { if (process.env.NOI) process.stderr.write(`${((Date.now() - t0) / 1000).toFixed(1)} ${m}\n`); };
const FPS = 60, [shots, from0 = 0, to0 = 99] = (process.env.ANH ?? '').split(':').map(Number), talk = (process.env.ANH ?? '').endsWith(':noi'); let from = from0, to = to0;
const { p, server, browser, faults } = await openMatch({ tag: list[0], width: W, height: H, step }); let bad = 0;
const cdp = await p.context().newCDPSession(p), shot = async () => (await cdp.send('Page.captureScreenshot', { format: 'jpeg', quality: 93, optimizeForSpeed: true })).data;
/** Chờ cả đội sang hẳn sân của boss này: máy bận thì sân chưa đổi kịp, boss sẽ dựng nhầm chỗ. */
const settle = (k) => p.evaluate(async (k) => { const { YARDS } = await import('/src/game/vucDa/run.ts'), g = window.__game; for (let n = 0, t = Date.now(); n < 12 && Date.now() - t < 20000;) { await new Promise((d) => requestAnimationFrame(d)); n = g.vuc.stage === YARDS[k].boss ? n + 1 : 0; } }, k);
/** Gộp các mẩu tiếng đã thu thành một dải, `n` giây. */
const tape = (n) => { const a = window.__game.audio.ctx, R = a.sampleRate, out = new Float32Array(Math.round(n * R) * 2); for (const [t, l, r] of window.__tape) { const at = Math.round((t - window.__from) * R); for (let i = 0; i < l.length; i++) { const j = at + i; if (j >= 0 && j * 2 + 1 < out.length) { out[j * 2] = l[i]; out[j * 2 + 1] = r[i]; } } } const b = new Uint8Array(out.buffer); let s = ''; for (let q = 0; q < b.length; q += 8192) s += String.fromCharCode(...b.subarray(q, q + 8192)); return { rate: R, pcm: btoa(s) }; };
for (const k of list) {
  const floor = ALL.indexOf(k) + 1; await p.evaluate(([k, n]) => window.__game.vuc.jump(n, k, 'prep'), [k, floor]); await p.waitForTimeout(1500); await settle(k);
  if (process.env.NGAM) {   // đặt máy tay để khảo sát sân: [[x, y, cao, nhìn x, nhìn y, nhìn cao, góc], …] theo toạ độ sân (x ngang, y đi sâu vào mỏ)
    const l = JSON.parse(process.env.NGAM), out = []; await p.addStyleTag({ content: '#hud, .vd-scene, #vd-hud { display: none !important; }' });
    await p.evaluate(([k, n]) => { window.__clock.hold(); window.__game.vuc.jump(n, k, 'boss'); for (let i = 0; i < 6; i++) window.__clock.step(16.7); }, [k, floor]);   // trong phim thì máy quay do phim cầm
    for (const v of l) { await p.evaluate(async (v) => { const g = window.__game, { toWorld } = await import('/src/world/kheVong/layout.ts'), at = toWorld(g.vuc.stage, v[0], v[1]), to = toWorld(g.vuc.stage, v[3], v[4]), c = g.camera; g.vucStage.camera = () => { c.position.set(at.x, v[2], at.z); c.up.set(0, 1, 0); c.lookAt(to.x, v[5], to.z); c.fov = v[6]; c.updateProjectionMatrix(); return true; }; window.__clock.step(1); window.__clock.step(1); }, v); out.push(await shot()); }
    out.forEach((v, i) => writeFileSync(`.scratch/ngam-${k}-${i}.jpg`, Buffer.from(v, 'base64'))); continue;
  }
  if (process.env.THE) {
    const out = [], acts = process.env.THE.split(','); await p.evaluate(() => { window.__clock.hold(); window.__ear.fake(); }); await p.waitForTimeout(80);
    for (const v of acts) {
      await p.evaluate(async ([k, n, act, beat]) => { const E = window.__E, B = await import('/src/game/vucDa/boast.ts'); B.BOAST[k].splice(0, 9, ...(act === '-' ? [] : [{ act, beat: +(beat ?? 0), from: 0.1, to: 0.95, up: 0.96 }])); const m = window.__game.vuc; m.jump(n, k, 'boss'); m.boss.until = m.time + E.introSecs(k) - E.realAt(k, E.standAt(k)) + 0.1; }, [k, floor, ...v.split('.')]);
      for (const n of [75, 95]) { await p.evaluate(([ms, n]) => { for (let i = 0; i < n; i++) window.__clock.step(ms); }, [1000 / FPS, n]); out.push(await shot()); }
    }
    const lab = await browser.newPage(); await lab.goto(server.resolvedUrls.local[0] + 'version.json').catch(() => {});
    const jpg = await lab.evaluate(async ([l, names]) => { const c = document.createElement('canvas'); c.width = 1920; c.height = Math.ceil(l.length / 4) * 270; const g = c.getContext('2d'); g.font = 'bold 26px sans-serif'; g.fillStyle = '#ff0'; for (let i = 0; i < l.length; i++) { const m = new Image(); m.src = 'data:image/jpeg;base64,' + l[i]; await m.decode(); g.drawImage(m, (i % 4) * 480, Math.floor(i / 4) * 270, 480, 270); g.fillText(names[i >> 1], (i % 4) * 480 + 8, Math.floor(i / 4) * 270 + 26); } return c.toDataURL('image/jpeg', 0.85).split(',')[1]; }, [out, acts]);
    writeFileSync(`.scratch/the-${k}.jpg`, Buffer.from(jpg, 'base64')); await lab.close(); await p.evaluate(() => { window.__ear.free(); window.__clock.free(); }); continue;
  }
  /** Bắt đầu phim. Phim chết: dựng boss ở pha cuối, để nó đứng yên cho hiện đủ hình rồi mới cho gục. `tua`: cho game chạy chừng này giây. */
  const start = async (tua) => {
    await p.evaluate(([k, n, chet]) => { document.getElementById('radio')?.replaceChildren(); const m = window.__game.vuc; m.jump(n, k, 'boss'); if (chet) { const b = m.boss; b.phase = 2; b.puzzle.load(2); b.state = 'recover'; b.action = ''; b.at = m.time; b.until = m.time + 9; } }, [k, floor, CHET]);
    if (CHET) { await tua(2.6); await p.evaluate(() => { const m = window.__game.vuc, b = m.boss; m.mobs.clear(); b.state = 'dead'; b.at = m.time; b.hp = 0; m.bossDown(); }); }
  };
  // Lượt một: chiếu thật, thu tiếng. Ảnh soát thì bỏ qua lượt này
  const secs = CHET ? 5.3 : await p.evaluate((k) => window.__E.introSecs(k), k) + 0.5;
  // Giờ tiếng trừ giờ phim phải giữ nguyên suốt lượt thu; game khựng thì tiếng lệch hình từ chỗ đó, phải thu lại
  const GO = 12; let clear = false;
  for (let go = 1; !shots && go <= GO; go++) {
    if (go > 1) { await p.evaluate(([k, n]) => window.__game.vuc.jump(n, k, 'prep'), [k, floor]); await settle(k); }
    await start((s) => p.waitForTimeout(s * 1000)); await p.evaluate(() => { window.__tape = []; window.__on = true; window.__from = window.__game.audio.ctx.currentTime; });
    const slips = await p.evaluate(async (secs) => { const g = window.__game, m = g.vuc, E = window.__E, l = [], t0 = performance.now(); while (performance.now() - t0 < secs * 1000 + 250) { await new Promise((d) => requestAnimationFrame(d)); const f = g.vucStage.film, b = m.boss; if (!f) continue; const real = b && f.id === b.kind ? E.introSecs(b.kind) - Math.max(0, b.until - m.time) : f.t; l.push([real, g.audio.ctx.currentTime - real]); } window.__on = false;
      const mid = (a) => a.map((v) => v[1]).sort((x, y) => x - y)[a.length >> 1], out = []; if (l.length < 30) return []; window.__from = mid(l); let was = mid(l.slice(0, 20)); for (let i = 20; i + 20 <= l.length; i += 20) { const v = mid(l.slice(i, i + 20)); if (Math.abs(v - was) > 0.03) out.push([+l[i][0].toFixed(1), Math.round((v - was) * 1000)]); was = v; } return out; }, secs);
    if (!slips.length) { clear = true; step(`${k}: có tiếng`); break; } console.log(`${PET[k]}: lượt thu tiếng ${go} bị khựng ${slips.map(([t, ms]) => `${ms} ms ở giây ${t}`).join(', ')}${go < GO ? ', thu lại' : ', vẫn dùng lượt này'}`);
  }
  if (process.env.TIENG && !clear) { bad++; console.log(`HỎNG ${PET[k]}: lượt nào cũng khựng, giữ tiếng cũ`); continue; }
  if (process.env.TIENG) { const s = await p.evaluate(tape, secs); mkdirSync(process.env.TIENG, { recursive: true }); writeFileSync(`${process.env.TIENG}/${k}.${s.rate}.f32`, Buffer.from(s.pcm, 'base64')); console.log(`${PET[k]}: có tiếng`); continue; }
  // Lượt hai: giữ đồng hồ, bước từng khung
  await p.evaluate(([k, n]) => window.__game.vuc.jump(n, k, 'prep'), [k, floor]); await settle(k);
  await p.evaluate(() => { window.__clock.hold(); window.__ear.fake(); }); await p.waitForTimeout(80); await start((s) => p.evaluate((n) => { for (let i = 0; i < n; i++) window.__clock.step(1000 / 60); }, Math.round(s * 60)));
  if (talk) [from, to] = await p.evaluate((k) => [window.__E.realAt(k, window.__E.standAt(k)), window.__E.hushed(k)], k);
  const end = Math.min(secs, to), count = Math.round(end * FPS), pick = shots ? new Set(Array.from({ length: shots }, (_, i) => Math.max(0, Math.round((from + ((end - from) * i) / (shots - 1)) * FPS) - 1))) : null, frames = [];
  for (let i = 0; i < count; i++) { await p.evaluate((ms) => window.__clock.step(ms), 1000 / FPS); if (!pick || pick.has(i)) frames.push(await shot()); }
  await p.evaluate(() => { window.__ear.free(); window.__clock.free(); }); step(`${k}: ${frames.length} khung`);
  const lab = await browser.newPage(); await lab.goto(server.resolvedUrls.local[0] + 'version.json').catch(() => {});
  if (pick) {
    const jpg = await lab.evaluate(async ([l, times]) => { const c = document.createElement('canvas'); c.width = 1920; c.height = Math.ceil(l.length / 4) * 270; const g = c.getContext('2d'); g.font = '18px sans-serif'; g.fillStyle = '#ff0'; for (let i = 0; i < l.length; i++) { const m = new Image(); m.src = 'data:image/jpeg;base64,' + l[i]; await m.decode(); g.drawImage(m, (i % 4) * 480, (i >> 2) * 270, 480, 270); g.fillText(times[i], (i % 4) * 480 + 6, (i >> 2) * 270 + 20); } return c.toDataURL('image/jpeg', 0.86).split(',')[1]; }, [frames, [...pick].map((i) => ((i + 1) / FPS).toFixed(2))]);
    writeFileSync(`.scratch/anh-${TEN}${k}.jpg`, Buffer.from(jpg, 'base64')); await lab.close(); continue;
  }
  // Mã hoá hình và tiếng ngay trong trình duyệt, rồi tự đóng gói mp4
  const sound = await p.evaluate(tape, end);
  await lab.evaluate(([fps, w, h]) => { const b64 = (u) => { let s = ''; for (let q = 0; q < u.length; q += 8192) s += String.fromCharCode(...u.subarray(q, q + 8192)); return btoa(s); }, keep = (o) => (c, m) => { const d = new Uint8Array(c.byteLength); c.copyTo(d); o.list.push([b64(d), c.type === 'key']); if (m?.decoderConfig?.description) o.desc = b64(new Uint8Array(m.decoderConfig.description)); }; window.V = { list: [] }; window.A = { list: [] }; window.keep = keep; window.fault = ''; const e = (x) => { window.fault = String(x); };
    window.ve = new VideoEncoder({ output: keep(V), error: e }); ve.configure({ codec: 'avc1.64002a', width: w, height: h, bitrate: 9e6, framerate: fps, latencyMode: 'quality', avc: { format: 'avc' } }); window.n = 0; window.fps = fps; }, [FPS, W, H]);
  for (let i = 0; i < frames.length; i += 40) await lab.evaluate(async (l) => { for (const s of l) { const b = await createImageBitmap(await (await fetch('data:image/jpeg;base64,' + s)).blob()), f = new VideoFrame(b, { timestamp: Math.round((n * 1e6) / fps), duration: Math.round(1e6 / fps) }); ve.encode(f, { keyFrame: n % 60 === 0 }); f.close(); b.close(); n++; while (ve.encodeQueueSize > 12) await new Promise((d) => setTimeout(d, 4)); } }, frames.slice(i, i + 40));
  const enc = await lab.evaluate(async ({ rate, pcm }) => { await ve.flush(); const raw = Uint8Array.from(atob(pcm), (c) => c.charCodeAt(0)), x = new Float32Array(raw.buffer), ae = new AudioEncoder({ output: keep(A), error: (e) => { window.fault = String(e); } }); ae.configure({ codec: 'mp4a.40.2', sampleRate: rate, numberOfChannels: 2, bitrate: 192000 }); for (let i = 0; i < x.length / 2; i += 1024) { const d = x.slice(i * 2, i * 2 + 2048), a = new AudioData({ format: 'f32', sampleRate: rate, numberOfFrames: d.length / 2, numberOfChannels: 2, timestamp: Math.round((i * 1e6) / rate), data: d }); ae.encode(a); a.close(); } await ae.flush(); return { V, A, fault }; }, sound);
  await lab.close(); if (enc.fault || enc.V.list.length !== frames.length) { bad++; console.log(`HỎNG ${PET[k]}: ${enc.fault || 'thiếu khung'}`); continue; }
  const b = mp4(enc, sound.rate); writeFileSync(`${dir}/${TEN}${k}.mp4`, b); writeFileSync(`${dir}/${TEN}${k}.jpg`, Buffer.from(frames[Math.round(frames.length * 0.62)], 'base64')); console.log(`${PET[k]}: ${(b.length / 1e6).toFixed(1)} MB, ${frames.length} khung, ${end.toFixed(1)} giây`);
}
await browser.close(); await server.close(); if (!shots && !process.env.NGAM && list.length < ALL.length) page(); process.exit(bad || faults.length ? 1 : 0);

/** Đóng gói mp4: một đường hình H.264, một đường tiếng AAC, mục lục ở đầu tệp. */
function mp4({ V, A }, rate) {
  const u = (n, ...v) => { const b = Buffer.alloc(n * v.length); v.forEach((x, i) => b.writeUIntBE(x, i * n, n)); return b; }, box = (t, ...c) => { const d = Buffer.concat(c); return Buffer.concat([u(4, d.length + 8), Buffer.from(t, 'latin1'), d]); }, full = (t, f, ...c) => box(t, u(4, f), ...c), raw = (o) => o.list.map((v) => Buffer.from(v[0], 'base64')), z = (n) => Buffer.alloc(n);
  const v = raw(V), a = raw(A), SCALE = 60000, each = SCALE / FPS, MV = 1000, lenV = v.length * each, lenA = a.length * 1024, unity = Buffer.concat([u(4, 0x10000), z(12), u(4, 0x10000), z(12), u(4, 0x40000000)]);
  const esds = (d) => { const tag = (t, ...c) => { const x = Buffer.concat(c); return Buffer.concat([u(1, t, x.length), x]); }; return full('esds', 0, tag(3, u(2, 2), u(1, 0), tag(4, u(1, 0x40, 0x15), z(3), u(4, 192000, 192000), tag(5, d)), tag(6, u(1, 2)))); };
  const entryV = box('avc1', z(6), u(2, 1), z(16), u(2, W, H), u(4, 0x480000, 0x480000, 0), u(2, 1), z(32), u(2, 24, 0xffff), box('avcC', Buffer.from(V.desc, 'base64'))), entryA = box('mp4a', z(6), u(2, 1), z(8), u(2, 2, 16, 0, 0), u(4, rate * 65536), esds(Buffer.from(A.desc, 'base64')));
  const trak = (id, video, list, entry, scale, len, delta, at, keys) => box('trak', full('tkhd', 7, u(4, 0, 0, id, 0, Math.round((len / scale) * MV)), z(8), u(2, 0, 0, video ? 0 : 0x100, 0), unity, u(4, video ? W * 65536 : 0, video ? H * 65536 : 0)), box('mdia', full('mdhd', 0, u(4, 0, 0, scale, len), u(2, 0x55c4, 0)), full('hdlr', 0, z(4), Buffer.from(video ? 'vide' : 'soun'), z(12), Buffer.from('x\0')), box('minf', video ? full('vmhd', 1, z(8)) : full('smhd', 0, z(4)), box('dinf', full('dref', 0, u(4, 1), full('url ', 1))), box('stbl', full('stsd', 0, u(4, 1), entry), full('stts', 0, u(4, 1, list.length, delta)), ...(keys ? [full('stss', 0, u(4, keys.length, ...keys))] : []), full('stsc', 0, u(4, 1, 1, list.length, 1)), full('stsz', 0, u(4, 0, list.length, ...list.map((x) => x.length))), full('stco', 0, u(4, 1, at))))));
  const sizeV = v.reduce((s, x) => s + x.length, 0), moov = (at) => box('moov', full('mvhd', 0, u(4, 0, 0, MV, Math.round((lenV / SCALE) * MV), 0x10000), u(2, 0x100), z(10), unity, z(24), u(4, 3)), trak(1, true, v, entryV, SCALE, lenV, each, at, V.list.flatMap((x, i) => (x[1] ? [i + 1] : []))), trak(2, false, a, entryA, rate, lenA, 1024, at + sizeV)), top = box('ftyp', Buffer.from('isom'), u(4, 512), Buffer.from('isomiso2avc1mp41')), at = top.length + moov(0).length + 8;
  return Buffer.concat([top, moov(at), box('mdat', ...v, ...a)]);
}
