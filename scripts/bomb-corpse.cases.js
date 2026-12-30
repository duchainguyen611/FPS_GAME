import * as P from '/scripts/bomb-corpse.page.js';
const { S, THREE } = P;
/** Ghép nhiều khung vào một ảnh, có nhãn. */
function sheet(cols, w, h) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d'); let n = 0; const items = [];
  return {
    add(label) { P.draw(); const c = document.createElement('canvas'); c.width = w; c.height = h; const src = S.r.domElement; const k = Math.max(w / src.width, h / src.height); c.getContext('2d').drawImage(src, (w - src.width * k) / 2, (h - src.height * k) / 2, src.width * k, src.height * k); items.push([c, label]); n++; },
    done() { cv.width = cols * w; cv.height = Math.ceil(n / cols) * h; items.forEach(([c, l], i) => { const x = (i % cols) * w, y = Math.floor(i / cols) * h; g.drawImage(c, x, y); g.fillStyle = 'rgba(0,0,0,.6)'; g.fillRect(x, y, w, 20); g.fillStyle = '#fff'; g.font = '14px sans-serif'; g.fillText(l, x + 6, y + 15); }); return cv.toDataURL('image/jpeg', 0.88); },
  };
}
const PS = [0.05, 0.15, 0.24, 0.32, 0.5, 0.75, 0.93, 0.99], DS = [0.03, 0.08, 0.15, 0.3, 0.36, 0.55, 0.9, 0.98];
const bombCase = (side, variant, kind, kit, view) => () => {
  P.stage(); P.add(side, variant, 0, 0, 0, 0);
  if (kind === 'defuse') P.placeBomb(0, 0, -0.35, 0);
  const V = { cheo: [1.05, 1.15, -1.7, 0, 0.42, -0.15], ben: [2.0, 0.8, -0.3, 0, 0.5, -0.2], tren: [-0.75, 0.85, -1.05, 0, 0.16, -0.3], gan: [0.8, 0.75, -0.95, 0, 0.16, -0.3] }[view];
  P.look(...V, view === 'tren' ? 36 : 40);
  const s = sheet(4, 480, 400);
  const miss = [], sink = [];
  for (const p of kind === 'plant' ? PS : DS) { P.pinAction(0, kind, p, kit); miss.push(+((S.models[0].m.work?.miss ?? 0) * 100).toFixed(1)); const q = P.measure(0); sink.push(q.sink + ' ' + q.at); s.add(`${kind === 'plant' ? 'đặt' : kit ? 'gỡ bộ' : 'gỡ kìm'} ${Math.round(p * 100)}%`); }
  return { img: s.done(), data: { miss, sink } };
};
const stairs = (n = 10, rise = 0.17, run = 0.3) => {   // bậc lên dần theo −z, rộng 3 m
  const steps = Array.from({ length: n }, (_, i) => ({ minX: -1.5, maxX: 1.5, minY: 0, maxY: rise * (i + 1), minZ: -run * n - 2, maxZ: 1.5 - run * i }));
  const ramp = { minX: -1.5, maxX: 1.5, minY: 0, maxY: rise * n, minZ: 1.5 - run * n, maxZ: 1.5, ramp: { axis: 'z', up: -1 } };
  return { steps, ramp, y: (z) => Math.max(0, Math.min(n, Math.floor((1.5 - z) / run) + 1)) * rise };
};
const brief = (i) => { const m = P.measure(i); return { lun: m.sink, o: m.at, tuong: m.wall, ms: +P.fallCost().total.toFixed(1), buoc: +P.fallCost().step.toFixed(1), giu: +P.fallCost().guard.toFixed(2) }; };
const sum = (d) => ({ lunMax: Math.max(...d.map((x) => x.lun)), tuongMax: Math.max(...d.map((x) => x.tuong)), msMax: Math.max(...d.map((x) => x.ms)), lun: d.map((x) => x.lun + ' ' + x.o), buocMax: Math.max(...d.map((x) => x.buoc)), giu: Math.max(...d.map((x) => x.giu)) });
const CASES = {
  tp_dat_T_cheo: bombCase('attack', 0, 'plant', false, 'cheo'), tp_dat_T_ben: bombCase('attack', 3, 'plant', false, 'ben'), tp_dat_T_tren: bombCase('attack', 1, 'plant', false, 'tren'),
  tp_go_kim_cheo: bombCase('defend', 0, 'defuse', false, 'cheo'), tp_go_kim_ben: bombCase('defend', 4, 'defuse', false, 'ben'), tp_go_kim_tren: bombCase('defend', 1, 'defuse', false, 'tren'),
  tp_go_bo_cheo: bombCase('defend', 2, 'defuse', true, 'cheo'), tp_go_bo_tren: bombCase('defend', 3, 'defuse', true, 'tren'), tp_go_kim_gan: bombCase('defend', 1, 'defuse', false, 'gan'), tp_go_bo_gan: bombCase('defend', 1, 'defuse', true, 'gan'), tp_dat_T_gan: bombCase('attack', 2, 'plant', false, 'gan'),
  tp_quy() {   // quỳ xuống, bị ngắt giữa chừng rồi đứng dậy, đúng nhịp thật: chân có hở hay lún đất ở khung hình nào không
    const s = sheet(8, 300, 330), data = {};
    for (const [name, side, v, kind, kit] of [['đặt', 'attack', 0, 'plant', false], ['gỡ', 'defend', 1, 'defuse', true]]) {
      P.stage(); P.add(side, v, 0, 0, 0, 0); if (kind === 'defuse') P.placeBomb(0, 0, -0.35, 0); else { S.models[0].c.slots.bomb = P.newWeapon('bom'); S.models[0].c.current = 'bomb'; }
      P.look(1.5, 1.0, -2.1, 0, 0.6, -0.1, 44); P.step(0.5);
      const c = S.models[0].c, d = kind === 'plant' ? 3 : 5, r = { ho: 0, lun: 0, hoLuc: 0, lunLuc: '' }, t0 = S.time, DOWN = 48, UP = 28;
      c.kit = kit; c.action = { kind, start: t0, end: t0 + d };
      for (let f = 1; f <= DOWN + UP; f++) {
        if (f === DOWN + 1) c.action = null;
        P.step(1 / 60); const m = P.measure(0);
        if (m.gap > r.ho) { r.ho = m.gap; r.hoLuc = f; } if (m.sink > r.lun) { r.lun = m.sink; r.lunLuc = f + ' ' + m.at; }
        if ([6, 12, 18, 24, 30, DOWN + 6, DOWN + 12, DOWN + 18].includes(f)) s.add(`${name} ${f <= DOWN ? 'xuống' : 'đứng dậy'} ${((f <= DOWN ? f : f - DOWN) / 60).toFixed(2)} s · hở ${m.gap}`);
      }
      data[name] = r;
    }
    return { img: s.done(), data };
  },
  do_bao() {   // khối bao để cắt theo khung nhìn phải chứa trọn từng lưới ở mọi dáng, không thì nhìn gần mất đầu, mất người
    const data = { ho: 0, luc: '', xaDung: 0, xaNam: 0 }, v = new THREE.Vector3(), q = new THREE.Vector3();
    const check = (what, down) => { const { m } = S.models[0], near = m.constructor.SEEN[down ? 'down' : 'up']; m.root.updateMatrixWorld(true); q.copy(near.center).applyMatrix4(m.root.matrixWorld);
      m.root.traverse((o) => { if (!o.isSkinnedMesh || !o.visible || !o.frustumCulled) return; o.skeleton.update(); const c = o.boundingSphere.clone().applyMatrix4(o.matrixWorld), A = o.geometry.getAttribute('position');
        for (let k = 0; k < A.count; k += 2) { if (P.hidden(o, k)) continue; o.getVertexPosition(k, v).applyMatrix4(o.matrixWorld); const d = v.distanceTo(c.center) - c.radius; if (d > data.ho) { data.ho = d; data.luc = `${what} ${o.name} ${m.root.worldToLocal(v.clone()).toArray().map((n) => n.toFixed(2))}`; } const f = v.distanceTo(q); if (down) data.xaNam = Math.max(data.xaNam, f); else data.xaDung = Math.max(data.xaDung, f); } }); };
    for (let i = 0; i < 16; i++) for (const up of [false, true]) {
      const st = stairs(16), z = up ? -0.9 : 0; P.stage(up ? [st.ramp] : [], up ? st.steps : []); P.add(i < 8 ? 'defend' : 'attack', i % 8, 0, up ? st.y(z) : 0, z, i * 0.9); P.step(0.3); check('đứng', false);
      if (!up) { S.models[0].c.crouchAmt = 1; P.step(0.4); check('ngồi', false); S.models[0].c.crouchAmt = 0; if (i > 7) P.pinAction(0, 'plant', 0.5); else { P.placeBomb(0, 0, -0.35, 0); P.pinAction(0, 'defuse', 0.5); } check('quỳ', false); P.endAction(0); }
      P.kill(0); for (let k = 0; k < 12; k++) { P.step(0.15); check('ngã ' + k, true); }
    }
    for (const k of ['ho', 'xaDung', 'xaNam']) data[k] = +data[k].toFixed(3);
    return { data };
  },
  do_hop() {   // hình quỳ lệch hộp trúng đạn bao nhiêu, theo chỗ đứng cách bom
    const data = {};
    P.stage(); P.add('attack', 0, 0, 0, 0, 0); P.pinAction(0, 'plant', 0.5); data.dat = P.hitCover(0);
    for (const d of [0.35, 0.6, 0.9, 1.2, 1.55]) { P.stage(); P.add('defend', 0, 0, 0, 0, 0); P.placeBomb(0, 0, -d, 0); P.pinAction(0, 'defuse', 0.5); data['go_' + d] = { ...P.hitCover(0), miss: Math.round((S.models[0].m.work?.miss ?? 0) * 100) }; }
    return { data };
  },
  go_xa() {   // đứng cách bom khác nhau, cả ngang hông và chạm chân vào bom
    const s = sheet(4, 480, 400), data = [];
    for (const [d, yaw] of [[0.05, 0], [0.2, 0], [0.6, 0.8], [0.8, 0], [1.0, -1.6], [1.2, 0], [1.55, 0], [1.9, 0]]) {
      P.stage(); P.add('defend', 1, 0, 0, 0, yaw); P.placeBomb(0, 0, -d, 2); P.pinAction(0, 'defuse', 0.5); P.look(1.9, 1.0, -d - 0.4, 0, 0.35, -d / 2, 42);
      const m = P.measure(0); data.push({ d, miss: +((S.models[0].m.work?.miss ?? 0) * 100).toFixed(1), sink: m.sink, at: m.at, ...P.hitCover(0) }); s.add(`cách bom ${d} m`);
    }
    return { img: s.done(), data };
  },
  async do_ms() {   // chi phí: đo hình khối lần đầu của 16 mẫu, 10 người chết cùng một khung hình trên cầu thang
    const B = await import('/src/game/bodyShape.ts'), out = { khoi: [] };
    P.stage(); for (let i = 0; i < 16; i++) P.add(i < 8 ? 'defend' : 'attack', i % 8, (i % 4) * 1.2 - 2, 0, Math.floor(i / 4) * 1.2 - 2, i); P.step(0.05);
    for (const { m } of S.models) { const t = performance.now(); B.bodyParts(m.body); out.khoi.push(+(performance.now() - t).toFixed(1)); }
    const st = stairs(16); P.stage([st.ramp], st.steps); for (let i = 0; i < 10; i++) { const z = 0.6 - Math.floor(i / 3) * 0.6; P.add(i % 2 ? 'defend' : 'attack', i % 8, (i % 3) * 0.9 - 0.9, st.y(z), z, i * 1.7); }
    P.step(0.3); for (let i = 0; i < 10; i++) P.kill(i);
    const f = []; for (let k = 0; k < 90; k++) { const t = performance.now(); P.step(1 / 60); f.push(performance.now() - t); }
    out.khung = f.slice(0, 24).map((x) => +x.toFixed(1)); out.max = +Math.max(...f).toFixed(1); out.maxAt = f.indexOf(Math.max(...f)); out.xong = f.length; out.nam = +(f.slice(-8).reduce((a, b) => a + b) / 8).toFixed(2);
    out.lun = S.models.map((_, i) => P.measure(i).sink); return { data: out };
  },
  xac_phang() {
    const s = sheet(4, 480, 360), data = [];
    for (let i = 0; i < 16; i++) { P.stage(); P.add(i < 8 ? 'defend' : 'attack', i % 8, 0, 0, 0, 0); P.step(0.3); P.kill(0); P.step(1.8); P.look(2.4, 1.5, 1.2, 0, 0.1, 0.1, 44); s.add(`${i}`); data.push(P.measure(0)); }
    return { img: s.done(), data: { sinkMax: Math.max(...data.map((d) => d.sink)), sinks: data.map((d) => d.sink), gaps: data.map((d) => d.gap) } };
  },
  xac_thang() {
    const s = sheet(4, 480, 360), data = [];
    for (let i = 0; i < 16; i++) { const st = stairs(16); P.stage([st.ramp], st.steps); const z = -0.9 - (i % 3) * 0.1; P.add(i % 2 ? 'defend' : 'attack', i % 8, 0, st.y(z), z, i * Math.PI / 8 * 2.13); P.step(0.3); P.kill(0); P.step(1.8); P.look(3.6, 3.2, 1.3, 0, 1.35, -1.0, 40); s.add(`hướng ${Math.round(i * 45 * 1.065) % 360}°`); data.push(brief(0)); }
    return { img: s.done(), data: sum(data) };
  },
  async xac_quai() {   // thân quái và Hero Đại Dịch (to nhỏ, tay chân dài khác người): đất phẳng rồi cầu thang
    const A = await import('/src/game/assets.ts'), K = await import('/src/game/infection/config.ts'), F = await import('/src/game/infection/creature.ts');
    await A.loadCreatures?.();
    const s = sheet(6, 400, 330), data = {};
    for (const up of [false, true]) for (const [i, form] of F.FORMS.entries()) {
      const st = stairs(16), hero = F.isHeroForm(form), k = hero ? K.HERO_LOOK[form] : K.ZOMBIES[form].look, z = up ? -0.9 : 0; P.stage(up ? [st.ramp] : [], up ? st.steps : []);
      P.add('defend', 0, 0, up ? st.y(z) : 0, z, i * 1.3); S.models[0].m.creature = { form, scale: [...k.scale], arm: k.arm, head: k.head ?? 1, finish: 'base', swing: null, cast: 0, guard: false };
      P.step(0.3); P.kill(0); P.step(1.8); P.look(...(up ? [3.6, 3.2, 1.3, 0, 1.35, -1.0, 44] : [2.6, 1.8, 1.4, 0, 0.1, 0, 48])); s.add(`${form}${up ? ' · thang' : ''}`); let b = brief(0);
      for (const yaw of [2.1, 4.4]) { const c = S.models[0].c; c.alive = true; c.health = 100; c.yaw = yaw; P.step(0.5); P.kill(0); P.step(1.8); const n = brief(0); if (n.lun > b.lun) b = n; }   // hồi sinh rồi chết hướng khác
      const R = S.models[0].m.root, cao = ['Hips', 'Chest'].map((n) => { const e = R.getObjectByName(n).matrixWorld.elements; return Math.round((e[13] - (up ? st.y(e[14]) : 0)) * 100); });
      data[form + (up ? '_thang' : '')] = `${b.lun} ${b.o} cao ${cao}`;
    }
    return { img: s.done(), data };
  },
  xac_doc() {   // dốc phẳng 20–30°, thềm cao 0,4 m, thùng, hố hẹp, đang nhảy, người sống đứng cạnh
    const s = sheet(4, 480, 360), data = {}, one = (name, boxes, y, x, z, yaw, cam, more) => { P.stage(boxes); P.add('defend', 2, x, y, z, yaw); more?.(); P.step(0.3); P.kill(0); P.step(1.8); P.look(...cam); s.add(name); data[name] = brief(0); };
    const slope = (h) => [{ minX: -2, maxX: 2, minY: 0, maxY: h, minZ: -2, maxZ: 2, ramp: { axis: 'z', up: -1 }, color: 0x8d8674 }];
    const cam = [3.4, 2.6, 2.4, 0, 0.6, 0, 40], W = (a, b, c, d, h = 1.6) => ({ minX: a, maxX: b, minZ: c, maxZ: d, minY: 0, maxY: h, wall: h > 1 });
    one('dốc 20°', slope(1.45), 0.73, 0, 0, 0.4, cam); one('dốc 30°', slope(2.3), 1.15, 0, 0, 1.6, [3.6, 3.4, 2.4, 0, 1.1, 0, 40]);
    one('mép thềm 1,2 m', [W(-3, 0.35, -3, 3, 1.2)], 1.2, 0, 0, 1.57, [3.4, 2.8, 2.4, 0, 1.0, 0, 40]); one('thềm 0,4 m', [W(-3, 0.45, -3, 3, 0.4)], 0.4, 0, 0, -1.57, cam);
    one('ngách 0,9 × 0,9 m', [W(-1.4, -0.45, -1.5, 1.5, 1), W(0.45, 1.4, -1.5, 1.5, 1), W(-0.45, 0.45, -1.5, -0.45, 1), W(-0.45, 0.45, 0.45, 1.5, 1)].map((b) => ({ ...b, wall: true })), 0, 0, 0, 0.3, [0.4, 4.2, 1.6, 0, 0, 0, 34]);
    one('hành lang 0,9 m', [W(-1.4, -0.45, -3, 3, 1), W(0.45, 1.4, -3, 3, 1)].map((b) => ({ ...b, wall: true })), 0, 0, 0, 1.57, [0.6, 4.6, 2.6, 0, 0, 0, 34]);
    one('đang nhảy, cách đất 1,1 m', [], 1.1, 0, 0, 0, cam); one('4 người đứng quanh', [], 0, 0, 0, 0, [3.4, 3.4, 2.8, 0, 0.5, 0, 44], () => { for (const [x, z] of [[0.75, 0], [-0.75, 0.2], [0, 1.0], [0.3, -0.9]]) P.add('attack', 3, x, 0, z, 1); });
    return { img: s.done(), data };
  },
  xac_nga() {   // từng mốc lúc ngã: đất phẳng và cầu thang
    const s = sheet(8, 240, 260), data = [];
    for (const i of [0, 1, 2, 3]) { const st = stairs(16), up = i % 2; P.stage(up ? [st.ramp] : [], up ? st.steps : []); const z = up ? -0.9 : 0; P.add(i > 1 ? 'defend' : 'attack', i + 3, 0, up ? st.y(z) : 0, z, i * 1.9 + 0.5); P.step(0.3); P.kill(0); const r = []; P.look(3.4, up ? 3 : 1.9, z + 2.2, 0, up ? 1.7 : 0.7, z, 36); for (let k = 0; k < 8; k++) { P.step([0.05, 0.15, 0.15, 0.15, 0.15, 0.15, 0.15, 0.4][k]); s.add(''); r.push(P.measure(0).sink); } data.push(r); }
    return { img: s.done(), data };
  },
  xac_tuong() {
    const s = sheet(4, 480, 360), data = [];
    for (let i = 0; i < 8; i++) { P.stage([{ minX: -3, maxX: 3, minY: 0, maxY: 2.6, minZ: 0.42, maxZ: 0.72, wall: true, hidden: false }]); P.add(i % 2 ? 'defend' : 'attack', i, 0, 0, 0, i * Math.PI / 4); P.step(0.3); P.kill(0); P.step(1.8); P.look(2.0, 2.4, -2.6, 0, 0.1, 0, 40); s.add(`hướng ${i * 45}°`); data.push(P.measure(0)); }
    return { img: s.done(), data };
  },
  xac_dong() {
    const s = sheet(3, 640, 480), data = [];
    for (const k of [2, 3, 4, 4, 6, 8]) {
      P.stage(); for (let i = 0; i < k; i++) P.add(i % 2 ? 'defend' : 'attack', i, (i % 3) * 0.55 - 0.5, 0, Math.floor(i / 3) * 0.6 - 0.3, i * 1.3);
      P.step(0.3); for (let i = 0; i < k; i++) { P.kill(i); P.step(0.25); } P.step(1.6);
      P.look(2.6, 3.4, 2.6, 0, 0.1, 0, 46); s.add(`${k} xác`);
      let deep = { cm: 0 }; for (let a = 0; a < k; a++) for (let b = 0; b < k; b++) if (a !== b) { const o = P.overlap(a, b); if (o.cm > deep.cm) deep = { ...o, a, b }; }
      data.push({ k, deep, sink: Math.max(...S.models.map((_, i) => P.measure(i).sink)) });
    }
    return { img: s.done(), data };
  },
};
export const list = (w) => Object.keys(CASES).filter((k) => w === 'het' || (w === 'bom' ? k.startsWith('tp_') : w === 'xac' ? k.startsWith('xac') : k.includes(w)));
export const run = (n) => CASES[n]();
