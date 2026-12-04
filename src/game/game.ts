import * as THREE from 'three';
import { Bot } from '../ai/bot';
import { TeamBrain } from '../ai/teamBrain';
import { solveThrow } from '../ai/utility';
import type { BombView, BotWorld, Difficulty, SiteId, SoundEvent } from '../ai/types';
import { Audio3D } from '../audio/audio';
import { Input } from '../core/input';
import { clamp, DEG, dirFromAngles, shuffle } from '../core/math';
import { BuyMenu } from '../ui/buyMenu';
import { Hud } from '../ui/hud';
import { lineOfSight, rayAABB, raycastWorld, traceBullet, traceMulAt, type AABB } from '../world/collision';
import { buildMapData, inRect, zoneAt, type MapData } from '../world/mapData';
import { buildMapMeshes } from '../world/mapBuilder';
import { NavGrid } from '../world/nav';
import { Character, newWeapon, TEAM_NAME, type Side, type Team } from './character';
import { CharacterModel } from './characterModel';
import { computeDamage, type HitGroup } from './damage';
import { addMoney, checkBuy, ECON, isWeaponBuy, roundIncome, type Buyer, type BuyId } from './economy';
import { Effects } from './effects';
import { GRENADE_RULES, Grenades } from './grenades';
import { GroundItems, type GroundItem } from './items';
import { Match, RULES } from './match';
import { bombParts, merged } from './meshes';
import { ViewModel } from './viewmodel';
import { patternAt, WEAPONS, type GrenadeId, type Slot, type WeaponDef } from './weapons';

export interface Settings {
  side: Side | 'random';
  difficulty: Difficulty;
  sensitivity: number;
  volume: number;
  quality: 'low' | 'medium' | 'high';
  fov: number;
  chColor: 'green' | 'white' | 'yellow' | 'cyan' | 'red';
  chSize: 'small' | 'normal' | 'large';
  hitFx: 'on' | 'off';
  showFps: 'on' | 'off';
  voice: 'on' | 'off';
  ambient: 'on' | 'off';
}

export const DEFAULT_SETTINGS: Settings = {
  side: 'random', difficulty: 'normal', sensitivity: 1.8, volume: 0.7, quality: 'medium',
  fov: 74, chColor: 'green', chSize: 'normal', hitFx: 'on', showFps: 'off', voice: 'on', ambient: 'on',
};
const CH_COLOR: Record<Settings['chColor'], string> = { green: '#4dff7a', white: '#ffffff', yellow: '#ffe14d', cyan: '#4de1ff', red: '#ff4d4d' };
const CH_SIZE: Record<Settings['chSize'], [number, number]> = { small: [5, 2], normal: [8, 2], large: [12, 3] };

const STEP = 1 / 60;
const NAMES: Record<Team, string[]> = { blue: ['Tuấn', 'Linh', 'Hải', 'Minh'], orange: ['Phong', 'Quân', 'Sơn', 'Vy', 'Khoa'] };
const TEAM_HIT: Record<Team, number> = { blue: 0x3f7dff, orange: 0xff7a1f };
const BOMB_DAMAGE = 500;
const BOMB_SIGMA = 13;

const _dir = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _w = new THREE.Vector3();

export class Game implements BotWorld {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  private vmScene = new THREE.Scene();
  private vmCamera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;

  map: MapData;
  boxes: AABB[];
  nav: NavGrid;
  input: Input;
  audio = new Audio3D();
  hud: Hud;
  buyMenu: BuyMenu;
  effects: Effects;
  viewmodel: ViewModel;
  ground: GroundItems;
  grenades: Grenades;

  chars: Character[] = [];
  player!: Character;
  bots: Bot[] = [];
  brains: Record<Team, TeamBrain>;
  models = new Map<number, CharacterModel>();
  match!: Match;
  sounds: SoundEvent[] = [];
  time = 0;
  phase: 'freeze' | 'live' | 'end' = 'freeze';
  roundElapsed = 0;
  bomb: BombView = { state: 'none', carrier: null, pos: new THREE.Vector3(), site: null, defuser: null };
  private bombItem: GroundItem | null = null;
  private bombMesh: THREE.Mesh;
  private bombLed: THREE.Mesh;
  private nextBeep = 0;
  private ledOff = 0;

  running = false;
  paused = false;
  settings: Settings;
  private acc = 0;
  private lastFrame = 0;
  private specIdx = 0;
  private spotted = new Map<number, number>();
  private frameMouse = { x: 0, y: 0 };
  private shake = 0;
  private shadowFrame = 0;
  private sky: THREE.Object3D | null = null;
  private roundLog: { winner: Team; reason: string }[] = [];
  private fpsEl = document.getElementById('fps')!;
  private fpsFrames = 0;
  private fpsWorst = 0;
  private fpsLast = 0;
  private fireAcc = new Map<number, number>();
  private resetEconomy = false;
  private buysThisRound: BuyId[] = [];
  private lastBuys: BuyId[] = [];
  private pickupLock = false;
  onMatchEnd: () => void = () => {};
  onPauseChange: (p: boolean) => void = () => {};

