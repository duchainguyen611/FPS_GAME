/**
 * Vào trận thật trong trình duyệt, ghi lại tệp tiếng nào được phát và chữ nào hiện ở bộ đàm.
 *   boss      mỗi boss nói đúng bốn câu riêng (ra mắt, pha 2, pha 3, gục); đo góc hàm từng khung hình so với độ to của tiếng ở đúng lúc tai nghe (đã trừ độ trễ của loa)
 *   chieu     một trận thật: boss nói lúc ra chiêu, chữ Việt cùng câu, hai câu cách nhau ít nhất 14 giây, đỉnh tiếng không quá ngưỡng loa
 *   quai      quái con Vượt ải kêu đúng một lần lúc ra khỏi hang
 *   dongdoi   đồng đội đáp boss, báo đòn, chỉ chỗ bắn trong một trận boss thật
 *   cuoi      hạ boss cuối: đồng đội đáp ngay trong cảnh kết
 *   infection Đại Dịch: hết đếm ngược giọng quái nói "Let the hunt begin!", không gầm; quái vật nói bộ đàm bằng giọng quái; bên nào thắng có giọng tiếng Anh báo
 *   node scripts/creature-cry-check.mjs <boss|chieu|quai|dongdoi|cuoi|infection> [boss,boss…]      ảnh: production/qa/evidence/vuot-ai/thoai
 */
