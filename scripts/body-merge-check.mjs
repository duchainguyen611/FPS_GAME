// Gộp lưới nhân vật (src/game/lookMerge.ts) có làm hình đổi không, và đỡ được bao nhiêu CPU.
// Đóng băng trận, xếp mọi người trước ống kính, vẽ cùng một khung lúc gộp và lúc không gộp rồi so từng điểm ảnh;
// sau đó cho gộp / không gộp xen kẽ để đo thời gian vẽ (xen kẽ nên máy bận hay rảnh đều so được).
// Dùng (cần server ở cổng 5391): node scripts/body-merge-check.mjs [chế độ] [mức đồ họa] [thư mục ảnh]
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [kind = 'teamdeathmatch', quality = 'high', dir = ''] = process.argv.slice(2);
const b = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio', '--disable-renderer-backgrounding', '--disable-frame-rate-limit', '--disable-gpu-vsync'] });
const p = await b.newPage({ viewport: { width: 1920, height: 1080 } }); p.setDefaultTimeout(60000); const errs = []; p.on('pageerror', (e) => errs.push(e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/404|Failed to load/.test(m.text())) errs.push(m.text().slice(0, 300)); });
await p.addInitScript((q) => { localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, volume: 0.3 })); const raf = window.requestAnimationFrame.bind(window); window.__raf = raf; window.requestAnimationFrame = (f) => raf((t) => { if (!window.__hold) f(t); else (window.__held ??= []).push(f); }); }, quality);
await p.goto(`http://localhost:${process.env.PORT ?? 5391}/play/?taihet`); await p.waitForFunction(() => document.getElementById('loading').classList.contains('hidden'));
const normal = kind === 'bomb'; await p.click(normal ? '#tab-normal' : '#tab-fun'); if (!normal) await p.click(`#${kind}`); await p.waitForTimeout(300); await p.click(normal ? '#play' : '#dm-start');
await p.waitForFunction(() => document.getElementById('match-load').classList.contains('hidden') && window.__game.running); await p.waitForTimeout(7000);
const shots = await p.evaluate(async () => {
  window.__hold = true; await new Promise((r) => setTimeout(r, 100));
  const clock = performance.now.bind(performance), still = clock(); performance.now = () => still;   // hạt nhiễu, nước chạy theo đồng hồ: dừng lại thì hai lần vẽ mới so được
  const g = window.__game, me = g.player, gl = g.renderer.getContext(), others = g.chars.filter((c) => c !== me), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  me.health = 100; me.pitch = 0; const fx = -Math.sin(me.yaw), fz = -Math.cos(me.yaw), base = me.pos.clone();
  const place = (d, gap) => others.forEach((c, i) => { const row = Math.floor(i / 5), k = i % 5 - 2; c.pos.set(base.x + fx * (d + row * gap) - fz * k * (0.9 + row * 0.35), base.y, base.z + fz * (d + row * gap) + fx * k * (0.9 + row * 0.35)); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); c.yaw = me.yaw + Math.PI + k * 0.5 + row; });
  const grab = () => { g.render(1, 0); const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
  const png = (a) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), im = x.createImageData(W, H); for (let y = 0; y < H; y++) im.data.set(a.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4); for (let i = 3; i < im.data.length; i += 4) im.data[i] = 255; x.putImageData(im, 0, 0); return c.toDataURL('image/png').split(',')[1]; };
  const cmp = (a, c) => { let max = 0, n1 = 0, n8 = 0; for (let i = 0; i < a.length; i += 4) { const d = Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])); if (d > max) max = d; if (d > 1) n1++; if (d > 8) n8++; } return `lệch nhất ${max}/255, ${n1} điểm lệch > 1, ${n8} điểm lệch > 8`; };
  const settle = (on) => { g.mergeLooks = on; for (let i = 0; i < 30; i++) g.render(1, 0); }, out = [];
  for (const [name, d, gap] of [['gan', 2.2, 1.3], ['vua', 9, 3], ['xa', 28, 5]]) {
    place(d, gap); for (let i = 0; i < 20; i++) g.render(1, 1 / 60);
    settle(false); const a = grab(), a2 = grab(); settle(true); const c = grab(); settle(false); const a3 = grab();
    const diff = new Uint8Array(a.length); for (let i = 0; i < a.length; i++) diff[i] = Math.min(255, Math.abs(a[i] - c[i]) * 8);
    out.push({ name, say: `${name}: gộp so với không gộp ${cmp(a, c)} | tự so với chính nó ${cmp(a, a2)}; ${cmp(a, a3)}`, off: png(a), on: png(c), diff: png(diff) });
  }
  performance.now = clock; place(4, 2); return out;
});
for (const s of shots) { console.log(s.say); if (dir) { mkdirSync(dir, { recursive: true }); for (const k of ['off', 'on', 'diff']) writeFileSync(`${dir}/${s.name}-${k}.png`, Buffer.from(s[k], 'base64')); } }
console.log(await p.evaluate(async () => {
  const g = window.__game, R = g.renderer, t = { true: [], false: [] }, n = {}, next = () => new Promise((r) => window.__raf(r)); R.info.autoReset = false;
  for (let k = 0; k < 24; k++) { const on = k % 2 === 0; g.mergeLooks = on; for (let i = 0; i < 40; i++) { await next(); R.info.reset(); const a = performance.now(); g.render(1, 1 / 240); const d = performance.now() - a; if (i >= 12) t[on].push(d); n[on] = R.info.render.calls; } }
  const med = (l) => l.sort((a, c) => a - c)[l.length >> 1]; R.info.autoReset = true; g.mergeLooks = true; window.__hold = false; for (const f of window.__held ?? []) requestAnimationFrame(f);
  return `CPU vẽ một khung (16 người trước mặt): không gộp ${med(t.false).toFixed(2)} ms, ${n.false} lệnh vẽ; gộp ${med(t.true).toFixed(2)} ms, ${n.true} lệnh vẽ`; }));
console.log(errs.length ? `LỖI: ${[...new Set(errs)].slice(0, 5).join('\n')}` : 'không có lỗi'); await b.close();
