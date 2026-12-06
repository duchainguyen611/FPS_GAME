import * as THREE from 'three';
import { PostFX, detailStatic, removeSurfaceDetail, skyMaterial, viewModelEnvironment } from './graphics';
import { Bot } from '../ai/bot';
import { TeamBrain } from '../ai/teamBrain';
import { LINEUPS, SOUND } from '../ai/config';
import { footstepRadius, hear } from '../ai/perception/hearing';
import { tacticalMapFor } from '../ai/world/tacticalMap';
import { solveThrow } from '../ai/utility';
import type { BombView, BotWorld, Difficulty, SiteId, SoundEvent } from '../ai/types';
import { Audio3D } from '../audio/audio';
import { TeamVoice } from '../audio/voice';
import { Input } from '../core/input';
import { clamp, DEG, dirFromAngles, shuffle } from '../core/math';
import { BuyMenu } from '../ui/buyMenu';
import { Hud } from '../ui/hud';
import { Chat } from '../ui/chat';
import { enemyReply, parseCommand, roundEndChat, teamReply, type ChatScope } from '../ai/chatBot';
import { Pings } from '../ui/pings';
import { lineOfSight, rayAABB, raycastWorld, traceBullet, traceMulAt, type AABB } from '../world/collision';
import { buildMapData, inRect, MAP_SIZE, ORIGIN, zoneAt, type MapData } from '../world/mapData';
import { buildMapMeshes } from '../world/mapBuilder';
import { NavGrid } from '../world/nav';
import { Character, newWeapon, SIDE_NAME, type Purchase, type Side, type Team } from './character';
import { hasCharacterModels } from './assets';
import { CharacterModel } from './characterModel';
import { GlbCharacterModel, setOutlineScale } from './glbCharacter';
import { placeVi, radioVi } from '../ai/radioVi';
import { appearanceOf } from './appearance';
import { computeDamage, type HitGroup } from './damage';
import { addMoney, BUY_ITEMS, checkBuy, ECON, isWeaponBuy, lossBonus, roundIncome, type Buyer, type BuyId } from './economy';
import { Effects } from './effects';
import { GRENADE_RULES, Grenades } from './grenades';
import { GroundItems, type GroundItem } from './items';
import { BOMB_BLAST, Match, RULES } from './match';
import { weaponObject } from './meshes';
import { KNIFE_HEAVY_TIME, PIN_TIME, PLANT_DIGITS, ViewModel } from './viewmodel';
import { currentRpm, DEFAULT_PISTOL, patternAt, WEAPONS, type GrenadeId, type Slot, type WeaponDef } from './weapons';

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
  /** Bắn trúng đồng đội (nửa sát thương, hạ đồng đội bị phạt tiền). */
  ff: 'on' | 'off';
  chThick: '1' | '2' | '3';
  chGap: 'tight' | 'normal' | 'wide';
  chDot: 'on' | 'off';
  chOutline: 'on' | 'off';
  chDynamic: 'on' | 'off';
  vmX: 'center' | 'normal' | 'right';
  vmZ: 'near' | 'normal' | 'far';
  vmBob: 'normal' | 'low' | 'off';
  music: 'on' | 'off';
}

export const DEFAULT_SETTINGS: Settings = {
  side: 'random', difficulty: 'normal', sensitivity: 1.8, volume: 0.7, quality: 'medium',
  fov: 74, chColor: 'green', chSize: 'normal', hitFx: 'on', showFps: 'off', voice: 'on', ambient: 'on', ff: 'off',
  chThick: '2', chGap: 'normal', chDot: 'on', chOutline: 'on', chDynamic: 'on',
  vmX: 'normal', vmZ: 'normal', vmBob: 'normal', music: 'on',
};
const CH_GAP: Record<Settings['chGap'], number> = { tight: 2, normal: 4, wide: 8 };
const CH_COLOR: Record<Settings['chColor'], string> = { green: '#4dff7a', white: '#ffffff', yellow: '#ffe14d', cyan: '#4de1ff', red: '#ff4d4d' };
const CH_SIZE: Record<Settings['chSize'], [number, number]> = { small: [5, 2], normal: [8, 2], large: [12, 3] };

const STEP = 1 / 60;
const NAMES: Record<Team, string[]> = { blue: ['Tuấn', 'Cường', 'Hải', 'Minh'], orange: ['Phong', 'Quân', 'Sơn', 'An', 'Khoa'] };
const TEAM_HIT: Record<Team, number> = { blue: 0x3f7dff, orange: 0xff7a1f };

