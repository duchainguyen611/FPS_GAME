/**
 * Soi hai tay lúc cầm và lúc bắn ở góc nhìn thứ nhất: ngón trỏ phải có đặt lên cò và bóp cò không, tay trái có áp sát súng không.
 * Số đo (mm): cò cầm / cò bóp = khe từ đệm ngón trỏ tới lưỡi cò; lùi = quãng đầu ngón trỏ đi lùi khi bóp; trái: lòng = khe lòng bàn tay
 * trái tới súng, ngón = khe của từng ngón cái, trỏ, giữa, áp út, út. Ảnh: mỗi khẩu 4 ô — cò lúc cầm, cò lúc bóp, tay trái nhìn ngang, nhìn từ dưới.
 * Dùng: SHOT_URL=http://localhost:5199/ node scripts/gun-trigger-check.mjs <tên ảnh hoặc -> <attack|defend> <mã súng…>  (máy chủ: scripts/shot-server.mjs)
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';
const [tag, side, ...guns] = process.argv.slice(2), base = process.env.SHOT_URL ?? 'http://localhost:5199/', dir = 'production/qa/evidence/new-guns';
mkdirSync(dir, { recursive: true });
let browser;
for (const channel of [undefined, 'msedge', 'chrome']) { try { browser = await chromium.launch({ channel, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch {} }
const page = await (await browser.newContext({ viewport: { width: 480, height: 270 } })).newPage();
page.on('pageerror', (e) => console.log('pageerror', e.message));
await page.addInitScript((side) => localStorage.setItem('diem-nong-settings', JSON.stringify({ side, map: 'hue', quality: 'low', volume: 0, voice: 'off', music: 'off', ambient: 'off' })), side);
await page.goto(base + 'play/', { timeout: 120000 });
await page.waitForFunction(() => !!window.__game, null, { timeout: 120000 });
await page.evaluate(async ([side, n]) => {
  const g = window.__game; g.startPractice('hue', 0, side); const { newWeapon } = await import('/src/game/character.ts'), { FP_GRIPS } = await import('/src/game/fpGrips.ts'), { HAND } = await import('/src/game/fpHand.ts');
  await new Promise((r) => setTimeout(r, 800));
  let now = performance.now(); performance.now = () => now; window.requestAnimationFrame = () => 0; g.renderer.render = () => {}; g.adaptResolution = () => {};
  await new Promise((r) => setTimeout(r, 100));
  const step = () => { now += 1000 / 60; g.frame(now); };
  const THREE = await import('/node_modules/.vite/deps/three.js'), V = (x, y, z) => new THREE.Vector3(x, y, z), W = 380, H = 270;
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); r.setSize(W, H, false); r.outputColorSpace = THREE.SRGBColorSpace; r.setClearColor(0x9aa0a8);
  const out = document.createElement('canvas'), cx = out.getContext('2d'); out.width = W * 8; out.height = H * Math.ceil(n / 2); window.__sheet = out; let cell = 0;
  const lamp = new THREE.HemisphereLight(0xffffff, 0x888888, 2.2);
  const shot = (gun, pos, at, fov, name) => { const c = new THREE.PerspectiveCamera(fov, W / H, 0.005, 5); c.position.copy(gun.localToWorld(V(...pos))); c.up.copy(V(0, 1, 0).transformDirection(gun.matrixWorld)); c.lookAt(gun.localToWorld(V(...at))); g.vmScene.add(lamp); r.render(g.vmScene, c); g.vmScene.remove(lamp);
    const x = (cell % 8) * W, y = Math.floor(cell / 8) * H; cx.drawImage(r.domElement, x, y); cx.fillStyle = '#000b'; cx.fillRect(x, y, 210, 22); cx.fillStyle = '#fff'; cx.font = 'bold 15px sans-serif'; cx.fillText(name, x + 5, y + 16); cell++; };
  /** Tam giác của súng (hệ súng), bỏ khóa nòng và băng đạn khi chỉ xét cò. */
  const tris = (gun) => { const t = [], m = new THREE.Matrix4(), inv = gun.matrixWorld.clone().invert(); gun.traverse((o) => { const p = o.geometry?.attributes.position; if (!o.isMesh || !p || /^fp_arms/.test(o.name)) return; m.multiplyMatrices(inv, o.matrixWorld); const ix = o.geometry.index, k = ix ? ix.count : p.count; for (let i = 0; i < k; i += 3) t.push(new THREE.Triangle(...[0, 1, 2].map((q) => V().fromBufferAttribute(p, ix ? ix.getX(i + q) : i + q).applyMatrix4(m)))); }); return t; };
  const q = V(), near = (p, list) => { let b = 1; for (const t of list) { t.closestPointToPoint(p, q); b = Math.min(b, q.distanceTo(p)); } return b; };
  window.__check = (id) => {
    const me = g.player, w = newWeapon(id); me.slots.primary = w; me.current = 'knife'; me.switchTo('primary', g.time);
    for (let i = 0; i < w.def.drawTime * 60 + 60; i++) step();
    const v = g.viewmodel.guns.get(id).glb, gun = v.gun, spec = FP_GRIPS[id], R = v.hands.arms.find((a) => a.side === 'R'), L = v.hands.arms.find((a) => a.side === 'L');
    const upd = () => { v.gun.updateWorldMatrix(true, true); R.bone.updateWorldMatrix(true, true); L.bone.updateWorldMatrix(true, true); };
    upd(); const all = tris(gun), [tx, ty, tz] = spec.right.trigger, trig = all.filter((t) => [t.a, t.b, t.c].every((p) => Math.abs(p.x) < 0.0045 && p.y > ty - 0.02 && p.y < ty + 0.02 && p.z > tz - 0.012 && p.z < tz + 0.0095));
    const loc = (o, x, y, z, G = gun) => G.worldToLocal(o.localToWorld(V(x, y, z)));
    const pad = (A = R, G = gun, trg = trig) => { let b = 1, tip; for (const k of [0.35, 0.5, 0.65, 0.8]) { const p = loc(A.hand.j[1][2], 0, -HAND.seg[0][2] * k, -HAND.fingerT / 2, G); b = Math.min(b, near(p, trg)); if (k === 0.65) tip = p; } return [b, tip]; };
    const [d0, p0] = pad();
    const GL = v.gunL ?? gun; GL.updateWorldMatrix(true, true); const left = v.gunL ? tris(GL) : all, close = (pts) => Math.min(...pts.map((p) => near(p, left)));
    const palm = []; for (const x of [-0.03, -0.015, 0, 0.015, 0.03]) for (const y of [-0.02, -0.045, -0.07, -0.085]) palm.push(loc(L.bone, x, y, -HAND.palmT / 2, GL));
    const fing = [0, 1, 2, 3, 4].map((f) => { const seg = f ? HAND.seg[f - 1] : HAND.thumbSeg, th = (f ? HAND.fingerT : 0.015) / 2, pts = []; for (let k = f ? 0 : 1; k < 3; k++) for (const u of [0.2, 0.5, 0.85]) pts.push(loc(L.hand.j[f][k], 0, -seg[k] * u, -th, GL)); return close(pts); });
    const c = [tx, ty, tz];
    shot(gun, [-0.2, ty - 0.02, tz + 0.06], c, 34, `${id} cầm`);
    // Súng đôi: phát đầu là của khẩu tay trái — đo ngón trỏ trái ở phát đó rồi mới tới tay phải
    let duo = '';
    if (v.gunL) { const [lx, ly, lz] = spec.leftGun.trigger, tl = left.filter((t) => [t.a, t.b, t.c].every((p) => Math.abs(p.x) < 0.0045 && p.y > ly - 0.02 && p.y < ly + 0.02 && p.z > lz - 0.012 && p.z < lz + 0.0095)), [e0, q0] = pad(L, GL, tl); let e1 = 1, bk = 0;
      g.viewmodel.onShot(); me.nextFire = g.time + 0.5; for (let i = 0; i < 5; i++) { step(); upd(); const [d, p] = pad(L, GL, tl); if (q0.z - p.z > bk) { bk = q0.z - p.z; e1 = d; } } for (let i = 0; i < 40; i++) step(); upd();
      duo = ` · tay trái: cò cầm ${(e0 * 1000).toFixed(0)} bóp ${(e1 * 1000).toFixed(0)} lùi ${(bk * 1000).toFixed(1)}`; }
    g.viewmodel.onShot(); me.nextFire = g.time + 60 / w.def.rpm; let d1 = 1, back = 0, snap = false; for (let i = 0; i < 5; i++) { step(); upd(); const [d, p] = pad(); if (p0.z - p.z > back) { back = p0.z - p.z; d1 = d; } if (i === 3) { shot(gun, [-0.2, ty - 0.02, tz + 0.06], c, 34, `${id} bóp cò`); snap = true; } }
    for (let i = 0; i < 100; i++) step(); upd();
    const at = spec.left?.at ?? spec.foregrip?.top ?? [0, 0, 0.05]; shot(GL, [0.34, 0.05, at[2] + 0.02], [0, 0.01, at[2]], 34, `${id} tay trái`); shot(GL, [0.12, -0.3, at[2] + 0.06], [0, 0, at[2]], 34, `${id} từ dưới`);
    const mm = (x) => (x * 1000).toFixed(0).padStart(3);
    return `${id.padEnd(12)} cò cầm ${mm(d0)} · cò bóp ${mm(d1)} · lùi ${(back * 1000).toFixed(1)}${duo} | trái: lòng ${mm(close(palm))} · ngón ${fing.map(mm).join(' ')}${trig.length ? '' : '  (không tìm thấy lưỡi cò)'}`;
  };
}, [side, guns.length]);
for (const id of guns) console.log(await page.evaluate((id) => window.__check(id), id));
if (tag !== '-') { const d = await page.evaluate(() => window.__sheet.toDataURL('image/jpeg', 0.88)); writeFileSync(`${dir}/${tag}.jpg`, Buffer.from(d.split(',')[1], 'base64')); console.log(`${dir}/${tag}.jpg`); }
await browser.close();
