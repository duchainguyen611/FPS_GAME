// Đo tay quái vật và Chiến Giáp có đan, xuyên qua nhau không và khớp có đúng tầm tay người không, từng khung 1/60 giây của mọi đòn, cả hai góc nhìn, trên lưới mô hình thật.
// node scripts/beast-arm-clash.mjs [chủng,chủng|all] [fp,tp]. In khoảng cách nhỏ nhất giữa bề mặt hai tay (âm: đang xuyên, độ sâu tính bằng cm), góc khuỷu, cổ tay, bắp tay so với thân. Không sửa tệp nào.
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', viewList = 'fp,tp'] = process.argv.slice(2), ALL = ['boss', 'mutant', 'armored', 'shade', 'healer', 'mist', 'ape', 'frenzy'];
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
const rows = await page.evaluate(async ([forms, views]) => {
  const g = window.__game, m = g.inf, C = await import('/src/game/infection/creature.ts'), { clawOf, HEROES } = await import('/src/game/infection/config.ts'), out = [];
  g.paused = true; g.requestedFrame = () => {}; m.rules.phase = 'active';
  const V = g.player.pos.clone(), v3 = () => V.clone(), B = C.BONES;
  for (const view of views) for (const form of forms) {
    const hero = form in HEROES, fp = view === 'fp', c = fp ? g.player : g.chars[1], s = m.slot(c), M = g.models.get(c.id);
    Object.assign(s, hero ? { role: 'hero', hero: form, boss: false } : { role: 'zombie', hero: null, cls: form, boss: form === 'boss', turnUntil: 0 }); c.team = hero ? 'blue' : 'orange';
    Object.assign(c, { alive: true, health: m.maxHp(c), pitch: 0, onGround: true, crouchAmt: 0, yaw: Math.PI }); c.vel.set(0, 0, 0); c.pos.set(0, 0, -22); c.prevPos.copy(c.pos);
    const frame = (now) => { g.time = now; const k = m.look(c); if (fp) { g.vmCreature.root.visible = true; g.vmCreature.update(k, c, 1 / 60, now, 0, 0); g.vmCreature.root.updateMatrixWorld(true); } else { M.creature = k; M.update(c, 1, 1 / 60, now); M.root.visible = true; M.root.updateMatrixWorld(true); } return k; };
    const kinds = hero ? [['nhẹ phải', false, 1], ['nhẹ trái', false, 2], ['mạnh', true, 1], ['E', 'E', 1]] : [['nhẹ phải', false, 1], ['nhẹ trái', false, 2], ['mạnh', true, 1]];
    m.lastSwing.delete(c.id); m.lastCast.delete(c.id); s.activeE = s.activeQ = 0; m.formedAt?.clear?.();
    let T = g.time + 3; for (let i = 0; i < 20; i++) frame(T += 1 / 60);
    let mesh = null; (fp ? g.vmCreature.root : M.root).traverse((o) => { if (o.isSkinnedMesh && o.skeleton.bones.length === B.length && o.visible && (!mesh || o.geometry.attributes.position.count > mesh.geometry.attributes.position.count)) { let q = o, ok = true; while (q) { if (!q.visible) ok = false; q = q.parent; } if (ok) mesh = o; } });
    if (!mesh) { out.push(`${view} ${form}: không thấy lưới`); continue; }
    // Đỉnh theo xương nặng nhất: tay trái, tay phải (cẳng tay + bàn tay), thân
    const J = mesh.geometry.attributes.skinIndex, W = mesh.geometry.attributes.skinWeight, P = mesh.geometry.attributes.position, sets = { L: [], R: [], body: [] }, name = (i) => mesh.skeleton.bones[i].name || B[i];
    for (let i = 0; i < P.count; i++) { let b = 0, w = -1; for (let k = 0; k < 4; k++) { const x = W.getComponent(i, k); if (x > w) { w = x; b = J.getComponent(i, k); } } const n = B[b] ?? name(b), arm = /^(LowerArm|Hand)_([LR])$/.exec(n); if (arm) sets[arm[2]].push(i); else if (/Chest|Spine|Hips|Head|Neck|Torso/.test(n)) sets.body.push(i); }
    const thin = (a, n) => a.filter((_, i) => i % Math.max(1, Math.floor(a.length / n)) === 0), idx = mesh.geometry.index, tri = { L: [], R: [] };
    for (const k of ['L', 'R']) { const S = new Set(sets[k]); const n = (idx ? idx.count : P.count) / 3; for (let t = 0; t < n; t++) { const a = [0, 1, 2].map((q) => (idx ? idx.getX(t * 3 + q) : t * 3 + q)); if (a.every((i) => S.has(i))) tri[k].push(a); } }
    const world = (list) => list.map((i) => { const p = v3(); mesh.getVertexPosition(i, p); return p.applyMatrix4(mesh.matrixWorld); });
    // Tia từ một đỉnh của tay này: cắt lưới tay kia số lẻ lần thì đỉnh nằm bên trong
    const AX = [['x', 'y', 'z'], ['y', 'z', 'x'], ['z', 'x', 'y']];   // giáp, vuốt là các mảnh hở mép nên hỏi 6 hướng, đa số nói trong mới tính
    const inside = (p, tris) => { let yes = 0; for (const [X, Y, Z] of AX) { let up = 0, down = 0; for (const [a, b, d] of tris) { const y1 = a[Y] - p[Y], z1 = a[Z] - p[Z], y2 = b[Y] - p[Y], z2 = b[Z] - p[Z], y3 = d[Y] - p[Y], z3 = d[Z] - p[Z], A = y2 * z3 - y3 * z2, Bq = y3 * z1 - y1 * z3, D = y1 * z2 - y2 * z1; if ((A > 0 && Bq > 0 && D > 0) || (A < 0 && Bq < 0 && D < 0)) { if ((a[X] * A + b[X] * Bq + d[X] * D) / (A + Bq + D) > p[X]) up++; else down++; } } yes += (up % 2) + (down % 2); } return yes >= 5; };
    for (const [label, heavy, n] of kinds) {
      if (form === 'guardian') continue;   // hai tay cùng nắm một chuôi kiếm
      T += 4; let end = 0.9, near = 9, at = 0, deep = 0, el = [999, 0], wr = 0, sho = 0;
      if (heavy === 'E') { m.lastSwing.delete(c.id); m.lastCast.set(c.id, { at: T, key: 'E' }); } else { m.lastCast.delete(c.id); m.lastSwing.set(c.id, { at: T, heavy, n }); if (!hero) end = clawOf(form === 'boss', heavy).hits.length > 1 ? 1.35 : heavy ? 0.85 : 0.52; }
      for (let i = 0; i <= end * 60; i++) {
        const k = frame(T + i / 60); if (!k.swing) continue;
        const Lv = world(thin(sets.L, 420)), Rv = world(thin(sets.R, 420)); let d = 9;
        for (const a of Lv) for (const b of Rv) { const q = a.distanceToSquared(b); if (q < d) d = q; } d = Math.sqrt(d);
        if (d < 0.07) { const map = (k2) => tri[k2].map((t) => t.map((q) => { const p = v3(); mesh.getVertexPosition(q, p); return p.applyMatrix4(mesh.matrixWorld); })), Lt = map('L'), Rt = map('R'); let dp = 0; for (const [P1, P2, tr] of [[Lv, Rv, Rt], [Rv, Lv, Lt]]) for (const a of P1) { let e = 9; for (const b of P2) e = Math.min(e, a.distanceToSquared(b)); e = Math.sqrt(e); if (e < 0.08 && e > dp && inside(a, tr)) dp = e; } if (dp > 0.004) d = -dp; }
        if (d < near) { near = d; at = i / 60; } if (d < 0) deep++;
        for (const sd of ['L', 'R']) { const bone = (q) => mesh.skeleton.bones[B.indexOf(`${q}_${sd}`)], p = (q) => v3().setFromMatrixPosition(bone(q).matrixWorld), U = p('UpperArm'), E = p('LowerArm'), H = p('Hand'), F = bone('Hand').localToWorld(v3().set(0, -0.2, 0)), e = E.clone().sub(U).angleTo(H.clone().sub(E)) * 57.3, w = H.clone().sub(E).angleTo(F.sub(H)) * 57.3; el = [Math.min(el[0], e), Math.max(el[1], e)]; wr = Math.max(wr, w); }
      }
      out.push(`${view} ${form.padEnd(8)} ${label.padEnd(8)} ${near < 0 ? 'XUYÊN ' + (-near * 100).toFixed(1) + ' cm, ' + deep + ' khung' : 'cách nhau ít nhất ' + (near * 100).toFixed(1) + ' cm'} (lúc ${at.toFixed(2)} s) · khuỷu gập ${el.map((x) => x.toFixed(0)).join('–')}° · cổ tay gập tối đa ${wr.toFixed(0)}°`);
      m.lastSwing.delete(c.id); m.lastCast.delete(c.id);
    }
    if (M) M.root.visible = false;
  }
  return out;
}, [who === 'all' ? ALL : who.split(','), viewList.split(',')]);
console.log(rows.join('\n'));
await browser.close(); await server.close(); process.exit();