const _dir = new THREE.Vector3();
const _eye = new THREE.Vector3();
const _v = new THREE.Vector3();
const _n = new THREE.Vector3();
const _occ = new THREE.Vector3();
/** Tiền phạt khi hạ đồng đội. */
const TEAMKILL_PENALTY = 300;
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
  /** Giọng bộ đàm tiếng Anh của đội mình. */
  voice = new TeamVoice();
  pings = new Pings();
  hud: Hud;
  chat!: Chat;
  buyMenu: BuyMenu;
  effects: Effects;
  viewmodel: ViewModel;
  ground: GroundItems;
  grenades: Grenades;

  chars: Character[] = [];
  player!: Character;
  bots: Bot[] = [];
  brains: Record<Team, TeamBrain>;
  models = new Map<number, CharacterModel | GlbCharacterModel>();
  match!: Match;
  sounds: SoundEvent[] = [];
  time = 0;
  phase: 'freeze' | 'live' | 'end' = 'freeze';
  roundElapsed = 0;
  bomb: BombView = { state: 'none', carrier: null, pos: new THREE.Vector3(), site: null, defuser: null };
  private bombItem: GroundItem | null = null;
  private bombMesh: THREE.Object3D;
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
  /** Độ phân giải động: tỉ lệ so với độ phân giải gốc của mức chất lượng (0,6..1). */
  private resScale = 1;
  private frameEma = 16.7;
  private slowFor = 0;
  private fastFor = 0;
  private upBlockedUntil = 0;
  /** Bậc giảm tải (máy yếu): lần gần nhất đổi bậc → chờ rồi mới đổi tiếp. */
  private perfBlockedUntil = 0;
  private appliedQuality: string | null = null;
  private detailRemoved = false;
  private lostTimer: ReturnType<typeof setTimeout> | null = null;
  private postfx!: PostFX;
  private skyMat: THREE.ShaderMaterial | null = null;
  private sky: THREE.Object3D | null = null;
  private roundLog: { winner: Team; reason: string; winnerSide: Side }[] = [];
  /** Phe của đội người chơi lúc dựng ảnh đại diện (đổi phe → dựng lại: cảnh sát ↔ kẻ trộm). */
  private portraitSide: Side | null = null;
  private fpsEl = document.getElementById('fps')!;
  private fpsFrames = 0;
  private fpsWorst = 0;
  private fpsLast = 0;
  private fireAcc = new Map<number, number>();
  /** Tiền đặt lại cho vòng tới (đổi phe hết hiệp một / vào hiệp phụ), null = không đặt lại. */
  private resetEconomy: number | null = null;
  private buysThisRound: BuyId[] = [];
  private lastBuys: BuyId[] = [];
  private pickupLock = false;
  /** Thời điểm bom rời tay khi người chơi đang vung tay ném (0 = không ném). */
  private bombThrowAt = 0;
  /** Lúc người chơi bắt đầu rút chốt lựu. */
  private pinAt = 0;
  /** Đòn đâm dao của người chơi: trúng lúc lưỡi thọc tới (0 = không có). */
  private stabAt = 0;
  private roundPlanter = '';
  private roundDefuser = '';
  onMatchEnd: () => void = () => {};
  onPauseChange: (p: boolean) => void = () => {};

  constructor(container: HTMLElement, settings: Settings) {
    this.settings = settings;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.88;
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
    this.scene.fog = new THREE.Fog(0xf0d3a8, 95, 280);
    this.scene.add(new THREE.HemisphereLight(0xfff0d6, 0x6b5a44, 0.8));
    this.sun = new THREE.DirectionalLight(0xffe8c8, 1.4);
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
    // Đồ họa: vết bẩn / nhám theo nhiễu cho mọi khối tĩnh, bầu trời có mây và quầng nắng
    detailStatic(this.scene);
    if (this.sky) {
      const meshes = this.sky.children as THREE.Mesh[];
      const sunDisc = meshes[1];
      this.skyMat = skyMaterial(sunDisc ? sunDisc.position.clone() : new THREE.Vector3(-190, 150, 133));
      meshes[0].material = this.skyMat;
      if (sunDisc) sunDisc.visible = false;
    }
    this.vmScene.environment = viewModelEnvironment(this.renderer);
    // Ánh sáng môi trường (phản chiếu trời trên kính, sơn xe, kim loại) cho toàn cảnh
    this.scene.environment = this.vmScene.environment;
    this.scene.environmentIntensity = 0.45;
    this.postfx = new PostFX(this.renderer, this.scene, this.camera, this.vmScene, this.vmCamera);
    // Card này từng vẽ hỏng (màn hình đen) ở bậc nào thì lần sau bắt đầu luôn từ bậc an toàn đó
    this.postfx.setSafe(safeLevels()[this.gpuName()] ?? 0);
    this.watchGpu();

    this.input = new Input(this.renderer.domElement);
    this.input.onLockChange = (locked) => {
      if (!this.running) return;
      if (!locked && !this.paused && this.match.phase !== 'over') this.setPaused(true);
      else if (locked && this.paused) this.setPaused(false);
    };
    this.hud = new Hud(this.map);
    this.chat = new Chat(document.getElementById('hud') ?? document.body);
    this.chat.canOpen = () => this.running && !this.paused && !this.buyMenu.open && !this.input.isDown('KeyM');
    this.chat.onOpenChange = (open) => this.input.setTyping(open);
    this.chat.onSend = (text, scope) => this.playerChat(text, scope);
    this.buyMenu = new BuyMenu();
    this.buyMenu.onBuy = (id) => {
      if (!this.canPlayerBuy()) return;
      if (this.sellable(this.player, id)) this.sell(this.player, id, true);
      else this.buy(this.player, id, true);
    };
    this.buyMenu.onRequest = (id) => { if (this.canPlayerBuy()) this.requestBuy(id); };
    this.buyMenu.onRebuy = () => this.rebuy();
    this.buyMenu.onQuick = (k) => this.quickBuy(k);
    this.effects = new Effects(this.scene);
    this.viewmodel = new ViewModel(this.vmCamera, 0x2a3752); // tay áo theo đồng phục Đội Xanh
    this.ground = new GroundItems(this.scene);
    this.ground.onLand = (it, fall) => {
      if (fall < 1.5) return;
      const loud = Math.min(1, fall / 7);
      if (it.w.def.kind === 'bomb') this.audio.bombLand(it.pos, loud);
      else this.audio.click(it.pos, 900);
    };
    this.grenades = new Grenades(this.scene, {
      detonate: (type, pos, owner, fizzled) => this.onDetonate(type, pos, owner, fizzled),
      bounce: (pos) => { if (pos.distanceTo(this.camera.position) < 30) this.audio.bounce(pos); },
      smokePop: (pos) => this.audio.smoke(pos),
      fireSound: (pos) => { if (pos.distanceTo(this.camera.position) < 35) this.audio.fire(pos); },
    });
    this.brains = { blue: new TeamBrain('blue', this.map), orange: new TeamBrain('orange', this.map) };

    this.bombMesh = weaponObject('bom');
    this.bombLed = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2020).multiplyScalar(4) }));
    this.bombLed.position.set(0.1, 0.17, -0.04);
    // Bom .glb: đèn nháy đặt đúng chỗ đèn LED của mô hình
    const led = this.bombMesh.getObjectByName('LED');
    if (led) { this.bombLed.position.copy(led.position); this.bombLed.scale.setScalar(0.35); }
    this.bombMesh.add(this.bombLed);
    this.bombMesh.visible = false;
    this.scene.add(this.bombMesh);

    this.menuCamera();
    this.audio.occluder = (pos) => this.occlusionAt(pos);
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
    const it = this.ground.drop(newWeapon('ak47'), new THREE.Vector3(0, -200, 0), new THREE.Vector3(), 0, 0);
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

  /** Nguồn âm bị che: sau tường → bí và nhỏ; khác tầng (chênh > 2,5 m) → bí thêm. */
  private occlusionAt(pos: THREE.Vector3) {
    if (!this.running) return 0;
    const ear = this.camera.position;
    _occ.set(pos.x, pos.y + 0.5, pos.z);
    let occ = lineOfSight(this.boxes, ear, _occ) ? 0 : 0.7;
    if (Math.abs(_occ.y - ear.y) > 2.5) occ += 0.35;
    return Math.min(1, occ);
  }

  applySettings() {
    const st = this.settings;
    // Tâm ngắm
    for (const id of ['crosshair', 'ch-preview']) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.style.setProperty('--ch-color', CH_COLOR[st.chColor] ?? CH_COLOR.green);
      const [len] = CH_SIZE[st.chSize] ?? CH_SIZE.normal;
      el.style.setProperty('--ch-len', `${len}px`);
      el.style.setProperty('--ch-w', `${Number(st.chThick) || 2}px`);
      el.classList.toggle('nodot', st.chDot === 'off');
      el.classList.toggle('nooutline', st.chOutline === 'off');
      if (id === 'ch-preview') el.style.setProperty('--gap', `${(CH_GAP[st.chGap] ?? 4) + 1}px`);
    }
    this.hud.chGap = CH_GAP[st.chGap] ?? 4;
    this.hud.chDynamic = st.chDynamic !== 'off';
    // Tay súng
    this.viewmodel.offset.set(
      { center: -0.06, normal: 0, right: 0.04 }[st.vmX] ?? 0,
      { near: 0.01, normal: 0, far: -0.015 }[st.vmZ] ?? 0,
      { near: 0.05, normal: 0, far: -0.07 }[st.vmZ] ?? 0,
    );
    this.viewmodel.bobScale = { normal: 1, low: 0.4, off: 0 }[st.vmBob] ?? 1;
    this.audio.musicOn = st.music !== 'off';
    if (!this.audio.musicOn) this.audio.stopBuyMusic();
    if (!this.running) { this.camera.fov = st.fov; this.camera.updateProjectionMatrix(); }
    this.fpsEl.classList.toggle('hidden', st.showFps !== 'on');
    this.audio.voiceOn = st.voice === 'on';
    this.voice.on = st.voice === 'on';
    this.voice.volume = st.volume;
    if (st.ambient === 'on' && this.running) this.audio.startAmbient();
    if (st.ambient !== 'on') this.audio.stopAmbient();
    const q = this.settings.quality;
    this.resScale = 1;
    this.renderer.setPixelRatio(this.basePixelRatio());
    // Đổi mức đồ họa → thử lại đầy đủ hiệu ứng (bậc giảm tải tính lại từ đầu)
    if (this.appliedQuality !== q) { this.appliedQuality = q; this.postfx?.setPerf(0); }
    this.postfx?.setQuality(q, this.weakGpu());
    this.applyShadows();
    this.audio.setVolume(this.settings.volume);
    this.resize();
  }

  /** Bóng đổ theo mức đồ họa và bậc giảm tải (máy yếu: 2048 → 1024 → tắt). */
  private applyShadows() {
    const q = this.settings.quality, perf = this.postfx?.perf ?? 0;
    const on = q !== 'low' && perf < 3;
    this.renderer.shadowMap.enabled = on;
    this.sun.castShadow = on;
    let size = q === 'high' ? 3072 : 2048;
    if (perf >= 1) size = Math.min(size, 2048);
    if (perf >= 2) size = 1024;
    if (this.sun.shadow.mapSize.x !== size) {
      this.sun.shadow.mapSize.set(size, size);
      this.sun.shadow.map?.dispose();
      (this.sun.shadow as any).map = null;
    }
    this.renderer.shadowMap.needsUpdate = true;
  }

  /**
   * Chịu lỗi card đồ họa:
   * - Shader không biên dịch được → tắt chi tiết bề mặt (shader tự viết lớn nhất), vật liệu về shader gốc.
   * - Driver khởi động lại card (mất ngữ cảnh WebGL) → chờ khôi phục, dựng lại môi trường phản chiếu;
   *   6 giây chưa khôi phục được thì tải lại trang.
   */
  private watchGpu() {
    this.renderer.debug.onShaderError = (gl, program, vs, fs) => {
      console.error('Lỗi biên dịch shader:', gl.getProgramInfoLog(program), gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs));
      if (this.detailRemoved) return;
      this.detailRemoved = true;
      removeSurfaceDetail(this.scene);
    };
    const cv = this.renderer.domElement;
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.hud?.message('Card đồ họa vừa bị khởi động lại — đang khôi phục…', 6);
      this.lostTimer ??= setTimeout(() => location.reload(), 6000);
    });
    cv.addEventListener('webglcontextrestored', () => {
      if (this.lostTimer) { clearTimeout(this.lostTimer); this.lostTimer = null; }
      this.vmScene.environment = this.scene.environment = viewModelEnvironment(this.renderer, true);
      this.applySettings();
      this.hud?.message('Đã khôi phục card đồ họa.', 2);
    });
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    this.postfx?.setSize(w, h);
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
    // Bản đồ chiến thuật (góc nguy hiểm, thời gian chạy) tính sẵn một lần, không để khựng giữa trận
    tacticalMapFor(this.map, this.nav);
    for (const t of ['blue', 'orange'] as Team[]) {
      this.brains[t].onSay = (c, text, pingAt) => {
        if (c.team !== this.player.team || c.isPlayer || !c.alive) return;
        // Bộ đàm: giọng nói tiếng Anh, chữ trên thanh thông báo tiếng Việt
        this.hud.radio(c.name, radioVi(text));
        this.voice.say(text, c.id);
        if (pingAt) this.pings.add(pingAt.clone().setY(pingAt.y + 1.2), 'enemy', c.id, `${c.name}: địch`);
      };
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
      // Mô hình .glb có khung xương + hoạt ảnh; không tải được thì dùng nhân vật dựng bằng khối
      const m = hasCharacterModels() ? new GlbCharacterModel(c.id) : new CharacterModel(c.team, appearanceOf(c.name));
      this.models.set(c.id, m);
      this.scene.add(m.root);
    }
    this.portraitSide = null;
    this.hud.clearFeed();
    this.pings.clear();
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
    this.resetEconomy = null;

    for (const team of ['blue', 'orange'] as Team[]) {
      const side = m.sideOf[team];
      const spawns = shuffle([...(side === 'attack' ? this.map.spawns.attack : this.map.spawns.defend)]);
      const members = this.chars.filter((c) => c.team === team);
      members.forEach((c, i) => {
        const sp = spawns[i % spawns.length];
        const keep = c.alive && reset === null;
        if (reset !== null) c.money = reset;
        c.prepareRound(side, keep);
        c.pos.set(sp.x + (Math.random() - 0.5), 0, sp.z + (Math.random() - 0.5));
        c.prevPos.copy(c.pos);
        c.yaw = side === 'attack' ? 0 : Math.PI;
        c.pitch = 0;
      });
      // Quả bom: nằm dưới đất giữa chỗ xuất phát phe Tấn công — ai đi qua (hoặc bấm E) thì nhặt
      if (side === 'attack') {
        const sp = this.map.spawns.attack;
        const at = new THREE.Vector3(sp.reduce((s, q) => s + q.x, 0) / sp.length, 0.3, sp.reduce((s, q) => s + q.z, 0) / sp.length);
        const it = this.ground.drop(newWeapon('bom'), at, new THREE.Vector3(), -1, this.time);
        this.bomb.state = 'dropped';
        this.bomb.carrier = null;
        this.bomb.pos.copy(it.pos);
        this.bombItem = it;
      }
      const teamBots = this.bots.filter((b) => b.c.team === team);
      teamBots.forEach((b) => b.newRound());
      this.brains[team].newRound(side, teamBots, this.player.team === team ? this.player : null);
      // Bot mua đồ theo tiền của cả đội
      this.brains[team].buyRound(teamBots, m, (c, id, payer) => this.buy(c, id, false, payer ?? c));
    }
    if (m.sideOf[this.player.team] !== this.portraitSide) {
      this.portraitSide = m.sideOf[this.player.team];
      this.hud.buildPortraits(this.chars);
    }
    this.specIdx = 0;
    this.roundPlanter = this.roundDefuser = '';
    this.audio.resume().then(() => { if (this.running && !this.paused && this.match.phase === 'freeze') this.audio.startBuyMusic(); });
    this.hud.damageReport(null, this.chars);
    this.hud.roundSummary('');
    const mySide = m.sideOf[this.player.team];
    const goal = mySide === 'attack' ? 'Tấn công — đặt bom ở khu A hoặc B' : 'Phòng thủ — giữ hai khu bom, gỡ bom nếu bị đặt';
    const carrierNote = mySide === 'attack' ? '<br>Bom nằm dưới đất ở chỗ xuất phát: đi qua để nhặt · vào khu A/B, giữ E để đặt' : '';
    this.hud.message(`Vòng ${m.round}${m.pistolRound ? ' · Vòng súng lục' : ''}<small>${goal} · Bấm B để mua đồ${carrierNote}</small>`, carrierNote ? 5 : 3.5);
  }

  private onMatchEvents(ev: string[]) {
    const m = this.match;
    for (const e of ev) {
      if (e === 'live') {
        this.phase = 'live';
        this.audio.stopBuyMusic();
        this.audio.beep(880, 0.25, 0.15);
      } else if (e === 'roundEnd') {
        this.phase = 'end';
        const r = m.lastRound!;
        if (r.reason === 'bomb') this.explodeBomb();
        this.cancelAllActions();
        const mine = r.winner === this.player.team;
        const rc = roundEndChat(mine);
        if (rc) this.botChat(this.chars.filter((c) => c.team === this.player.team && c !== this.player), rc, 'team');
        const reason = { time: 'Hết giờ', elimination: 'Hạ hết đối thủ', bomb: 'Bom đã nổ', defuse: 'Bom đã được gỡ' }[r.reason];
        this.hud.message(`<span style="color:${r.winner === 'blue' ? '#6c9dff' : '#ff9a4d'}">${SIDE_NAME[r.winnerSide]} thắng vòng</span><small>${reason} · ${m.score.blue} – ${m.score.orange}</small>`, 4.5);
        const winSide = m.sideOf[r.winner] === 'attack' ? 'Attackers win!' : 'Defenders win!';
        const lead = { bomb: 'The bomb has exploded. ', defuse: 'The bomb has been defused. ', elimination: '', time: '' }[r.reason];
        // Bom nổ: chờ tiếng nổ dứt rồi mới báo
        setTimeout(() => this.announce(lead + winSide), r.reason === 'bomb' ? 900 : 0);
        this.audio.beep(mine ? 660 : 330, 0.3, 0.2);
        // MVP của vòng: người đội thắng hạ nhiều nhất (bằng nhau thì xét sát thương)
        const mvp = this.chars.filter((c) => c.team === r.winner).sort((a, b) => b.roundKills - a.roundKills || b.damageDealt - a.damageDealt)[0];
        if (mvp && mvp.roundKills > 0) { mvp.mvps++; this.hud.mvp(mvp.name, mvp.roundKills, mvp.team); }
        this.audio.stinger(mvp?.isPlayer && mvp.roundKills > 0 ? 'mvp' : mine ? 'win' : 'lose');
        this.roundLog.push({ winner: r.winner, reason: r.reason, winnerSide: r.winnerSide });
        // Tiền cuối vòng
        let myIncome = 0;
        for (const t of ['blue', 'orange'] as Team[]) {
          const won = r.winner === t;
          const income = roundIncome(won, r.reason, m.lossStreak[t], m.sideOf[t], r.bombPlanted);
          for (const c of this.chars) if (c.team === t) c.money = addMoney(c.money, income);
          if (t === this.player.team) { this.hud.moneyGain(income); myIncome = income; }
          const enemies = this.chars.filter((c) => c.team !== t);
          const allies = this.chars.filter((c) => c.team === t);
          this.brains[t].roundResult(won, { enemyDead: enemies.filter((c) => !c.alive).length, enemyTotal: enemies.length, planted: !!r.bombPlanted, allyDead: allies.filter((c) => !c.alive).length, defused: r.reason === 'defuse', reason: r.reason });
        }
        // Tóm tắt: đặt / gỡ bom, tiền thưởng đội mình, chuỗi thua
        const lines: string[] = [];
        const bombLine = [this.roundPlanter && `Bom đặt bởi <span class="who">${this.roundPlanter}</span>`, this.roundDefuser && `gỡ bởi <span class="who">${this.roundDefuser}</span>`].filter(Boolean).join(' · ');
        if (bombLine) lines.push(bombLine);
        if (mine) lines.push(`Đội bạn nhận <b>+$${myIncome}</b>`);
        else {
          const streak = m.lossStreak[this.player.team];
          lines.push(`Đội bạn nhận <b>+$${myIncome}</b> · <span class="bad">bậc tiền thua ${streak}/5</span> · thua tiếp vòng sau sẽ nhận $${lossBonus(streak + 1)}`);
        }
        this.hud.roundSummary(lines.join('<br>'));
        if (this.player.alive) this.hud.damageReport(this.player, this.chars, 6);
      } else if (e === 'overtime') {
        this.resetEconomy = RULES.otMoney;
        this.hud.message(`Hiệp phụ!<small>Hòa ${this.match.score.blue}–${this.match.score.orange} · mỗi người $${RULES.otMoney.toLocaleString('vi-VN')} · hơn 2 vòng trước sẽ thắng</small>`, 4);
      } else if (e === 'sidesSwitched' && this.match.overtime) {
        this.hud.message('Đổi phe!<small>Hiệp phụ · giữ nguyên tiền và súng</small>', 3);
        setTimeout(() => this.announce('Switching sides!'), 3500);
      } else if (e === 'sidesSwitched') {
        this.resetEconomy = ECON.start;
        this.hud.message('Đổi phe!<small>Hết hiệp một · tiền và súng về lại từ đầu</small>', 3);
        setTimeout(() => this.announce('Switching sides!'), 3500);
      } else if (e === 'nextRound') {
        this.startRound();
      } else if (e === 'matchOver') {
        this.botChat(this.chars.filter((c) => c.team !== this.player.team), 'gg', 'all');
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
    setTimeout(() => this.announce(won ? 'Victory! Your team wins the match!' : 'Defeat. The enemy team wins the match.'), 2500);
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.onMatchEnd();
  }

  setPaused(p: boolean) {
    this.paused = p;
    // Tạm dừng: im hẳn (không còn nhạc mua đồ, tiếng bíp bom...); tiếp tục thì bật lại
    if (p) { this.audio.stopBuyMusic(); this.audio.pause(); }
    else {
      this.audio.resume().then(() => { if (this.running && !this.paused && this.match.phase === 'freeze') this.audio.startBuyMusic(); });
    }
    this.onPauseChange(p);
  }

  quit() {
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.audio.pause();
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
        const cv = this.renderer.domElement;
        this.fpsEl.textContent = `${Math.round(this.fpsFrames * 1000 / (now - this.fpsLast))} FPS
chậm nhất ${this.fpsWorst.toFixed(0)} ms
${calls} lệnh vẽ${this.resScale < 1 ? `\nđộ phân giải ${Math.round(this.resScale * 100)}%` : ''}
vẽ ${cv.width}×${cv.height}
${this.postfx.describe()}
${this.gpuName()}`;
      }
      this.fpsFrames = 0; this.fpsWorst = 0; this.fpsLast = now;
    }
    this.adaptResolution(rawDt, now);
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

  /** Card đồ họa tích hợp trong CPU (yếu): Intel, AMD Radeon Graphics / Vega trong APU, card điện thoại, vẽ bằng CPU. */
  private weakGpu(): boolean {
    return /intel|uhd|iris|radeon(\(tm\))? graphics|vega \d+ graphics|mali|adreno|powervr|apple|swiftshader|llvmpipe|basic render/i.test(this.gpuName());
  }

  private gpuLabel: string | null = null;
  /** Tên card đồ họa đang vẽ game (để so FPS giữa trình duyệt và launcher có cùng card không). */
  private gpuName(): string {
    if (this.gpuLabel === null) {
      let name = '';
      try {
        const gl = this.renderer.getContext();
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        name = String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER));
        // "ANGLE (NVIDIA, NVIDIA GeForce RTX 3050 Laptop GPU (0x000025A2) Direct3D11 vs_5_0 ps_5_0, D3D11)" → "NVIDIA GeForce RTX 3050 Laptop GPU"
        const m = /^ANGLE \([^,]*,\s*(.+?)(?:\s*\(0x[0-9a-f]+\))?(?:\s+Direct3D.*)?,/i.exec(name);
        if (m) name = m[1];
      } catch { /* trình duyệt giấu tên card */ }
      this.gpuLabel = name;
    }
    return this.gpuLabel;
  }

  /** Độ phân giải gốc theo mức chất lượng (mức Cao: theo màn hình nhưng tối đa 1,25×). */
  private basePixelRatio() {
    const q = this.settings.quality;
    return q === 'low' ? 0.75 : q === 'medium' ? 1 : Math.min(window.devicePixelRatio, 1.25);
  }

  /**
   * Độ phân giải động: FPS tụt dưới ~50 liên tục 1 giây → giảm độ phân giải 10% (thấp nhất 75%: thấp hơn thì địch ở xa nhòe).
   * Mượt ổn định (≥ ~57 FPS) 5 giây → tăng lại 5%. Vừa phải giảm thì 20 giây sau mới thử tăng.
   */
  private adaptResolution(rawDt: number, now: number) {
    if (!this.running || this.paused || this.settings.quality === 'low' || rawDt > 0.1 || rawDt <= 0) return;
    const ms = rawDt * 1000;
    this.frameEma += (ms - this.frameEma) * 0.1;
    this.slowFor = this.frameEma > 20 ? this.slowFor + rawDt : 0;
    this.fastFor = this.frameEma < 17.6 ? this.fastFor + rawDt : 0;
    // Đã hạ độ phân giải hết mức mà vẫn giật 3 giây → giảm bớt hiệu ứng nặng (khử răng cưa, bloom, bóng đổ);
    // mượt lâu (30 giây ở 100% độ phân giải) thì thử trả lại một bậc
    if (this.slowFor > 3 && this.resScale <= 0.75 && this.postfx.perf < 3 && now > this.perfBlockedUntil) {
      this.postfx.setPerf(this.postfx.perf + 1);
      this.applyShadows();
      this.slowFor = 0;
      this.perfBlockedUntil = now + 8000;
      console.info(`Máy yếu: giảm tải bậc ${this.postfx.perf}`);
      return;
    }
    if (this.fastFor > 30 && this.resScale >= 1 && this.postfx.perf > 0 && now > this.perfBlockedUntil + 60000) {
      this.postfx.setPerf(this.postfx.perf - 1);
      this.applyShadows();
      this.fastFor = 0;
      this.perfBlockedUntil = now;
      return;
    }
    let next = this.resScale;
    if (this.slowFor > 1 && this.resScale > 0.75) {
      next = Math.max(0.75, this.resScale - 0.1);
      this.upBlockedUntil = now + 20000;
    } else if (this.fastFor > 5 && this.resScale < 1 && now > this.upBlockedUntil) {
      next = Math.min(1, this.resScale + 0.05);
    }
    if (next !== this.resScale) {
      this.resScale = next;
      this.slowFor = this.fastFor = 0;
      this.renderer.setPixelRatio(this.basePixelRatio() * next);
      this.resize();
    }
  }

  private mouseLook() {
    const d = this.input.consumeMouse();
    this.frameMouse = d;
    if (this.buyMenu.open) { this.buyMenu.moveCursor(d.x, d.y, this.input.locked); this.frameMouse = { x: 0, y: 0 }; return; }
    // Bản đồ lớn (giữ M): chuột điều khiển con trỏ ảo trên bản đồ, không xoay góc nhìn
    if (this.mapOpen) {
      const k = MAP_SIZE / 850;
      this.mapCursor.x = clamp(this.mapCursor.x + d.x * k, ORIGIN, ORIGIN + MAP_SIZE);
      this.mapCursor.z = clamp(this.mapCursor.z + d.y * k, ORIGIN, ORIGIN + MAP_SIZE);
      this.frameMouse = { x: 0, y: 0 };
      return;
    }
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
      if (footstepRadius({ onGround: c.onGround, speed: c.hSpeed(), walking: c.walking, crouch: c.crouchAmt }) > 0) {
        c.footTimer += dt;
        if (c.footTimer > 0.36) {
          c.footTimer = 0;
          this.sounds.push({ pos: c.pos.clone(), radius: SOUND.step, team: c.team, sourceId: c.id, time: t, kind: 'step' });
          if (c.isPlayer) this.audio.footstep(null, 0.35);
          else if (c.pos.distanceTo(this.camera.position) < 30) this.audio.footstep(c.pos, c.team === this.player.team ? 0.5 : 1);
        }
      } else c.footTimer = 0.25;
      // Tiếp đất sau khi nhảy / rơi: có tiếng (cả khi đang đi bộ), địch nghe được
      if (c.landImpact > 0) {
        const loud = clamp((c.landImpact - 3) / 7, 0.25, 1);
        c.landImpact = 0;
        this.sounds.push({ pos: c.pos.clone(), radius: SOUND.land * (0.5 + 0.5 * loud), team: c.team, sourceId: c.id, time: t, kind: 'land' });
        if (c.isPlayer) this.audio.land(null, loud * 0.6);
        else if (c.pos.distanceTo(this.camera.position) < 30) this.audio.land(c.pos, loud);
      }
    }

    this.updateBombThrow();
    if (this.stabAt && this.time >= this.stabAt) {
      this.stabAt = 0;
      if (this.player.alive && this.player.weapon.def.kind === 'knife') this.melee(this.player, true);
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
    for (const [id, seenAt] of this.brains[this.player.team].sighted) if (t - seenAt < 0.3) this.spotted.set(id, t);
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
      if (inp.wasRightClicked() && inp.locked) this.buyMenu.clickVirtual(true);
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
    if (inp.wasPressed('KeyF') && !p.isReloading(t)) this.viewmodel.inspect();
    if (inp.wasPressed('F1')) this.quickBuy('full');
    if (inp.wasPressed('F2')) this.quickBuy('light');
    if (inp.wasPressed('KeyZ') || inp.wasPressed('KeyX')) this.playerPing();
    // Giữ M: click lên bản đồ lớn để ping (không bắn)
    if (this.mapOpen) {
      if (inp.wasClicked()) this.playerMapPing(this.mapCursor.x, this.mapCursor.z, true);
      if (inp.wasRightClicked()) this.playerMapPing(this.mapCursor.x, this.mapCursor.z, false);
      return;
    }

    // E: gỡ bom > đặt bom > nhặt súng
    if (!inp.isDown('KeyE')) this.pickupLock = false;
    if (inp.isDown('KeyE') && !p.action && !this.pickupLock) {
      if (inp.wasPressed('KeyE')) {
        const it = this.pickupCandidate(p);
        if (it) { this.takeItem(p, it, true); this.pickupLock = true; }
      }
      if (!this.pickupLock) {
        if (p.side === 'defend' && this.canDefuse(p)) this.startAction(p, 'defuse');
        else if (p.hasBomb && !this.bombThrowAt && this.canPlant(p)) this.startAction(p, 'plant');
      }
    }

    const def = p.weapon.def;
    // Chuột phải: ống ngắm / bắn loạt
    // Dao: chuột phải = đâm mạnh (chậm, sát thương lớn)
    if (def.kind === 'knife' && inp.wasRightClicked() && p.canFire(t) && this.match.phase !== 'freeze') this.startStab(p);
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
      // Phải rút chốt xong (PIN_TIME) mới ném: thả sớm thì lựu bay ngay khi rút xong
      if (!p.pinPulled && (inp.mouseLeft || inp.mouseRight) && p.canFire(t)) {
        p.pinPulled = true;
        this.pinAt = t;
        this.audio.pinPull();
      }
      if (p.pinPulled) {
        if (inp.mouseLeft && inp.mouseRight) p.throwStrength = 0.6;
        else if (inp.mouseLeft) p.throwStrength = 1;
        else if (inp.mouseRight) p.throwStrength = 0.35;
        else if (t - this.pinAt >= PIN_TIME) this.throwGrenade(p);
      }
    } else if (def.kind === 'bomb') {
      if (inp.mouseLeft && !p.action && !this.bombThrowAt && this.canPlant(p)) this.startAction(p, 'plant');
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

  /** Món c mua trong vòng này (còn bán lại được), kèm ô súng nếu là súng. */
  private purchaseOf(c: Character, id: BuyId): { p: Purchase; slot?: 'primary' | 'secondary' } | null {
    const round = this.match.round;
    if (isWeaponBuy(id) && WEAPONS[id].kind === 'grenade') return null;
    if (isWeaponBuy(id)) {
      const slot = WEAPONS[id].slot as 'primary' | 'secondary';
      const w = c.slots[slot];
      return w?.def.id === id && w.bought?.round === round ? { p: w.bought, slot } : null;
    }
    const g = [...c.gearBuys].reverse().find((x) => x.id === id && x.round === round);
    return g ? { p: g } : null;
  }
  sellable(c: Character, id: BuyId) { return !!this.purchaseOf(c, id); }

  /** Kiểm tra mua như lúc mua thật: đổi súng cùng ô đã mua trong vòng thì tính cả tiền được hoàn. */
  private checkFor(c: Character, id: BuyId) {
    const b = this.buyerOf(c);
    if (isWeaponBuy(id) && WEAPONS[id].kind !== 'grenade') {
      const old = c.slots[WEAPONS[id].slot as 'primary' | 'secondary'];
      const swap = old?.bought?.round === this.match.round ? old.bought : undefined;
      if (swap && swap.payer === c) b.money += swap.cost;
    }
    return checkBuy(id, b);
  }

  private refund(pc: Purchase) {
    pc.payer.money = addMoney(pc.payer.money, pc.cost);
    if (pc.payer === this.player) {
      const i = this.buysThisRound.lastIndexOf(pc.id as BuyId);
      if (i >= 0) this.buysThisRound.splice(i, 1);
    }
  }

  /** Bán lại món đã mua trong vòng: hoàn đủ tiền cho người đã trả. */
  sell(c: Character, id: BuyId, isPlayer: boolean): boolean {
    const found = this.purchaseOf(c, id);
    if (!found) return false;
    const { p: pc, slot } = found;
    this.refund(pc);
    if (slot === 'primary') c.slots.primary = undefined;
    else if (slot === 'secondary') c.slots.secondary = newWeapon(DEFAULT_PISTOL[c.side]);
    if (slot) {
      c.current = c.bestSlot();
      c.drawEnd = this.time + c.weapon.def.drawTime;
      c.scope = 0;
      c.reloadEnd = 0;
    } else {
      c.gearBuys.splice(c.gearBuys.indexOf(pc), 1);
      if (id === 'kit') c.kit = false;
      else if (id === 'vestHelmet') {
        c.helmet = false;
        if (!c.gearBuys.some((x) => x.id === 'vest' && x.round === pc.round)) c.armor = 0;
      } else if (id === 'vest') {
        // Bán giáp thì bán luôn mũ mua thêm trong vòng
        const helm = c.gearBuys.find((x) => x.id === 'vestHelmet' && x.round === pc.round);
        if (helm) { c.gearBuys.splice(c.gearBuys.indexOf(helm), 1); this.refund(helm); }
        c.armor = 0;
        c.helmet = false;
      }
    }
    if (isPlayer) { this.audio.cash(); this.hud.message(`<small>Đã bán ${this.itemName(id)} · hoàn $${pc.cost}</small>`, 1.2); }
    return true;
  }

  private itemName(id: BuyId) { return BUY_ITEMS.find((i) => i.id === id)?.name ?? id; }

  /**
   * Mua 1 món cho c, payer trả tiền (mặc định chính c).
   * Đổi sang súng khác cùng ô trong thời gian mua: súng vừa mua được hoàn tiền;
   * súng mang từ vòng trước thì bị vứt xuống đất (đồng đội nhặt được).
   */
  buy(c: Character, id: BuyId, isPlayer: boolean, payer: Character = c): boolean {
    const round = this.match.round;
    const gun = isWeaponBuy(id) && WEAPONS[id].kind !== 'grenade';
    const slot = gun ? WEAPONS[id as keyof typeof WEAPONS].slot as 'primary' | 'secondary' : null;
    const old = slot ? c.slots[slot] : undefined;
    const swap = old?.bought?.round === round ? old.bought : undefined;
    c.gearBuys = c.gearBuys.filter((x) => x.round === round);
    // Kiểm tra theo tiền người trả, cộng phần được hoàn nếu chính họ đã trả súng cũ
    const b = this.buyerOf(c);
    b.money = payer.money + (swap && swap.payer === payer ? swap.cost : 0);
    const chk = checkBuy(id, b);
    if (!chk.ok) {
      if (isPlayer) { this.audio.buyDenied(); this.hud.message(`<small>${chk.reason}</small>`, 1.2); }
      return false;
    }
    if (swap) this.refund(swap);
    payer.money -= chk.cost;
    const pc: Purchase = { id, cost: chk.cost, payer, round };
    if (id === 'vest') { c.armor = 100; c.gearBuys.push(pc); }
    else if (id === 'vestHelmet') { c.armor = 100; c.helmet = true; c.gearBuys.push(pc); }
    else if (id === 'kit') { c.kit = true; c.gearBuys.push(pc); }
    else if (isWeaponBuy(id)) {
      const def = WEAPONS[id];
      if (def.kind === 'grenade') {
        c.grenades.push(id as GrenadeId);
        c.refreshGrenadeSlot();
      } else {
        const slot = def.slot as 'primary' | 'secondary';
        if (old && !swap) {
          c.eye(_eye);
          this.ground.drop(old, _eye.setY(c.pos.y + 1), _v.set(Math.sin(c.yaw) * -1.5, 1, Math.cos(c.yaw) * -1.5), c.id, this.time);
        }
        const w = newWeapon(id);
        w.bought = pc;
        c.slots[slot] = w;
        c.current = slot;
        c.lastSlot = slot === 'primary' ? (c.slots.secondary ? 'secondary' : 'knife') : (c.slots.primary ? 'primary' : 'knife');
        c.drawEnd = this.time + def.drawTime;
        c.scope = 0;
        c.reloadEnd = 0;
      }
    }
    if (isPlayer && payer === c) this.buysThisRound.push(id);
    if (isPlayer || payer.isPlayer) {
      const kind = id === 'vest' || id === 'vestHelmet' ? 'gear' : id === 'kit' ? 'kit'
        : WEAPONS[id as keyof typeof WEAPONS].kind === 'grenade' ? 'grenade'
        : WEAPONS[id as keyof typeof WEAPONS].slot === 'secondary' ? 'pistol' : 'gun';
      this.audio.buySound(kind);
    }
    return true;
  }

  /** Chuột phải trong menu: nhờ đồng đội giàu nhất (đủ tiền) mua súng này cho mình. */
  private requestBuy(id: BuyId) {
    const p = this.player;
    const fail = (text: string) => { this.audio.beep(220, 0.08, 0.1); this.hud.message(`<small>${text}</small>`, 1.6); };
    if (!isWeaponBuy(id) || WEAPONS[id].kind === 'grenade') return fail('Chỉ nhờ đồng đội mua súng được');
    const pre = checkBuy(id, { ...this.buyerOf(p), money: Number.MAX_SAFE_INTEGER });
    if (!pre.ok) return fail(pre.reason ?? 'Không mua được');
    const mate = this.chars
      .filter((c) => c.team === p.team && c !== p && c.alive && c.money >= pre.cost)
      .sort((a, b) => b.money - a.money)[0];
    if (!mate) return fail(`Không đồng đội nào đủ $${pre.cost} để mua ${this.itemName(id)}`);
    if (this.buy(p, id, false, mate)) { this.hud.radio(mate.name, radioVi(`Dropped you a ${this.itemName(id)}!`)); this.voice.say('Got you a gun!', mate.id); }
  }

  /** Giọng dẫn trận tiếng Anh; máy không có giọng thì kêu chuông. */
  private announce(text: string) {
    if (this.settings.voice !== 'on') return;
    if (!this.voice.announce(text)) this.audio.chime();
  }

  // ───────────────────────── Ping ─────────────────────────

  private lastPing = 0;
  /** Con trỏ ảo trên bản đồ lớn (toạ độ thế giới) và bản đồ lớn đang hiện hay không. */
  private mapCursor = { x: 0, z: 0 };
  private mapShown = false;
  /** Đang giữ M để xem bản đồ lớn. */
  private get mapOpen() { return this.input.isDown('KeyM') && this.player.alive && !this.buyMenu.open && this.input.locked; }

  /**
   * Người chơi gửi chat. Chat đội: đồng đội AI hiểu lệnh đơn giản ("rush B", "giữ A", "cứu", "theo tôi") và làm theo
   * như khi ping bản đồ; chat 2 đội: bot đối thủ thỉnh thoảng đáp lại.
   */
  private playerChat(text: string, scope: ChatScope) {
    const p = this.player;
    this.chat.add(p.name, text, scope, p.team, true);
    if (scope === 'all') {
      const r = enemyReply(text);
      if (r) this.botChat(this.chars.filter((c) => c.team !== p.team), r, 'all');
      return;
    }
    let cmd = parseCommand(text);
    if (cmd && (!p.alive || this.match.phase !== 'live')) cmd = null;
    if (cmd) {
      const brain = this.brains[p.team];
      const at = cmd.kind === 'site'
        ? new THREE.Vector3(this.map.siteCenters[cmd.site].x, 1.2, this.map.siteCenters[cmd.site].z)
        : p.pos.clone().setY(1.2);
      const coming = brain.playerCall(this, p, at, false);
      this.pings.add(at, 'spot', p.id, cmd.kind === 'site' ? `Site ${cmd.site}` : 'Theo tôi');
      if (!coming.length) cmd = null;
    }
    const r = teamReply(text, cmd, this.match.sideOf[p.team]);
    if (r) this.botChat(this.chars.filter((c) => c.team === p.team && c !== p), r, 'team');
  }

  /** Một bot (ưu tiên còn sống) trong `from` chat sau 0,8–2 giây. */
  private botChat(from: Character[], text: string, scope: ChatScope) {
    const pool = from.filter((c) => c.alive).length ? from.filter((c) => c.alive) : from;
    const c = pool[Math.floor(Math.random() * pool.length)];
    if (!c) return;
    setTimeout(() => { if (this.chat) this.chat.add(c.name, text, scope, c.team); }, 800 + Math.random() * 1200);
  }

  /**
   * Ping trên bản đồ lớn. Chuột trái: báo có địch ở đó; chuột phải: đi tới đó.
   * Cả hai: đồng đội AI gần nhất tới cùng; ping vào khu bom khi đang tấn công thì cả đội đánh khu đó.
   */
  private playerMapPing(x: number, z: number, enemy: boolean) {
    const p = this.player;
    const now = performance.now();
    if (!p.alive || now - this.lastPing < 400) return;
    this.lastPing = now;
    const brain = this.brains[p.team];
    const at = new THREE.Vector3(x, 1.2, z);
    const place = brain.placeName(x, z);
    this.pings.add(at, enemy ? 'enemy' : 'spot', p.id, enemy ? 'Địch' : placeVi(place));
    const coming = brain.playerCall(this, p, at, enemy);
    const en = enemy ? `Enemy ${place}! Come with me!` : `Go ${place}, with me!`;
    this.hud.radio(p.name, radioVi(en), true);
    this.voice.say(en, p.id, true);
    this.audio.beep(enemy ? 990 : 740, 0.07, 0.12);
    const m = coming[0];
    if (!m) return;
    const ren = coming.length >= 3 ? `Copy, all of us going ${place}!` : enemy ? `Copy, coming to ${place}!` : `On my way to ${place}!`;
    setTimeout(() => {
      if (!m.alive || !this.running) return;
      this.hud.radio(m.name, radioVi(ren));
      this.voice.say(ren, m.id);
    }, 700);
  }

  /**
   * Z: ping chỗ đang nhìn. Có địch gần tâm ngắm (nhìn thấy được) thì báo địch,
   * không thì đánh dấu vị trí. Kèm giọng tiếng Anh và đồng đội AI đáp lại.
   */
  /**
   * Địch mà tâm ngắm đang chỉ vào hoặc ở sát bên (trong khoảng bằng nửa bề ngang người + 1,5°), thật sự nhìn thấy:
   * không bị tường che, không bị khói che. Chỉ dùng để vẽ viền đỏ, không lộ thông tin gì thêm.
   */
  private aimTarget(view: Character): Character | null {
    view.eye(_eye);
    dirFromAngles(view.yaw, view.pitch, _dir);
    let best: Character | null = null, bestScore = 1;
    for (const c of this.chars) {
      if (!c.alive || c.team === view.team) continue;
      for (const h of [0.45, 0.95, 1.35, 1.62]) {
        _v.set(c.pos.x, c.pos.y + h, c.pos.z).sub(_eye);
        const d = _v.length();
        if (d > 120 || d < 0.5) continue;
        const ang = Math.acos(Math.min(1, _v.dot(_dir) / d));
        const score = ang / (Math.atan(0.3 / d) + 1.5 * DEG);
        if (score >= bestScore) continue;
        _w.set(c.pos.x, c.pos.y + h, c.pos.z);
        if (!lineOfSight(this.boxes, _eye, _w) || this.grenades.smokeBlocks(_eye, _w, this.time)) continue;
        bestScore = score; best = c;
      }
    }
    return best;
  }

  private playerPing() {
    const p = this.player;
    const now = performance.now();
    if (!p.alive || now - this.lastPing < 600) return;
    this.lastPing = now;
    p.eye(_eye);
    dirFromAngles(p.yaw, p.pitch, _dir);
    // Địch trong góc 5° quanh tâm ngắm và không bị che
    let enemy: Character | null = null, bestCos = Math.cos(5 * DEG);
    for (const c of this.chars) {
      if (!c.alive || c.team === p.team) continue;
      _v.set(c.pos.x, c.pos.y + 1.3, c.pos.z).sub(_eye);
      const d = _v.length();
      const cos = _v.dot(_dir) / d;
      if (cos > bestCos && d < 80 && lineOfSight(this.boxes, _eye, _w.set(c.pos.x, c.pos.y + 1.3, c.pos.z)) && !this.grenades.smokeBlocks(_eye, _w, this.time)) {
        bestCos = cos; enemy = c;
      }
    }
    const brain = this.brains[p.team];
    let at: THREE.Vector3;
    if (enemy) {
      at = enemy.pos.clone().setY(enemy.pos.y + 2.1);
      this.spotted.set(enemy.id, this.time + 3); // hiện trên radar đội mình thêm vài giây
      brain.report(enemy, enemy.pos, this.time); // bot đồng đội biết vị trí địch
    } else {
      const hit = raycastWorld(this.boxes, _eye, _dir, 80);
      at = _eye.clone().addScaledVector(_dir, hit ? Math.max(0, hit.t - 0.2) : 25);
    }
    const place = brain.placeName(at.x, at.z);
    const en = enemy ? `Enemy spotted, ${place}!` : `Watch ${place}!`;
    this.pings.add(at, enemy ? 'enemy' : 'spot', p.id, enemy ? 'Địch' : placeVi(place));
    this.hud.radio(p.name, radioVi(en), true);
    this.voice.say(en, p.id, true);
    this.audio.beep(enemy ? 990 : 740, 0.07, 0.12);
    // Một đồng đội AI đáp lại
    const mates = this.chars.filter((c) => c.team === p.team && c !== p && c.alive);
    if (mates.length && Math.random() < 0.6) {
      const m = mates[Math.floor(Math.random() * mates.length)];
      const ren = enemy ? (Math.random() < 0.5 ? 'Copy, I see them!' : 'On my way!') : (Math.random() < 0.5 ? 'Copy that!' : "I'll watch it!");
      setTimeout(() => {
        if (!m.alive || !this.running) return;
        this.hud.radio(m.name, radioVi(ren));
        this.voice.say(ren, m.id);
      }, 900);
    }
  }

  /** Mua lại như vòng trước. */
  /**
   * Mua nhanh. full: súng chính tốt nhất mà vẫn đủ tiền mua giáp + mũ, rồi giáp, bộ gỡ bom (phòng thủ),
   * lựu khói, chớp, nổ. light: giáp (+ mũ nếu đủ) và lựu chớp, lựu khói.
   */
  private quickBuy(kind: 'full' | 'light') {
    if (!this.canPlayerBuy()) return;
    const p = this.player;
    const bought: string[] = [];
    const tryBuy = (id: BuyId) => { if (this.checkFor(p, id).ok && this.buy(p, id, true)) bought.push(this.itemName(id)); };
    const armorCost = () => (this.checkFor(p, 'vestHelmet').ok ? this.checkFor(p, 'vestHelmet').cost : 0);
    if (kind === 'full' && !p.slots.primary) {
      const side = p.side;
      const pool = BUY_ITEMS.filter((i) => (i.group === 'rifle' || i.group === 'smg') && (i.side === 'both' || i.side === side) && !WEAPONS[i.id as keyof typeof WEAPONS].scope)
        .sort((a, b) => (a.group === b.group ? 0 : a.group === 'rifle' ? -1 : 1) || WEAPONS[b.id as keyof typeof WEAPONS].price - WEAPONS[a.id as keyof typeof WEAPONS].price);
      const pick = pool.find((i) => this.checkFor(p, i.id).ok && p.money >= this.checkFor(p, i.id).cost + armorCost())
        ?? pool.find((i) => this.checkFor(p, i.id).ok);
      if (pick) tryBuy(pick.id);
    }
    if (this.checkFor(p, 'vestHelmet').ok) tryBuy('vestHelmet'); else tryBuy('vest');
    if (kind === 'full' && p.side === 'defend') tryBuy('kit');
    const nades: BuyId[] = kind === 'full' ? ['luuKhoi', 'luuChop', 'luuNo'] : ['luuChop', 'luuKhoi'];
    for (const id of nades) tryBuy(id);
    this.hud.message(bought.length ? `<small>Mua nhanh: ${bought.join(' · ')}</small>` : '<small>Không đủ tiền mua thêm</small>', 1.8);
    if (!bought.length) this.audio.buyDenied();
  }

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
      c.plantDigit = -1;
      this.audio.click(c.isPlayer ? null : c.pos, 1500);
      // Tiếng đặt bom: phe Phòng thủ gần đó nghe thấy
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.plant, team: c.team, sourceId: c.id, time: t, kind: 'plant' });
    } else {
      if (!this.canDefuse(c)) return false;
      c.scope = 0;
      c.action = { kind, start: t, end: t + (c.kit ? RULES.defuseKitTime : RULES.defuseTime) };
      this.bomb.defuser = c;
      this.audio.click(c.isPlayer ? null : c.pos, 1100);
      // Tiếng gỡ bom: phe Tấn công gần đó nghe thấy
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.defuse, team: c.team, sourceId: c.id, time: t, kind: 'defuse' });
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
      if (a.kind === 'plant') {
        // Gõ mã: mỗi chữ số một tiếng bíp (đồng bộ với hoạt ảnh tay trên bom)
        const typing = ((t - a.start) / (a.end - a.start) - 0.2) / 0.75;
        const digit = Math.floor(typing * PLANT_DIGITS + 1e-6);
        if (typing >= 0 && digit < PLANT_DIGITS && digit !== (c.plantDigit ?? -1)) {
          c.plantDigit = digit;
          this.audio.click(c.isPlayer ? null : c.pos, 1700 + (digit % 3) * 180);
        }
      }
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
    this.roundPlanter = c.isPlayer ? 'Bạn' : c.name;
    this.bomb = { state: 'planted', carrier: null, pos: new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z), site: this.inBombsite(c.pos.x, c.pos.z), defuser: null };
    this.bombMesh.position.copy(this.bomb.pos);
    this.bombMesh.rotation.y = c.yaw;
    this.bombMesh.visible = true;
    this.nextBeep = this.time;
    this.hud.message(`<span style="color:#ff5a4a">Bom đã đặt</span><small>Khu ${this.bomb.site} · ${c.name}</small>`, 3);
    this.announce('The bomb has been planted!');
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
    this.roundDefuser = c.isPlayer ? 'Bạn' : c.name;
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
      const dmg = BOMB_BLAST.damage * Math.exp(-(d * d) / (2 * BOMB_BLAST.sigma * BOMB_BLAST.sigma));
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

  private dropItem(c: Character, slot: Slot, speed: number, aim = false) {
    const w = c.slots[slot];
    if (!w) return null;
    delete c.slots[slot];
    c.eye(_eye);
    // aim: ném theo hướng nhìn (lên cao được), không thì thả hơi chếch lên trước mặt
    dirFromAngles(c.yaw, aim ? clamp(c.pitch, -0.6, 0.7) + 0.12 : Math.min(c.pitch, 0.2) + 0.15, _dir);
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
    if (s === 'bomb' && c.isPlayer) {
      // Ném bom: vung tay trước, bom rời tay ở giữa động tác
      if (this.bombThrowAt || c.action || this.time < c.drawEnd) return;
      this.bombThrowAt = this.time + ViewModel.BOMB_THROW_TIME * 0.5;
      this.viewmodel.throwBomb();
      this.audio.whoosh();
      return;
    }
    this.dropItem(c, s, s === 'bomb' ? 7 : 4.5, s === 'bomb');
  }

  /** Gọi mỗi tick: thả bom khi động tác ném của người chơi tới lúc rời tay. */
  private updateBombThrow() {
    if (!this.bombThrowAt || this.time < this.bombThrowAt) return;
    this.bombThrowAt = 0;
    const p = this.player;
    if (!p.alive || !p.hasBomb || p.current !== 'bomb') return;
    if (this.dropItem(p, 'bomb', 7.5, true)) this.hud.message('<small>Đã ném bom</small>', 1.2);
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
    if (c.isPlayer || this.isSpectating(c)) { this.viewmodel.throwGrenade(type); this.audio.whoosh(); }
    this.audio.click(c.isPlayer ? null : c.pos, 600);
    this.sounds.push({ pos: c.pos.clone(), radius: SOUND.pin, team: c.team, sourceId: c.id, time: this.time, kind: 'pin' });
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
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      const src = _w.set(pos.x, pos.y + 0.3, pos.z);
      let damaged = 0;
      for (const c of this.chars) {
        if (!c.alive || (c.team === owner.team && c !== owner)) continue;
        const target = _v.set(c.pos.x, c.pos.y + c.height() * 0.6, c.pos.z);
        const d = target.distanceTo(src);
        if (d > GRENADE_RULES.heRadius || !lineOfSight(this.boxes, src, target)) continue;
        const dmg = GRENADE_RULES.heDamage * Math.pow(1 - d / GRENADE_RULES.heRadius, 1.2);
        if (c.team !== owner.team) damaged++;
        this.applyDamage(owner, c, WEAPONS.luuNo, dmg, 0.575, 'chest', 0);
      }
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged, fizzled }, t);
    } else if (type === 'luuChop') {
      this.effects.burst(pos, _n, 0xffffff, 18, 6, 0.06);
      this.effects.muzzleFlash(pos, this.camera);
      this.audio.flashbang(pos);
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      const src = _w.set(pos.x, pos.y + 0.15, pos.z);
      let blinded = 0;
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
        if (c.team !== owner.team && dur >= LINEUPS.flashMinBlind) blinded++;
      }
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded, damaged: 0, fizzled }, t);
    } else if (type === 'luuKhoi') {
      // Tiếng khói bung: phe kia nghe thấy → biết sắp bị ập vào khu này
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged: 0, fizzled }, t);
    } else if (type === 'luuChay') {
      this.effects.burst(pos, _n, 0xff8a1a, fizzled ? 8 : 20, 4, 0.07);
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged: 0, fizzled }, t);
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
      if (whole > 0) {
        this.applyDamage(f.owner, c, WEAPONS.luuChay, whole, 1, 'legs', 0, true);
        if (c.team !== f.owner.team) this.brains[f.owner.team].fireHit(f.owner);
      }
    }
  }

  smokeBlocks(a: THREE.Vector3, b: THREE.Vector3) { return this.grenades.smokeBlocks(a, b, this.time); }

  /** Vị trí kẻ bắn mà nạn nhân đoán được: đúng hướng ±15°, khoảng cách ±25% (không gian lận). */
  private guessFrom(vic: Character, att: Character): THREE.Vector3 {
    const g = hear([], { x: vic.pos.x, y: vic.pos.y + 1.6, z: vic.pos.z }, att.pos, Infinity);
    return g ? new THREE.Vector3(g.pos.x, att.pos.y, g.pos.z) : att.pos.clone();
  }
  inFire(x: number, y: number, z: number) { return !!this.grenades.fireAt(x, y, z); }

  // ───────────────────────── Bắn súng ─────────────────────────

  switchWeapon(c: Character, slot: Slot) {
    c.switchTo(slot, this.time);
  }

  startReload(c: Character) {
    if (c.startReload(this.time)) {
      this.audio.reload(c.isPlayer ? null : c.pos);
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.reload, team: c.team, sourceId: c.id, time: this.time, kind: 'reload' });
    }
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
    // Súng quay nòng: bắn liền mạch thì nhanh dần, ngừng bắn là quay về chậm
    if (def.spinUp) {
      const gap = t - c.lastShotTime;
      c.spin = gap < 0.3 ? Math.min(1, c.spin + gap / def.spinUp.time) : 0;
    }
    c.lastShotTime = t;
    c.nextFire = t + 60 / currentRpm(def, c.spin, c.scope > 0);
    // Súng bắn tỉa: bắn xong bỏ ống, kéo khóa nòng rồi ngắm lại
    if (def.scope && c.scope > 0 && !def.scope.keep) { c.rescopeLevel = c.scope; c.rescopeAt = c.nextFire; c.scope = 0; }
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
    if (c.isPlayer || this.isSpectating(c)) {
      // Góc nhìn thứ nhất (của mình hoặc bot đang được xem): lửa nòng + giật trên tay súng
      this.viewmodel.onShot();
      // Vệt đạn xuất phát đúng chỗ đầu nòng đang hiện trên màn hình: lấy vị trí đầu nòng của tay súng (camera riêng)
      // rồi chiếu ngược ra cảnh theo camera cảnh, cùng khoảng cách tới mắt
      const ndc = this.viewmodel.muzzleNdc(_w);
      if (ndc) {
        const dist = ndc.z;
        muzzle.set(ndc.x, ndc.y, 0.5).unproject(this.camera).sub(this.camera.position).normalize()
          .multiplyScalar(Math.max(this.camera.near * 2, dist)).add(this.camera.position);
      } else muzzle.copy(this.camera.position).add(new THREE.Vector3(0.2, -0.2, -0.6).applyQuaternion(this.camera.quaternion));
      if (!c.isPlayer || Math.random() < 0.35) this.effects.tracer(muzzle, end);
      // Ánh lửa đầu nòng chiếu lên cảnh xung quanh (tường, đất) như khi bot bắn
      if (def.sound !== 'silenced') this.effects.muzzleLight(muzzle);
      this.audio.shot(def.sound, null);
    } else {
      model.muzzleWorld(muzzle);
      this.effects.tracer(muzzle, end);
      if (!this.isSpectating(c) && def.sound !== 'silenced') this.effects.muzzleFlash(muzzle, this.camera);
      this.audio.shot(def.sound, this.isSpectating(c) ? null : muzzle);
    }
    this.sounds.push({ pos: c.pos.clone(), radius: def.sound === 'silenced' ? SOUND.silenced : def.soundRadius, team: c.team, sourceId: c.id, time: t, kind: 'shot' });
  }

  /** Một đường đạn (có xuyên vật mỏng). Trả về điểm cuối để vẽ vệt đạn. */
  private traceShot(c: Character, def: WeaponDef, eye: THREE.Vector3, dir: THREE.Vector3, sound: boolean): THREE.Vector3 {
    const tr = traceBullet(this.boxes, eye, dir, def.range, def.penetration);
    let maxT = tr.stopT;
    let victim: Character | null = null, group: HitGroup = 'chest';
    const ff = this.settings.ff === 'on';
    for (const o of this.chars) {
      if (!o.alive || o === c || (o.team === c.team && !ff)) continue;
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

  /** Bắt đầu đòn đâm: động tác kéo về rồi thọc tới, sát thương tính lúc lưỡi đâm ra. */
  private startStab(c: Character) {
    const t = this.time;
    c.nextFire = t + KNIFE_HEAVY_TIME + 0.15;
    c.lastShotTime = t;
    this.viewmodel.knifeSwing(true);
    this.stabAt = t + KNIFE_HEAVY_TIME * 0.4;
  }

  /** heavy = đòn đâm (chuột phải): 65 trước mặt / 180 sau lưng, tầm ngắn hơn. Chém thường: 40 / 90. */
  private melee(c: Character, heavy = false) {
    const t = this.time;
    if (!heavy) {
      c.nextFire = t + 60 / c.weapon.def.rpm;
      c.lastShotTime = t;
      if (c.isPlayer || this.isSpectating(c)) this.viewmodel.knifeSwing(false);
    }
    this.audio.shot('knife', c.isPlayer ? null : c.pos);
    dirFromAngles(c.yaw, c.pitch, _dir);
    c.eye(_eye);
    let best: Character | null = null, bestT = heavy ? 1.5 : c.weapon.def.range, grp: HitGroup = 'chest';
    const wall = raycastWorld(this.boxes, _eye, _dir, bestT);
    if (wall) bestT = wall.t;
    const ff = this.settings.ff === 'on';
    for (const o of this.chars) {
      if (!o.alive || o === c || (o.team === c.team && !ff)) continue;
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
      const dmg = heavy ? (back ? 180 : 65) : (back ? 90 : def.damage);
      this.applyDamage(c, best, def, dmg, def.armorPen, grp, bestT);
    } else if (wall) {
      // Chém vào tường: để lại vết dao
      _v.copy(_eye).addScaledVector(_dir, wall.t);
      _n.set(wall.nx, wall.ny, wall.nz);
      const kind = wall.box?.kind ?? 'floor';
      this.effects.slash(_v, _n, kind, heavy);
      if (_v.distanceTo(this.camera.position) < 25) this.audio.knifeWall(c.isPlayer ? null : _v, kind === 'car' || kind === 'truck' || kind === 'moto');
    }
  }

  /** Gây sát thương; raw = bỏ qua vùng trúng và giáp (lửa). */
  private applyDamage(att: Character, vic: Character, def: WeaponDef, base: number, armorPen: number, group: HitGroup, dist: number, raw = false) {
    if (!vic.alive) return;
    if (att !== vic && att.team === vic.team && !raw) base *= 0.5; // bắn trúng đồng đội: nửa sát thương
    const r = raw ? { health: Math.floor(base), armor: 0 }
      : computeDamage({ base, armorPen, rangeMod: def.rangeMod, distance: dist, group, armor: vic.armor, helmet: vic.helmet });
    const dealt = Math.min(r.health, Math.max(0, vic.health));
    if (att !== vic && dealt > 0) {
      const g = att.dmgGiven.get(vic.id) ?? { dmg: 0, hits: 0 };
      g.dmg += dealt; g.hits++; att.dmgGiven.set(vic.id, g);
      const tk = vic.dmgTaken.get(att.id) ?? { dmg: 0, hits: 0 };
      tk.dmg += dealt; tk.hits++; vic.dmgTaken.set(att.id, tk);
    }
    // Trúng đạn thì khựng lại (chậm đi rồi hồi dần) — không chạy thoát được khi đang bị bắn
    if (!raw && dealt > 0) {
      const tg = 0.35 + 0.35 * Math.min(1, dealt / 45);
      vic.tag = Math.max(vic.tag, tg);
      if (vic.onGround) { vic.vel.x *= 1 - tg * 0.7; vic.vel.z *= 1 - tg * 0.7; }
    }
    vic.health -= r.health;
    vic.armor = Math.max(0, vic.armor - r.armor);
    if (vic.armor === 0) vic.helmet = false;
    vic.lastHurtTime = this.time;
    vic.lastHurtFrom.copy(att.pos);
    vic.damageThisRound.set(att.id, (vic.damageThisRound.get(att.id) ?? 0) + r.health);
    if (att.team !== vic.team) att.damageDealt += Math.min(r.health, Math.max(0, vic.health + r.health));
    // Nạn nhân chỉ biết HƯỚNG bị bắn (sai số như nghe), không biết chính xác vị trí kẻ bắn
    if (att.team !== vic.team && att !== vic) this.brains[vic.team].report(att, this.guessFrom(vic, att), this.time, 'hurt');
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
    let assister: Character | null = null;
    if (att && att !== vic && att.team !== vic.team) {
      att.kills++;
      att.roundKills++;
      if (head) att.headshots++;
      att.money = addMoney(att.money, def.killReward);
      if (att.isPlayer) this.hud.moneyGain(def.killReward);
      // Biểu tượng hạ gục: của mình, hoặc của người đang được xem khi mình đã chết
      if (att.isPlayer || this.isSpectating(att)) {
        this.hud.killBanner(att.roundKills, head);
        this.audio.killSound(att.roundKills, head);
      }
      let best = 0;
      for (const [id, dmg] of vic.damageThisRound) {
        if (id === att.id || dmg < 40) continue;
        const a = this.chars.find((c) => c.id === id);
        if (a && a.team !== vic.team) {
          a.assists++;
          // Bảng hạ gục ghi người hỗ trợ gây nhiều sát thương nhất
          if (dmg > best) { best = dmg; assister = a; }
        }
      }
      this.brains[att.team].forget(vic.id);
      // Đồng đội nạn nhân biết HƯỚNG kẻ vừa hạ (người ngã báo lại) → đổi mạng
      const guess = this.guessFrom(vic, att);
      this.brains[vic.team].report(att, guess, this.time, 'hurt');
      this.brains[vic.team].onDeath(this, this.bots.filter((b) => b.c.team === vic.team), vic, att, guess);
      this.brains[att.team].onKill(att, this);
    }
    if (att && att !== vic && att.team === vic.team) {
      att.money = Math.max(0, att.money - TEAMKILL_PENALTY);
      if (att.isPlayer) this.hud.message(`<span style="color:#ff6b5b">Bạn đã hạ đồng đội</span><small>Phạt -$${TEAMKILL_PENALTY}</small>`, 2.5);
    }
    this.hud.kill(att && att !== vic ? att : null, vic, def.name, head, !!att?.isPlayer || vic.isPlayer || !!assister?.isPlayer, assister);
    if (vic.isPlayer) {
      this.buyMenu.show(false);
      // Giữ bảng sát thương tới hết vòng (đầu vòng sau mới ẩn)
      this.hud.damageReport(vic, this.chars, 0);
    } else if (!this.player.alive) {
      // Đã nằm xuống: cập nhật bảng khi có người khác ngã (gạch tên)
      this.hud.damageReport(this.player, this.chars, 0);
    }
    if (vic.isPlayer) {
      this.hud.message(att && att !== vic ? `Bạn đã bị hạ<small>bởi ${att.name} · ${def.name}${head ? ' · trúng đầu' : ''}</small>` : `Bạn đã bị hạ<small>${def.name}</small>`, 3);
    }
  }

  // ───────────────────────── Hiển thị ─────────────────────────

  private spectateTarget(): Character {
    if (this.player.alive || this.match.phase === 'over') return this.player;
    // Chờ 1,5 giây xem xác mình rồi chuyển sang đồng đội
    if (this.time - this.player.deathTime < 1.5) return this.player;
    // Đội mình thua (hoặc hết người): camera thứ ba nhìn xuống chỗ mình nằm xuống
    if (this.teamLost()) return this.player;
    const pool = this.chars.filter((c) => c.alive && c.team === this.player.team);
    return pool[this.specIdx % pool.length];
  }

  /** Đội người chơi đã thua vòng này, hoặc không còn ai sống. */
  private teamLost() {
    const m = this.match, team = this.player.team;
    if (m.phase === 'end' && m.lastRound && m.lastRound.winner !== team) return true;
    return !this.chars.some((c) => c.alive && c.team === team);
  }

  /** Camera thứ ba khi đội thua: bay lên cao, xoay chậm quanh xác người chơi, nhìn xuống. */
  private deathCam = { active: false, angle: 0, pos: new THREE.Vector3() };
  private updateDeathCam(p: Character, dt: number) {
    const dc = this.deathCam;
    const body = _w.set(p.pos.x, p.pos.y + 0.3, p.pos.z);
    if (!dc.active) {
      dc.active = true;
      dc.angle = p.yaw;
      dc.pos.copy(this.camera.position);
    }
    dc.angle += dt * 0.18;
    // Hướng từ xác lên chỗ đặt camera (chếch 50°), lùi lại nếu vướng tường/mái
    _dir.set(Math.sin(dc.angle) * 0.64, 0.77, Math.cos(dc.angle) * 0.64);
    const want = 7.5;
    const hit = raycastWorld(this.boxes, body, _dir, want);
    const dist = hit ? Math.max(1.2, hit.t - 0.4) : want;
    _v.copy(body).addScaledVector(_dir, dist);
    dc.pos.lerp(_v, Math.min(1, dt * 2.2));
    this.camera.position.copy(dc.pos);
    this.camera.lookAt(body);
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
      // Ngắm qua thước ngắm (súng máy): chỉ phóng nhẹ, vẫn thấy súng và tâm, không che ống kính
      const lens = scoped && view.weapon.def.scope!.sight !== 'iron';
      const fov = scoped ? view.weapon.def.scope!.fov[view.scope - 1] : this.settings.fov;
      if (this.camera.fov !== fov) { this.camera.fov = fov; this.camera.updateProjectionMatrix(); }
      if (view === p && !p.alive) {
        // Góc nhìn xác: lùi ra sau, nhìn xuống
        this.camera.position.y += 2.2;
        this.camera.position.x += Math.sin(p.yaw) * 2.5;
        this.camera.position.z += Math.cos(p.yaw) * 2.5;
        this.camera.rotation.set(-0.6, p.yaw, 0);
        if (this.time - p.deathTime >= 1.5 && this.teamLost()) this.updateDeathCam(p, dt);
        else this.deathCam.active = false;
      } else {
        this.deathCam.active = false;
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

      // Nhân vật (địch đang dưới tâm ngắm có viền đỏ mảnh)
      const aimed = view.alive && !this.mapOpen ? this.aimTarget(view) : null;
      setOutlineScale(this.camera.fov, this.renderer.domElement.clientHeight || window.innerHeight);
      for (const c of this.chars) {
        const m = this.models.get(c.id)!;
        if (c === view && c.alive) { m.root.visible = false; continue; }
        if (c.isPlayer && c.alive) { m.root.visible = false; continue; }
        if ('setOutline' in m) m.setOutline(c === aimed);
        m.update(c, alpha, dt, this.time);
      }
      // Tay súng
      const showVm = view.alive && !lens;
      this.viewmodel.root.visible = showVm;
      if (showVm) this.viewmodel.update(view, dt, this.time, view === p ? this.frameMouse.x : 0, view === p ? this.frameMouse.y : 0);
      this.grenades.animate(this.time);
      this.updateBombVisual(dt);

      // HUD
      const sideLabel = this.match.sideOf[p.team] === 'attack' ? 'Phe Tấn công' : 'Phe Phòng thủ';
      this.hud.updateTop(this.match, this.chars, p.team);
      this.hud.updateVitals(view, this.time, view === p ? sideLabel : `Đang xem: ${view.name}`);
      const k = view.weapon.def.kind;
      // Súng ngắm cũng có tâm khi chưa bật ống (khoảng hở của tâm cho thấy độ tản); dao cũng có tâm
      this.hud.setCrosshair(view.inaccuracy(), this.camera.fov, view.alive && !lens && k !== 'bomb' && !this.buyMenu.open);
      this.hud.scope(lens);
      this.hud.setSpectate(!p.alive && view !== p ? `Đang xem ${view.name} · Click để đổi người` : this.deathCam.active ? 'Đội bạn đã thua vòng này' : '');
      const z = zoneAt(this.map, view.pos.x, view.pos.z);
      this.hud.setZone(z ? z.name : '');
      this.hud.scoreboard(this.input.isDown('Tab'), this.chars, this.match, p.team);
      // Bom trên radar: phe Tấn công luôn biết; phe Phòng thủ chỉ biết khi bom đã đặt
      const attackView = this.match.sideOf[p.team] === 'attack';
      const b = this.bomb;
      const bombRadar = (b.state === 'planted') || (attackView && b.state === 'dropped') ? { x: b.pos.x, z: b.pos.z, planted: b.state === 'planted' } : null;
      this.hud.drawRadar(view, view.yaw, this.chars, (c) => this.time - (this.spotted.get(c.id) ?? -10) < 2, bombRadar, this.pings.list);
      this.pings.update(this.camera, this.camera.position);
      // Bản đồ lớn (giữ M): mở ra thì con trỏ bắt đầu ở chỗ mình đứng
      const open = this.mapOpen;
      if (open !== this.mapShown) {
        this.mapShown = open;
        this.hud.showBigMap(open);
        if (open) { this.mapCursor.x = p.pos.x; this.mapCursor.z = p.pos.z; }
      }
      if (open) this.hud.drawBigMap(p, this.chars, (c) => this.time - (this.spotted.get(c.id) ?? -10) < 2, bombRadar, this.pings.list, this.mapCursor);
      // Thanh tiến trình đặt / gỡ bom
      const a = view.action;
      if (a) this.hud.progress(a.kind === 'plant' ? 'Đang đặt bom…' : `Đang gỡ bom…${view.kit ? ' (bộ gỡ bom)' : ''}`, (this.time - a.start) / (a.end - a.start));
      else this.hud.progress(null);
      this.hints(p);
      const buyLeft = this.match.phase === 'freeze' ? this.match.timeLeft + RULES.buyTime : RULES.buyTime - this.match.roundElapsed;
      this.hud.buyHint(this.canPlayerBuy() && !this.buyMenu.open ? `B: mua đồ · còn ${Math.ceil(buyLeft)} giây` : '');
      if (this.buyMenu.open) this.buyMenu.refresh(this.buyerOf(p), buyLeft, (id) => p.slots.primary?.def.id === id || p.slots.secondary?.def.id === id, (id) => this.purchaseOf(p, id)?.p.cost ?? 0, (id) => this.checkFor(p, id));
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
    // Bóng đổ vẽ lại 30 lần/giây (mọi mức) — mắt khó nhận ra, đỡ gần một nửa tải bóng
    if (this.shadowFrame % 2 === 0 || !this.running) this.renderer.shadowMap.needsUpdate = true;
    this.sky?.position.copy(this.camera.position);
    if (this.skyMat) this.skyMat.uniforms.time.value = performance.now() / 1000;
    this.postfx.render(this.running, performance.now() / 1000);
    this.blackWatch();
  }

  /** Báo cho giao diện khi game tự đổi cài đặt (để lưu lại và cập nhật nút). */
  onSettingsChanged: () => void = () => {};
  private blackNext = 0;
  private blackCount = 0;
  /**
   * Lưới an toàn: có card (vd. một số card NVIDIA đời mới) vẽ hậu kỳ ra màn hình đen xì. Cứ 1,5 giây kiểm tra ảnh
   * một lần; đen tuyệt đối 3 lần liền → tắt bớt một bậc hiệu ứng nghi gây lỗi (giữ nguyên mức đồ họa đã chọn),
   * nhớ bậc đó cho card này. Đã vẽ thẳng không hậu kỳ mà vẫn đen thì mới hạ xuống mức Thấp.
   */
  private blackWatch() {
    if (this.settings.quality === 'low') { this.blackCount = 0; return; }
    const now = performance.now();
    if (now < this.blackNext) return;
    this.blackNext = now + 1500;
    if (!this.postfx.isBlack()) { this.blackCount = 0; return; }
    if (++this.blackCount < 3) return;
    this.blackCount = 0;
    const gpu = this.gpuName();
    if (this.postfx.safe < PostFX.SAFE_MAX) {
      const lv = this.postfx.safe + 1;
      this.postfx.setSafe(lv);
      const all = safeLevels(); all[gpu] = lv;
      try { localStorage.setItem(SAFE_KEY, JSON.stringify(all)); } catch { /* bỏ qua */ }
      console.warn(`Card "${gpu}" vẽ ra màn hình đen → bậc an toàn ${lv}: ${this.postfx.describe()}`);
      this.hud.message('Card đồ họa không hiển thị được một số hiệu ứng<br>— đã tự tắt bớt, vẫn giữ mức đồ họa đã chọn.', 5);
      return;
    }
    console.warn(`Đồ họa ${this.settings.quality} vẽ ra màn hình đen trên card "${gpu}" kể cả khi không hậu kỳ → chuyển sang mức Thấp`);
    this.settings.quality = 'low';
    this.applySettings();
    this.onSettingsChanged();
    this.hud.message('Card đồ họa không hiển thị được mức đồ họa này<br>— đã tự chuyển sang mức Thấp.', 6);
  }
}

/** Bậc an toàn đã học cho từng card đồ họa (theo tên card), lưu trên máy. */
const SAFE_KEY = 'diem-nong-gpu-safe';
function safeLevels(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(SAFE_KEY) ?? '{}') ?? {}; } catch { return {}; }
}