  constructor(container: HTMLElement, settings: Settings) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Bóng đổ vẽ lại theo nhịp riêng (mức Trung bình: 30 lần/giây) — đỡ tải cho card đồ họa
    this.renderer.shadowMap.autoUpdate = false;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, 0.05, 400);
    this.camera.rotation.order = 'YXZ';
    this.vmCamera = new THREE.PerspectiveCamera(62, 1, 0.01, 10);
    this.vmScene.add(this.vmCamera);
    this.scene.add(this.camera);

    // Ánh nắng chiều vàng ấm
    this.scene.background = new THREE.Color(0xf3d6a6);
    this.scene.fog = new THREE.Fog(0xf0d3a8, 70, 220);
    this.scene.add(new THREE.HemisphereLight(0xfff0d6, 0x6b5a44, 1.3));
    this.sun = new THREE.DirectionalLight(0xffd9a0, 2.4);
    this.sun.position.set(-50, 70, 35);
    this.sun.shadow.camera.left = -75; this.sun.shadow.camera.right = 75;
    this.sun.shadow.camera.top = 75; this.sun.shadow.camera.bottom = -75;
    this.sun.shadow.camera.far = 200;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.normalBias = 0.04; // chống sọc bóng nhấp nháy trên tường nhà
    this.scene.add(this.sun);
    this.vmScene.add(new THREE.HemisphereLight(0xfff0d6, 0x6b5a44, 1.6));
    const vmSun = new THREE.DirectionalLight(0xffd9a0, 1.6);
    vmSun.position.set(-1, 2, 1);
    this.vmScene.add(vmSun);

    this.map = buildMapData();
    this.boxes = this.map.boxes;
    this.nav = new NavGrid(this.boxes);
    buildMapMeshes(this.map, this.scene);
    this.sky = this.scene.getObjectByName('sky') ?? null;

    this.input = new Input(this.renderer.domElement);
    this.input.onLockChange = (locked) => {
      if (!this.running) return;
      if (!locked && !this.paused && this.match.phase !== 'over') this.setPaused(true);
      else if (locked && this.paused) this.setPaused(false);
    };
    this.hud = new Hud(this.map);
    this.buyMenu = new BuyMenu();
    this.buyMenu.onBuy = (id) => { if (this.canPlayerBuy()) this.buy(this.player, id, true); };
    this.buyMenu.onRebuy = () => this.rebuy();
    this.effects = new Effects(this.scene);
    this.viewmodel = new ViewModel(this.vmCamera, 0x1f5fe0);
    this.ground = new GroundItems(this.scene);
    this.grenades = new Grenades(this.scene, {
      detonate: (type, pos, owner, fizzled) => this.onDetonate(type, pos, owner, fizzled),
      bounce: (pos) => { if (pos.distanceTo(this.camera.position) < 30) this.audio.bounce(pos); },
      smokePop: (pos) => this.audio.smoke(pos),
      fireSound: (pos) => { if (pos.distanceTo(this.camera.position) < 35) this.audio.fire(pos); },
    });
    this.brains = { blue: new TeamBrain('blue', this.map), orange: new TeamBrain('orange', this.map) };

    this.bombMesh = merged(bombParts());
    this.bombLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2020 }));
    this.bombLed.position.set(0.1, 0.17, -0.04);
    this.bombMesh.add(this.bombLed);
    this.bombMesh.visible = false;
    this.scene.add(this.bombMesh);

    this.menuCamera();
    this.applySettings();
    this.prewarm();
    window.addEventListener('resize', () => this.resize());
    this.resize();
    (window as any).game = this;
    (window as any).RULES = RULES;
    requestAnimationFrame((t) => this.frame(t));
  }

  /**
   * Biên dịch sẵn shader của mọi thứ sẽ xuất hiện giữa trận (súng trên tay, khói, lửa,
   * đồ dưới đất, vết đạn) để không bị khựng lần đầu chúng hiện ra (Windows biên dịch shader rất chậm).
   */
  private prewarm() {
    // Chạy thử trước các phép tính nặng của AI (tìm đường, tính đường ném) để trình duyệt tối ưu sẵn
    for (const site of ['A', 'B'] as SiteId[]) {
      const st = this.map.routes[site][0].at(-1)!;
      for (const u of this.map.utility[site]) solveThrow(this.boxes, { x: st.x, y: 1.65, z: st.z }, { x: u.at.x, y: u.y, z: u.at.z }, u.type);
      const a = this.map.spawns.attack[0], d = this.map.siteCenters[site];
      this.nav.findPath(a.x, a.z, d.x, d.z);
    }
    const dummy = new Character('', 'blue', false);
    this.grenades.prewarm(dummy);
    const it = this.ground.drop(newWeapon('daiBang'), new THREE.Vector3(0, -200, 0), new THREE.Vector3(), 0, 0);
    this.bombMesh.visible = true;
    this.viewmodel.prebuild(Object.keys(WEAPONS) as (keyof typeof WEAPONS)[]);
    _n.set(0, 1, 0);
    this.effects.impact(_v.set(0, -200, 0), _n, 'wall', true);
    this.effects.tracer(_v, _w.set(0, -199, 0));
    this.effects.muzzleFlash(_v, this.camera);
    this.renderer.compile(this.scene, this.camera);
    this.renderer.compile(this.vmScene, this.vmCamera);
    this.viewmodel.hideAll();
    this.grenades.clear();
    this.ground.remove(it);
    this.bombMesh.visible = false;
    this.effects.clearDecals();
  }

  get items() { return this.ground.list; }
  get timeLeft() { return this.match.timeLeft; }
  get bombTimeLeft() { return this.match.bombTimeLeft; }

  /** Góc nhìn toàn cảnh cho màn hình chính. */
  private menuCamera() {
    this.camera.position.set(-6, 22, 46);
    this.camera.rotation.set(-0.38, -0.12, 0);
    this.camera.fov = this.settings.fov;
    this.camera.updateProjectionMatrix();
    this.camera.updateMatrixWorld();
  }

  applySettings() {
    const st = this.settings;
    // Tâm ngắm
    for (const id of ['crosshair', 'ch-preview']) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.style.setProperty('--ch-color', CH_COLOR[st.chColor] ?? CH_COLOR.green);
      const [len, w] = CH_SIZE[st.chSize] ?? CH_SIZE.normal;
      el.style.setProperty('--ch-len', `${len}px`);
      el.style.setProperty('--ch-w', `${w}px`);
    }
    if (!this.running) { this.camera.fov = st.fov; this.camera.updateProjectionMatrix(); }
    this.fpsEl.classList.toggle('hidden', st.showFps !== 'on');
    this.audio.voiceOn = st.voice === 'on';
    if (st.ambient === 'on' && this.running) this.audio.startAmbient();
    if (st.ambient !== 'on') this.audio.stopAmbient();
    const q = this.settings.quality;
    this.renderer.setPixelRatio(q === 'low' ? 0.75 : q === 'medium' ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = q !== 'low';
    this.sun.castShadow = q !== 'low';
    const size = q === 'high' ? 4096 : 2048;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      (this.sun.shadow as any).map = null;
    }
    this.audio.setVolume(this.settings.volume);
    this.resize();
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.camera.aspect = this.vmCamera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.vmCamera.updateProjectionMatrix();
  }

  // ───────────────────────── Trận đấu ─────────────────────────

  startMatch() {
    this.roundLog = [];
    if (this.settings.ambient === 'on') this.audio.startAmbient();
    for (const m of this.models.values()) this.scene.remove(m.root);
    this.models.clear();
    this.chars = [];
    this.bots = [];
    this.time = 0;
    this.sounds = [];
    this.lastBuys = [];
    let side = this.settings.side;
    if (side === 'random') side = Math.random() < 0.5 ? 'attack' : 'defend';
    this.match = new Match(side);
    this.brains = { blue: new TeamBrain('blue', this.map), orange: new TeamBrain('orange', this.map) };
    for (const t of ['blue', 'orange'] as Team[]) {
      this.brains[t].onSay = (c, text) => { if (c.team === this.player.team && !c.isPlayer && c.alive) this.hud.radio(c.name, text); };
    }

    this.player = new Character('Bạn', 'blue', true);
    this.chars.push(this.player);
    for (const team of ['blue', 'orange'] as Team[]) {
      for (const name of NAMES[team]) {
        const c = new Character(name, team, false);
        this.chars.push(c);
        this.bots.push(new Bot(c, this.settings.difficulty, this.brains[team]));
      }
    }
    for (const c of this.chars) {
      c.money = ECON.start;
      c.alive = false; // vòng đầu: ai cũng nhận đồ mặc định
      const m = new CharacterModel(c.team);
      this.models.set(c.id, m);
      this.scene.add(m.root);
    }
    this.hud.buildPortraits(this.chars);
    this.hud.clearFeed();
    this.hud.show(true);
    this.running = true;
    this.paused = false;
    this.audio.ensure();
    this.startRound();
  }

  private startRound() {
    const m = this.match;
    this.phase = 'freeze';
    this.roundElapsed = 0;
    this.sounds = [];
    this.spotted.clear();
    this.fireAcc.clear();
    this.effects.clearDecals();
    this.ground.clear();
    this.grenades.clear();
    this.buyMenu.show(false);
    this.bomb = { state: 'none', carrier: null, pos: new THREE.Vector3(), site: null, defuser: null };
    this.bombItem = null;
    this.bombMesh.visible = false;
    if (this.buysThisRound.length) this.lastBuys = this.buysThisRound;
    this.buysThisRound = [];
    const reset = this.resetEconomy;
    this.resetEconomy = false;

    for (const team of ['blue', 'orange'] as Team[]) {
      const side = m.sideOf[team];
      const spawns = shuffle([...(side === 'attack' ? this.map.spawns.attack : this.map.spawns.defend)]);
      const members = this.chars.filter((c) => c.team === team);
      members.forEach((c, i) => {
        const sp = spawns[i % spawns.length];
        const keep = c.alive && !reset;
        if (reset) c.money = ECON.start;
        c.prepareRound(side, keep);
        c.pos.set(sp.x + (Math.random() - 0.5), 0, sp.z + (Math.random() - 0.5));
        c.prevPos.copy(c.pos);
        c.yaw = side === 'attack' ? 0 : Math.PI;
        c.pitch = 0;
      });
      // Quả bom: giao ngẫu nhiên cho một người phe Tấn công
      if (side === 'attack') {
        const carrier = members[Math.floor(Math.random() * members.length)];
        carrier.slots.bomb = newWeapon('bom');
        this.bomb.state = 'carried';
        this.bomb.carrier = carrier;
      }
      const teamBots = this.bots.filter((b) => b.c.team === team);
      teamBots.forEach((b) => b.newRound());
      this.brains[team].newRound(side, teamBots, this.player.team === team ? this.player : null);
      // Bot mua đồ theo tiền của cả đội
      this.brains[team].buyRound(teamBots, m, (c, id) => this.buy(c, id, false));
    }
    this.specIdx = 0;
    const mySide = m.sideOf[this.player.team];
    const goal = mySide === 'attack' ? 'Tấn công — đặt bom ở khu A hoặc B' : 'Phòng thủ — giữ hai khu bom, gỡ bom nếu bị đặt';
    const carrierNote = this.player.hasBomb ? '<br>Bạn đang mang bom: vào khu A/B, giữ E để đặt · G để đưa bom cho đồng đội' : '';
    this.hud.message(`Vòng ${m.round}${m.pistolRound ? ' · Vòng súng lục' : ''}<small>${goal} · Bấm B để mua đồ${carrierNote}</small>`, carrierNote ? 5 : 3.5);
  }

  private onMatchEvents(ev: string[]) {
    const m = this.match;
    for (const e of ev) {
      if (e === 'live') {
        this.phase = 'live';
        this.audio.beep(880, 0.25, 0.15);
      } else if (e === 'roundEnd') {
        this.phase = 'end';
        const r = m.lastRound!;
        if (r.reason === 'bomb') this.explodeBomb();
        this.cancelAllActions();
        const mine = r.winner === this.player.team;
        const reason = { time: 'Hết giờ', elimination: 'Hạ hết đối thủ', bomb: 'Bom đã nổ', defuse: 'Bom đã được gỡ' }[r.reason];
        this.hud.message(`<span style="color:${r.winner === 'blue' ? '#6c9dff' : '#ff9a4d'}">${TEAM_NAME[r.winner]} thắng vòng</span><small>${reason} · ${m.score.blue} – ${m.score.orange}</small>`, 4.5);
        this.audio.announce(r.reason === 'defuse' ? `Bom đã gỡ. ${TEAM_NAME[r.winner]} thắng` : `${TEAM_NAME[r.winner]} thắng`);
        this.audio.beep(mine ? 660 : 330, 0.3, 0.2);
        // MVP của vòng: người đội thắng hạ nhiều nhất (bằng nhau thì xét sát thương)
        const mvp = this.chars.filter((c) => c.team === r.winner).sort((a, b) => b.roundKills - a.roundKills || b.damageDealt - a.damageDealt)[0];
        if (mvp && mvp.roundKills > 0) { mvp.mvps++; this.hud.mvp(mvp.name, mvp.roundKills, mvp.team); }
        this.roundLog.push({ winner: r.winner, reason: r.reason });
        // Tiền cuối vòng
        for (const t of ['blue', 'orange'] as Team[]) {
          const won = r.winner === t;
          const income = roundIncome(won, r.reason, m.lossStreak[t], m.sideOf[t], r.bombPlanted);
          for (const c of this.chars) if (c.team === t) c.money = addMoney(c.money, income);
          if (t === this.player.team) this.hud.moneyGain(income);
          this.brains[t].roundResult(won);
        }
      } else if (e === 'sidesSwitched') {
        this.resetEconomy = true;
        this.hud.message('Đổi phe!<small>Hết hiệp một · tiền và súng về lại từ đầu</small>', 3);
        setTimeout(() => this.audio.announce('Đổi phe'), 1800);
      } else if (e === 'nextRound') {
        this.startRound();
      } else if (e === 'matchOver') {
        this.endMatch();
      }
    }
  }

  private endMatch() {
    this.running = false;
    this.hud.show(false);
    this.buyMenu.show(false);
    document.exitPointerLock();
    const m = this.match;
    const won = m.matchWinner === this.player.team;
    document.getElementById('end-title')!.textContent = won ? 'CHIẾN THẮNG' : 'THẤT BẠI';
    document.getElementById('end-score')!.innerHTML = `<span style="color:#6c9dff">${m.score.blue}</span> – <span style="color:#ff9a4d">${m.score.orange}</span>`;
    document.getElementById('end-table')!.innerHTML = this.hud.statsTable(this.chars, m, this.roundLog.length);
    document.getElementById('end-rounds')!.innerHTML = this.hud.roundHistory(this.roundLog);
    this.audio.announce(won ? 'Chiến thắng' : 'Thất bại');
    this.audio.stopAmbient();
    this.onMatchEnd();
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.onPauseChange(p);
  }

  quit() {
    this.audio.stopAmbient();
    this.running = false;
    this.paused = false;
    this.hud.show(false);
    this.buyMenu.show(false);
    this.ground.clear();
    this.grenades.clear();
    this.bombMesh.visible = false;
    for (const m of this.models.values()) this.scene.remove(m.root);
    this.models.clear();
    this.chars = [];
    this.menuCamera();
  }

  // ───────────────────────── Vòng lặp ─────────────────────────

  private frame(now: number) {
    requestAnimationFrame((t) => this.frame(t));
    const rawDt = (now - this.lastFrame) / 1000 || 0;
    const dt = Math.min(0.1, rawDt);
    this.lastFrame = now;
    // Bộ đếm FPS (F3): khung hình/giây và khung chậm nhất trong 1 giây qua
    this.fpsFrames++;
    this.fpsWorst = Math.max(this.fpsWorst, rawDt * 1000);
    if (now - this.fpsLast >= 1000) {
      if (!this.fpsEl.classList.contains('hidden')) {
        const calls = this.renderer.info.render.calls;
        this.fpsEl.textContent = `${Math.round(this.fpsFrames * 1000 / (now - this.fpsLast))} FPS
chậm nhất ${this.fpsWorst.toFixed(0)} ms
${calls} lệnh vẽ`;
      }
      this.fpsFrames = 0; this.fpsWorst = 0; this.fpsLast = now;
    }
    let alpha = 1;
    if (this.running && !this.paused) {
      this.mouseLook();
      this.acc += dt;
      let steps = 0;
      while (this.acc >= STEP && steps < 6) {
        this.tick(STEP);
        this.acc -= STEP;
        steps++;
        if (!this.running) break;
      }
      if (steps === 6) this.acc = 0;
      alpha = this.acc / STEP;
    }
    this.render(alpha, this.paused ? 0 : dt);
  }

  private mouseLook() {
    const d = this.input.consumeMouse();
    this.frameMouse = d;
    if (this.buyMenu.open) { this.buyMenu.moveCursor(d.x, d.y, this.input.locked); this.frameMouse = { x: 0, y: 0 }; return; }
    if (!this.player.alive) return;
    // Độ nhạy khi ngắm ống: giữ cảm giác như nhau theo góc nhìn
    const zoom = Math.tan((this.camera.fov * DEG) / 2) / Math.tan((this.settings.fov * DEG) / 2);
    const k = 0.022 * this.settings.sensitivity * DEG * zoom;
    this.player.yaw -= d.x * k;
    this.player.pitch = clamp(this.player.pitch - d.y * k, -89 * DEG, 89 * DEG);
  }

  private tick(dt: number) {
    this.time += dt;
    const t = this.time;
    for (const c of this.chars) c.prevPos.copy(c.pos);

    this.playerControl(dt);
    for (const b of this.bots) b.update(this, dt);
    this.separate();
    this.updateActions();
    this.updateBurst();

    for (const c of this.chars) {
      if (!c.alive) continue;
      const firing = c.isPlayer ? this.input.mouseLeft && !this.buyMenu.open : t - c.lastShotTime < 0.2;
      c.tickWeapon(t, dt, firing);
      // Tiếng bước chân
      if (c.onGround && c.hSpeed() > 3 && !c.walking && c.crouchAmt < 0.5) {
        c.footTimer += dt;
        if (c.footTimer > 0.36) {
          c.footTimer = 0;
          this.sounds.push({ pos: c.pos.clone(), radius: 22, team: c.team, sourceId: c.id, time: t, kind: 'step' });
          if (c.isPlayer) this.audio.footstep(null, 0.35);
          else if (c.pos.distanceTo(this.camera.position) < 30) this.audio.footstep(c.pos, c.team === this.player.team ? 0.5 : 1);
        }
      } else c.footTimer = 0.25;
    }

    this.ground.update(dt, this.boxes);
    this.autoPickup();
    if (this.bomb.state === 'dropped' && this.bombItem) this.bomb.pos.copy(this.bombItem.pos);
    else if (this.bomb.state === 'carried' && this.bomb.carrier) this.bomb.pos.copy(this.bomb.carrier.pos);
    this.grenades.update(dt, t, this.boxes);
    this.fireDamage(dt);

    const alive = { blue: 0, orange: 0 };
    for (const c of this.chars) if (c.alive) alive[c.team]++;
    const ev = this.match.tick(dt, alive);
    this.roundElapsed = this.match.roundElapsed;
    if (ev.length) this.onMatchEvents(ev);
    if (!this.running) return;
    for (const team of ['blue', 'orange'] as Team[]) {
      const teamBots = this.bots.filter((b) => b.c.team === team);
      this.brains[team].update(this, teamBots, this.player.team === team ? this.player : null);
    }
    // Địch bị đồng đội nhìn thấy → hiện trên radar
    for (const [id, m] of this.brains[this.player.team].memory) if (t - m.time < 0.3) this.spotted.set(id, t);
    this.sounds = this.sounds.filter((s) => t - s.time < 0.6);
    this.input.endTick();
  }

  private playerControl(dt: number) {
    const p = this.player;
    const inp = this.input;
    const t = this.time;
    if (!p.alive) {
      if (this.buyMenu.open) this.buyMenu.show(false);
      if (inp.wasClicked()) this.specIdx++;
      return;
    }
    // Menu mua đồ
    if (inp.wasPressed('KeyB')) {
      if (this.buyMenu.open) this.buyMenu.show(false);
      else if (this.canPlayerBuy()) this.buyMenu.show(true);
      else this.hud.message('<small>Chỉ mua được ở khu xuất phát, trong thời gian mua đồ</small>', 1.5);
    }
    if (this.buyMenu.open && !this.canPlayerBuy()) this.buyMenu.show(false);
    const menu = this.buyMenu.open;

    const canMove = this.match.phase !== 'freeze';
    let f = 0, s = 0;
    if (canMove) {
      if (inp.isDown('KeyW')) f += 1;
      if (inp.isDown('KeyS')) f -= 1;
      if (inp.isDown('KeyD')) s += 1;
      if (inp.isDown('KeyA')) s -= 1;
    }
    const sy = Math.sin(p.yaw), cy = Math.cos(p.yaw);
    const wx = -sy * f + cy * s;
    const wz = -cy * f - sy * s;
    p.walking = inp.isDown('ShiftLeft') || inp.isDown('ShiftRight');
    p.wantCrouch = inp.isDown('ControlLeft') || inp.isDown('ControlRight') || inp.isDown('KeyC');
    p.move(wx, wz, canMove && inp.isDown('Space'), dt, this.boxes);

    if (menu) {
      if (inp.wasClicked() && inp.locked) this.buyMenu.clickVirtual();
      if (inp.wasPressed('KeyR')) this.rebuy();
      return;
    }

    // Vũ khí
    if (inp.wasPressed('Digit1')) this.switchWeapon(p, 'primary');
    if (inp.wasPressed('Digit2')) this.switchWeapon(p, 'secondary');
    if (inp.wasPressed('Digit3')) this.switchWeapon(p, 'knife');
    if (inp.wasPressed('Digit4')) { if (p.current === 'grenade') p.cycleGrenade(); else this.switchWeapon(p, 'grenade'); }
    if (inp.wasPressed('Digit5')) this.switchWeapon(p, 'bomb');
    if (inp.wasPressed('KeyQ')) this.switchWeapon(p, p.slots[p.lastSlot] ? p.lastSlot : p.bestSlot());
    if (inp.wasPressed('KeyR')) this.startReload(p);
    if (inp.wasPressed('KeyG')) this.dropCurrent(p);

    // E: gỡ bom > đặt bom > nhặt súng
    if (!inp.isDown('KeyE')) this.pickupLock = false;
    if (inp.isDown('KeyE') && !p.action && !this.pickupLock) {
      if (inp.wasPressed('KeyE')) {
        const it = this.pickupCandidate(p);
        if (it) { this.takeItem(p, it, true); this.pickupLock = true; }
      }
      if (!this.pickupLock) {
        if (p.side === 'defend' && this.canDefuse(p)) this.startAction(p, 'defuse');
        else if (p.hasBomb && this.canPlant(p)) this.startAction(p, 'plant');
      }
    }

    const def = p.weapon.def;
    // Chuột phải: ống ngắm / bắn loạt
    if (inp.wasRightClicked()) {
      if (def.scope && t >= p.drawEnd && !p.isReloading(t)) {
        p.scope = (p.scope + 1) % (def.scope.fov.length + 1);
        p.rescopeLevel = 0;
        this.audio.click(null, 2600);
      } else if (def.burst) {
        p.burstMode = !p.burstMode;
        this.hud.message(`<small>${p.burstMode ? 'Chế độ bắn loạt 3 viên' : 'Chế độ bắn từng viên'}</small>`, 1.2);
      }
    }

    if (def.kind === 'grenade') {
      // Rút chốt khi bấm, ném khi thả: trái = ném xa, phải = ném gần, cả hai = vừa
      if (!p.pinPulled && (inp.mouseLeft || inp.mouseRight) && p.canFire(t)) p.pinPulled = true;
      if (p.pinPulled) {
        if (inp.mouseLeft && inp.mouseRight) p.throwStrength = 0.6;
        else if (inp.mouseLeft) p.throwStrength = 1;
        else if (inp.mouseRight) p.throwStrength = 0.35;
        else this.throwGrenade(p);
      }
    } else if (def.kind === 'bomb') {
      if (inp.mouseLeft && !p.action && this.canPlant(p)) this.startAction(p, 'plant');
    } else if (def.automatic ? inp.mouseLeft : inp.wasClicked()) {
      if (p.weapon.mag === 0 && def.kind !== 'knife') {
        if (inp.wasClicked()) { this.audio.beep(1400, 0.03, 0.08); this.startReload(p); }
      } else this.tryFire(p, true);
    }
    if (!inp.mouseLeft) p.semiReady = true;
  }

  /** Đẩy các nhân vật tách nhau (không đứng chồng lên nhau). */
  private separate() {
    const list = this.chars.filter((c) => c.alive);
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8 && Math.abs(a.pos.y - b.pos.y) < 1.5) {
        const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
        const push = (0.8 - d) * 8;
        if (!a.action) { a.vel.x -= nx * push; a.vel.z -= nz * push; }
        if (!b.action) { b.vel.x += nx * push; b.vel.z += nz * push; }
      }
    }
  }

  // ───────────────────────── Mua đồ ─────────────────────────

  private buyerOf(c: Character): Buyer {
    return {
      money: c.money, side: c.side, armor: c.armor, helmet: c.helmet, kit: c.kit, grenades: c.grenades,
      primaryId: c.slots.primary?.def.id ?? null, secondaryId: c.slots.secondary?.def.id ?? null,
    };
  }

  inBuyZone(c: Character) { return inRect(this.map.buyZones[c.side], c.pos.x, c.pos.z); }
  canPlayerBuy() { return this.running && this.player.alive && this.match.canBuy && this.inBuyZone(this.player); }

  /** Mua 1 món. Súng cũ cùng ô bị vứt xuống đất (đồng đội nhặt được). */
  buy(c: Character, id: BuyId, isPlayer: boolean): boolean {
    const chk = checkBuy(id, this.buyerOf(c));
    if (!chk.ok) {
      if (isPlayer) { this.audio.beep(220, 0.08, 0.1); this.hud.message(`<small>${chk.reason}</small>`, 1.2); }
      return false;
    }
    c.money -= chk.cost;
    if (id === 'vest') c.armor = 100;
    else if (id === 'vestHelmet') { c.armor = 100; c.helmet = true; }
    else if (id === 'kit') c.kit = true;
    else if (isWeaponBuy(id)) {
      const def = WEAPONS[id];
      if (def.kind === 'grenade') {
        c.grenades.push(id as GrenadeId);
        c.refreshGrenadeSlot();
      } else {
        const slot = def.slot as 'primary' | 'secondary';
        const old = c.slots[slot];
        if (old) {
          c.eye(_eye);
          this.ground.drop(old, _eye.setY(c.pos.y + 1), _v.set(Math.sin(c.yaw) * -1.5, 1, Math.cos(c.yaw) * -1.5), c.id, this.time);
        }
        c.slots[slot] = newWeapon(id);
        c.current = slot;
        c.lastSlot = slot === 'primary' ? (c.slots.secondary ? 'secondary' : 'knife') : (c.slots.primary ? 'primary' : 'knife');
        c.drawEnd = this.time + def.drawTime;
        c.scope = 0;
        c.reloadEnd = 0;
      }
    }
    if (isPlayer) {
      this.buysThisRound.push(id);
      this.audio.cash();
    }
    return true;
  }

  /** Mua lại như vòng trước. */
  private rebuy() {
    if (!this.canPlayerBuy()) return;
    for (const id of this.lastBuys) {
      const chk = checkBuy(id, this.buyerOf(this.player));
      if (chk.ok) this.buy(this.player, id, true);
    }
  }

  // ───────────────────────── Bom ─────────────────────────

  inBombsite(x: number, z: number): SiteId | null {
    for (const s of ['A', 'B'] as SiteId[]) if (inRect(this.map.bombsites[s], x, z)) return s;
    return null;
  }

  private canPlant(c: Character) {
    return c.hasBomb && this.match.phase === 'live' && !this.match.bombPlanted && c.onGround && !!this.inBombsite(c.pos.x, c.pos.z);
  }

  private canDefuse(c: Character) {
    if (this.bomb.state !== 'planted' || this.match.phase !== 'live' || c.side !== 'defend' || !c.alive) return false;
    if (this.bomb.defuser && this.bomb.defuser !== c) return false;
    return Math.hypot(c.pos.x - this.bomb.pos.x, c.pos.z - this.bomb.pos.z) < 1.6 && Math.abs(c.pos.y - this.bomb.pos.y) < 1.6;
  }

  startAction(c: Character, kind: 'plant' | 'defuse'): boolean {
    if (c.action || !c.alive) return false;
    const t = this.time;
    if (kind === 'plant') {
      if (!this.canPlant(c)) return false;
      if (c.current !== 'bomb') { c.lastSlot = c.current; c.current = 'bomb'; }
      c.scope = 0;
      c.action = { kind, start: t, end: t + RULES.plantTime };
      this.audio.click(c.isPlayer ? null : c.pos, 1500);
    } else {
      if (!this.canDefuse(c)) return false;
      c.scope = 0;
      c.action = { kind, start: t, end: t + (c.kit ? RULES.defuseKitTime : RULES.defuseTime) };
      this.bomb.defuser = c;
      this.audio.click(c.isPlayer ? null : c.pos, 1100);
      // Tiếng gỡ bom: phe Tấn công gần đó nghe thấy
      this.sounds.push({ pos: c.pos.clone(), radius: 18, team: c.team, sourceId: c.id, time: t, kind: 'step' });
    }
    c.vel.x = c.vel.z = 0;
    return true;
  }

  cancelAction(c: Character) {
    const a = c.action;
    if (!a) return;
    c.action = null;
    if (a.kind === 'defuse' && this.bomb.defuser === c) this.bomb.defuser = null;
    if (a.kind === 'plant' && !c.isPlayer) c.current = c.bestSlot();
  }

  private cancelAllActions() { for (const c of this.chars) this.cancelAction(c); }

  private updateActions() {
    const t = this.time;
    for (const c of this.chars) {
      const a = c.action;
      if (!a) continue;
      let ok = c.alive && this.match.phase === 'live';
      if (ok && c.isPlayer) ok = this.input.isDown('KeyE') || (a.kind === 'plant' && this.input.mouseLeft);
      if (ok && a.kind === 'plant') ok = c.hasBomb && !!this.inBombsite(c.pos.x, c.pos.z) && !this.match.bombPlanted;
      if (ok && a.kind === 'defuse') ok = this.bomb.state === 'planted' && Math.hypot(c.pos.x - this.bomb.pos.x, c.pos.z - this.bomb.pos.z) < 2;
      if (!ok) { this.cancelAction(c); continue; }
      if (t >= a.end) {
        c.action = null;
        if (a.kind === 'plant') this.completePlant(c);
        else this.completeDefuse(c);
        if (!this.running) return;
      }
    }
  }

  private completePlant(c: Character) {
    if (!this.match.plant()) return;
    delete c.slots.bomb;
    c.current = c.bestSlot();
    c.drawEnd = this.time + c.weapon.def.drawTime;
    c.money = addMoney(c.money, ECON.plantPersonal);
    if (c.isPlayer) this.hud.moneyGain(ECON.plantPersonal);
    this.bomb = { state: 'planted', carrier: null, pos: new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z), site: this.inBombsite(c.pos.x, c.pos.z), defuser: null };
    this.bombMesh.position.copy(this.bomb.pos);
    this.bombMesh.rotation.y = c.yaw;
    this.bombMesh.visible = true;
    this.nextBeep = this.time;
    this.hud.message(`<span style="color:#ff5a4a">Bom đã đặt</span><small>Khu ${this.bomb.site} · ${c.name}</small>`, 3);
    this.audio.announce('Bom đã đặt');
    for (const t of ['blue', 'orange'] as Team[]) {
      const teamBots = this.bots.filter((b) => b.c.team === t);
      this.brains[t].onBombPlanted(this, teamBots);
    }
  }

  private completeDefuse(c: Character) {
    const ev: string[] = [];
    if (!this.match.defuse(ev)) return;
    c.money = addMoney(c.money, ECON.defusePersonal);
    if (c.isPlayer) this.hud.moneyGain(ECON.defusePersonal);
    this.bomb.state = 'none';
    this.bombLed.visible = false;
    this.audio.click(null, 900);
    this.onMatchEvents(ev);
  }

  private explodeBomb() {
    const p = this.bomb.pos;
    this.bombMesh.visible = false;
    _n.set(0, 1, 0);
    for (let i = 0; i < 6; i++) this.effects.burst(_v.copy(p).setY(p.y + 0.5 + i * 0.6), _n, i % 2 ? 0xffc040 : 0xff5a1a, 40, 14, 0.12);
    this.effects.muzzleFlash(_v.copy(p).setY(p.y + 1), this.camera);
    this.audio.explosion(p, true);
    const d0 = p.distanceTo(this.camera.position);
    this.shake = Math.max(this.shake, clamp(1.4 - d0 / 60, 0.2, 1.4));
    for (const c of this.chars) {
      if (!c.alive) continue;
      const d = c.pos.distanceTo(p);
      const dmg = BOMB_DAMAGE * Math.exp(-(d * d) / (2 * BOMB_SIGMA * BOMB_SIGMA));
      if (dmg < 1) continue;
      const r = computeDamage({ base: dmg, armorPen: 0.5, rangeMod: 1, distance: 0, group: 'chest', armor: c.armor, helmet: c.helmet });
      c.health -= r.health;
      c.armor = Math.max(0, c.armor - r.armor);
      if (c.isPlayer) this.audio.hurt();
      if (c.health <= 0) this.kill(null, c, WEAPONS.bom, false);
    }
    this.bomb.state = 'none';
  }

  private updateBombVisual(dt: number) {
    if (this.bomb.state !== 'planted' || !this.match?.bombPlanted || this.match.phase !== 'live') { this.bombLed.visible = false; return; }
    const left = this.match.bombTimeLeft;
    if (this.time >= this.nextBeep) {
      const interval = 0.1 + 0.9 * Math.pow(clamp(left / RULES.bombTime, 0, 1), 1.3);
      this.nextBeep = this.time + interval;
      this.audio.bombBeep(this.bomb.pos);
      this.bombLed.visible = true;
      this.ledOff = 0.08;
    }
    this.ledOff -= dt;
    if (this.ledOff <= 0) this.bombLed.visible = false;
  }

  // ───────────────────────── Đồ dưới đất ─────────────────────────

  private dropItem(c: Character, slot: Slot, speed: number) {
    const w = c.slots[slot];
    if (!w) return null;
    delete c.slots[slot];
    c.eye(_eye);
    dirFromAngles(c.yaw, Math.min(c.pitch, 0.2) + 0.15, _dir);
    const vel = _v.copy(_dir).multiplyScalar(speed).add(_w.set(c.vel.x, 0, c.vel.z));
    const it = this.ground.drop(w, _eye.clone().addScaledVector(_dir, 0.4).setY(c.pos.y + Math.min(1.3, c.eyeHeight() - 0.2)), vel, c.id, this.time);
    if (w.def.kind === 'bomb') {
      this.bomb.state = 'dropped';
      this.bomb.carrier = null;
      this.bombItem = it;
      this.bomb.pos.copy(it.pos);
      if (c.action?.kind === 'plant') this.cancelAction(c);
    }
    if (c.current === slot) { c.current = c.bestSlot(); c.drawEnd = this.time + c.weapon.def.drawTime; c.scope = 0; }
    return it;
  }

  /** Phím G: vứt vũ khí đang cầm (không vứt được dao, lựu). */
  dropCurrent(c: Character) {
    const s = c.current;
    if (s !== 'primary' && s !== 'secondary' && s !== 'bomb') return;
    this.dropItem(c, s, 4.5);
  }

  /** Súng/bom có thể nhặt bằng phím E (trong tầm, phía trước). */
  private pickupCandidate(c: Character): GroundItem | null {
    let best: GroundItem | null = null, bestScore = -Infinity;
    dirFromAngles(c.yaw, 0, _dir);
    for (const it of this.ground.list) {
      if (it.w.def.kind === 'bomb' && c.side !== 'attack') continue;
      const dx = it.pos.x - c.pos.x, dz = it.pos.z - c.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > 2 || Math.abs(it.pos.y - c.pos.y) > 1.6) continue;
      const facing = d < 0.01 ? 1 : (dx * _dir.x + dz * _dir.z) / d;
      if (d > 1 && facing < 0.3) continue;
      const score = facing - d;
      if (score > bestScore) { bestScore = score; best = it; }
    }
    return best;
  }

  /** Nhặt món đồ: súng cùng ô đang có thì bị vứt ra đổi chỗ. */
  private takeItem(c: Character, it: GroundItem, swap: boolean) {
    const def = it.w.def;
    if (def.kind === 'bomb') {
      if (c.side !== 'attack') return false;
      c.slots.bomb = it.w;
      this.ground.remove(it);
      this.bomb.state = 'carried';
      this.bomb.carrier = c;
      this.bombItem = null;
      if (c.isPlayer) this.hud.message('<small>Đã nhặt bom</small>', 1.2);
      this.audio.click(c.isPlayer ? null : c.pos, 1300);
      return true;
    }
    const slot = def.slot as 'primary' | 'secondary';
    if (c.slots[slot] && !swap) return false;
    this.ground.remove(it);
    if (c.slots[slot]) this.dropItem(c, slot, 2.5);
    c.slots[slot] = it.w;
    if (swap || c.isPlayer === false) {
      if (c.current !== slot) c.lastSlot = c.current;
      c.current = slot;
      c.drawEnd = this.time + def.drawTime;
      c.reloadEnd = 0;
      c.scope = 0;
    }
    this.audio.click(c.isPlayer ? null : c.pos, 1300);
    return true;
  }

  pickupItem(c: Character, it: GroundItem): boolean {
    if (!c.alive || !this.ground.list.includes(it)) return false;
    if (Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z) > 1.6) return false;
    return this.takeItem(c, it, true);
  }

  /** Đi qua là tự nhặt: bom (phe Tấn công) hoặc súng khi ô đó đang trống. */
  private autoPickup() {
    for (const c of this.chars) {
      if (!c.alive) continue;
      const it = this.ground.nearest(c.pos.x, c.pos.y, c.pos.z, 0.9, (i) =>
        !(i.droppedBy === c.id && this.time - i.droppedAt < 1.5) &&
        (i.w.def.kind === 'bomb' ? c.side === 'attack' : !c.slots[i.w.def.slot]));
      if (it) this.takeItem(c, it, false);
    }
  }

  // ───────────────────────── Lựu đạn ─────────────────────────

  private throwGrenade(c: Character) {
    const w = c.slots.grenade;
    c.pinPulled = false;
    if (!w) return;
    const type = w.def.id as GrenadeId;
    const i = c.grenades.indexOf(type);
    if (i < 0) return;
    c.grenades.splice(i, 1);
    c.eye(_eye);
    dirFromAngles(c.yaw, c.pitch + 0.06, _dir);
    const speed = 4 + 15 * c.throwStrength;
    const vel = _v.copy(_dir).multiplyScalar(speed).addScaledVector(c.vel, 0.9);
    this.grenades.throw(c, type, _eye.clone().addScaledVector(_dir, 0.35), vel);
    if (c.isPlayer) this.viewmodel.onShot();
    this.audio.click(c.isPlayer ? null : c.pos, 600);
    this.sounds.push({ pos: c.pos.clone(), radius: 12, team: c.team, sourceId: c.id, time: this.time, kind: 'step' });
    c.lastShotTime = this.time;
    c.nextFire = this.time + 0.6;
    if (c.grenades.length) {
      c.refreshGrenadeSlot(type);
      c.drawEnd = this.time + 0.6;
    } else {
      delete c.slots.grenade;
      c.current = c.slots[c.lastSlot] && c.lastSlot !== 'grenade' ? c.lastSlot : c.bestSlot();
      c.drawEnd = this.time + c.weapon.def.drawTime;
    }
  }

  /** Bot ném lựu đang cầm theo hướng nhìn, lực 0..1 (bot đứng yên lúc ném). */
  throwFor(c: Character, strength = 1) { c.throwStrength = strength; this.throwGrenade(c); }

  flashesInAir() { return this.grenades.projectiles.filter((p) => p.type === 'luuChop'); }

  private onDetonate(type: GrenadeId, pos: THREE.Vector3, owner: Character, fizzled: boolean) {
    const t = this.time;
    _n.set(0, 1, 0);
    if (type === 'luuNo') {
      this.effects.burst(pos, _n, 0xffb040, 30, 9, 0.08);
      this.effects.burst(pos, _n, 0x555048, 20, 5, 0.1);
      this.effects.muzzleFlash(pos, this.camera);
      this.audio.explosion(pos, false);
      const d0 = pos.distanceTo(this.camera.position);
      if (d0 < 20) this.shake = Math.max(this.shake, 0.6 * (1 - d0 / 20));
      this.sounds.push({ pos: pos.clone(), radius: 60, team: owner.team, sourceId: owner.id, time: t, kind: 'shot' });
      const src = _w.set(pos.x, pos.y + 0.3, pos.z);
      for (const c of this.chars) {
        if (!c.alive || (c.team === owner.team && c !== owner)) continue;
        const target = _v.set(c.pos.x, c.pos.y + c.height() * 0.6, c.pos.z);
        const d = target.distanceTo(src);
        if (d > GRENADE_RULES.heRadius || !lineOfSight(this.boxes, src, target)) continue;
        const dmg = GRENADE_RULES.heDamage * Math.pow(1 - d / GRENADE_RULES.heRadius, 1.2);
        this.applyDamage(owner, c, WEAPONS.luuNo, dmg, 0.575, 'chest', 0);
      }
    } else if (type === 'luuChop') {
      this.effects.burst(pos, _n, 0xffffff, 18, 6, 0.06);
      this.effects.muzzleFlash(pos, this.camera);
      this.audio.flashbang(pos);
      this.sounds.push({ pos: pos.clone(), radius: 40, team: owner.team, sourceId: owner.id, time: t, kind: 'shot' });
      const src = _w.set(pos.x, pos.y + 0.15, pos.z);
      for (const c of this.chars) {
        if (!c.alive) continue;
        c.eye(_eye);
        const d = _eye.distanceTo(src);
        if (d > 45 || !lineOfSight(this.boxes, src, _eye) || this.grenades.smokeBlocks(src, _eye, t)) continue;
        dirFromAngles(c.yaw, c.pitch, _dir);
        const to = _v.copy(src).sub(_eye).normalize();
        const dot = _dir.dot(to);
        const distF = clamp(1 - (d - 8) / 40, 0.25, 1);
        const dur = (dot > 0.6 ? 4.8 : dot > 0 ? 2.2 : 0.5) * distF;
        if (dur < 0.3) continue;
        if (t + dur > c.blindUntil) { c.blindUntil = t + dur; c.blindDur = dur; }
        if (c.isPlayer && dur > 1.5) this.audio.ringing(Math.min(3, dur * 0.6));
      }
    } else if (type === 'luuKhoi') {
      // Tiếng khói bung: phe kia nghe thấy → biết sắp bị ập vào khu này
      this.sounds.push({ pos: pos.clone(), radius: 35, team: owner.team, sourceId: owner.id, time: t, kind: 'shot' });
    } else if (type === 'luuChay') {
      this.effects.burst(pos, _n, 0xff8a1a, fizzled ? 8 : 20, 4, 0.07);
      this.sounds.push({ pos: pos.clone(), radius: 30, team: owner.team, sourceId: owner.id, time: t, kind: 'shot' });
    }
  }

  /** Lửa: gây sát thương theo thời gian (không tính giáp). */
  private fireDamage(dt: number) {
    for (const c of this.chars) {
      if (!c.alive) continue;
      const f = this.grenades.fireAt(c.pos.x, c.pos.y, c.pos.z);
      if (!f || (f.owner.team === c.team && f.owner !== c)) { this.fireAcc.delete(c.id); continue; }
      const acc = (this.fireAcc.get(c.id) ?? 0) + GRENADE_RULES.fireDps * dt;
      const whole = Math.floor(acc);
      this.fireAcc.set(c.id, acc - whole);
      if (whole > 0) this.applyDamage(f.owner, c, WEAPONS.luuChay, whole, 1, 'legs', 0, true);
    }
  }

  smokeBlocks(a: THREE.Vector3, b: THREE.Vector3) { return this.grenades.smokeBlocks(a, b, this.time); }
  inFire(x: number, y: number, z: number) { return !!this.grenades.fireAt(x, y, z); }

  // ───────────────────────── Bắn súng ─────────────────────────

  switchWeapon(c: Character, slot: Slot) {
    c.switchTo(slot, this.time);
  }

  startReload(c: Character) {
    if (c.startReload(this.time)) this.audio.reload(c.isPlayer ? null : c.pos);
  }

  tryFire(c: Character, _press: boolean) {
    if (this.match.phase === 'freeze' || !c.canFire(this.time)) return;
    const def = c.weapon.def;
    if (def.kind === 'grenade' || def.kind === 'bomb') return;
    if (!def.automatic && !c.semiReady && c.isPlayer) return;
    c.semiReady = false;
    if (def.kind === 'knife') { this.melee(c); return; }
    this.fireBullet(c);
    if (def.burst && c.burstMode) {
      c.burstLeft = Math.min(2, c.weapon.mag);
      c.burstNext = this.time + 0.055;
      c.nextFire = this.time + 0.5;
    }
  }

  /** Các viên còn lại của loạt 3 viên. */
  private updateBurst() {
    for (const c of this.chars) {
      if (c.burstLeft <= 0) continue;
      if (!c.alive || c.weapon.mag <= 0 || !c.weapon.def.burst) { c.burstLeft = 0; continue; }
      if (this.time >= c.burstNext) {
        this.fireBullet(c);
        c.burstLeft--;
        c.burstNext = this.time + 0.055;
        c.nextFire = Math.max(c.nextFire, this.time + 0.45);
      }
    }
  }

  private fireBullet(c: Character) {
    const t = this.time;
    const w = c.weapon;
    const def = w.def;
    w.mag--;
    if (c.isReloading(t)) c.reloadEnd = 0; // súng nạp từng viên: bắn thì ngừng nạp
    const [ry, rp] = patternAt(def, c.recoil);
    const baseInacc = c.inaccuracy();
    c.recoil += 1;
    c.lastShotTime = t;
    c.nextFire = t + 60 / def.rpm;
    // Súng bắn tỉa: bắn xong bỏ ống, kéo khóa nòng rồi ngắm lại
    if (def.scope && c.scope > 0) { c.rescopeLevel = c.scope; c.rescopeAt = c.nextFire; c.scope = 0; }
    c.eye(_eye);
    const pellets = def.pellets ?? 1;
    const inaccTh = Math.random() * Math.PI * 2, inaccR = baseInacc * Math.sqrt(Math.random());
    let end = new THREE.Vector3();
    for (let k = 0; k < pellets; k++) {
      let yawOff = Math.cos(inaccTh) * inaccR, pitchOff = Math.sin(inaccTh) * inaccR;
      if (def.pelletSpread) {
        const th = Math.random() * Math.PI * 2, r = def.pelletSpread * Math.sqrt(Math.random());
        yawOff += Math.cos(th) * r; pitchOff += Math.sin(th) * r;
      }
      dirFromAngles(c.yaw - ry * DEG + yawOff * DEG, c.pitch + rp * DEG + pitchOff * DEG, _dir);
      end = this.traceShot(c, def, _eye, _dir, k === 0);
    }

    // Hình ảnh + âm thanh
    const model = this.models.get(c.id)!;
    const muzzle = new THREE.Vector3();
    if (c.isPlayer) {
      this.viewmodel.onShot();
      muzzle.copy(this.camera.position).add(new THREE.Vector3(0.2, -0.2, -0.6).applyQuaternion(this.camera.quaternion));
      if (Math.random() < 0.35) this.effects.tracer(muzzle, end);
      this.audio.shot(def.sound, null);
    } else {
      model.muzzleWorld(muzzle);
      this.effects.tracer(muzzle, end);
      if (!this.isSpectating(c) && def.sound !== 'silenced') this.effects.muzzleFlash(muzzle, this.camera);
      this.audio.shot(def.sound, this.isSpectating(c) ? null : muzzle);
    }
    this.sounds.push({ pos: c.pos.clone(), radius: def.soundRadius, team: c.team, sourceId: c.id, time: t, kind: 'shot' });
  }

  /** Một đường đạn (có xuyên vật mỏng). Trả về điểm cuối để vẽ vệt đạn. */
  private traceShot(c: Character, def: WeaponDef, eye: THREE.Vector3, dir: THREE.Vector3, sound: boolean): THREE.Vector3 {
    const tr = traceBullet(this.boxes, eye, dir, def.range, def.penetration);
    let maxT = tr.stopT;
    let victim: Character | null = null, group: HitGroup = 'chest';
    for (const o of this.chars) {
      if (!o.alive || o === c || o.team === c.team) continue;
      // Loại nhanh theo khoảng cách tới tia
      _v.copy(o.pos).sub(eye);
      const along = _v.dot(dir);
      if (along < 0 || along > maxT + 1) continue;
      for (const hb of o.hitboxes()) {
        const tt = rayAABB(eye, dir, hb.box, maxT);
        if (tt >= 0 && tt < maxT) { maxT = tt; victim = o; group = hb.group; }
      }
    }
    // Lỗ đạn ở các lớp gỗ đã xuyên qua
    for (const l of tr.layers) {
      if (l.tIn > maxT) break;
      this.effects.impact(_v.copy(eye).addScaledVector(dir, l.tIn), _n.set(l.nIn.x, l.nIn.y, l.nIn.z), l.box.kind);
      if (l.tOut < maxT) this.effects.impact(_v.copy(eye).addScaledVector(dir, l.tOut), _n.set(l.nOut.x, l.nOut.y, l.nOut.z), l.box.kind);
    }
    const end = new THREE.Vector3().copy(eye).addScaledVector(dir, maxT);
    if (victim) {
      if (this.settings.hitFx === 'on') this.effects.burst(end, _n.copy(dir).negate(), TEAM_HIT[victim.team], group === 'head' ? 10 : 6, 2, 0.05);
      const mul = traceMulAt(tr, maxT);
      this.applyDamage(c, victim, def, def.damage * mul, def.armorPen, group, maxT);
    } else if (tr.stopHit) {
      _n.set(tr.stopHit.nx, tr.stopHit.ny, tr.stopHit.nz);
      this.effects.impact(end, _n, tr.stopHit.box?.kind ?? 'floor');
      if (sound && end.distanceTo(this.camera.position) < 25) this.audio.impact(end);
    }
    return end;
  }

  private melee(c: Character) {
    const t = this.time;
    c.nextFire = t + 60 / c.weapon.def.rpm;
    c.lastShotTime = t;
    if (c.isPlayer) this.viewmodel.onShot();
    this.audio.shot('knife', c.isPlayer ? null : c.pos);
    dirFromAngles(c.yaw, c.pitch, _dir);
    c.eye(_eye);
    let best: Character | null = null, bestT = c.weapon.def.range, grp: HitGroup = 'chest';
    const wall = raycastWorld(this.boxes, _eye, _dir, bestT);
    if (wall) bestT = wall.t;
    for (const o of this.chars) {
      if (!o.alive || o.team === c.team) continue;
      for (const hb of o.hitboxes()) {
        // Hộp nới rộng cho dễ chém
        const b = { ...hb.box, minX: hb.box.minX - 0.15, maxX: hb.box.maxX + 0.15, minZ: hb.box.minZ - 0.15, maxZ: hb.box.maxZ + 0.15 };
        const tt = rayAABB(_eye, _dir, b, bestT);
        if (tt >= 0 && tt < bestT) { bestT = tt; best = o; grp = hb.group === 'head' ? 'chest' : hb.group; }
      }
    }
    if (best) {
      // Đâm sau lưng gây sát thương lớn
      const back = Math.cos(best.yaw - c.yaw) > 0.5;
      const def = c.weapon.def;
      this.applyDamage(c, best, def, back ? 90 : def.damage, def.armorPen, grp, bestT);
    }
  }

  /** Gây sát thương; raw = bỏ qua vùng trúng và giáp (lửa). */
  private applyDamage(att: Character, vic: Character, def: WeaponDef, base: number, armorPen: number, group: HitGroup, dist: number, raw = false) {
    if (!vic.alive) return;
    const r = raw ? { health: Math.floor(base), armor: 0 }
      : computeDamage({ base, armorPen, rangeMod: def.rangeMod, distance: dist, group, armor: vic.armor, helmet: vic.helmet });
    vic.health -= r.health;
    vic.armor = Math.max(0, vic.armor - r.armor);
    if (vic.armor === 0) vic.helmet = false;
    vic.lastHurtTime = this.time;
    vic.lastHurtFrom.copy(att.pos);
    vic.damageThisRound.set(att.id, (vic.damageThisRound.get(att.id) ?? 0) + r.health);
    if (att.team !== vic.team) att.damageDealt += Math.min(r.health, Math.max(0, vic.health + r.health));
    // Nạn nhân biết hướng bị bắn
    if (att.team !== vic.team) this.brains[vic.team].report(att, att.pos, this.time - 0.3);
    const killed = vic.health <= 0;
    if (att.isPlayer && att !== vic) { this.hud.hit(group === 'head', killed); this.audio.hit(group === 'head'); }
    if (vic.isPlayer) { this.hud.hurt(att.pos.x, att.pos.z, performance.now() / 1000); this.audio.hurt(); }
    if (killed) this.kill(att, vic, def, group === 'head' && !raw);
  }

  private kill(att: Character | null, vic: Character, def: WeaponDef, head: boolean) {
    vic.alive = false;
    vic.health = 0;
    vic.deaths++;
    vic.deathTime = this.time;
    vic.vel.set(0, 0, 0);
    this.cancelAction(vic);
    // Rơi bom và súng tốt nhất
    if (vic.hasBomb) this.dropItem(vic, 'bomb', 1);
    if (vic.slots.primary) this.dropItem(vic, 'primary', 1.5);
    else if (vic.slots.secondary) this.dropItem(vic, 'secondary', 1.5);
    if (att && att !== vic && att.team !== vic.team) {
      att.kills++;
      att.roundKills++;
      if (head) att.headshots++;
      att.money = addMoney(att.money, def.killReward);
      if (att.isPlayer) this.hud.moneyGain(def.killReward);
      for (const [id, dmg] of vic.damageThisRound) {
        if (id === att.id || dmg < 40) continue;
        const a = this.chars.find((c) => c.id === id);
        if (a && a.team !== vic.team) a.assists++;
      }
      this.brains[att.team].forget(vic.id);
      // Đồng đội nạn nhân biết vị trí kẻ vừa hạ → đổi mạng
      this.brains[vic.team].report(att, att.pos, this.time);
      this.brains[vic.team].onDeath(this, this.bots.filter((b) => b.c.team === vic.team), vic, att);
    }
    this.hud.kill(att && att !== vic ? att : null, vic, def.name, head, !!att?.isPlayer || vic.isPlayer);
    if (vic.isPlayer) {
      this.buyMenu.show(false);
      this.hud.message(att && att !== vic ? `Bạn đã bị hạ<small>bởi ${att.name} · ${def.name}${head ? ' · trúng đầu' : ''}</small>` : `Bạn đã bị hạ<small>${def.name}</small>`, 3);
    }
  }

  // ───────────────────────── Hiển thị ─────────────────────────

  private spectateTarget(): Character {
    if (this.player.alive || this.match.phase === 'over') return this.player;
    // Chờ 1,5 giây xem xác mình rồi chuyển sang đồng đội
    if (this.time - this.player.deathTime < 1.5) return this.player;
    let pool = this.chars.filter((c) => c.alive && c.team === this.player.team);
    if (!pool.length) pool = this.chars.filter((c) => c.alive);
    if (!pool.length) return this.player;
    return pool[this.specIdx % pool.length];
  }

  private isSpectating(c: Character) {
    return this.running && this.spectateTarget() === c && !c.isPlayer;
  }

  private hints(p: Character) {
    if (!p.alive || this.buyMenu.open) { this.hud.hint(''); return; }
    if (p.action) { this.hud.hint(''); return; }
    const it = this.pickupCandidate(p);
    if (it) { this.hud.hint(`E: nhặt ${it.w.def.name}`); return; }
    if (p.side === 'defend' && this.canDefuse(p)) { this.hud.hint(`Giữ E để gỡ bom${p.kit ? ' (có bộ gỡ bom: 5 giây)' : ' (10 giây)'}`); return; }
    if (p.hasBomb && this.canPlant(p)) { this.hud.hint('Giữ E để đặt bom'); return; }
    this.hud.hint('');
  }

  private render(alpha: number, dt: number) {
    if (this.running && this.chars.length) {
      const view = this.spectateTarget();
      const p = this.player;
      // Camera
      const eyeH = view.eyeHeight();
      this.camera.position.lerpVectors(view.prevPos, view.pos, alpha);
      const scoped = view.alive && view.scope > 0 && !!view.weapon.def.scope;
      const fov = scoped ? view.weapon.def.scope!.fov[view.scope - 1] : this.settings.fov;
      if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      if (view === p && !p.alive) {
        // Góc nhìn xác: lùi ra sau, nhìn xuống
        this.camera.position.y += 2.2;
        this.camera.position.x += Math.sin(p.yaw) * 2.5;
        this.camera.position.z += Math.cos(p.yaw) * 2.5;
        this.camera.rotation.set(-0.6, p.yaw, 0);
      } else {
        this.camera.position.y += eyeH;
        const [ry, rp] = patternAt(view.weapon.def, view.recoil);
        // Camera theo nửa độ giật (như CS: đạn đi xa hơn tâm khi xả)
        this.camera.rotation.set(view.pitch + rp * DEG * 0.5, view.yaw - ry * DEG * 0.5, 0);
      }
      if (this.shake > 0) {
        this.camera.rotation.x += (Math.random() - 0.5) * this.shake * 0.05;
        this.camera.rotation.y += (Math.random() - 0.5) * this.shake * 0.05;
        this.shake = Math.max(0, this.shake - dt * 1.5);
      }
      this.camera.updateMatrixWorld();
      this.vmCamera.quaternion.identity();

      // Nhân vật
      for (const c of this.chars) {
        const m = this.models.get(c.id)!;
        if (c === view && c.alive) { m.root.visible = false; continue; }
        if (c.isPlayer && c.alive) { m.root.visible = false; continue; }
        m.update(c, alpha, dt, this.time);
      }
      // Tay súng
      const showVm = view.alive && !scoped;
      this.viewmodel.root.visible = showVm;
      if (showVm) this.viewmodel.update(view, dt, this.time, view === p ? this.frameMouse.x : 0, view === p ? this.frameMouse.y : 0);
      this.grenades.animate(this.time);
      this.updateBombVisual(dt);

      // HUD
      const sideLabel = this.match.sideOf[p.team] === 'attack' ? 'Phe Tấn công' : 'Phe Phòng thủ';
      this.hud.updateTop(this.match, this.chars, p.team);
      this.hud.updateVitals(view, this.time, view === p ? sideLabel : `Đang xem: ${view.name}`);
      const k = view.weapon.def.kind;
      this.hud.setCrosshair(view.inaccuracy(), this.camera.fov, view.alive && !scoped && k !== 'knife' && k !== 'sniper' && k !== 'bomb' && !this.buyMenu.open);
      this.hud.scope(scoped);
      this.hud.setSpectate(!p.alive && view !== p ? `Đang xem ${view.name} · Click để đổi người` : '');
      const z = zoneAt(this.map, view.pos.x, view.pos.z);
      this.hud.setZone(z ? z.name : '');
      this.hud.scoreboard(this.input.isDown('Tab'), this.chars, this.match, p.team);
      // Bom trên radar: phe Tấn công luôn biết; phe Phòng thủ chỉ biết khi bom đã đặt
      const attackView = this.match.sideOf[p.team] === 'attack';
      const b = this.bomb;
      const bombRadar = (b.state === 'planted') || (attackView && b.state === 'dropped') ? { x: b.pos.x, z: b.pos.z, planted: b.state === 'planted' } : null;
      this.hud.drawRadar(view, view.yaw, this.chars, (c) => this.time - (this.spotted.get(c.id) ?? -10) < 2, bombRadar);
      // Thanh tiến trình đặt / gỡ bom
      const a = view.action;
      if (a) this.hud.progress(a.kind === 'plant' ? 'Đang đặt bom…' : `Đang gỡ bom…${view.kit ? ' (bộ gỡ bom)' : ''}`, (this.time - a.start) / (a.end - a.start));
      else this.hud.progress(null);
      this.hints(p);
      const buyLeft = this.match.phase === 'freeze' ? this.match.timeLeft + RULES.buyTime : RULES.buyTime - this.match.roundElapsed;
      this.hud.buyHint(this.canPlayerBuy() && !this.buyMenu.open ? `B: mua đồ · còn ${Math.ceil(buyLeft)} giây` : '');
      if (this.buyMenu.open) this.buyMenu.refresh(this.buyerOf(p), buyLeft, (id) => p.slots.primary?.def.id === id || p.slots.secondary?.def.id === id);
      // Lóa mắt
      const blindLeft = view.blindUntil - this.time;
      this.hud.flash(blindLeft > 0 ? Math.min(1, blindLeft / Math.min(1.5, view.blindDur)) * (view.blindDur > 1 ? 1 : 0.7) : 0);
      this.hud.update(dt, view, view.yaw);

      // Âm thanh: tai người nghe ở camera
      dirFromAngles(view.yaw, 0, _dir);
      this.audio.setListener(this.camera.position, _dir.x, _dir.y, _dir.z);
      this.effects.update(dt);
    }
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.shadowFrame++;
    if (this.settings.quality === 'high' || this.shadowFrame % 2 === 0 || !this.running) this.renderer.shadowMap.needsUpdate = true;
    this.renderer.clear();
    this.sky?.position.copy(this.camera.position);
    this.renderer.render(this.scene, this.camera);
    if (this.running) {
      this.renderer.clearDepth();
      this.renderer.render(this.vmScene, this.vmCamera);
    }
  }
}

