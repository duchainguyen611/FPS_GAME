/**
 * Ảnh hiệu ứng trên sân của các ấn Vượt ải, trong trận thật, luật chạy từng bước 1/60 giây:
 *   node scripts/vuot-ai-an-hinh.mjs [ấn,ấn|all] [thư mục ra] [rộng ô]
 * Mỗi ấn hai hàng bốn ô: hàng trên là mắt người dùng ấn, hàng dưới là máy quay ngoài nhìn một đồng đội dùng ấn đó.
 * KHACH=1: hình do máy khách tự vẽ, chỉ từ gói mạng và sự kiện nhận được (đi qua JSON), không đọc trạng thái máy chủ.
 * Q=low|medium|high|ultra. TINH=1: bật Giảm hiệu ứng.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createServer } from 'vite';
import { chromium } from 'playwright';
const [who = 'all', dir = 'production/qa/evidence/vuot-ai-an', cell = '480'] = process.argv.slice(2), guest = !!process.env.KHACH; mkdirSync(dir, { recursive: true });
/** `at`: các mốc chụp, tính từ lúc bấm hoặc từ sự kiện `on`. `gun`: súng cầm; `took`: ấn đang có; `fire`: giữ cò. */
const SHOTS = {
  nade_pouch: { took: ['nade_pouch'], fire: 0.12, on: 'lob', at: [0.2, 0.36, 0.52, 0.75] }, bloom: { took: ['bloom'], fire: 0.12, on: 'lob', at: [0.25, 0.52, 0.7, 1.05] }, powder_keg: { took: ['powder_keg'], fire: 0.12, on: 'lob', at: [0.2, 0.5, 0.64, 0.95] },
  firecracker: { key: 1, at: [0.08, 0.2, 0.36, 0.6] }, gong: { key: 1, at: [0.12, 0.28, 0.45, 0.7] }, forge_drum: { gun: 'forge_drum', took: ['forge_drum'], fire: 2, on: 'wave', at: [0.05, 0.18, 0.34, 0.55] },
  light_bolt: { took: ['light_bolt'], fire: 1, on: 'smite', at: [0.03, 0.08, 0.16, 0.32] }, iron_armour: { key: 1, close: 1, at: [0.1, 0.35, 1.2, 3] }, death_ward: { took: ['death_ward'], cheat: 1, close: 1, at: [0.1, 0.35, 0.8, 2] },
  dragon_scale: { took: ['dragon_scale'], gift: 1, close: 1, at: [0.1, 0.25, 0.4, 0.6] }, herb: { took: ['herb'], gift: 1, close: 1, at: [0.12, 0.3, 0.5, 0.75] }, ginger_tea: { key: 1, hurt: 1, close: 1, at: [0.08, 0.2, 0.35, 0.6] },
  lotus_lamp: { key: 1, at: [0.25, 0.8, 3, 5] }, arrow_rain: { key: 1, at: [0.3, 0.9, 2.5, 4.4] },
  sun_gun: { took: ['light_sun'], fire: 9, late: 0.5, at: [0.3, 0.55, 0.8, 1.6], pistol: 1.1 }, bolt_gun: { took: ['light_bolt'], fire: 9, late: 0.5, at: [0.3, 0.55, 0.8, 1.6], pistol: 1.1 }, moon_gun: { took: ['light_moon'], fire: 9, late: 0.5, at: [0.3, 0.55, 0.8, 1.6], pistol: 1.1 },
  bull_horn: { key: 1, close: 1, at: [0.12, 0.4, 1, 2.5] }, goat_ice: { key: 1, at: [0.12, 0.35, 0.9, 3] }, spring_boots: { key: 1, dash: 1, at: [0.04, 0.12, 0.22, 0.34] }, whirlwind: { key: 1, close: 1, run: 1, at: [0.1, 0.5, 1.5, 3.4] },
  spare_mag: { key: 1, close: 1, empty: 1, at: [0.1, 0.22, 0.36, 0.55] }, field_kit: { key: 1, pal: 40, at: [0.1, 0.3, 0.6, 0.95] }, field_kit_self: { id: 'field_kit', key: 1, hurt: 1, at: [0.1, 0.3, 0.6, 0.95] }, cleanser: { key: 1, pal: 100, at: [0.1, 0.25, 0.45, 0.65] },
  // Ấn tự chạy: `act` gọi đúng hàm của luật ở chỗ ấn đó chạy; `mobs`: chỗ quái đứng (cách boss, lệch bên); `mid`: quái cỡ vừa; `crate`: đứng cách thùng đạn thật chừng này mét
  ward: { act: 'ward', close: 1, at: [0.05, 0.14, 0.26, 0.4] }, ward_back: { id: 'ward', act: 'wardBack', close: 1, at: [0.05, 0.14, 0.26, 0.4] }, pearl_shield: { act: 'pearl', close: 1, at: [0.12, 0.35, 0.6, 0.85] }, sun_crest: { act: 'crest', pal: 60, at: [0.12, 0.3, 0.5, 0.75] },
  boar_arm: { act: 'boar', mobs: [[11.6, -1.2], [11.2, 1.3], [12.6, 2.4], [8, 0]], at: [0.06, 0.16, 0.3, 0.46] }, snake_shed: { act: 'shed', close: 1, at: [0.1, 0.3, 0.5, 0.75] }, tiger_fang: { act: 'kill', run: 1, at: [0.05, 0.14, 0.26, 0.7] }, rat_coin: { act: 'coin', at: [0.1, 0.28, 0.48, 0.7] },
  monkey_hook: { act: 'crate', crate: 5.5, at: [0.08, 0.18, 0.34, 0.48] }, burst_coil: { act: 'kill', fire: 1.4, close: 1, at: [0.05, 0.25, 0.6, 1.2] }, hot_swap: { act: 'swap', late: 0.3, fire: 1.4, close: 1, at: [0.05, 0.25, 0.6, 1.2] }, return_mag: { act: 'half', fire: 3, on: 'gift', close: 1, at: [0.08, 0.18, 0.28, 0.4] },
  med_beacon: { key: 1, at: [0.15, 0.6, 2, 4.6] }, fog_bomb: { key: 1, at: [0.15, 0.6, 2, 3.7] }, cat_bell: { key: 1, at: [0.15, 0.6, 2, 4.6] }, hunter: { key: 1, at: [0.03, 0.09, 0.22, 0.8] }, horse_hoof: { act: 'hoof', run: 1, at: [0.1, 0.5, 1.5, 2.7] },
  iron_fan: { act: 'fan', fire: 0.05, on: 'shards', mobs: [[9.3, 0], [6.4, 0], [6, 1.7], [6.2, -1.7]], at: [0.03, 0.1, 0.2, 0.35] }, hound_coil: { act: 'coil', at: [0.04, 0.1, 0.18, 0.3] }, line_bore: { fire: 0.4, on: 'bore', mobs: [[8.4, 0], [5.6, 0]], close: 0, at: [0.03, 0.08, 0.14, 0.25] }, echo_shot: { act: 'echo', at: [0.04, 0.1, 0.18, 0.3] },
  thunder_pin: { mid: 1, fire: 1, on: 'arc', at: [0.03, 0.1, 0.2, 0.35] }, chain_thunder: { act: 'kill', at: [0.04, 0.1, 0.18, 0.3] }, chain_boss: { id: 'chain_thunder', mobs: [], fire: 0.3, on: 'smite', at: [0.03, 0.08, 0.16, 0.32] },
  dart_wall: { gun: 'forge_crossbow', took: ['forge_crossbow'], fire: 0.05, turn: 1, at: [0.03, 0.1, 0.4, 1.6] },
  forge_flame: { gun: 'forge_flame', took: ['forge_flame'], fire: 0.9, at: [0.12, 0.45, 0.85, 1.6] }, forge_cannon: { gun: 'forge_cannon', took: ['forge_cannon'], fire: 0.05, at: [0.03, 0.1, 0.25, 0.6] },
  forge_ray: { gun: 'forge_ray', took: ['forge_ray'], fire: 0.6, at: [0.02, 0.08, 0.28, 0.54] }, forge_crossbow: { gun: 'forge_crossbow', took: ['forge_crossbow'], fire: 0.05, wide: 1, at: [0.03, 0.07, 0.13, 0.6] },
};
// 25 ấn cộng chỉ số: hình loé đúng lúc ấn có ích. `trek`: chạy thật (m/s); `part`: coi như trúng chỗ này
const AHEAD = [[8, 0]], ALONE = [];
Object.assign(SHOTS, {
  quake_lens: { fire: 0.4, mobs: ALONE, at: [0.05, 0.12, 0.2, 0.5] }, sealbreaker: { fire: 0.4, mobs: ALONE, part: 'weak', at: [0.05, 0.12, 0.2, 0.5] }, guard_round: { fire: 0.4, mid: 1, mobs: AHEAD, part: 'cut', at: [0.05, 0.12, 0.2, 0.5] },
  fog_scope: { fire: 0.4, mid: 1, mobs: AHEAD, from: 23, at: [0.05, 0.12, 0.2, 0.5] }, hunt_mark: { fire: 0.4, mid: 1, mobs: AHEAD, at: [0.05, 0.12, 0.25, 0.5] }, gamble: { fire: 0.4, mid: 1, mobs: AHEAD, at: [0.05, 0.12, 0.2, 0.5] }, miner_guide: { fire: 0.4, mid: 1, mobs: AHEAD, at: [0.05, 0.12, 0.2, 0.5] },
  padding: { act: 'took', close: 1, at: [0.04, 0.12, 0.2, 0.32] }, tether: { act: 'took', pal: 100, at: [0.04, 0.12, 0.2, 0.32] }, east_spirit: { act: 'took', close: 1, at: [0.04, 0.12, 0.2, 0.32] }, anchor: { act: 'tookBoss', close: 1, at: [0.05, 0.15, 0.3, 0.44] },
  drum: { trek: 6, at: [0.62, 0.72, 1.2, 1.3] }, thousand_mile: { trek: 6, at: [0.62, 0.72, 1.2, 1.3] }, iron_horse: { trek: 7, at: [0.54, 0.62, 1.03, 1.1] }, iron_horse_ban: { id: 'iron_horse', fire: 0.5, close: 1, at: [0.03, 0.06, 0.1, 0.36] },
  loader: { act: 'reload', close: 1, at: [0.04, 0.08, 0.14, 0.25] }, belt: { act: 'pickup', pal: 100, at: [0.1, 0.25, 0.4, 0.55] }, winch_glove: { act: 'use', close: 1, at: [0.05, 0.12, 0.33, 0.6] }, rapid_aid: { act: 'revive', pal: 80, at: [0.08, 0.2, 0.35, 0.55] },
  incense: { act: 'back', close: 1, at: [0.2, 0.4, 0.6, 0.85] }, time_seal: { act: 'back', close: 1, at: [0.1, 0.25, 0.4, 0.6] }, twin_seal: { act: 'back', close: 1, at: [0.08, 0.2, 0.35, 0.5] },
  piggy: { act: 'wave', close: 1, at: [0.15, 0.35, 0.55, 0.8] }, dragon_grow: { act: 'wave', close: 1, at: [0.15, 0.35, 0.55, 0.8] }, war_flag: { act: 'wave', at: [0.1, 0.25, 0.45, 0.7] }, sky_hammer: { act: 'expose', mobs: ALONE, wide: 1, at: [0.08, 0.15, 0.26, 0.55] },
});
// Bộ đủ 11 ấn cầm cùng lúc: soi hình chồng nhau có che tâm ngắm không
Object.assign(SHOTS, {
  bo_sung: { took: ['nade_pouch', 'iron_fan', 'hound_coil', 'hunt_mark', 'fog_scope', 'quake_lens', 'bloom', 'burst_coil', 'echo_shot', 'light_bolt', 'powder_keg'], fire: 4, mid: 1, at: [0.3, 0.75, 1.5, 2.6] },
  bo_phao: { gun: 'forge_cannon', took: ['belt', 'loader', 'rat_coin', 'padding', 'piggy', 'hunt_mark', 'return_mag', 'line_bore', 'miner_guide', 'forge_cannon', 'chain_thunder'], act: 'kill', fire: 4, at: [0.1, 0.9, 1.7, 2.6] },
  bo_thu: { took: ['pearl_shield', 'ward', 'padding', 'tether', 'sun_crest', 'anchor', 'boar_arm', 'snake_shed', 'war_flag', 'dragon_scale', 'east_spirit'], act: 'all', pal: 60, fire: 1, at: [0.08, 0.25, 0.5, 0.9] },
  bo_phim: { took: ['iron_armour', 'gong', 'arrow_rain', 'bull_horn', 'twin_seal'], key: 1, all: 1, at: [0.15, 0.4, 0.9, 2] },
});
const names = who === 'all' ? Object.keys(SHOTS) : who.split(',');
const server = await createServer({ server: { port: 0, watch: null, hmr: false }, logLevel: 'error', cacheDir: `node_modules/.vite-vucda-an${process.env.KHO ?? ''}` }); await server.listen();
let b; for (const channel of ['chrome', 'msedge']) try { b = await chromium.launch({ channel, headless: true, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--mute-audio'] }); break; } catch { /* thử tiếp */ }
const p = await b.newPage({ viewport: { width: 960, height: 540 } }); p.setDefaultTimeout(180000); let bad = 0; const t0 = Date.now();
p.on('pageerror', (e) => { bad++; console.log('LỖI', e.stack?.slice(0, 700)); }); p.on('console', (m) => { if (m.type() === 'error') { bad++; console.log('console:', m.text().slice(0, 900)); } });
await p.addInitScript(([q, calm]) => localStorage.setItem('diem-nong-settings', JSON.stringify({ quality: q, voice: 'off', music: 'off', ambient: 'off', volume: 0, difficulty: 'normal', reducedFx: calm ? 'on' : 'off' })), [process.env.Q ?? 'high', !!process.env.TINH]);
await p.goto(server.resolvedUrls.local[0] + 'play/'); await p.waitForFunction(() => !!window.__game); await p.click('#tab-fun'); await p.click('#vucda'); await p.waitForTimeout(1500); await p.click('#dm-start');
await p.waitForFunction(() => window.__game.running && window.__game.vuc); await p.waitForTimeout(1500);
await p.evaluate(async (guest) => {
  const g = window.__game, m = g.vuc, S = 1 / 60, cam = g.camera, me = g.player, { newWeapon } = await import('/src/game/character.ts'), { MOBS } = await import('/src/game/vucDa/config.ts');
  g.frame = () => {}; g.paused = false; g.input.locked = true; g.vucStage.film = null;
  m.jump(1, 'ty_rat', 'boss'); m.boss.skipIntro(); m.boss.set('recover', 1e6); m.boss.update = () => {}; m.bots.update = () => {}; m.mobs.update = () => {}; m.hurt = () => false;
  const [mate, third] = g.chars.filter((c) => c !== me), home = { ...m.boss.home }, mid = m.midYard(), f = { x: mid.x - home.x, z: mid.z - home.z }, l = Math.hypot(f.x, f.z) || 1; f.x /= l; f.z /= l;
  const at = (a, s) => ({ x: home.x + f.x * a - f.z * s, z: home.z + f.z * a + f.x * s }), face = Math.atan2(f.x, f.z), kinds = Object.keys(MOBS).filter((k) => MOBS[k].boss === 'ty_rat' && MOBS[k].size === 'small' && !MOBS[k].fly);
  const state = { c: me, out: false, fire: 0, next: 0, pitch: -0.13 }, wait = [];
  // Máy khách giả: một VucDaMode chỉ nhận gói mạng và sự kiện, cùng bộ hình riêng; bộ hình của máy chủ bị giấu
  let far = null;
  if (guest) {
    const { VucDaMode } = await import('/src/game/vucDa/mode.ts'), { VucDaVisuals } = await import('/src/game/vucDa/visuals.ts');
    const host = g.vucStage.visuals, mode = new VucDaMode(g, m.tier, 1, true), vis = new VucDaVisuals(g.scene, g.boxes, host.fx); far = { mode, vis, host, wire: (o) => JSON.parse(JSON.stringify(o)) };
    const show = m.onFx; m.onFx = (e) => { show(e); vis.event(far.wire(e), mode.time, me); }; const shot = g.presentShot.bind(g);
    g.presentShot = (c, def, end, fx) => { const keep = [g.vuc, g.vucStage.visuals]; g.vuc = mode; g.vucStage.visuals = vis; try { shot(c, def, end, far.wire(fx)); } finally { [g.vuc, g.vucStage.visuals] = keep; } };
  }
  const seen = m.onFx; m.onFx = (e) => { seen(e); for (const w of wait) if (w.k === e.k && w.at < 0) w.at = m.time; };
  const hold = () => { let i = 0; g.vucStage.film = null; m.thaw = 0; for (const c of g.chars) { const pal = state.pal && c === (state.c === me ? mate : third), q = c === state.c ? state.fix ?? at(state.from ? state.from : state.trek ? 16 - state.trek * (m.time - state.since) : 14, state.side ?? 0) : pal ? at(10.8, state.out ? 1.6 : -1.9) : c === me ? at(18, 7) : at(26, (i++ - 2) * 3); c.pos.set(q.x, m.floorAt(q.x, q.z), q.z); c.prevPos.copy(c.pos); c.vel.set(0, 0, 0); if ((state.run || state.trek) && c === state.c) c.vel.set(-Math.sin(c.yaw) * 6, 0, -Math.cos(c.yaw) * 6); c.alive = true; c.yaw = face + (c === state.c ? state.turn : 0); c.pitch = c === state.c ? state.pitch : 0; c.health = Math.max(c.health, 60); c.scope = 0; m.slot(c).state = 'up'; } m.until = m.time + 99; };
  const draw0 = g.postfx.render.bind(g.postfx), vm = g.vmScene ?? g.postfx.vmScene;
  g.postfx.render = (...a) => {
    if (state.out) { const own = g.models.get(me.id); if (own) own.root.visible = false; const e = state.tight ? at(9.5, 4.2) : at(state.wide ? 12 : 16.2, state.wide ? 7.5 : 4.4), k = at(state.tight ? 13.4 : state.wide ? 8.5 : 10.5, 0); cam.position.set(e.x, m.floorAt(e.x, e.z) + 2.3, e.z); cam.lookAt(k.x, m.floorAt(k.x, k.z) + 0.95, k.z); cam.fov = state.tight ? 26 : 52; cam.updateProjectionMatrix(); cam.updateMatrixWorld(); }
    const r = draw0(...a); if (state.out) { cam.fov = g.settings.fov; cam.updateProjectionMatrix(); } return r;
  };
  const one = () => {
    hold(); const c = state.c; if (m.time < state.fire && m.time >= state.next) { c.nextFire = 0; g.fireBullet(c); state.next = m.time + 60 / c.weapon.def.rpm; c.recoil = 0; }
    g.advance(S); if (state.use) m.slot(c).use = { kind: 'machine', id: 0, held: 0.2, need: 2, label: '' }; for (const o of m.mobs.list) { o.hp = o.max; o.state = 'walk'; o.at = m.time; o.until = m.time + 9; } if (m.boss) m.boss.hp = m.boss.max;
  };
  const paint = (dt) => {
    if (far) { far.mode.applyNet(far.wire(m.net())); for (const o of far.host.group.children) o.visible = false; far.host.group.visible = false; far.vis.update(far.mode, far.mode.time, dt, g.chars, me); }
    if (vm) vm.visible = !state.out; if (far) g.vuc = far.mode; try { g.render(1, dt); } finally { g.vuc = m; }   // súng sáng cũng đọc trạng thái của máy khách
  };
  const step = () => { one(); one(); paint(S * 2); };
  // Kích hoạt ấn tự chạy bằng chính hàm của luật
  const G = m.gifts, of = (s, id) => G.of(s, id), fell = (c, s) => { const o = m.mobs.list[0]; G.killed(c, s, o, true); m.mobs.die(o); };
  const ACTS = {
    ward: (c, s) => G.absorb(c, s, 60, at(9, -3)), wardBack: (c, s) => G.absorb(c, s, 60, at(20, 2)), pearl: () => G.sectionStart(), crest: (c) => G.event('revive', c, c === me ? mate : third), boar: (c, s) => G.hurt(c, s, 60),
    shed: (c, s) => { c.health = 60; of(s, 'snake_shed').at = m.time - 99; }, kill: fell, coin: (c, s) => { of(s, 'rat_coin').n = 99; fell(c, s); }, crate: (c) => G.event('pickup', c, undefined, m.ammoSpots()[0]), swap: (c, s) => { of(s, 'hot_swap').re = 1; }, half: (c) => { c.slots.primary.mag = 18; },
    hoof: (c, s) => Object.assign(of(s, 'horse_hoof'), { sum: 9.95, at: m.time }), fan: (c, s) => { of(s, 'iron_fan').n = 1; }, coil: (c, s) => G.arc(c, s, m.mobs.list[0]), echo: (c, s) => { const [a, b] = m.mobs.list; G.spend(c, s, 'echo_shot'); G.zap(a, b, 'echo_shot'); m.direct(c, b, 1); },
    all: (c, s) => { m.fx({ k: 'took', c: c.id, src: m.mobs.list[0].kind, dmg: 12 }); G.sectionStart(); G.hurt(c, s, 60); s.shield = { hp: 0, until: 0 }; G.absorb(c, s, 60, at(9, -3)); G.event('revive', c, c === me ? mate : third); },
    took: (c) => m.fx({ k: 'took', c: c.id, src: m.mobs.list[0].kind, dmg: 12 }), tookBoss: (c) => m.fx({ k: 'took', c: c.id, src: 'ty_rat:A', dmg: 30 }), wave: () => m.fx({ k: 'state', p: 'wave', s: 'ty_rat', f: 6, w: 0 }), expose: (c) => m.fx({ k: 'expose', x: m.boss.x, y: m.boss.y, z: m.boss.z, by: c.id }),
    revive: (c) => m.fx({ k: 'revive', c: (c === me ? mate : third).id, by: c.id }), pickup: (c) => G.event('pickup', c), use: () => {}, reload: (c) => { c.reloadEnd = m.time + 0.1; step(); step(); c.reloadEnd = 0; },
    back: (_, s) => { s.took.push('whirlwind'); s.g.whirlwind = { cd: m.time + 0.06 }; step(); },
  }, home0 = { ...home }, f0 = { ...f }, mids = Object.keys(MOBS).filter((k) => MOBS[k].boss === 'ty_rat' && MOBS[k].size === 'mid' && !MOBS[k].fly);
  // Đo kèm: giờ CPU của phần hình ấn trong mỗi khung, và số chương trình shader sinh thêm trong lúc chụp
  const seals = (far?.vis ?? g.vucStage.visuals).seals, cost = [], frame = seals.frame; seals.frame = function (...a) { const t = performance.now(); frame.apply(this, a); cost.push(performance.now() - t); };
  const shaders = () => g.renderer.info.programs.map((q) => q.name + '|' + q.cacheKey), old = new Set(shaders());
  window.__cost = () => { const q = cost.slice().sort((a, b) => a - b), at = (k) => +(q[Math.floor((q.length - 1) * k)] ?? 0).toFixed(3); return { khung: q.length, giua: at(0.5), p99: at(0.99), max: at(1), shaderMoi: shaders().filter((k) => !old.has(k)).map((k) => k.slice(0, 60)) }; };
  for (const q of [m, far?.mode]) if (q) { const trace = q.trace; q.trace = function (...a) { const r = trace.apply(this, a); return r && state.part ? { ...r, part: state.part } : r; }; }
  window.__an = async (list, W) => {
    const H = Math.round((W * 9) / 16), sheet = document.createElement('canvas'); sheet.width = W * 4; sheet.height = H * 2 * list.length; const x = sheet.getContext('2d'); x.font = '600 18px sans-serif'; const notes = [];
    for (const [r, [name, o]] of list.entries()) for (const out of [false, true]) {
      const id = o.id ?? name;
      const c = out ? mate : me; Object.assign(state, { c, out, fire: 0, next: 0, wide: !!o.wide, tight: !!o.pistol || !!o.close, turn: o.turn ?? 0, side: 0, fix: null, pal: o.pal, run: 0, trek: 0, from: o.from ?? 0, part: o.part ?? null, use: o.act === 'use', pitch: o.from ? -0.035 : id === 'arrow_rain' ? -0.16 : -0.13 }); wait.length = 0;
      for (const s of m.slots.values()) { s.took.length = 0; s.g = {}; s.shield = { hp: 0, until: 0 }; s.guard = 0; } m.fields.length = 0; m.mobs.list.length = 0; m.forge.clear(); m.setPhase('boss', 99);
      for (const q of g.chars) { q.slots.primary = newWeapon(q === c && o.gun ? o.gun : 'ak47'); q.stowed = null; q.current = 'primary'; q.drawEnd = 0; q.reloadEnd = 0; q.health = o.hurt ? 40 : 100; }
      Object.assign(home, home0); Object.assign(f, f0); if (o.crate) { const q = m.ammoSpots()[0], y = m.midYard(), x = y.x - q.x, z = y.z - q.z, L = Math.hypot(x, z) || 1; f.x = x / L; f.z = z / L; home.x = q.x - f.x * (14 - o.crate); home.z = q.z - f.z * (14 - o.crate); state.turn = Math.atan2(f.x, f.z) - face; }
      const near = o.key && ['firecracker', 'gong'].includes(id), spots = o.crate ? [] : o.mobs ? o.mobs : near ? [[11.2, -1.6], [11, 1.4], [9.5, 0.2], [13, 3]] : id === 'death_ward' || id === 'herb' || id === 'dragon_scale' ? [] : [[8.4, 0], [7.6, -1.9], [7.4, 1.8], [5.8, 0.7]];
      spots.forEach(([a, s], i) => { const q = at(a, s), v = m.mobs.add(o.mid ? mids[0] : kinds[i % kinds.length], q.x, q.z); Object.assign(v, { lair: -1, yaw: face + Math.PI, hp: 1e7, max: 1e7, x: q.x, z: q.z, hitAt: 1e9, next: 1e9 }); });
      const s = m.slot(c), took = o.took ?? [id]; for (let i = 0; i < 100; i++) one(); for (let i = 0; i < 5; i++) step();   // vệt cũ tan hết, súng đã rút xong
      s.took.push(...took); s.kits = 1; for (const q of took) m.gifts.taken(s, q); if (id === 'dragon_scale') s.shield = { hp: 60, until: m.time + 9e8, parts: [{ id, hp: 60, until: m.time + 9e8 }] };
      if (far) step();   // máy khách phải biết ấn này trước khi việc xảy ra, như trong trận thật
      const T = m.time; let base = o.on ? -1 : T; if (o.on) wait.push({ k: o.on, at: -1 });
      if (o.act) ACTS[o.act](c, s); if (o.empty) c.slots.primary.mag = 4; if (o.pal) { (c === me ? mate : third).health = o.pal; } if (o.run) state.run = 1; if (o.trek) Object.assign(state, { trek: o.trek, since: T });
      if (o.key && !m.gifts.use(c, 0)) notes.push(`${id}: không dùng được kỹ năng`); if (o.all) for (const k of [1, 2, 3]) if (!m.gifts.use(c, k)) notes.push(`${id}: ô ${k + 1} không dùng được`); if (o.dash) state.fix = { x: c.pos.x, z: c.pos.z }; if (o.cheat && !m.gifts.cheat(c, s)) notes.push(`${id}: bùa không chạy`);
      if (o.gift) m.fx({ k: 'gift', c: c.id, id, x: c.pos.x, y: c.pos.y, z: c.pos.z }); if (o.side) state.side = o.side; if (o.fire) { state.next = T + (o.late ?? 0); state.fire = T + o.fire + (o.late ?? 0); }
      let col = 0;
      for (let i = 0; i < 420 && col < 4; i++) {
        step(); if (base < 0) { base = wait[0].at; if (base < 0) continue; } if (o.pistol && m.time - T > o.pistol && c.current === 'primary') { state.fire = 0; c.current = 'secondary'; c.drawEnd = 0; }
        if (m.time - base >= o.at[col] - 1e-3) { const y = (r * 2 + +out) * H; x.drawImage(g.renderer.domElement, col * W, y, W, H); x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(col * W, y, 250, 22); x.fillStyle = '#fff'; x.fillText(`${name} ${out ? 'ngoài' : 'mắt'} +${(m.time - base).toFixed(2)}`, col * W + 6, y + 16); col++; }
      }
      if (col < 4) notes.push(`${id} ${out ? 'ngoài' : 'mắt'}: chỉ chụp được ${col} ô`);
    }
    return { url: sheet.toDataURL('image/jpeg', 0.87), notes };
  };
}, guest);
for (let i = 0; i < names.length; i += 3) {
  const part = names.slice(i, i + 3), out = await p.evaluate(([l, w]) => window.__an(l, w), [part.map((n) => [n, SHOTS[n]]), +cell]);
  const file = `${dir}/hinh_${guest ? 'khach_' : ''}${part.join('-')}.jpg`; writeFileSync(file, Buffer.from(out.url.split(',')[1], 'base64')); console.log(file, out.notes.join(' | '));
}
console.log('phần ấn mỗi khung (ms), shader sinh thêm:', JSON.stringify(await p.evaluate(() => window.__cost())));
console.log(bad ? `HỎNG ${bad}` : 'KHÔNG LỖI', `${Math.round((Date.now() - t0) / 1000)} giây`); await b.close(); await server.close();