import { mkdirSync } from 'node:fs';
import { chromium } from 'playwright';
import { createServer } from 'vite';
const only = process.argv[2], some = process.argv[3]?.split(','), dir = 'production/qa/evidence/vuot-ai/thoai'; mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, hmr: false, watch: null }, logLevel: 'error', cacheDir: `node_modules/.vite-cry-${only}-${some?.[0] ?? 'all'}` }); await server.listen();
let browser; for (const channel of ['chrome', 'msedge', undefined]) try { browser = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-renderer-backgrounding'] }); break; } catch { /* thử trình duyệt kế */ }
const ok = (c, m) => { if (!c) process.exitCode = 1; console.log(c ? 'ĐẠT ' : 'HỎNG', m); };
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } }); page.setDefaultTimeout(90000);
page.on('pageerror', (e) => ok(false, e.stack?.slice(0, 400)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'medium', voice: 'on', music: 'off', ambient: 'off', volume: 0.5, difficulty: 'normal' })));
/** Nhớ tên tệp theo bộ đệm, ghi lại mỗi lần bộ đệm đó thật sự được phát; ghi cả chữ bộ đàm và câu giọng máy đọc. */
const listen = () => page.evaluate(() => {
  const g = window.__game, a = g.audio, start = AudioBufferSourceNode.prototype.start; window.__cries = []; window.__last = null; window.__radio = []; window.__spoken = [];
  AudioBufferSourceNode.prototype.start = function (...x) { for (const [k, b] of a.cries) if (b === this.buffer) { window.__cries.push(k); window.__last = { k, b, at: a.ctx.currentTime }; } return start.apply(this, x); };
  const radio = g.hud.radio.bind(g.hud), speak = speechSynthesis.speak.bind(speechSynthesis);
  g.hud.radio = (n, t, m, q) => { window.__radio.push({ t: g.time, n, x: t, q: !!q }); radio(n, t, m, q); };
  speechSynthesis.speak = (u) => { window.__spoken.push(u.text); speak(u); };
});
const enter = async (mode) => {
  await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load', timeout: 120000 }); await page.waitForFunction(() => !!window.__game);
  await page.click('#tab-fun'); await page.click(`#${mode}`); await page.click('#dm-start');
  await page.waitForFunction((m) => window.__game.running && (m === 'vucda' ? window.__game.vuc?.openT > 0.3 : window.__game.inf), mode); if (mode === 'vucda') await page.evaluate(() => { window.__game.vuc.openEnd = 0; }); await listen();   // Vượt ải: bỏ qua phim thả quân mở màn
};
try {
  if (only === 'quai') {
    await enter('vucda');
    const r = await page.evaluate(async () => {
      const g = window.__game, m = g.vuc, a = g.audio, cry = a.mobCry.bind(a), by = {}, from = []; g.paused = false;
      a.mobCry = (k, pos, size, id) => { by[id] = (by[id] ?? 0) + 1; const o = m.mobs.list.find((x) => x.id === id); from.push(Math.hypot(pos.x - o.x, pos.z - o.z)); return cry(k, pos, size, id); };
      m.request(g.player, 'ready', true); const ids = new Set(), t0 = performance.now();
      while (performance.now() - t0 < 45000) { await new Promise((d) => setTimeout(d, 30)); for (const o of m.mobs.list) ids.add(o.id); for (const c of g.chars) m.slot(c).guard = g.time + 9; }
      return { mobs: ids.size, by, from, cries: [...new Set(window.__cries)], played: window.__cries.length, kind: m.kind, phase: m.phase };
    });
    const n = Object.values(r.by);
    ok(r.mobs > 3 && n.length >= r.mobs - 2 && n.every((x) => x === 1), `${r.mobs} quái con, ${n.length} con kêu, nhiều nhất ${Math.max(0, ...n)} lần một con (${r.phase})`);
    ok(r.from.every((d) => d < 14), `kêu ngay miệng hang, cách con quái xa nhất ${Math.max(...r.from).toFixed(1)} m`);
    ok(r.cries.length > 0 && r.cries.every((k) => k.startsWith(`${r.kind}_`)), `đúng loài: ${r.cries.join(', ')} (${r.played} tiếng)`);
  }
  if (only === 'chieu') {
    const kind = some?.[0] ?? 'dan'; await enter('vucda');
    await page.evaluate((k) => { const g = window.__game, m = g.vuc; g.paused = false; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); m.jump(1, k, 'boss'); m.boss.until = m.time; window.__say = []; const a = g.audio, say = a.bossSay.bind(a); a.bossSay = (b, f) => { const done = say(b, f), buf = a.cries.get(f); window.__say.push({ f, done, t: a.ctx.currentTime, secs: buf?.duration, vi: window.__radio.at(-1)?.x, peak: buf?.getChannelData ? Math.max(...Array.from({ length: Math.ceil(buf.length / 9000) }, (_, i) => Math.max(...buf.getChannelData(0).subarray(i * 9000, i * 9000 + 9000).map(Math.abs)))) * a.lastCry.gain.value * a.master.gain.value : 0 }); return done; }; }, kind);
    for (let i = 0, n = 0; i < 55; i++) { await page.waitForTimeout(1000); const now = await page.evaluate(() => window.__say.length); if (now > n && n < 2) { await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/chieu_${kind}_${++n}.jpg`, quality: 88, type: 'jpeg' }); } }
    const said = await page.evaluate(() => window.__say); for (const q of said) console.log(`      ${q.t.toFixed(1)} ${q.f} (${q.secs?.toFixed(1)} giây, đỉnh ${q.peak.toFixed(2)}): ${q.vi}`);
    ok(said.length >= 2 && said.every((q) => q.done && q.vi), `${kind}: boss nói ${said.length} câu trong 55 giây, câu nào cũng có tiếng và chữ`);
    ok(said.slice(1).every((q, i) => q.t - said[i].t - said[i].secs >= 13), `${kind}: hai câu cách nhau ít nhất ${Math.min(...said.slice(1).map((q, i) => q.t - said[i].t - said[i].secs)).toFixed(1)} giây`);
    ok(said.every((q) => q.peak <= 1), `${kind}: đỉnh tiếng cao nhất ${Math.max(...said.map((q) => q.peak)).toFixed(2)}`);
  }
  if (only === 'dongdoi') {
    const kind = some?.[0] ?? 'ty_rat'; await enter('vucda');
    await page.evaluate((k) => { const g = window.__game, m = g.vuc; g.paused = false; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); m.jump(1, k, 'boss'); m.boss.until = m.time + 2.6; }, kind);
    let shots = 0;
    for (let i = 0; i < 110; i++) {
      await page.waitForTimeout(500);
      const n = await page.evaluate(() => window.__radio.filter((x) => !x.q).length);
      if (n > shots && shots < 4) await page.screenshot({ path: `${dir}/dong_doi_${kind}_${++shots}.jpg`, quality: 88, type: 'jpeg' });
      if (i === 60) await page.evaluate(() => { const b = window.__game.vuc.boss; b.hurt(b.hp - b.max * 0.6); });
    }
    const r = await page.evaluate(() => ({ radio: window.__radio, spoken: window.__spoken }));
    for (const x of r.radio) console.log(`      ${x.t.toFixed(1)} ${x.n}: ${x.x}`);
    ok(r.radio.filter((x) => !x.q).length >= 4, `${kind}: ${r.radio.filter((x) => !x.q).length} câu đồng đội, giọng đọc: ${r.spoken.join(' / ')}`);
  }
  if (only === 'cuoi') {
    await enter('vucda');
    const kind = await page.evaluate(() => { const g = window.__game, m = g.vuc; g.paused = false; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50); const k = m.run.order[11] ?? 'thiet_giac'; m.jump(12, k, 'boss'); m.boss.skipIntro(); return k; });
    await page.waitForFunction(() => window.__game.vuc.boss.vulnerable); await page.waitForTimeout(4000);
    await page.evaluate(() => { window.__radio.length = 0; const b = window.__game.vuc.boss; b.hurt(1e9); if (b.hp > 0) b.hurt(1e9); });
    await page.waitForFunction(() => window.__radio.some((x) => !x.q), null, { timeout: 25000 }).catch(() => {}); await page.waitForTimeout(400); await page.screenshot({ path: `${dir}/cuoi_${kind}.jpg`, quality: 88, type: 'jpeg' });
    const r = await page.evaluate(() => ({ radio: window.__radio, phase: window.__game.vuc?.phase, film: window.__game.vucStage?.scene?.id }));
    ok(r.radio.some((x) => !x.q), `boss cuối ${kind} (${r.phase}, phim ${r.film}): ${r.radio.map((x) => `${x.n}: ${x.x}`).join(' / ')}`);
  }
  if (only === 'boss') {
    await enter('vucda');
    const lib = await page.evaluate(async () => {
      const g = window.__game; g.paused = false; setInterval(() => { for (const c of g.chars) if (g.vuc) g.vuc.slot(c).guard = g.time + 9; }, 50);
      const [m, z, l] = await Promise.all(['mouth', 'zodiac', 'lines'].map((f) => import(`/src/game/vucDa/${f}.ts`))); return { voiced: m.VOICED, kinds: [...z.BOSS_IDS], lines: l.LINES };
    }), kinds = lib.kinds;
    /** Ép boss sang lúc `i` rồi đợi nó nói câu đó. */
    const moment = async (kind, i, act) => {
      if (i) await page.evaluate(() => { window.__cries.length = 0; window.__radio.length = 0; });
      if (act) await page.evaluate(act);
      await page.waitForFunction((n) => window.__cries.includes(n), `noi/${kind}_${i}`, { timeout: 12000 }).catch(() => {});
      if (i) { await page.waitForTimeout(500); if (i !== 2) await page.screenshot({ path: `${dir}/${kind}_${i}.jpg`, quality: 88, type: 'jpeg' }); await page.waitForTimeout(1900); }
      const r = await page.evaluate(() => ({ c: window.__cries.filter((k) => k.startsWith('noi/')), q: window.__radio.filter((x) => x.q).map((x) => x.x) }));
      ok(r.c.length === 1 && r.c[0] === `noi/${kind}_${i}` && r.q.length === 1 && r.q[0] === lib.lines[kind][i][1], `${kind} ${['ra mắt', 'pha 2', 'pha 3', 'gục'][i]}: ${r.c.join(', ') || 'im'} · "${r.q.join('" "')}"`);
    };
    for (const kind of kinds.filter((k) => !some || some.includes(k))) {
      // Tua phim ra mắt tới lúc boss vừa đứng lại, sắp cất lời
      await page.evaluate(async (k) => {
        const E = await import('/src/game/vucDa/entrance.ts'), g = window.__game, m = g.vuc; window.__cries.length = 0; window.__radio.length = 0; window.__last = null; m.jump(1, k, 'boss'); m.boss.until = m.time + E.introSecs(k) - E.realAt(k, E.standAt(k));
        const rows = window.__rows = [], ctx = g.audio.ctx, wave = {};
        const loud = (b, t) => { const d = wave.b === b ? wave.d : (wave.b = b, wave.d = b.getChannelData(0)), i = Math.floor((t - 0.015) * b.sampleRate), n = Math.floor(0.03 * b.sampleRate); let s = 0; for (let j = Math.max(0, i); j < Math.min(d.length, i + n); j++) s += d[j] * d[j]; return Math.sqrt(s / n); };
        const jaw = () => {
          const v = g.vucStage.visuals.boss, r = v.root, by = (l) => l.map((n) => r.getObjectByName(n)).find(Boolean), j = by(['jaw', 'jawM', 'hamHoi']) ?? v.m.jaw, h = by(['head', 'headM', 'dauHoi']);
          r.updateMatrixWorld(true); const q = j.quaternion.clone(), p = q.clone(); j.getWorldQuaternion(q); (h ?? j.parent).getWorldQuaternion(p); return p.angleTo(q);
        };
        clearInterval(window.__tick); let stop = false; window.__stop = () => { stop = true; };
        const tick = () => { if (stop) return; const l = window.__last; if (l?.k.startsWith('noi/')) { const now = ctx.currentTime, heard = now - (ctx.outputLatency || ctx.baseLatency || 0) - l.at; if (heard < l.b.duration) rows.push([heard, jaw(), loud(l.b, Math.max(0, heard))]); } requestAnimationFrame(tick); };
        requestAnimationFrame(tick);
      }, kind);
      await page.waitForFunction((k) => window.__cries.includes(`noi/${k}_0`), kind, { timeout: 20000 }).catch(() => {});
      // Chụp ở quãng 0,3 giây kêu to đều nhất trong 1,6 giây đầu
      await page.waitForFunction(() => {
        const l = window.__last, c = window.__game.audio, m = c.mouths.get(l.k); let best = 0, top = -1;
        for (let i = 5; i < Math.min(130, m.length - 30); i++) { const s = Math.min(...m.slice(i, i + 30)); if (s > top) { top = s; best = i; } }
        return c.ctx.currentTime - l.at >= best / 100;
      }, null, { polling: 'raf' });
      await page.screenshot({ path: `${dir}/${kind}_0.jpg`, quality: 88, type: 'jpeg' });
      await page.waitForFunction(() => window.__game.audio.ctx.currentTime - window.__last.at > 1.6);
      const rows = await page.evaluate(() => { window.__stop(); return window.__rows; });
      await moment(kind, 0);
      await page.evaluate(() => { const b = window.__game.vuc.boss; b.until = window.__game.vuc.time; });
      await page.waitForFunction(() => window.__game.vuc.boss.vulnerable, null, { timeout: 8000 });
      await moment(kind, 1, () => { const b = window.__game.vuc.boss; b.hurt(b.hp - b.max * 0.6); });
      await page.waitForFunction(() => window.__game.vuc.boss.vulnerable, null, { timeout: 8000 });
      await moment(kind, 2, () => { const b = window.__game.vuc.boss; b.hurt(b.hp - b.max * 0.2); });
      await page.waitForFunction(() => window.__game.vuc.boss.vulnerable, null, { timeout: 8000 });
      await moment(kind, 3, () => { window.__game.vuc.boss.hurt(1e9); });
      if (!lib.voiced.includes(kind)) continue;
      if (rows.length < 20) { ok(false, `${kind}: chỉ đo được ${rows.length} khung`); continue; }
      const at = (i, t) => { let k = rows.findIndex((r) => r[0] >= t); if (k < 0) k = rows.length - 1; const b = rows[k], a = rows[Math.max(0, k - 1)], u = b[0] === a[0] ? 0 : (t - a[0]) / (b[0] - a[0]); return a[i] + (b[i] - a[i]) * Math.min(1, Math.max(0, u)); };
      const T0 = rows[0][0], T1 = rows.at(-1)[0], corr = (lag) => { const x = [], y = []; for (let t = Math.max(T0, T0 + lag); t < Math.min(T1, T1 + lag); t += 0.01) { x.push(at(1, t)); y.push(at(2, t - lag) ** 0.65); } const mx = x.reduce((a, b) => a + b, 0) / x.length, my = y.reduce((a, b) => a + b, 0) / y.length; let sx = 0, sy = 0, sxy = 0; x.forEach((v, i) => { sx += (v - mx) ** 2; sy += (y[i] - my) ** 2; sxy += (v - mx) * (y[i] - my); }); return sxy / Math.sqrt(sx * sy); };
      let best = [0, -2]; for (let l = -200; l <= 200; l += 5) { const c = corr(l / 1000); if (c > best[1]) best = [l, c]; }
      const jaws = rows.map((r) => r[1]), peak = Math.max(...jaws), low = Math.min(...jaws);
      ok(Math.abs(best[0]) <= 60 && best[1] > 0.7, `   hàm lệch tiếng ${best[0]} ms, khớp ${best[1].toFixed(2)}, há ${(low * 57.3).toFixed(0)}° → ${(peak * 57.3).toFixed(0)}°, ${rows.length} khung trong ${(T1 - T0).toFixed(1)} giây`);
    }
  }
  if (only === 'infection') {
    await enter('infection');
    const r = await page.evaluate(async () => {
      const g = window.__game, m = g.inf, wait = (f, ms) => new Promise((done) => { const t0 = performance.now(), id = setInterval(() => { if (f() || performance.now() - t0 > ms) { clearInterval(id); done(); } }, 20); });
      const voice = [], play = g.audio.playAnnouncer.bind(g.audio); g.audio.playAnnouncer = async (n, v) => { const ok = await play(n, v); if (v !== 0) voice.push(n + (ok ? '' : ' (thiếu file)')); return ok; };
      g.paused = false; await wait(() => m.rules.phase === 'active', 60000); await wait(() => false, 2500); const start = [...window.__cries];
      // Cho máy này về phe quái vật để nghe bộ đàm của chúng
      const z = g.chars.find((c) => m.slot(c)?.role === 'zombie'), infected = []; const show = g.presentInfection.bind(g); g.presentInfection = (e) => { show(e); if (e.t === 'infected') infected.push(e.how); };
      const said = [], say = g.audio.hordeSay.bind(g.audio); g.audio.hordeSay = (en, v) => { const ok = say(en, v); said.push([en, ok]); return ok; };
      const own = g.player.team; g.player.team = z.team; // Cho quái vật cào trúng vài người ngay, khỏi đợi bot tìm nhau
      for (let i = 0; i < 4; i++) { const v = g.chars.find((c) => c !== g.player && m.slot(c)?.role === 'human' && c.alive); if (v) for (let k = 0; k < 3 && m.slot(v).role === 'human'; k++) m.rules.claw(z.id, v.id); await wait(() => false, 1500); }
      await wait(() => said.length > 0, 20000); g.player.team = own;
      const wins = []; for (const w of ['human', 'zombie', 'draw']) { const n = voice.length; g.presentInfection({ t: 'result', winner: w, mvp: null }); await wait(() => voice.length > n, 3000); wins.push(voice.slice(n).join()); await wait(() => false, 900); }
      return { text: window.__radio.filter((x) => x.x === 'Bắt đầu đi săn!').length, infected, said, start, wins, voice, cries: window.__cries };
    });
    ok(r.voice.filter((v) => v === 'hunt_begin').length === 1 && r.text === 1 && r.voice.includes('infection_start') && !r.start.length, `hết đếm ngược, gầm thừa: ${r.start.join(', ') || 0}; chữ "Bắt đầu đi săn!": ${r.text}; giọng mở màn và giọng báo: ${r.voice.filter((v) => !v.startsWith('num')).join(', ')}`);
    ok(r.wins.join() === 'warriors_win,monsters_win,round_draw', `Chiến Binh thắng, quái vật thắng, hòa: ${r.wins.join(' / ')}`);
    ok(r.infected.length > 0 && r.cries.every((k) => k.startsWith('noi/quai_')), `${r.infected.length} người bị nhiễm, không gầm; tệp đã phát: ${[...new Set(r.cries)].join(', ')}`);
    ok(r.said.length > 0, `bộ đàm quái vật: ${r.said.map(([t, v]) => `${t}${v ? '' : ' (giọng máy)'}`).join(' / ')}`);
  }
} catch (e) { ok(false, e.message); } finally { await browser.close(); await server.close(); }
