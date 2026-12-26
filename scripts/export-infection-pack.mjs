// Bộ ảnh Đại Dịch để gửi ra ngoài: nhân vật thứ ba / thứ nhất, biến hình, biển tên, icon, hòm đạn.
// Chạy: node scripts/export-infection-pack.mjs <tp|fp|fx> <thư mục ra>. Ba phần độc lập, chạy song song được.
// Map xuất riêng: node scripts/export-map-glb.mjs --map=co_lang --out=...
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const part = process.argv[2], root = process.argv[3];
if (!['tp', 'fp', 'fx'].includes(part) || !root) throw new Error('Thiếu phần (tp|fp|fx) hoặc thư mục ra');
const Z = { boss: 'Quai_Trum', mutant: 'Dot_Bien', armored: 'Thiet_Giap', shade: 'An_Anh', healer: 'Duoc_Thi', mist: 'Hac_Vu', ape: 'Vuon_Dich', frenzy: 'Cuong_Thi' }, H = { guardian: 'Ho_Ve', blade: 'Luoi_Kiem', thunder: 'Loi_Kich' };
const FORMS = [...Object.keys(Z), ...Object.keys(H)], folder = (f) => (f in H ? `Chien_Giap/${H[f]}` : `Quai_Vat/${Z[f]}`);
const save = (n, b) => { const p = `${root}/${n}`; mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, typeof b === 'string' && b.startsWith('data:') ? Buffer.from(b.split(',')[1], 'base64') : b); };
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] });
const url = server.resolvedUrls.local[0] + 'play/';
/** Trang có thêm lối lấy các hình vẽ nội bộ của HUD mà không phải sửa mã game. */
async function newPage(o) {
  const page = await browser.newPage(o);
  page.setDefaultTimeout(120000);
  page.on('pageerror', (e) => { console.log('LỖI TRANG', e.stack?.slice(0, 400)); process.exitCode = 1; });
  await page.route(/\/src\/ui\/infectionHud\.ts/, async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()) + '\nexport { BOSS, ARMOR, CUTS, swordSvg };' }); });
  await page.addInitScript(() => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: 'high', voice: 'off', music: 'off', ambient: 'off', volume: 0 })));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => !!window.__game);
  return page;
}
async function match(page) {
  await page.click('#tab-fun'); await page.click('#infection'); await page.click('#dm-start');
  await page.waitForFunction(() => window.__game.running && window.__game.chars.length > 0);
  await page.waitForTimeout(2500);
  await page.evaluate(() => {
    const g = window.__game; g.paused = true; g.requestedFrame = () => {};
    window.__set = (c, form) => { const s = g.inf.slot(c); s.hero = null; s.boss = false; if (form === 'human') { s.role = 'human'; c.team = 'blue'; return; } if (['guardian', 'blade', 'thunder'].includes(form)) { s.role = 'hero'; s.hero = form; } else { s.role = 'zombie'; s.cls = form; s.boss = form === 'boss'; } c.team = s.role === 'hero' ? 'blue' : 'orange'; };
    window.__hide = () => g.chars.forEach((c) => { const m = g.models.get(c.id); if (m) m.root.visible = false; });
    window.__draw = (p, t, fov, vm) => {
      const c = g.camera; c.position.set(...p); c.lookAt(...t); c.fov = fov; c.updateProjectionMatrix(); c.updateMatrixWorld(); c.matrixWorldInverse.copy(c.matrixWorld).invert();
      g.shadows.updateFrustums(); g.shadows.update(); g.renderer.shadowMap.needsUpdate = true; if (g.sky) g.sky.position.copy(c.position); g.shadows.track(g.scene, true);
      const v = g.viewmodel.root.visible, w = g.vmCreature.root.visible; g.viewmodel.root.visible = false; if (!vm) g.vmCreature.root.visible = false;
      g.postfx.render(true, performance.now() / 1000); g.viewmodel.root.visible = v; g.vmCreature.root.visible = w;
      return g.renderer.domElement.toDataURL('image/png');
    };
    /** Một nhân vật đứng giữa sân; pose: dung | chay | cao | manh, yaw quay người. */
    window.__one = (form, pose, yaw, x = 0, i = 1) => {
      const c = g.chars[i], m = g.models.get(c.id); window.__set(c, form); c.alive = true; c.health = g.inf.maxHp(c); c.pitch = 0; c.onGround = true; c.crouchAmt = 0;
      c.pos.set(x, 0, -22.2); c.prevPos.copy(c.pos); c.yaw = yaw; c.vel.set(pose === 'chay' ? -Math.sin(yaw) * 6 : 0, 0, pose === 'chay' ? -Math.cos(yaw) * 6 : 0);
      if (pose === 'cao' || pose === 'manh') g.inf.lastSwing.set(c.id, { at: g.time - (pose === 'cao' ? 0.12 : 0.34), heavy: pose === 'manh', n: 1 }); else g.inf.lastSwing.delete(c.id);
      for (let k = 0; k < 30; k++) { m.creature = g.inf.look(c); m.update(c, 1, 1 / 60, g.time); } m.root.visible = true;
    };
  });
}
try {
  if (part === 'tp') {
    const page = await newPage({ viewport: { width: 1000, height: 1200 } }); await match(page);
    for (const f of FORMS) for (const [n, pose, yaw] of [['1_truoc', 'dung', 0], ['2_nghieng', 'dung', 0.8], ['3_ngang', 'dung', Math.PI / 2], ['4_lung', 'dung', Math.PI], ['5_chay', 'chay', 0.8], ['6_danh_nhe', 'cao', 0.35], ['7_danh_manh', 'manh', 0.35]])
      save(`${folder(f)}/goc_nhin_thu_3/${n}.png`, await page.evaluate(([f, pose, yaw]) => { window.__hide(); window.__one(f, pose, yaw); return window.__draw([0, 1.35, -26.1], [0, 1.1, -22.2], 42); }, [f, pose, yaw]));
    // Ảnh toàn thân nền trong suốt (thẻ chọn trong game)
    for (const f of FORMS) { const u = await page.evaluate(async (f) => (await import('/src/game/portraits.ts')).creatureFigureUrl(f), f); if (u?.startsWith('data:')) save(`${folder(f)}/toan_than_nen_trong.${u.slice(11, u.indexOf(';'))}`, u); else console.log('không có ảnh thẻ', f); }
  }
  if (part === 'fp') {
    const page = await newPage({ viewport: { width: 1920, height: 1080 } }); await match(page);
    const fp = ([f, at, heavy]) => { const g = window.__game, c = g.player; window.__hide(); window.__set(c, f); c.alive = true; c.vel.set(0, 0, 0); if (at === null) g.inf.lastSwing.delete(c.id); else g.inf.lastSwing.set(c.id, { at: g.time - at, heavy, n: 1 }); g.vmCamera.fov = 60; g.vmCamera.updateProjectionMatrix(); g.vmCreature.update(g.inf.look(c), c, 0, g.time, 0, 0); return window.__draw([3, 1.62, -20], [0, 1.5, 0], 75, true); };
    for (const f of FORMS) for (const [n, at, heavy] of [['1_cho', null, false], ['2_gio_tay', 0.09, false], ['3_danh_nhe', 0.2, false], ['4_danh_manh', 0.36, true]]) save(`${folder(f)}/goc_nhin_thu_1/${n}.png`, await page.evaluate(fp, [f, at, heavy]));
    // Lớp phủ màn hình lúc chính mình biến hình, dừng hoạt ảnh ở từng thời điểm
    await page.addStyleTag({ content: '#hud *{visibility:hidden!important}#hud .inf-morph,#hud .inf-morph *{visibility:visible!important}' });
    for (const [n, f] of [['nguoi_thanh_quai_vat', 'mutant'], ['quai_vat_doi_chung', 'frenzy'], ['chien_binh_thanh_chien_giap', 'guardian']]) for (const t of [120, 300, 600]) {
      await page.evaluate(fp, [f, null, false]);
      await page.evaluate(async ([f, n, t]) => { const { MORPH, HERO_LOOK, ZOMBIES } = await import('/src/game/infection/config.ts'), hero = f === 'guardian'; window.__game.infHud.morph(n.startsWith('nguoi') ? MORPH.infect : hero ? HERO_LOOK[f].glow : ZOMBIES[f].look.glow, hero); for (const a of document.querySelector('.inf-morph i').getAnimations()) { a.pause(); a.currentTime = t; } }, [f, n, t]);
      save(`Bien_Hinh/goc_nhin_thu_1/${n}_${t}ms.png`, await page.screenshot());
    }
  }
  if (part === 'fx') {
    const icons = async () => {   // icon và biển tên, nền trong suốt
      const page = await newPage({ viewport: { width: 700, height: 300 }, deviceScaleFactor: 4 });
      await page.evaluate(async () => {
        const m = await import('/src/ui/infectionHud.ts'), el = document.createElement('div'); await document.fonts.ready;
        for (const e of document.body.children) e.style.display = 'none';
        document.documentElement.style.background = document.body.style.background = 'transparent';
        el.id = 'pack'; el.style.cssText = 'position:fixed;inset:0;display:grid;place-items:center;z-index:99999'; document.body.append(el);
        window.__icon = { quai_vat_vet_cao: m.CLAW };
        for (const [h, n] of [['guardian', 'ho_ve'], ['blade', 'luoi_kiem'], ['thunder', 'loi_kich']]) { window.__icon[`chien_giap_${n}_vu_khi`] = m.heroIcon(h); window.__icon[`chien_giap_${n}_vet_chem`] = m.swordSvg(h, 'Chém trúng', m.CUTS[h]); }
        window.__tag = { QUAI_TRUM: m.BOSS, CHIEN_GIAP: m.ARMOR };
      });
      for (const n of await page.evaluate(() => Object.keys(window.__icon))) {
        const svg = await page.evaluate((n) => {
          const box = document.getElementById('pack'); box.innerHTML = `<div id="x" style="padding:12px;line-height:0" class="${n.endsWith('vet_chem') ? 'inf-cut-x' : ''}">${window.__icon[n]}</div>`;
          const s = box.querySelector('svg'); s.style.height = '200px'; if (n.endsWith('vet_chem')) s.querySelectorAll('.arc').forEach((e) => { e.style.opacity = 1; });
          const c = s.cloneNode(true), A = [...s.querySelectorAll('*')], B = [...c.querySelectorAll('*')];
          A.forEach((e, i) => { const q = getComputedStyle(e); for (const k of ['fill', 'stroke', 'stroke-width', 'stroke-linejoin', 'opacity']) B[i].setAttribute(k, q.getPropertyValue(k)); B[i].removeAttribute('class'); B[i].removeAttribute('style'); });
          c.removeAttribute('class'); c.removeAttribute('style'); c.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); return new XMLSerializer().serializeToString(c);
        }, n);
        save(`Icon/${n}.svg`, svg); save(`Icon/${n}.png`, await page.locator('#x').screenshot({ omitBackground: true }));
      }
      for (const n of ['QUAI_TRUM', 'CHIEN_GIAP']) {
        await page.evaluate((n) => { document.getElementById('pack').innerHTML = `<div id="x" style="padding:14px;zoom:2">${window.__tag[n]}</div>`; }, n);
        save(`Ten_Tren_Dau/${n}_nen_trong.png`, await page.locator('#x').screenshot({ omitBackground: true, animations: 'disabled' }));
      }
      await page.close();
    };
    const scenes = async () => {
      const page = await newPage({ viewport: { width: 1600, height: 900 } }); await match(page);
      for (const [n, kind, from, to, secs] of [['chien_binh_thanh_quai_vat', 'infect', 'human', 'mutant', 1.25], ['quai_vat_doi_chung', 'form', 'mutant', 'frenzy', 0.9], ['chien_binh_thanh_ho_ve', 'hero', 'human', 'guardian', 1.2], ['chien_binh_thanh_luoi_kiem', 'hero', 'human', 'blade', 1.2], ['chien_binh_thanh_loi_kich', 'hero', 'human', 'thunder', 1.2]])
        for (const [i, k] of [0.08, 0.2, 0.35, 0.5, 0.7, 0.9].entries()) save(`Bien_Hinh/goc_nhin_thu_3/${n}_${i + 1}.png`, await page.evaluate(([kind, from, to, secs, k]) => {
          const g = window.__game, v = g.infVisuals, t = g.time; window.__hide(); window.__one(k < 0.15 ? from : to, 'dung', 0.3); v.clearMorphs(); v.morph(g.chars[1], kind, to, t - k * secs); v.update(g.inf, t, g.player, false);
          const b = window.__draw([0, 1.45, -26.4], [0, 1.15, -22.2], 48); v.clearMorphs(); return b;
        }, [kind, from, to, secs, k]));
      // Hòm đạn: ảnh gần, ảnh cả cụm và mô hình
      for (const [n, cam, at, fov] of [['hom_dan_truoc', [0, 0.75, -24.1], [0, 0.38, -22.2], 36], ['hom_dan_cheo', [1.5, 1.25, -23.8], [0, 0.35, -22.2], 36], ['hom_dan_tren_san', [0.5, 1.6, -27], [0, 0.5, -22.2], 55]])
        save(`Hom_Dan/${n}.png`, await page.evaluate(([cam, at, fov]) => { const g = window.__game, r = g.inf.rules; window.__hide(); r.supplies = [{ id: 0, x: 0, y: 0, z: -22.2, until: 1e9 }]; g.infVisuals.update(g.inf, g.time, g.player, false); g.infVisuals.crates[0].rotation.y = Math.PI; const b = window.__draw(cam, at, fov); r.supplies = []; return b; }, [cam, at, fov]));
      save('Hom_Dan/hom_dan.glb', await page.evaluate(async () => {
        const { GLTFExporter } = await import('/node_modules/three/examples/jsm/exporters/GLTFExporter.js'), o = window.__game.infVisuals.crateProto.clone(); o.visible = true; o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.name = 'Hom_Dan';
        const u = new Uint8Array(await new GLTFExporter().parseAsync(o, { binary: true })); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return 'data:x;base64,' + btoa(s);
      }));
      // Trong trận thật, có HUD: biển tên, vết cào, vết chém
      await page.evaluate(() => { const g = window.__game; delete g.requestedFrame; g.paused = false; g.inf.bots.update = () => {}; const r = g.inf.rules; for (const s of r.all()) window.__set(g.chars.find((c) => c.id === s.id), 'human'); r.get(g.player.id).startedZombie = 99; r.timeLeft = 0.05; });
      await page.waitForFunction(() => window.__game.inf.rules.phase === 'active'); await page.waitForTimeout(5600);
      const place = (who, d, form) => page.evaluate(([who, d, form]) => {
        const g = window.__game, p = g.player, m = g.inf; for (const s of m.rules.all()) s.turnUntil = 0;
        const boss = g.chars.find((c) => m.slot(c).boss), hero = g.chars.find((c) => c !== p && m.isHero(c)) ?? g.chars.find((c) => c !== p && m.isHuman(c));
        g.chars.forEach((c) => { if (c !== p) c.pos.set(30, 0, 30); }); if (form && !m.isHero(hero)) { window.__set(hero, form); m.makeHero(hero); }
        p.pos.set(0, 0, -26); p.yaw = Math.PI; p.pitch = 0; const c = who === 'boss' ? boss : hero; c.pos.set(0.5, 0, -26 + d); c.yaw = 0; c.vel.set(0, 0, 0);
      }, [who, d, form]);
      const note = () => page.addStyleTag({ content: '.inf-note{display:none!important}' }); await note();
      for (const [n, who, form] of [['QUAI_TRUM', 'boss', null], ['CHIEN_GIAP', 'hero', 'guardian']]) for (const [k, d] of [['gan', 5], ['xa_xuyen_tuong', 45]]) { await place(who, d, form); await page.waitForTimeout(450); save(`Ten_Tren_Dau/${n}_trong_tran_${k}.png`, await page.screenshot()); }
      const freeze = (sel, t) => page.evaluate(([sel, t]) => { for (const a of document.querySelector(sel).getAnimations({ subtree: true })) { a.pause(); a.currentTime = t; } }, [sel, t]);
      await page.evaluate(() => window.__game.infHud.scratch()); await freeze('.inf-scratch', 200); save('Icon/trong_tran_quai_vat_cao_trung.png', await page.screenshot());
      await page.evaluate(() => { document.querySelector('.inf-scratch').innerHTML = ''; });
      for (const [h, n] of Object.entries(H)) { await page.evaluate((h) => { const g = window.__game; window.__set(g.player, h); g.inf.makeHero(g.player); g.infHud.heroHit(h, true); }, h); await freeze('.inf-cut', 250); await page.waitForTimeout(250); save(`Icon/trong_tran_${n}_chem_ha.png`, await page.screenshot()); }
      await page.close();
    };
    await icons(); await scenes();
  }
} finally { await browser.close(); await server.close(); }
console.log('xong', part);
