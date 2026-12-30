// So hộp trúng đạn với mô hình đang hiện của 8 quái vật và 3 Chiến Giáp: quét lưới tia song song 2 cm từ trước, bên hông, chéo 45°, lúc đứng, chạy, ngồi. Không sửa tệp nào (ảnh ghi ra khi có thư mục).
// node scripts/infection-hitbox-check.mjs [dạng,dạng|all] [thư mục ảnh]
// Người thở lúc đứng yên và lắc theo bước chân lúc chạy, nên mỗi tư thế đo ở vài nhịp cố định rồi cộng lại: chạy lại vẫn ra cùng số. CU=1: đo hộp chung cũ (chưa vừa theo hình) để so.
// Chỉ tính khối đặc: sừng, gai, tua mảnh dưới 10 cm, áo choàng và bờm phía sau lưng không kể.
// "hở": phần thân (đầu, thân, chân; không tính tay, cánh, vũ khí) bắn vào mà không trúng hộp nào. "thừa": phần hộp không có hình phía sau. "đầu": phần đầu nhìn thấy mà tính đúng là trúng đầu.
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', dir = ''] = process.argv.slice(2), ALL = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy', 'guardian', 'blade', 'thunder'];
if (dir) mkdirSync(dir, { recursive: true });
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.setDefaultTimeout(90000);
page.on('pageerror', (e) => console.log('LỖI TRANG', e.stack?.slice(0, 500)));
await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'low', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
await page.goto(server.resolvedUrls.local[0] + 'play/', { waitUntil: 'load' });
await page.waitForFunction(() => !!window.__game);
await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
await page.waitForTimeout(1200);
const res = await page.evaluate(async ([forms, shot, old]) => {
  const g = window.__game, m = g.inf, { BONES } = await import('/src/game/infection/creature.ts'), { HEROES } = await import('/src/game/infection/config.ts'), rows = [], pics = {}, fit = {};
  g.paused = true; g.requestedFrame = () => {}; m.rules.phase = 'active';
  const v3 = () => g.player.pos.clone(), S = 0.02, W = 130, H = 140;   // khung 2,6 × 2,8 m
  const part = (n) => (/Head|Neck/.test(n) ? 1 : /UpperLeg|LowerLeg|Foot|Leg/.test(n) ? 3 : /Arm|Hand|Wing|Tail/.test(n) ? 4 : 2);
  for (const form of forms) {
    const hero = form in HEROES, c = g.chars[1], s = m.slot(c), M = g.models.get(c.id);
    Object.assign(s, { role: hero ? 'hero' : 'zombie', hero: hero ? form : null, boss: form === 'boss', cls: hero ? 'mutant' : form, nextCls: hero ? 'mutant' : form, turnUntil: 0, level: 1 });
    hero ? m.makeHero(c) : m.makeZombie(c, false); m.formedAt.clear(); s.turnUntil = 0;
    let T = 1000; const sums = {}; if (old) { c.hitFit = null; if (hero) c.hitScale = [1, 1]; }
    for (const [pose, crouch, run, wait, last] of [['đứng', 0, 0, 40], ['đứng', 0, 0, 85], ['đứng', 0, 0, 130, 1], ['chạy', 0, 6, 40], ['chạy', 0, 6, 49], ['chạy', 0, 6, 58], ['chạy', 0, 6, 67, 1], ['ngồi', 1, 0, 40], ['ngồi', 1, 0, 85], ['ngồi', 1, 0, 130, 1]]) {
      Object.assign(c, { alive: true, pitch: 0, onGround: true, crouchAmt: crouch, wantCrouch: !!crouch, yaw: Math.PI }); c.vel.set(0, 0, run); c.pos.set(0, 0, -22); c.prevPos.copy(c.pos);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id); s.activeE = s.activeQ = 0;
      T = Math.ceil(T) + 2; for (let i = 0; i < wait; i++) { g.time = T += 1 / 60; M.creature = m.look(c); M.update(c, 1, 1 / 60, T); } M.root.visible = true; M.root.updateMatrixWorld(true);
      const tris = [];
      M.root.traverse((o) => {
        if (!o.isMesh || !o.visible) return; for (let q = o; q; q = q.parent) if (!q.visible) return;
        const P = o.geometry.attributes.position, idx = o.geometry.index, J = o.geometry.attributes.skinIndex, Wt = o.geometry.attributes.skinWeight; if (!P || !o.isSkinnedMesh || (o.material.transparent && o.material.opacity < 0.5)) return;
        const pos = [], pr = []; for (let i = 0; i < P.count; i++) { const p = v3(); o.getVertexPosition(i, p); p.applyMatrix4(o.matrixWorld); pos.push(p); let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = Wt.getComponent(i, k); if (x > w) { w = x; b = J.getComponent(i, k); } } pr.push(part(o.skeleton.bones[b].name || BONES[b] || '')); }
        const n = (idx ? idx.count : P.count) / 3; for (let t = 0; t < n; t++) { const a = [0, 1, 2].map((q) => (idx ? idx.getX(t * 3 + q) : t * 3 + q)), k = pr[a[0]], back = -((pos[a[0]].z + pos[a[1]].z + pos[a[2]].z) / 3 + 22); tris.push([pos[a[0]], pos[a[1]], pos[a[2]], k < 4 && back > 0.3 ? 4 : k]); }
      });
      const boxes = c.hitboxes(), sum = sums[pose] ??= { body: 0, open: 0, box: 0, air: 0, head: 0, headOk: 0, headNone: 0, top: 0 };
      let headTop = -9; for (const [a, b, d, k] of tris) if (k === 1) headTop = Math.max(headTop, a.y, b.y, d.y);
      for (const [vn, ang] of [['trước', 0], ['hông', Math.PI / 2], ['chéo', Math.PI / 4]]) {
        const ux = Math.cos(ang), uz = Math.sin(ang), dx = -Math.sin(ang), dz = Math.cos(ang), id = new Uint8Array(W * H), z = new Float32Array(W * H).fill(1e9), pj = (p) => { const X = p.x, Z = p.z + 22; return [(X * ux + Z * uz) / S + W / 2, p.y / S, X * dx + Z * dz]; };
        for (const [a, b, d, k] of tris) {
          const A = pj(a), B = pj(b), D = pj(d), x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), x1 = Math.min(W - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), y0 = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), y1 = Math.min(H - 1, Math.ceil(Math.max(A[1], B[1], D[1]))), ar = (B[0] - A[0]) * (D[1] - A[1]) - (D[0] - A[0]) * (B[1] - A[1]); if (Math.abs(ar) < 1e-6) continue;
          for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const px = x + 0.5, py = y + 0.5, w1 = ((B[0] - px) * (D[1] - py) - (D[0] - px) * (B[1] - py)) / ar, w2 = ((D[0] - px) * (A[1] - py) - (A[0] - px) * (D[1] - py)) / ar, w3 = 1 - w1 - w2; if (w1 < 0 || w2 < 0 || w3 < 0) continue; const q = w1 * A[2] + w2 * B[2] + w3 * D[2]; if (q < z[y * W + x]) { z[y * W + x] = q; id[y * W + x] = k; } }
        }
        // Cỡ khối đặc của từng phần: bào rồi nở 10 cm nên sừng, gai, tua mảnh rơi hết
        if (vn !== 'chéo') for (const [pn, k] of [['đầu', 1], ['thân', 2], ['chân', 3]]) {
          const on = (x, y) => x >= 0 && y >= 0 && x < W && y < H && id[y * W + x] === k, R = 5, solid = new Uint8Array(W * H);
          for (let y = 0; y + R <= H; y++) for (let x = 0; x + R <= W; x++) { let ok = true; for (let a = 0; ok && a < R; a++) for (let b = 0; b < R; b++) if (!on(x + b, y + a)) { ok = false; break; } if (ok) for (let a = 0; a < R; a++) for (let b = 0; b < R; b++) solid[(y + a) * W + x + b] = 1; }
          const rowsOf = []; for (let y = 0; y < H; y++) { let lo = 1e9, hi = -1; for (let x = 0; x < W; x++) if (solid[y * W + x]) { lo = Math.min(lo, x); hi = x; } if (hi >= 0) rowsOf.push([y * S, (lo - W / 2) * S, (hi + 1 - W / 2) * S]); }
          if (rowsOf.length) { const q = (i, p) => { const a = rowsOf.map((r) => r[i]).sort((u, v) => u - v); return +a[Math.min(a.length - 1, Math.floor(p * a.length))].toFixed(2); }; (fit[form] ??= {})[`${pose} ${pn} ${vn}`] = { y: [+rowsOf[0][0].toFixed(2), +(rowsOf.at(-1)[0] + S).toFixed(2)], lo: q(1, 0.25), hi: q(2, 0.75), min: q(1, 0), max: q(2, 1) }; }
        }
        const hit = new Uint8Array(W * H), firm = new Uint8Array(W * H);
        for (let y = 0; y + 5 <= H; y++) for (let x = 0; x + 5 <= W; x++) { let ok = true; for (let i = 0; ok && i < 25; i++) { const k = id[(y + ((i / 5) | 0)) * W + x + (i % 5)]; if (!k || k > 3) ok = false; } if (ok) for (let i = 0; i < 25; i++) firm[(y + ((i / 5) | 0)) * W + x + (i % 5)] = 1; }
        for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
          const u = (x + 0.5 - W / 2) * S, Y = (y + 0.5) * S, o = [u * ux - 5 * dx, Y, u * uz - 5 * dz - 22]; let bt = 1e9, bg = 0;
          boxes.forEach((h) => { const b = h.box; if (Y < b.minY || Y > b.maxY) return; let t0 = -1e9, t1 = 1e9; for (const [p, dv, lo, hi] of [[o[0], dx, b.minX, b.maxX], [o[2], dz, b.minZ, b.maxZ]]) { if (Math.abs(dv) < 1e-9) { if (p < lo || p > hi) t0 = 1e9; } else { const a = (lo - p) / dv, e = (hi - p) / dv; t0 = Math.max(t0, Math.min(a, e)); t1 = Math.min(t1, Math.max(a, e)); } } if (t0 <= t1 && t0 < bt) { bt = t0; bg = h.group === 'head' ? 1 : 2; } });
          hit[y * W + x] = bg; const k = id[y * W + x];
          if (firm[y * W + x]) { sum.body++; if (!bg) sum.open++; } if (k === 1 && firm[y * W + x]) { sum.head++; if (bg === 1) sum.headOk++; if (!bg) sum.headNone++; } if (bg) { sum.box++; if (!k) sum.air++; }
        }
        if (shot && pose !== 'chạy') { const cv = pics[form] ??= (() => { const q = document.createElement('canvas'); q.width = W * 2 * 6; q.height = H * 2; return q; })(), x = cv.getContext('2d'), at = (pose === 'ngồi' ? 3 : 0) + ['trước', 'hông', 'chéo'].indexOf(vn), im = x.createImageData(W, H), C = [[24, 26, 30], [240, 200, 90], [90, 150, 220], [90, 200, 140], [110, 110, 125]]; for (let i = 0; i < W * H; i++) { const y = H - 1 - Math.floor(i / W), j = y * W + (i % W), e = C[id[j]], b = hit[j]; im.data.set(b ? (b === 1 ? [Math.min(255, e[0] * 0.6 + 110), e[1] * 0.6, e[2] * 0.6, 255] : [e[0] * 0.75 + 45, e[1] * 0.75 + 45, e[2] * 0.75 + 45, 255]) : [...e, 255], i * 4); } const t = document.createElement('canvas'); t.width = W; t.height = H; t.getContext('2d').putImageData(im, 0, 0); x.imageSmoothingEnabled = false; x.drawImage(t, at * W * 2, 0, W * 2, H * 2); x.fillStyle = '#fff'; x.font = '15px sans-serif'; x.fillText(`${pose}, ${vn === 'trước' ? 'trước mặt' : vn === 'hông' ? 'bên hông' : 'chéo'}`, at * W * 2 + 6, 18); }
      }
      const P = (a, b) => ((100 * a) / Math.max(1, b)).toFixed(0).padStart(3) + '%', hb = boxes.find((h) => h.group === 'head').box;
      if (last) rows.push(`${form.padEnd(9)} ${pose} · thân hở ${P(sum.open, sum.body)} · hộp thừa ${P(sum.air, sum.box)} · đầu tính đúng ${P(sum.headOk, sum.head)}, đầu hở ${P(sum.headNone, sum.head)} · đỉnh đầu ${headTop.toFixed(2)} m, đỉnh hộp ${hb.maxY.toFixed(2)} m, đáy hộp đầu ${hb.minY.toFixed(2)} m`);
    }
    M.root.visible = false;
  }
  return { fit, rows, pics: Object.entries(pics).map(([k, v]) => [k, v.toDataURL('image/png')]) };
}, [who === 'all' ? ALL : who.split(','), !!dir, !!process.env.CU]);
console.log(process.env.FIT ? JSON.stringify(res.fit) : res.rows.join('\n'));
for (const [k, b] of res.pics) writeFileSync(`${dir}/hop-${k}.png`, Buffer.from(b.split(',')[1], 'base64'));
await browser.close(); await server.close(); process.exit();
