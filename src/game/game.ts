import * as THREE from 'three';
import './singlePass';   // trước mọi vật liệu
import { FrameLoad, gpuNameOf, isWeakGpu, probeGpu } from './frameLoad';
import { isSteady, STEADY } from './steady';
import { keybinds } from '../core/keybinds';
import { newStreak, streakCall, STREAK_VOICE } from './killstreak';
import { DM_BOT_GUNS } from './match';
import { pickBotGun } from './botGuns';
import { GunShop } from '../ui/gunShop';
import { LIGHTING, moodOf, VUC_DAWN, PostFX, SunShadows, setSurfaceTone, setLocalFill, detailStatic, loadSurfaceTextures, setSurfaceTextures, installAtmosphere, setAtmosphere, removeSurfaceDetail, skyMaterial, viewModelEnvironment, type CascadeConfig } from './graphics';
import { Bot } from '../ai/bot';
import { warmHeadingRead } from '../ai/headingRead';
import { TeamBrain, type BrainKind } from '../ai/teamBrain';
import { ProTeamBrain } from '../ai/pro/proTeamBrain';
import { LINEUPS, SOUND } from '../ai/config';
import { footstepRadius, hear } from '../ai/perception/hearing';
import { seeEnemy, seePoint } from '../ai/perception/vision';
import { tacticalMapFor } from '../ai/world/tacticalMap';
import { hiddenPlantFor } from '../ai/tactics/hiddenPlant';
import { solveThrow, THROW } from '../ai/utility';
import type { BombView, BotWorld, Difficulty, SiteId, SoundEvent } from '../ai/types';
import { Audio3D } from '../audio/audio';
import { hordeLine } from '../audio/monster';
import { MELEE_MIX, type MeleeSound } from '../audio/meleeSounds';
import { REFEREE } from '../audio/spokenLines';
import { TeamVoice } from '../audio/voice';
import { reloadOptsFor } from '../audio/gunSynth';
import { Input } from '../core/input';
import { NetInput, type InputSource } from '../net/netInput';
import { clamp, DEG, dirFromAngles, shuffle, wrapAngle, yawTo } from '../core/math';
import { BuyMenu } from '../ui/buyMenu';
import { PanelCursor } from '../ui/panelCursor';
import { nameClass, Hud } from '../ui/hud';
import { MapCursor } from '../ui/mapView';
import { SpectatePick } from './spectate';
import { Chat } from '../ui/chat';
import { enemyReply, parseCommand, roundEndChat, tdmChat, tdmTeamReply, teamReply, type ChatScope, type TdmChatEvent } from '../ai/chatBot';
import { Pings, type PingKind } from '../ui/pings';
import { DecisionLearner } from '../ai/decisions';
import { OpponentBook } from '../ai/opponents';
import { DeathMap } from '../ai/tactics/deathMap';
import { browserKV } from '../ai/store';
import { wheelDrag, wheelPick, type MapPingKind } from '../ui/pingWheel';
import { blockedAt, inWater, lineOfSight, WADE, rayAABB, raycastWorld, supportBelow, traceBullet, traceMulAt, type AABB, type ShapeCheck } from '../world/collision';
import { AIM_MAPS, bombsiteAt, INFECTION_MAPS, inRect, isAnyMapId, isMapId, MAP_SIZE, ORIGIN, TDM_MAPS, VUC_DA_MAPS, zoneAt, type MapData, type MapId } from '../world/mapData';
import { prepareMap, prepareMapAsync } from '../world/mapAuto';
import { nextFrame, nextTask, whenHidden } from '../core/nextFrame';
import { skinSteps } from '../world/warmSkins';
import { Stopped, type Rest } from './prepareAhead';
import { CAMERA_VIEW, fitView } from './cameraView';
import { lookPrepare, lookSamples } from './lookMerge';
import { BodyShade, DEPTH_LAYER, posesBegin, posesEnd, StillShade, sweep } from './shadeMerge';
import { applyMetalEnv, buildMapMeshes, mapPrepSteps } from '../world/mapBuilder';
import { setFlagWaveTime } from '../world/meshFlags';
import { LAKE, WaterReflection, type Wader } from '../world/lakeWater';
import { marketFill } from '../world/marketLights';
import { NavGrid } from '../world/nav';
import { Character, magOf, newWeapon, RADIUS, SIDE_NAME, STAND_H, type Purchase, type Side, type Team } from './character';
import { hasCharacterModels, mapReady, outfitOf, setDeathmatchCharacters, setLocalPlayerCharacter, weaponModel } from './assets';
import { portraitUrl } from './portraits';
import { CharacterModel } from './characterModel';
import { GlbCharacterModel, setOutlineScale } from './glbCharacter';
import { LOBBY_FRAMING, LOBBY_VIEWS, lobbySlots, type LobbyLayout, type LobbyPerson, type LobbyView } from './lobbyViews';
import { placeVi, radioVi } from '../ai/radioVi';
import { SoloTalk, type SoloLine } from '../ai/soloTalk';
import { appearanceOf } from './appearance';
import { BODY_PIERCE, computeDamage, MELEE, type HitGroup, type Pierce } from './damage';
import { addMoney, BUY_ITEMS, checkBuy, ECON, isBuyId, isWeaponBuy, lossBonus, roundIncome, type Buyer, type BuyId } from './economy';
import { Effects } from './effects';
import { GRENADE_RULES, Grenades, throwOrigin } from './grenades';
import { AUTO_PICKUP, bombSpawnPoint, DEATH_BOMB_DROP, GroundItems, spawnYaw, type GroundItem } from './items';

import { areOpponents, BOMB_BLAST, DEATHMATCH, deathmatchStandings, Match, RULES, tieDraw } from './match';
import { deathmatchSpawns, pickDeathmatchSpawn } from './deathmatchSpawns';
import { addKill, eventAt, finalRanking, eventWarning, GUN_GAME, GUN_GAME_EVENTS, gunGameStandings, hasPicker, killCounts, LAST_LEVEL, LEVELS, pickEvents, tiedLeaders, totalOf, type GunGameEventId } from './gunGame';
import { GunGameHud } from '../ui/gunGameHud';
import { assignVariants, ROSTER_PER_OUTFIT } from './roster';
import { BOSSES, BOTS as VUC_BOTS, RULES as VUC_RULES, spokenSecond, tierOf, type Tier } from './vucDa/config';
import { VucDaMode, type VucImpact, type Snapshot } from './vucDa/mode';
import { flashOf, LIGHT_GUNS, lightOf } from './vucDa/lightGuns';
import { recordRun } from './vucDa/save';
import { kheVongView, kheVongAir, setPhotoSize } from '../world/kheVong/build';
import { yardAir } from '../world/kheVong/airMix';
import { holdPhotos } from '../world/kheVong/skins';
import { balanceGauze } from './fpBandage';
import { muffleBeats } from './muffleSwap';
import { maskInput, VucDaStage } from './vucDa/stage';
import { BossTalk, MateTalk } from './vucDa/talk';
import { SKILL_KEYS, VucDaHud } from '../ui/vucDaHud';
import { TdmHud } from '../ui/tdmHud';
import { CLAW, heroIcon, InfectionHud, KNIFE } from '../ui/infectionHud';
import { InfectionMode, type InfFx } from './infection/mode';
import { HORDE_LINES, InfectionTalk, OPENING, talkRandom, type TalkLine, type TalkSide, type TalkView } from './infection/talk';
import { beastKick, creatureMaterial, creatureMesh, FORMS, heroKick, isHeroForm } from './infection/creature';
import { RAKE_WEIGHT } from './infection/rake';
import { wallMarks } from './infection/wallMarks';
import { handBomb } from './infection/handBomb';
import { hitSound, MeleeCues, wallSound } from './infection/meleeCues';
import { slashHex } from './infection/slashFx';
import { clawOf, HEROES, INFECTION, HERO_LOOK, PARASITE, preferredBalance, preferredInfectionVersion, setBalance, setInfectionVersion, ZOMBIES, type HeroId, type ZombieId } from './infection/config';
import { InfectionVisuals } from './infection/visuals';
import { VmCreature } from './infection/vmCreature';
import type { InfEvent } from './infection/rules';
import { stageMap } from '../ui/stageMap';
import { pickTeamSpawn, TDM, TDM_GROUP_CALL, tdmGrenades, tdmKillScores, tdmLevelAt } from './teamDeathmatch';
import { KNIFE_HEAVY_TIME, PIN_TIME, PLANT_DIGITS, ViewModel } from './viewmodel';
import { isFunGun } from './gunRigs';
import { kneelSpot, PLANT_BOMB_FORWARD, PLANT_LOOK_BELOW, plantSpot } from './fpBombHands';
import { bombObject } from './bombModel';
import { bodyWorld } from './bodyGround';
import { bombWorkSamples, poseDefusedBomb } from './tpBomb';
import { kneelStep } from './kneel';
import { currentRpm, DEFAULT_PISTOL, isGun, patternAt, shotDefinition, WEAPONS, type GrenadeId, type GunId, type Slot, type WeaponDef, type WeaponId } from './weapons';
import { AimSession } from './aim/session';
import type { AimConfig } from './aim/config';
import { saveAim } from './aim/store';
import { guideDot, placeDot } from './aim/dot';
import { AimHud } from '../ui/aimHud';

/**
 * Vị trí tay súng (cộng thêm vào chỗ đặt gốc của từng súng, m trong khung camera): x lệch phải, [y, z] theo khoảng
 * cách. Mặc định: súng lệch hẳn sang phải, hơi cao và gần, nòng chĩa vào giữa (thân súng chiếm góc dưới phải).
 */
export const VIEWMODEL_POS = {
  x: { center: -0.04, normal: 0.05, right: 0.09 } as Record<string, number>,
  z: { near: [0.02, 0.06], normal: [0.012, 0.02], far: [-0.01, -0.06] } as Record<string, [number, number]>,
};
/** Góc nhìn (độ) của camera tay súng: nhỏ hơn → súng và hai bàn tay to hơn, gần mắt hơn (kiểu CS2). */
export const VM_FOV = 60;
/** Góc nhìn tay súng riêng từng khẩu (độ): P90 giữ như bản gốc 62° cho khỏi sát màn hình. */
export const VM_FOV_BY: Record<string, number> = {};

export interface Settings {
  side: Side | 'random';
  difficulty: Difficulty;
  sensitivity: number;
  volume: number;
  quality: 'low' | 'medium' | 'high' | 'ultra';
  fov: number;
  chColor: 'green' | 'white' | 'yellow' | 'cyan' | 'red';
  chSize: 'small' | 'normal' | 'large';
  hitFx: 'on' | 'off';
  /** Giảm hiệu ứng Đại Dịch: bớt rung và chớp. */
  reducedFx: 'on' | 'off';
  showFps: 'on' | 'off';
  /** Giới hạn khung hình/giây ('off' = không giới hạn: trình duyệt vẫn khóa theo tần số quét màn hình, launcher thì không). */
  fpsCap: '60' | '120' | '180' | 'off';
  voice: 'on' | 'off';
  ambient: 'on' | 'off';
  /** Bắn trúng đồng đội (nửa sát thương, hạ đồng đội bị phạt tiền). */
  ff: 'on' | 'off';
  chThick: '1' | '2' | '3';
  chGap: 'tight' | 'normal' | 'wide';
  chDot: 'on' | 'off';
  /** Kiểu tâm: chữ thập (4 vạch + chấm) hoặc chỉ một chấm. */
  chStyle: 'cross' | 'dot';
  chOutline: 'on' | 'off';
  chDynamic: 'on' | 'off';
  vmX: 'center' | 'normal' | 'right';
  vmZ: 'near' | 'normal' | 'far';
  vmBob: 'normal' | 'low' | 'off';
  music: 'on' | 'off';
  /** Bản đồ chơi. */
  map: MapId;
  /** Tử chiến: mặc đồ phe nào — 'defend' = cảnh sát, 'attack' = khủng bố (người dùng 2026-12-20). */
  dmSide: Side;
}

export const DEFAULT_SETTINGS: Settings = {
  side: 'random', dmSide: 'defend', difficulty: 'normal', sensitivity: 1.8, volume: 0.7, quality: 'medium',
  fov: 74, chColor: 'green', chSize: 'normal', hitFx: 'on', reducedFx: 'off', showFps: 'off', fpsCap: 'off', voice: 'on', ambient: 'on', ff: 'off',
  chThick: '2', chGap: 'normal', chDot: 'on', chStyle: 'cross', chOutline: 'on', chDynamic: 'on',
  vmX: 'normal', vmZ: 'normal', vmBob: 'normal', music: 'on', map: 'hue',
};
/** Độ to giọng đếm lùi đầu vòng Đại Dịch, đầu trận Tử chiến, Vua súng, Đấu đội. */
const COUNT_GAIN = 0.9;
/** Giọng báo kết quả một vòng Đại Dịch: [tên file, câu tiếng Anh]. */
const INF_RESULT = { human: ['warriors_win', 'Warriors win!'], zombie: ['monsters_win', 'Monsters win!'], draw: ['round_draw', 'Round draw!'] } as const;
/** Sương thẳng của mức Thấp / Trung bình (m). Cao / Cực cao dùng sương không khí (graphics.ts ATMOSPHERE). */
const FOG_NEAR = 95, FOG_FAR = 280;
/** Quái đứng xa hơn mức này (m) thì vẽ bản nhẹ. */
const CREATURE_FAR = { low: 7, normal: 18 };
/** Máy quay rung khi Chiến Giáp chém trúng [chém thường, chuột phải và E]; hai rìu của Lôi Kích nện đất [chuột phải, E]. */
const HIT_SHAKE: Record<HeroId, [number, number]> = { guardian: [0.2, 0.42], blade: [0.12, 0.18], thunder: [0.24, 0.46] }, SLAM_SHAKE = [0.16, 0.3] as const, CLAW_SHAKE = [0.14, 0.26] as const;
const CH_GAP: Record<Settings['chGap'], number> = { tight: 2, normal: 4, wide: 8 };
const CH_COLOR: Record<Settings['chColor'], string> = { green: '#4dff7a', white: '#ffffff', yellow: '#ffe14d', cyan: '#4de1ff', red: '#ff4d4d' };
const CH_SIZE: Record<Settings['chSize'], [number, number]> = { small: [5, 2], normal: [8, 2], large: [12, 3] };

const STEP = 1 / 60;
/** Bản đồ nằm sau ảnh nền sảnh: nhẹ nhất, dựng bằng mã nên không phải tải gì. */
const LOBBY_MAP: MapId = AIM_MAPS[0].id;
/** Màn hình tải trận: việc nặng chia thành từng lát chừng này (ms). */
const BUILD_SLICE = 40;
/** Dựng trước lúc còn ở sảnh thì mỗi lát ngắn hơn một khung hình 60 Hz (ms). */
const AHEAD_SLICE = 10;
/** Chuẩn bị ở sảnh: mỗi lượt dịch shader của bậc giảm tải lấy chừng này lưới. */
const VARIANT_LOT = 24;
/** Việc làm ngầm ở sảnh: `rest` chờ người chơi ngơi tay; `rushing`: người chơi đã bấm vào trận này, làm hết tốc lực. */
export interface Background { rest: Rest; rushing: () => boolean }
/** Chờ ảnh bề mặt (tường, đường, gạch) tối đa chừng này (ms); quá thì vào trận, ảnh hiện sau. */
const SURFACE_WAIT = 15_000;
const FAST_RPM = 1000;
/** Mặt nước nằm dưới nóc hộp va chạm tối đa chừng này m thì đạn trúng nóc hộp tính là trúng nước (bể đài phun). */
const WATER_UNDER_TOP = 0.6;
const NAMES: Record<Team, string[]> = {
  blue: ['Tuấn', 'Cường', 'Hải', 'Minh', 'Long', 'Đức', 'Huy', 'Nam', 'Tùng', 'Bảo', 'Lâm', 'Hiếu'],
  orange: ['Phong', 'Quân', 'Sơn', 'An', 'Khoa', 'Dũng', 'Thắng', 'Vinh', 'Kiên', 'Toàn', 'Phúc', 'Trí'],
};
/** Số người mỗi đội (thiếu người thật thì bot vào thay). */
const TEAM_SIZE = 5;

/** Chơi đơn với bot / máy chủ phòng online / máy khách (người vào phòng). */
export type GameMode = 'solo' | 'host' | 'client';
/** Chế độ của trận online: đặt bom 5v5, Tử chiến tự do, Vua súng. */
export type OnlineMode = 'bomb' | 'dm' | 'gg' | 'tdm' | 'inf' | 'vd';

/** Một người thật trong trận và trạng thái điều khiển riêng của họ. */
export interface Human {
  c: Character;
  input: InputSource;
  /** Người ngồi trước máy này. */
  local: boolean;
  pickupLock: boolean;
  /** Thời điểm bom rời tay khi đang vung tay ném (0 = không ném). */
  bombThrowAt: number;
  /** Lúc bắt đầu rút chốt lựu. */
  pinAt: number;
  /** Tránh đổi lực ném khi hai nút được thả lệch nhau một vài khung hình. */
  pinSingleAt?: number;
  /** Đòn đâm dao: trúng lúc lưỡi thọc tới (0 = không có). */
  stabAt: number;
  buysThisRound: BuyId[];
  lastBuys: BuyId[];
}

/** Người trong danh sách trận online (máy chủ phòng gửi cho mọi máy). */
export interface RosterEntry { id: number; name: string; team: Team; human: boolean; key?: string }

/** Sự kiện hiển thị máy chủ phòng gửi cho các máy khách (tiếng súng, nổ, hạ gục, bom…). */
export type NetEvent = { t: string; [k: string]: any };
/** Lệnh giao diện riêng cho một người (thông báo, tiếng mua đồ, dấu trúng đạn…). */
export type UiMethod = 'msg' | 'money' | 'hit' | 'damage' | 'infMelee' | 'infScore' | 'hurt' | 'hurtSnd' | 'cash' | 'denied' | 'buySound' | 'ringing' | 'beep' | 'whoosh' | 'pin' | 'scopeClick' | 'vm' | 'buyNote';

/** Không bấm gì (người chơi online đang mở menu tạm dừng). */
/** Phím số trong menu (mua đồ, chọn súng Vua súng) là phím vật lý, không theo bảng phím đổi được. */
const rawPressed = (inp: InputSource, code: string) => (inp.rawPressed ? inp.rawPressed(code) : inp.wasPressed(code));
/** Chết rồi: chờ chừng này giây xem xác mình rồi chuyển sang đồng đội. */
const SPECTATE_AFTER = 1.5;
const SPECTATE_HINT = 'Chuột trái: người tiếp · Chuột phải: người trước';
const IDLE_INPUT: InputSource = { isDown: () => false, wasPressed: () => false, wasClicked: () => false, wasRightClicked: () => false, mouseLeft: false, mouseRight: false, locked: true };

export const v3 = (v: THREE.Vector3, k = 100) => [Math.round(v.x * k) / k, Math.round(v.y * k) / k, Math.round(v.z * k) / k];
const TEAM_HIT: Record<Team, number> = { blue: 0x3f7dff, orange: 0xff7a1f };
const round3 = (v: THREE.Vector3) => v.set(Math.round(v.x * 1000) / 1000, Math.round(v.y * 1000) / 1000, Math.round(v.z * 1000) / 1000);
/** Dấu đạn / vết dao: [x, y, z, nx, ny, nz, loại bề mặt, có tiếng]. */
const impactRec = (at: THREE.Vector3, n: { x: number; y: number; z: number }, kind: string, sound: boolean): (number | string)[] =>
  [...v3(at), Math.round(n.x * 100) / 100, Math.round(n.y * 100) / 100, Math.round(n.z * 100) / 100, kind, sound ? 1 : 0];
/** Hiệu ứng của một phát bắn (gửi cho máy khách vẽ lại). */
/** Dò mặt nước phía trên chỗ dao chạm, cao tới chừng này (m). */
const UNDER_WATER = 2.5;
/** Mặt nước nằm trùng lưới bề mặt (hồ Huế): lệch dưới mức này (m) vẫn tính là chạm nước. */
const WATER_TIE = 0.02;
export interface ShotFx { imp: (number | string)[][]; blood: number[][]; /** Lớp vật đạn xuyên: điểm vào, điểm ra, loại, ra hết (1) hay dừng trong vật (0). */ pen?: (number | string)[][]; /** Tia điện nảy: mỗi tia [điểm đầu, điểm cuối]. */ arc?: number[][] }

const _dir = new THREE.Vector3();
const _renderSize = new THREE.Vector2();
const _eye = new THREE.Vector3();
const _v = new THREE.Vector3();
const _moodSky = new THREE.Color();
const _n = new THREE.Vector3();
const _occ = new THREE.Vector3();
/** Hình đã dựng của một bản đồ (nhóm gốc, bầu trời, hoạt ảnh), giữ lại để đổi bản đồ ở menu khỏi dựng lại. */
/** Khung hình ngắn hơn chừng này (giây, ~165 FPS) thì các tầng bóng xa vẽ thay phiên; chậm hơn thì vẽ đủ, không thì bóng người chạy bị rung. */
const SHADE_FAST = 0.006;
interface MapScene {
  root: THREE.Object3D;
  sky: THREE.Object3D | null;
  skyMat: THREE.ShaderMaterial | null;
  mixer: THREE.AnimationMixer | null;
  /** Đã gỡ chi tiết bề mặt (card không biên dịch được shader chi tiết). */
  noDetail: boolean;
  /** Lưới đổ bóng gộp của bản đồ (shadeMerge.ts); undefined: chưa dựng, null: bản đồ này không cần. */
  shade: StillShade | null | undefined;
}
/** Tiền phạt khi hạ đồng đội. */
const TEAMKILL_PENALTY = 300;
const _w = new THREE.Vector3();
const _warm = new THREE.Matrix4();

/** Lớp three.js chỉ camera đổ bóng thấy: mô hình của chính mình khi nhìn góc thứ nhất (có bóng, không che màn hình). */
export const SELF_LAYER = 1;
/**
 * Đặt cả mô hình nhân vật vào một lớp. Lớp 0: chỉ đổi khi khác (đỡ duyệt cây mỗi khung); lớp riêng của mình: duyệt lại
 * mỗi lần — súng, kìm gỡ bom, bộ quần áo mô hình dựng thêm về sau phải vào lớp này, không thì hiện lơ lửng trước mặt.
 */
function setModelLayer(root: THREE.Object3D, layer: number) {
  if (layer === 0 && root.userData.layer === 0) return;
  root.userData.layer = layer;
  root.traverse((o) => { if (!o.userData.shadeProxy) o.layers.set(layer); });   // lưới bóng gộp luôn chỉ camera đổ bóng thấy
}

/** Tên lựu tiếng Việt hiện trên thanh bộ đàm khi hô "Fire in the hole!". */
const NADE_VI: Record<GrenadeId, string> = { luuNo: 'lựu nổ', luuKhoi: 'lựu khói', luuChop: 'lựu chớp', luuChay: 'lựu cháy', luuMoi: 'lựu mồi' };

/** Nửa góc nhìn (50°) để tính địch người chơi đang thấy trên màn hình. */
/** Bấm G: súng nằm trong bán kính này (m) quanh chân thì cầm lên sau khi vứt. */
const PICKUP_FEET = 1.5;
const HUMAN_SIGHT_COS = Math.cos(50 * Math.PI / 180);

export class Game implements BotWorld {
  /** Lần gần nhất quét địch người chơi đang thấy (đưa lên radar đội). */
  private humanSightAt = -1e9;
  /** Bot chết ping địch: lần ping gần nhất theo bot chết, và theo địch (tránh ping trùng). */
  private deadPingAt = new Map<number, number>();
  private deadPingEnemyAt = new Map<number, number>();
  private deadSpotAt = -1e9;
  /** Bot chết nói bộ đàm / cổ vũ: lần gần nhất của cả đội (không spam). */
  private deadChatAt: Record<Team, number> = { blue: -1e9, orange: -1e9 };
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  private vmScene = new THREE.Scene();
  private vmCamera: THREE.PerspectiveCamera;
  private sun: THREE.DirectionalLight;
  /** Bóng đổ nhiều tầng (mức Cao / Cực cao); các mức khác dùng bóng một tầng của `sun`. */
  private shadows: SunShadows;

  map: MapData;
  boxes: AABB[];
  nav: NavGrid;
  input: Input;
  audio = new Audio3D();
  /** Trình duyệt chỉ cho phát tiếng sau cú bấm chuột / phím đầu tiên. */
  /** Giọng bộ đàm tiếng Anh của đội mình. */
  voice = new TeamVoice(this.audio);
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
  /** Bộ học từng quyết định của bot: dùng chung mọi trận / bản đồ, lưu máy. */
  private decisions = new DecisionLearner(browserKV());
  /** Hai bộ não đội, dùng chung bộ học quyết định và hồ sơ đối thủ của bản đồ đang chơi. */
  /** Loại não từng đội: game luôn dùng não cũ; chỉ script so não (scripts/brain-duel.mjs) ghi 'pro' vào đây. */
  brainKinds: Partial<Record<Team, BrainKind>> | null = null;
  /** Bản đồ chỗ chết của từng bản đồ: tạo một lần, dùng chung mọi trận trong lần mở game (phai dần mỗi trận). */
  private deathMaps = new Map<string, DeathMap>();
  private makeBrains(): Record<Team, TeamBrain> {
    const book = new OpponentBook(this.map.id, browserKV());
    let deaths = this.deathMaps.get(this.map.id);
    if (!deaths) this.deathMaps.set(this.map.id, deaths = new DeathMap(this.map.id, browserKV()));
    const make = (t: Team) => {
      const Brain = this.brainKinds?.[t] === 'pro' ? ProTeamBrain : TeamBrain;
      return new Brain(t, this.map, this.decisions, book, deaths, this.nav);
    };
    return { blue: make('blue'), orange: make('orange') };
  }
  models = new Map<number, CharacterModel | GlbCharacterModel>();
  match!: Match;
  sounds: SoundEvent[] = [];
  time = 0;
  phase: 'freeze' | 'live' | 'end' = 'freeze';
  private practiceSpawns = new Map<number, { pos: THREE.Vector3; yaw: number }>();
  practiceAutoRespawn = true;
  practiceInfiniteMagazine = false;
  private practiceTargetNumber = 0;
  get practicing() { return this.running && this.match.practice; }
  /** Khởi động (aim/session.ts); null ở mọi chế độ khác. */
  aim: AimSession | null = null;
  private aimHud: AimHud | null = null;
  private aimDot: THREE.Mesh | null = null;
  get deathmatch() { return this.match.deathmatch; }
  /** Ai cũng là địch (Tử chiến, Vua súng). Đấu đội: hồi sinh nhưng có đồng đội nên không phải ffa. */
  get ffa() { return this.match.ffa; }
  /** Chế độ Đấu đội (teamDeathmatch.ts). */
  get teamDm() { return this.match.teams; }
  /** Chế độ phát súng theo nhóm, chết rồi bấm B chọn khẩu trong nhóm: Vua súng (nhóm theo cấp từng người), Đấu đội (cả phòng chung nhóm, đổi theo giờ). */
  private get groupGuns() { return this.gunGame || this.teamDm; }
  private teamDmNext = false;
  /** Chế độ Đại Dịch (infection/mode.ts); null = chế độ khác. */
  inf: InfectionMode | null = null;
  /** Vượt ải: bộ điều khiển trận PvE 5 người (vucDa/mode.ts) và phần trình diễn (vucDa/stage.ts). */
  vuc: VucDaMode | null = null;
  vucStage: VucDaStage | null = null;
  /** Đồng đội đáp boss và báo đòn trong Vượt ải (chỉ máy chủ phòng). */
  private vucTalk: MateTalk | null = null;
  private vucBossTalk: BossTalk | null = null;
  vucHud: VucDaHud | null = null;
  private vucNext: Tier | null = null;
  vucResume: Snapshot | null = null;
  private shownYard = 0;
  private buildingYard: Generator<void> | null = null;
  private preparingYard: number | null = null;
  private infVisuals: InfectionVisuals | null = null;
  private vmCreature: VmCreature | null = null;
  /** Thân và tay Ẩn Ảnh lúc ẩn, vẽ thật vài khung đầu trận cho card dựng xong cách vẽ; xem {@link drawVeilWarm}. */
  private veilWarm: { tp: THREE.SkinnedMesh; fp: THREE.SkinnedMesh; bones: [THREE.Object3D, THREE.Object3D]; left: number } | null = null;
  /** Vỏ đạn trên màn hình là của ai; -1: tay súng đang cất, đã dọn vỏ. */
  private shellView = -1;
  private infectionNext = false;
  infHud: InfectionHud | null = null;
  /** Sổ trang bị của Đấu đội (dựng khi vào chế độ này lần đầu). */
  private tdmHud: TdmHud | null = null;
  /** Đấu đội: lúc đội nói bộ đàm gần nhất, lúc được gõ chat tiếp, các mốc chat đã qua. */
  private tdmRadioAt: Record<Team, number> = { blue: -1e9, orange: -1e9 };
  private tdmChatNext = 0;
  private tdmLeader: Team | null = null;
  private tdmSaid = new Set<TdmChatEvent>();
  /** Mẫu (0..7) sảnh đã bốc cho người chơi trên máy này ở trận chơi đơn sắp vào; null = theo hạt giống của trận. */
  playerVariant: number | null = null;
  /** Hạt giống chia mẫu nhân vật của trận; máy chủ phòng gửi cho máy khách để mọi máy thấy giống nhau. */
  lookSeed: number | null = null;
  /** Hạt giống sảnh Đặt bom đã bốc cho trận sắp vào (đội đứng ở sảnh = đội trong trận), dùng một lần; null = bốc mới. */
  nextLookSeed: number | null = null;
  /** Chế độ Vua súng (VuaSung.md) — một biến thể của Tử chiến tự do. */
  gunGame = false;
  private gunGameNext = false;
  /** Bảng chọn súng của người chơi trên máy này: hết hạn lúc `until`; levelUp = đang còn sống vừa lên cấp. */
  private ggPicker: { until: number; level: number; levelUp: boolean } | null = null;
  /** Người chơi đang bất tử vì đang chọn súng (người dùng 2026-12-22). */
  private ggPickShield = false;
  /** Hết bảo vệ hồi sinh của người chơi (đóng bảng chọn súng không cắt ngắn giây bảo vệ này). */
  private ggSpawnGuardUntil = 0;
  /**
   * Máy chủ phòng: bảng chọn súng của người chơi online (bảng chạy trên máy họ). until = hết hạn bảng, guard = hết giây bảo vệ
   * hồi sinh. Đang mở bảng mà còn sống thì bất tử như người chơi trên máy này; chọn xong hoặc bắn thì hết.
   */
  private ggNetPicker = new Map<number, { until: number; guard: number }>();
  /** Đóng bảng của người chơi online: hết bất tử của bảng, giữ giây bảo vệ hồi sinh. */
  private ggNetPickerClose(c: Character) {
    const e = this.ggNetPicker.get(c.id);
    if (!e) return;
    this.ggNetPicker.delete(c.id);
    if (c.alive) c.spawnProtectedUntil = Math.min(c.spawnProtectedUntil, Math.max(this.time, e.guard));
  }
  private ggHud: GunGameHud | null = null;
  private ggBotNadeAt = new Map<number, number>();
  /** Đấu dao khi hòa: id những người đang đấu (null = không đấu); đã đấu rồi thì hết giờ là kết thúc hẳn. */
  private ggDuel: Set<number> | null = null;
  private ggDuelDone = false;
  private ggFrenzy = false;
  /** Người thắng sớm (đủ mạng cấp Dao, hoặc thắng đấu dao) — xếp hạng 1 dù bảng điểm bằng nhau. */
  private ggWinner: Character | null = null;
  /** Bản 3: 2 sự kiện của trận, sự kiện đang chạy, khắc tinh của người chơi, tốc độ game (chiếu chậm cú hạ cuối). */
  private ggEventPlan: GunGameEventId[] = [];
  private ggEventNow: GunGameEventId | null = null;
  private ggWarned = -1;
  private ggNemesis: { id: number; count: number; marked: boolean } = { id: -1, count: 0, marked: false };
  private timeScale = 1;

  /** Số giây đếm ngược tử chiến đã hiện (−1: chưa hiện, 0: đã báo bắt đầu). */
  private countdownShown = -1;
  roundElapsed = 0;
  bomb: BombView = { state: 'none', carrier: null, pos: new THREE.Vector3(), site: null, defuser: null };
  private bombItem: GroundItem | null = null;
  /** Phe Phòng thủ biết chỗ quả bom đang nằm: chính phe này vừa bắn chết người cầm bom (hết khi bom được nhặt / vòng mới). */
  private bombKnownByDefense = false;
  private bombMesh: THREE.Object3D;
  /** Bom thật đang bị ẩn vì tay gỡ góc nhìn thứ nhất đang vẽ quả bom thay nó. */
  private bombHiddenForVm = false;
  private bombLed: THREE.Mesh;
  private nextBeep = 0;
  private ledOff = 0;

  running = false;
  paused = false;
  settings: Settings;
  private acc = 0;
  private lastFrame = 0;
  /** Đã chết: đang xem ai (chuột trái sang người tiếp, chuột phải về người trước). */
  private spec = new SpectatePick<Character>();
  /** Lúc bấm chuột đổi người gần nhất. */
  private specPickAt = -Infinity;
  /** Ai hạ ai (id nạn nhân → id kẻ hạ): camera xác quay về phía kẻ hạ. */
  private killerOf = new Map<number, number>();
  /** Lúc và chỗ bom nổ gần nhất: camera đồng đội quay về quả bom. */
  private boom = { at: -1e9, pos: new THREE.Vector3() };
  /** Địch mỗi đội đang thấy (id → lúc thấy): hiện trên radar của đội đó. */
  spotted: Record<Team, Map<number, number>> = { blue: new Map(), orange: new Map() };
  private frameMouse = { x: 0, y: 0 };
  private shake = 0;
  private shadowFrame = 0;
  private nextShadowAt = 0;
  /** Tự giảm tải: độ phân giải đang vẽ và bậc hiệu ứng, xem frameLoad.ts. */
  private load = new FrameLoad();
  /** JavaScript của khung vừa rồi chạy hết bao lâu (ms). */
  private frameCpu = 0;
  private appliedQuality: string | null = null;
  private detailRemoved = false;
  private lostTimer: ReturnType<typeof setTimeout> | null = null;
  private postfx!: PostFX;
  private skyMat: THREE.ShaderMaterial | null = null;
  private sky: THREE.Object3D | null = null;
  /** Nhóm chứa toàn bộ hình của bản đồ đang chơi (đổi bản đồ thì gỡ cả nhóm). */
  private mapRoot!: THREE.Object3D;
  /** Phản chiếu thật trên mặt hồ / kênh (Cao / Cực cao). */
  private water = new WaterReflection();
  /** Hoạt ảnh của bản đồ .glb (null nếu không có). */
  private mapMixer: THREE.AnimationMixer | null = null;
  /** Nhân vật đang được nhìn góc thứ nhất (ẩn trong cảnh chính, chỉ hiện trong ảnh phản chiếu mặt nước). */
  /** Mắt lùi bao xa lúc quỳ đặt bom sát tường (m), chỉ là hình. */
  private eyeBack = 0;
  private selfModel: { c: Character; m: CharacterModel | GlbCharacterModel } | null = null;
  /** Ai đang đứng trong nước ở khung trước (bước xuống nước → tiếng "tõm"). */
  private wetPrev = new Map<number, boolean>();
  private roundLog: { winner: Team; reason: string; winnerSide: Side }[] = [];
  /** Phe của đội người chơi lúc dựng ảnh đại diện (đổi phe → dựng lại: cảnh sát ↔ khủng bố). */
  private portraitSide: Side | null = null;
  private fpsEl = document.getElementById('fps')!;
  private fpsFrames = 0;
  /** Trễ mạng tới chủ phòng, đi và về (ms), do phiên online đo. Chơi một mình hoặc là chủ phòng: 0, vì trận chạy ngay trên máy này. */
  ping = 0;
  private fpsLast = 0;
  /** Mốc thời gian được vẽ khung kế tiếp khi có giới hạn FPS. */
  private nextFrameAt = 0;
  private fireAcc = new Map<number, number>();
  /** Lúc được kêu đau tiếp theo của từng người đang đứng trong lửa. */
  private painAt = new Map<number, number>();
  /** Tiền đặt lại cho vòng tới (đổi phe hết hiệp một / vào hiệp phụ), null = không đặt lại. */
  private resetEconomy: number | null = null;
  /** Người đặt / gỡ bom trong vòng (id nhân vật, 0 = chưa có). */
  private roundPlanter = 0;
  private roundDefuser = 0;

  // ───── Chơi online ─────
  mode: GameMode = 'solo';
  get online() { return this.mode !== 'solo'; }
  /** Độ khó bot chủ phòng chọn ở phòng chờ online (người dùng 2026-12-22: chỉnh được, mọi bot cùng một mức). */
  onlineDifficulty: Difficulty = 'hard';
  /** Độ khó bot: chơi online theo phòng chờ, chơi đơn theo cài đặt. */
  get botDifficulty(): Difficulty { return this.online ? this.onlineDifficulty : this.settings.difficulty; }
  /** Người thật trong trận: người chơi trên máy này và (máy chủ phòng) người chơi online. */
  humans: Human[] = [];
  /** Máy chủ phòng: gửi sự kiện hiển thị cho mọi máy khách. */
  netEmit: ((e: NetEvent) => void) | null = null;
  /** Máy chủ phòng: gửi lệnh giao diện riêng cho một người chơi online. */
  netUi: ((c: Character, m: UiMethod, a: unknown[]) => void) | null = null;
  /** Máy khách: gửi lệnh (mua đồ, ping…) lên máy chủ phòng. */
  netCmd: ((cmd: Record<string, unknown>) => void) | null = null;
  /** Máy chủ phòng: gọi cuối mỗi nhịp mô phỏng (gửi trạng thái cho máy khách; force: gửi ngay, vd. hết trận). */
  onHostTick: ((force?: boolean) => void) | null = null;
  /** Máy khách: chạy một nhịp (dự đoán di chuyển, gửi phím, nội suy người khác). */
  clientTick: ((dt: number) => void) | null = null;
  /** Người thật điều khiển nhân vật c (null: bot). */
  humanOf(c: Character) { return this.humans.find((h) => h.c === c) ?? null; }
  onMatchEnd: () => void = () => {};
  /** Vượt ải: vừa lưu game ở thang dây sau ải `floor`; giao diện đưa thẳng về sảnh, không qua bảng kết quả. */
  onRunSaved: (floor: number) => void = () => {};
  onPauseChange: (p: boolean) => void = () => {};

  /** `startMap`: bản đồ dựng ngay lúc mở game. Người chơi vào sảnh với {@link LOBBY_MAP} cho nhẹ; công cụ kiểm thử đưa bản đồ thật. */
  constructor(container: HTMLElement, settings: Settings, startMap: MapId = LOBBY_MAP) {
    this.settings = settings;
    // Khử răng cưa của màn hình chỉ có ích ở mức Thấp (mức khác hậu kỳ tự làm) mà tốn bộ nhớ và băng thông ở mọi mức: card yếu thì bỏ
    this.renderer = new THREE.WebGLRenderer({ antialias: !isWeakGpu(probeGpu()), powerPreference: 'high-performance' });
    this.renderer.debug.checkShaderErrors = import.meta.env.DEV;   // đọc nhật ký từng shader tốn hơn 1 giây mỗi lần vào trận, chỉ người viết mã cần
    this.renderer.autoClear = false;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = LIGHTING.exposure;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    // Bóng đổ vẽ lại theo nhịp riêng (mức Trung bình: 30 lần/giây) — đỡ tải cho card đồ họa
    this.renderer.shadowMap.autoUpdate = false;
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(settings.fov, 1, CAMERA_VIEW.minNear, CAMERA_VIEW.far);
    this.camera.layers.enable(DEPTH_LAYER);
    this.camera.rotation.order = 'YXZ';
    this.vmCamera = new THREE.PerspectiveCamera(VM_FOV, 1, 0.01, 10);
    this.vmScene.add(this.vmCamera);
    this.scene.add(this.camera);

    // Ánh nắng chiều vàng ấm
    this.scene.background = new THREE.Color(LIGHTING.horizonMid);
    this.scene.fog = new THREE.Fog(LIGHTING.fogColor, FOG_NEAR, FOG_FAR);
    this.hemi = new THREE.HemisphereLight(LIGHTING.skyColor, LIGHTING.groundColor, LIGHTING.skyIntensity);
    this.scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(LIGHTING.sunColor, LIGHTING.sunIntensity);
    this.sun.position.set(...LIGHTING.sunPosition);
    this.sun.shadow.camera.left = -75; this.sun.shadow.camera.right = 75;
    this.sun.shadow.camera.top = 75; this.sun.shadow.camera.bottom = -75;
    this.sun.shadow.camera.far = 200;
    this.sun.shadow.bias = -0.0003;
    this.sun.shadow.camera.layers.enable(SELF_LAYER);   // bóng của chính mình (mô hình chỉ ở lớp này)
    this.sun.shadow.normalBias = 0.04; // chống sọc bóng nhấp nháy trên tường nhà
    this.scene.add(this.sun);
    installAtmosphere(this.sun.position);
    this.shadows = new SunShadows(this.scene, this.camera, this.sun);
    // Tay + súng: đèn riêng, bù phần phơi sáng đã hạ (0,88 → LIGHTING.exposure) để độ sáng giữ như cũ
    const vmGain = 0.88 / LIGHTING.exposure;
    this.vmScene.add(new THREE.HemisphereLight(0xfff0d6, 0x6b5a44, 1.6 * vmGain));
    const vmSun = new THREE.DirectionalLight(0xffd9a0, 1.6 * vmGain);
    vmSun.position.set(-1, 2, 1);
    this.vmScene.add(vmSun);

    if (!isMapId(this.settings.map)) this.settings.map = 'hue';
    if (startMap === LOBBY_MAP) holdPhotos();   // sảnh không cần ảnh của trận
    ({ map: this.map, nav: this.nav } = prepareMap(startMap));
    warmHeadingRead(this.nav, this.map);
    this.boxes = this.map.boxes;
    this.mapRoot = this.buildMapScene();
    this.vmScene.environment = viewModelEnvironment(this.renderer);
    // Ánh sáng môi trường (phản chiếu trời trên kính, sơn xe, kim loại) cho toàn cảnh
    this.scene.environment = this.vmScene.environment;
    this.scene.environmentIntensity = moodOf(this.map.id).env;   // theo bản đồ vừa dựng ở trên; trước đây dòng này ghi đè về số chung nên map mở đầu tiên tối hơn
    this.postfx = new PostFX(this.renderer, this.scene, this.camera, this.vmScene, this.vmCamera);
    // Card này từng vẽ hỏng (màn hình đen) ở bậc nào thì lần sau bắt đầu luôn từ bậc an toàn đó
    this.postfx.setSafe(safeLevels()[this.gpuName()] ?? 0);
    this.watchGpu();

    this.input = new Input(this.renderer.domElement);
    this.input.onLockChange = (locked) => {
      if (!this.running) return;
      // Đại Dịch: ESC trong shop / bảng chọn chỉ đóng bảng, không mở menu tạm dừng
      if (!locked && this.infHud?.panel) { this.infHud.close(true); return; }
      if (locked) this.infHud?.relocked();
      if (!locked && this.vucHud?.panel) { this.vucHud.close(true); return; }
      if (!locked && !this.paused && this.match.phase !== 'over') this.setPaused(true);
      else if (locked && this.paused) this.setPaused(false);
    };
    this.hud = new Hud(this.map, this.nav);
    this.chat = new Chat(document.getElementById('hud') ?? document.body);
    this.chat.canOpen = () => this.running && !this.paused && !this.shopOpen && !this.input.isDown('KeyM');
    this.chat.onOpenChange = (open) => this.input.setTyping(open);
    GunShop.onTyping = (on) => this.input.setTyping(on, true);
    this.chat.onSend = (text, scope) => { if (this.netCmd) this.netCmd({ k: 'chat', tx: text, sc: scope }); else this.humanChat(this.player, text, scope); };
    this.buyMenu = new BuyMenu();
    this.buyMenu.onBuy = (id) => {
      if (!this.canPlayerBuy()) return;
      const sell = this.sellable(this.player, id);
      // Máy khách: gửi lệnh mua / bán lên máy chủ phòng
      if (this.netCmd) this.netCmd({ k: sell ? 'sell' : 'buy', id });
      else if (sell) this.sell(this.player, id, true);
      else this.buy(this.player, id, true);
    };
    this.buyMenu.onRequest = (id) => {
      if (!this.canPlayerBuy()) return;
      // Phím F rồi chọn lựu / giáp / bộ gỡ bom vừa mua trong vòng: hoàn tác (súng thì vẫn là nhờ đồng đội mua)
      const gear = !isWeaponBuy(id) || WEAPONS[id].kind === 'grenade';
      if (gear && this.undoable(this.player, id)) {
        if (this.netCmd) this.netCmd({ k: 'sell', id, u: 1 }); else this.sell(this.player, id, true);
        return;
      }
      if (this.netCmd) this.netCmd({ k: 'req', id }); else this.requestBuy(this.player, id);
    };
    this.buyMenu.onBuyFor = (target, id) => {
      if (!this.canPlayerBuy()) return;
      if (this.netCmd) this.netCmd({ k: 'bfor', t: target, id }); else this.buyFor(this.player, target, id);
    };
    this.buyMenu.onRebuy = () => { if (this.netCmd) this.netCmd({ k: 'rebuy' }); else this.rebuy(this.player); };
    this.buyMenu.onQuick = (k) => { if (this.netCmd) this.netCmd({ k: 'quick', q: k }); else this.quickBuy(this.player, k); };
    this.effects = new Effects(this.scene);
    this.lightGas();   // bản đồ đầu tiên gắn vào cảnh trước khi có bộ hiệu ứng
    this.effects.setSurfaces(this.mapRoot);
    this.viewmodel = new ViewModel(this.vmCamera, 0x2a3752); // tay áo theo đồng phục Đội Xanh
    this.viewmodel.worldCamera = this.camera;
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
      decoyShot: (pos, owner, gun) => this.onDecoyShot(pos, owner, gun),
    }, this.effects.gas, this.effects.blasts);
    this.effects.gas.sunAt = (x, y, z) => this.renderer.shadowMap.enabled && raycastWorld(this.boxes, { x, y, z }, this.effects.gas.sunDir, 60) ? 0 : 1;
    this.effects.blasts.reach = (x, y, z, dx, dy, dz, max) => raycastWorld(this.boxes, { x, y, z }, { x: dx, y: dy, z: dz }, max)?.t ?? max;
    this.brains = this.makeBrains();

    this.bombMesh = bombObject(true);   // bom đã đặt: cùng hình tay góc nhìn thứ nhất, đèn mã sáng, màn hình xanh
    this.viewmodel.bombWorld = this.bombMesh;
    GlbCharacterModel.bombWorld = this.bombMesh;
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
    this.warmed = startMap !== LOBBY_MAP;
    this.applySettings();
    if (this.warmed) this.prewarm();
    window.addEventListener('resize', () => this.resize());
    new ResizeObserver(([entry]) => {
      const { blockSize: height, inlineSize: width } = entry.borderBoxSize[0];
      if (height > 0) document.body.style.setProperty('--fps-h', `${height + 20}px`);
      document.getElementById('viewers')!.style.right = `${width > 0 ? width + 18 : 12}px`;   // "đang xem" nằm ngay bên trái ô FPS / Ping
    }).observe(this.fpsEl);
    this.resize();
    (window as any).game = this;
    (window as any).RULES = RULES;
    requestAnimationFrame((t) => this.frame(t));
    document.addEventListener('visibilitychange', () => this.watchHidden());
    this.watchHidden();
  }

  /**
   * Hình đã dựng của từng bản đồ (chỉ khi dựng từ .glb). Đổi qua lại ở menu thì gắn lại hình cũ, không dựng
   * lại (~1 giây chặn luồng chính) và không để hình bản đồ cũ nằm mãi trong bộ nhớ card đồ họa.
   */
  private mapScenes = new Map<MapId, MapScene>();
  /** Bước chống nhấp nháy .glb đang chạy dở (dựng sẵn ở sảnh), theo bản đồ. */
  private zPending = new Map<MapId, Generator<void, unknown, void>>();

  /** Dựng hình một bản đồ (chưa gắn vào cảnh): khối nhà, bầu trời có mây, chi tiết bề mặt. */
  private buildMapRoot(map: MapData): MapScene {
    const root = buildMapMeshes(map, this.scene);
    this.scene.remove(root);
    const sky = root.getObjectByName('sky') ?? null;
    let skyMat: THREE.ShaderMaterial | null = null;
    // Đồ họa: vết bẩn / nhám theo nhiễu cho mọi khối tĩnh, bầu trời có mây và quầng nắng
    if (this.detailRemoved) removeSurfaceDetail(root); else detailStatic(root);
    if (sky) {
      const meshes = sky.children as THREE.Mesh[];
      const sunDisc = meshes[1];
      skyMat = skyMaterial(sunDisc ? sunDisc.position.clone() : new THREE.Vector3(-190, 150, 133), moodOf(map.id));
      meshes[0].material = skyMat;
      if (sunDisc) sunDisc.visible = false;
    }
    // Hoạt ảnh có sẵn trong file bản đồ (Huế: cá koi, đèn lồng…)
    let mixer: THREE.AnimationMixer | null = null;
    root.traverse((o) => { if (o.userData.mixer) mixer = o.userData.mixer as THREE.AnimationMixer; });
    // Kim loại của map (đồ bạc, đồng, khung) phản chiếu môi trường riêng đủ mạnh, không thì ra xám đen trong bóng râm
    applyMetalEnv(root, viewModelEnvironment(this.renderer));
    return { root, sky, skyMat, mixer, noDetail: this.detailRemoved, shade: undefined };
  }

  /** Hình của bản đồ `map`: lấy hình đã dựng nếu có, không thì dựng (và giữ lại nếu đã có .glb). */
  private mapSceneOf(map: MapData): MapScene {
    let s = this.mapScenes.get(map.id);
    if (!s) {
      // Dựng sẵn đang làm dở bước chống nhấp nháy: làm nốt ngay (phải xong trước khi dựng hình)
      const z = this.zPending.get(map.id);
      if (z) { while (!z.next().done) { /* chạy hết */ } this.zPending.delete(map.id); }
      s = this.buildMapRoot(map);
      if (mapReady(map.id)) this.mapScenes.set(map.id, s);
    }
    return s;
  }

  /** Ánh sáng, sương theo bản đồ (Di Tích Cổ: chiều tối). Chỉ đổi số của đèn đang có. */
  private applyMood(m = moodOf(this.map.id)) {
    const fog = this.scene.fog as THREE.Fog;
    this.sun.color.setHex(m.sun);
    this.sun.intensity = m.sunK;
    this.hemi.color.setHex(m.sky);
    this.hemi.groundColor.setHex(m.ground);
    this.hemi.intensity = m.skyK;
    this.scene.environmentIntensity = m.env;
    setSurfaceTone(m.floor, m.ceil, m.sat);
    this.renderer.toneMappingExposure = LIGHTING.exposure * (m.expo ?? 1);
    fog.color.setHex(m.fog);
    (this.scene.background as THREE.Color).setHex(m.mid);
    if (fog.near < 0) fog.far = m.visibility;
    this.shadows.retint();
    this.lightGas(m);
    balanceGauze(m.sun, m.sunK, m.sky, m.skyK);   // băng của đồng đội đang băng bó vẫn trắng ở sân nắng vàng lẫn sân trời lạnh
  }

  /** Khói, bụi của lựu đạn, bom ăn theo nắng và trời của bản đồ. */
  private lightGas(m = moodOf(this.map.id)) {
    this.effects?.gas.setLight(this.sun.color, m.sunK, _v.copy(this.sun.position).sub(this.sun.target.position), this.hemi.color, this.hemi.groundColor, m.skyK, m.env, _moodSky.setHex(m.mid));
  }

  /** Gắn hình bản đồ vào cảnh và áp mức đồ họa hiện tại (có thể đã đổi từ lúc dựng). */
  private attachMapScene(s: MapScene) {
    this.scene.add(s.root);
    this.applyMood();
    this.sky = s.sky;
    this.skyMat = s.skyMat;
    this.mapMixer = s.mixer;
    this.mapNow = s;
    // Card không biên dịch được shader chi tiết sau lúc hình này được dựng → gỡ luôn ở hình này
    if (this.detailRemoved && !s.noDetail) { removeSurfaceDetail(s.root); s.noDetail = true; }
    this.showByQuality(s.root);
    this.water.attach(s.root);
    // Bù sáng chỗ có mái che rộng (chợ khu B Sài Gòn), chỉ có hiệu lực ở Cao / Cực cao
    setLocalFill(marketFill(this.map.id));
    if (this.scene.environment) applyMetalEnv(s.root, this.scene.environment);
    return s.root;
  }

  /** Dựng hình bản đồ hiện tại và gắn vào cảnh. */
  private buildMapScene() {
    return this.attachMapScene(this.mapSceneOf(this.map));
  }

  /** Trận đã dựng nhưng màn hình tải còn che: vẽ mà chưa cho chạy, người chơi không mất giây nào. Máy khách thì theo giờ chủ phòng. */
  hold = false;
  /** Màn hình tải còn che trận thật: chưa hiện, chưa đọc số đếm lùi nào. */
  private curtain = false;
  /** Số đếm lùi có được hiện và đọc lúc này không. Chạy nháp hay còn bị che mà đếm thì số đầu bị nghe hai lần (người dùng 2027-01-02). */
  private get mayCount() { return !this.rehearsing && !this.curtain; }
  /** Đang chạy nháp dưới màn hình tải trận: không tiếng, không lưu lượt chơi. */
  private rehearsing = false;
  /** Lượt chạy nháp đang chờ card dịch shader: chưa vẽ khung nào. */
  private compiling = false;
  /** `chế độ|bản đồ|mức đồ họa` đã chuẩn bị trong lần mở game này: chơi lại thì vào thẳng. */
  private readied = new Set<string>();
  /** Trận này đã chuẩn bị xong từ lần chơi trước, chỉ còn việc vào. */
  matchReadied(kind: string, id: MapId) { return this.readied.has(`${kind}|${id}|${this.settings.quality}`); }

  /**
   * Màn hình tải trận: dựng bản đồ `id` (đã tải .glb), biên dịch shader, chạy nháp trận một lượt rồi bỏ, để lúc vào thật không còn gì
   * phải dựng giữa trận. `start`: hàm vào trận của chế độ `kind`. `step(phần đã xong 0–1)`. Hình đã dựng giữ lại cho lần chơi sau.
   */
  async readyMatch(kind: string, id: MapId, start: () => void, step: (k: number) => void) {
    while (this.gfxBusy) await nextFrame();   // vừa bấm đổi mức đồ họa: chờ đổi xong
    if (this.running || this.matchReadied(kind, id)) return;
    const key = `${kind}|${id}|${this.settings.quality}`;
    this.postfx.compilePasses();
    if (this.surfaceOn()) await Promise.race([this.loadSurfaces(), new Promise((r) => setTimeout(r, SURFACE_WAIT))]);
    await this.buildMap(id, (k) => step(k * 0.6));
    this.useMap(id);
    step(0.65);
    await nextFrame();
    if (!this.warmed) this.prewarm(); else { this.shadows.track(this.scene, true); this.postfx.precompileScene(); }
    await this.postfx.settle();
    step(0.75);
    await nextFrame();
    await this.rehearse(start);
    this.readied.add(key);
    step(1);
  }

  /**
   * Còn ở sảnh, người chơi đang ngơi tay (prepareAhead.ts): dựng trước bản đồ `id` và súng trên tay (đã tải file). Sau đó
   * `readyMatch` chỉ còn lượt chạy nháp. Vào trận giữa chừng thì phần đã xong được dùng lại.
   */
  async prepareAhead(id: MapId, bg: Background, step: (k: number) => void) {
    await bg.rest(true);
    if (this.running || this.gfxBusy) return;
    if (this.surfaceOn()) await this.loadSurfaces();
    await this.buildMap(id, (k) => step(k * 0.8), bg);
    const guns = Object.keys(WEAPONS) as (keyof typeof WEAPONS)[];
    for (const [i, w] of guns.entries()) {
      await bg.rest();
      if (this.running) return;
      this.viewmodel.prebuildOne(w);
      step(0.8 + (0.1 * (i + 1)) / guns.length);
    }
    await this.shadersAhead(id, guns, bg);
    step(1);
  }

  /**
   * Phần lâu nhất của màn hình tải là chờ card dịch shader (lần đầu trên máy tới 5 giây). Card tự dịch ở luồng riêng nên giao sớm
   * từ sảnh: hậu kỳ, mọi khẩu súng, cả bậc giảm tải kế tiếp của bản đồ và súng. Người chơi bấm vào trận thì thôi ngay, phần còn
   * lại lượt chạy nháp làm.
   */
  private async shadersAhead(id: MapId, guns: (keyof typeof WEAPONS)[], bg: Background) {
    const q = this.settings.quality, off = () => bg.rushing() || this.running || this.gfxBusy || this.settings.quality !== q;
    const pack = (ids: typeof guns) => {
      const g = new THREE.Group();
      for (const w of ids) { const m = weaponModel(w); if (m) g.add(m); }
      this.shadows.track(g);
      return g;
    };
    const compile = (o: THREE.Object3D) => this.postfx.precompileWith(o, this.camera, this.scene);
    await bg.rest(true);
    if (off()) return;
    this.postfx.compilePasses();
    for (const w of guns) {
      await bg.rest();
      if (off()) return;
      compile(pack([w]));
    }
    await bg.rest(true);
    if (off()) return;
    if (!this.warmed) this.prewarm();
    await this.postfx.settle();
    if (q === 'low' || this.postfx.perf !== 0) return;
    // Mỗi lượt vài chục vật liệu; lưới nào trùng vật liệu và kiểu lưới với lưới trước thì dùng chung shader, khỏi hỏi lại
    const seen = new Set<string>(), todo: THREE.Mesh[] = [];
    const list = (o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh || m.userData.shadeProxy) return;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      const key = `${mats.map((x) => x.uuid)}|${Object.keys(m.geometry.attributes)}|${(m as THREE.InstancedMesh).isInstancedMesh}|${(m as THREE.SkinnedMesh).isSkinnedMesh}|${m.receiveShadow}`;
      if (!seen.has(key)) { seen.add(key); todo.push(m); }
    };
    this.mapScenes.get(id)?.root.traverse(list);
    pack(guns).traverse(list);
    for (let i = 0; i < todo.length; i += VARIANT_LOT) {
      await bg.rest(true);
      if (off()) return;
      this.asVariant(q, 1, () => todo.slice(i, i + VARIANT_LOT).forEach(compile));
    }
    await this.postfx.settle();
  }

  /**
   * Vừa gọi hàm vào trận xong, màn hình tải còn che: vẽ vài khung, chờ card biên dịch hết và khung hình chạy đều lại. Trận đứng
   * yên thì tiếng cũng đứng, mở màn mới chạy cùng nhau. Xong thì gọi `openMatch` lúc màn hình tải đã mờ hết.
   */
  async settleMatch() {
    this.curtain = true;
    if (this.hold) this.audio.pause();
    this.renderWhole();
    for (let i = 0; i < 4; i++) await nextFrame();   // Vượt ải, Đại Dịch vẽ nháp boss, quái, bóng trong vài khung đầu
    await this.postfx.settle();
    await nextFrame();
    const gaps: number[] = [], until = performance.now() + STEADY.max;
    // Máy khách chờ thêm gói trạng thái đầu của chủ phòng, không thì mở ra chưa thấy ai
    const empty = () => this.mode === 'client' && !this.chars.some((c) => c.alive);
    for (let at = performance.now(); this.running && !document.hidden && at < until && (!isSteady(gaps) || empty());) {
      await nextFrame();
      const now = performance.now();
      gaps.push(now - at); at = now;
    }
  }

  /** Màn hình tải đã mở hết: trận, tiếng và số đếm lùi bắt đầu cùng một lúc. */
  openMatch() {
    this.input.consumeMouse();   // chuột rê lúc chờ không làm quay góc nhìn
    this.load.reset();
    const held = this.hold;
    this.hold = this.curtain = false;
    if (held && this.running) void this.audio.resume();
  }

  /**
   * Chạy nháp một trận dưới màn hình tải rồi bỏ: hình, ảnh, shader chỉ trận đó mới có (boss Vượt ải, quái Đại Dịch, súng
   * giải trí…) làm xong từ đây. Xong thì trả mọi thứ như cũ.
   */
  private async rehearse(start: () => void) {
    const { audio, voice, settings } = this;
    const was = { side: settings.dmSide, map: settings.map, variant: this.playerVariant, seed: this.nextLookSeed, voice: audio.voiceOn, radio: voice.on };
    this.rehearsing = audio.muted = true;
    document.body.classList.add('rehearsing');
    audio.voiceOn = voice.on = false;
    try {
      this.compiling = true;
      start();
      this.aim?.showAll();
      await this.postfx.settle();   // vẽ ngay thì phải đứng chờ từng shader chưa dịch xong
      this.compiling = false;
      this.renderWhole();
      this.infHud?.warm(true);
      for (let k = 0; k < 2; k++) { await nextTask(); this.advance(STEP); this.render(1, STEP); }
      await this.postfx.settle();   // giữ cả shader chỉ lộ ra lúc vẽ thật, không thì thoát lượt nháp là bị xoá
      // Cho trình duyệt vẽ giao diện trong trận ít nhất một lần (style.css: body.rehearsing)
      const until = performance.now() + (this.inf ? 900 : 120);
      do await nextFrame(); while (performance.now() < until && !document.hidden);
      // Tới đây ảnh cửa hàng, biển hiệu đã về và mọi vật đã hiện: gộp bóng bản đồ, vẽ lại một lượt để lưới gộp lên card
      this.shadeMap();
      this.renderWhole();
      // Máy yếu sẽ tự hạ một bậc hiệu ứng giữa trận (stepPerf): dịch sẵn bậc đó, không thì đúng lúc đang chậm lại khựng thêm 1–2 giây
      const q = settings.quality;
      if (this.postfx.perf === 0 && q !== 'low') { await this.warmVariant(q, 1); this.perfReady.add(`${this.map.id}|${q}`); }
    } catch (e) {
      console.warn('Không chạy nháp được trận', e);   // vẫn vào trận thật: cùng lắm vài giây đầu khựng
    } finally {
      this.compiling = false;
      this.quit();
      settings.dmSide = was.side;
      settings.map = was.map;
      this.playerVariant = was.variant;
      this.nextLookSeed = was.seed;
      audio.voiceOn = was.voice;
      voice.on = was.radio;
      this.rehearsing = audio.muted = false;
      document.body.classList.remove('rehearsing');
      this.load.reset();
    }
  }

  /** Vẽ một khung có cả phần bản đồ nằm ngoài tầm nhìn: hình khối của cả bản đồ lên card luôn, quay đi đâu cũng không khựng. */
  private renderWhole() {
    const hid: THREE.Object3D[] = [];
    this.mapRoot.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; hid.push(o); } });
    this.render(1, STEP);
    for (const o of hid) o.frustumCulled = true;
  }

  /**
   * Dựng hình một bản đồ thành từng lát ngắn (thanh tải vẫn chạy, trang không bị coi là treo): lưới đường đi, chống nhấp nháy,
   * ảnh bề mặt, hình khối, shader, đưa ảnh lên card. Đã dựng rồi thì xong ngay.
   */
  private async buildMap(id: MapId, step: (k: number) => void, bg?: Background) {
    if (this.mapBuilt(id)) return;
    let at = performance.now();
    /** Quá `BUILD_SLICE` ms liền mạch thì nhường một nhịp. */
    const slice = () => (bg && !bg.rushing() ? AHEAD_SLICE : BUILD_SLICE), pause = bg ? () => bg.rest() : nextTask;
    const breathe = async () => { if (performance.now() - at > slice()) { await pause(); at = performance.now(); } };
    await prepareMapAsync(id, pause, slice);
    step(0.3);
    // Sửa hình .glb, dựng nhà Huế (~1–2 giây CPU) cũng chia lát; cần bản đồ giữa chừng thì mapSceneOf làm nốt
    const it = this.zPending.get(id) ?? mapPrepSteps(prepareMap(id).map);   // còn dở từ lượt chuẩn bị trước ở sảnh thì làm tiếp
    prepareMap(this.map.id);
    if (it) {
      this.zPending.set(id, it);
      for (let over = false; !over;) {
        prepareMap(id);   // kích thước bản đồ chung phải là của bản đồ đang dựng, nhường nhịp thì trả lại
        over = !!it.next().done;
        prepareMap(this.map.id);
        await breathe();
      }
      this.zPending.delete(id);
    }
    step(0.5);
    // Ảnh bề mặt của bản đồ dựng bằng mã: mỗi nhịp vẽ một tấm, không dồn vào lúc dựng hình
    const skins = skinSteps(id);
    for (const [i, draw] of skins.entries()) { draw(); step(0.5 + (0.2 * (i + 1)) / skins.length); await pause(); }
    await bg?.rest(true);
    const s = this.mapSceneOf(prepareMap(id).map);
    prepareMap(this.map.id);   // trả kích thước bản đồ chung (ORIGIN / MAP_SIZE) về bản đồ đang gắn trong cảnh
    step(0.8);
    await (bg ? bg.rest(true) : nextTask());
    // Biên dịch shader với đèn / môi trường của cảnh chính mà không gắn hình vào cảnh
    this.shadows.track(s.root);
    try {
      // Trang ẩn: trình duyệt hãm nhịp hỏi "biên dịch xong chưa" → không chờ, card tự biên dịch tiếp
      await Promise.race([this.postfx.precompileMap(s.root), whenHidden()]);
      step(0.9);
      const texs = new Set<THREE.Texture>();
      s.root.traverse((o) => {
        const m = o as THREE.Mesh;
        if (!m.isMesh) return;
        for (const mt of Array.isArray(m.material) ? m.material : [m.material]) for (const v of Object.values(mt)) if ((v as THREE.Texture)?.isTexture) texs.add(v as THREE.Texture);
      });
      at = performance.now();
      for (const t of texs) { await breathe(); this.renderer.initTexture(t); }
    } catch (e) {
      if (e instanceof Stopped) throw e;
      console.warn('Không biên dịch sẵn được bản đồ', id, e);
    }
    step(1);
  }

  /** Hình bản đồ đã dựng sẵn, đổi tới là đổi ngay. */
  mapBuilt(id: MapId) { return id === this.map.id || this.mapScenes.has(id); }

  /**
   * Đổi bản đồ (trước khi vào trận): gỡ hình bản đồ cũ, dựng dữ liệu va chạm, lưới tìm đường,
   * chiến thuật của bản đồ mới. Hình .glb của bản đồ phải tải xong trước (loadMapModel).
   */
  useMap(id: MapId) {
    if (!isAnyMapId(id)) id = 'hue';
    if (this.map.id === id) return;
    this.scene.remove(this.mapRoot);
    ({ map: this.map, nav: this.nav } = prepareMap(id));
    warmHeadingRead(this.nav, this.map);
    this.boxes = this.map.boxes;
    this.mapRoot = this.buildMapScene();
    this.effects?.setSurfaces(this.mapRoot);
    this.hud.setMap(this.map, this.nav);
    this.brains = this.makeBrains();
    this.prewarmAI();
    if (!this.running) this.menuCamera();
  }

  /**
   * Biên dịch sẵn shader của mọi thứ sẽ xuất hiện giữa trận (súng trên tay, khói, lửa,
   * đồ dưới đất, vết đạn) để không bị khựng lần đầu chúng hiện ra (Windows biên dịch shader rất chậm).
   */
  /** Chạy thử trước các phép tính nặng của AI (tìm đường, tính đường ném) để trình duyệt tối ưu sẵn. */
  private prewarmAI() {
    for (const site of this.map.sites) {
      const st = this.map.routes[site][0]?.at(-1);
      if (st) for (const u of this.map.utility[site]) solveThrow(this.boxes, { x: st.x, y: 1.65, z: st.z }, { x: u.at.x, y: u.y, z: u.at.z }, u.type);
      const a = this.map.spawns.attack[0], d = this.map.siteCenters[site];
      this.nav.findPath(a.x, a.z, d.x, d.z, a.y ?? 0, d.y ?? 0);
    }
  }

  private warmed = false;
  private prewarm() {
    this.warmed = true;
    this.prewarmAI();
    const it = this.ground.drop(newWeapon('ak47'), new THREE.Vector3(0, -200, 0), new THREE.Vector3(), 0, 0);
    this.bombMesh.visible = true;
    this.viewmodel.prebuild(Object.keys(WEAPONS) as (keyof typeof WEAPONS)[]);
    _n.set(0, 1, 0);
    this.effects.impact(_v.set(0, -200, 0), _n, 'wall', true);
    this.effects.tracer(_v, _w.set(0, -199, 0));
    this.effects.muzzleFlash(_v, this.camera);
    this.shadows.track(this.scene);
    this.postfx.precompileScene();
    this.viewmodel.hideAll();
    this.grenades.clear();
    this.ground.remove(it);
    this.bombMesh.visible = false;
    this.effects.clearDecals();
  }

  get items() { return this.ground.list; }
  get timeLeft() { return this.match.timeLeft; }
  get bombTimeLeft() { return this.match.bombTimeLeft; }

  /** Góc nhìn cho sảnh: camera trước mặt chỗ nhân vật sảnh đứng (lobbyViews.ts: chỗ đứng theo bản đồ, khung hình theo kiểu xếp). */
  /** Sảnh Phòng tập: cảnh toàn bản đồ chụp từ trên cao như sảnh cũ (không nhân vật). Đổi thì đặt lại camera ngay. */
  setLobbyAerial(on: boolean) {
    if (this.lobbyAerial === on) return;
    this.lobbyAerial = on;
    if (!this.running) this.menuCamera();
  }
  private lobbyAerial = false;

  private menuCamera() {
    const v = this.lobbyAerial ? null : this.lobbyView ?? LOBBY_VIEWS[this.map.id];
    if (!v) {
      this.camera.position.set(-6, 22, 46);
      this.camera.rotation.set(-0.38, -0.12, 0);
      this.camera.fov = this.settings.fov;
    } else {
      const f = LOBBY_FRAMING[this.lobbyLayout];
      const g = this.lobbyGround(v.x, v.z);
      const fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);   // hướng nhân vật nhìn (camera đứng ở hướng này)
      const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw);    // bên phải của camera
      // shift < 0: camera dời sang trái → nhân vật hiện lệch phải (chừa chỗ cho bảng)
      const cx = v.x - rx * f.shift, cz = v.z - rz * f.shift;
      // Camera không lọt vào tường: tường chắn giữa nhân vật và camera thì kéo camera lại gần (tối thiểu 2 m)
      let dist = f.dist;
      const eye = { x: 0, y: g + f.camH, z: 0 }, aim = { x: cx, y: g + f.camH, z: cz };
      for (; dist > 2; dist -= 0.25) {
        eye.x = cx + fx * (dist + 0.4); eye.z = cz + fz * (dist + 0.4);
        if (lineOfSight(this.boxes, aim, eye)) break;
      }
      this.camera.position.set(cx + fx * dist, g + f.camH, cz + fz * dist);
      this.camera.rotation.set(0, 0, 0, 'YXZ');
      this.camera.lookAt(cx, g + f.lookH, cz);
      this.camera.fov = LOBBY_FRAMING.fov;
    }
    fitView(this.camera);
    this.camera.updateMatrixWorld();
    this.placeLobbyCrew();
  }

  /** Độ cao mặt đất tại (x, z) để đặt nhân vật sảnh. */
  private lobbyGround(x: number, z: number) {
    // Dò từ mặt đường của chỗ đứng (LobbyView.y, mặc định 0) cộng 3 m trở xuống — không lấy nóc nhà
    const base = (this.lobbyView ?? LOBBY_VIEWS[this.map.id])?.y ?? 0;
    const y = supportBelow(this.boxes, x, base + 3, z, 0.2, 20);
    return Number.isFinite(y) ? y : base;
  }

  /** Nhân vật 3D đứng ở sảnh (không phải người trong trận). */
  private lobby: { c: Character; m: GlbCharacterModel; glide?: { fx: number; fy: number; fz: number; tx: number; ty: number; tz: number; t: number } }[] = [];
  /** Thời gian trượt khi đổi chỗ đứng nhân vật sảnh (Phòng tập đổi khoảng cách bia), giây. */
  static readonly LOBBY_GLIDE = 0.5;
  /** Đang vào trận: không dựng nhân vật sảnh (useMap gọi menuCamera trước khi running = true). */
  private lobbyHold = false;
  private lobbySpec: LobbyPerson[] | null = null;
  private lobbyLayout: LobbyLayout = 'line';
  private lobbyView: LobbyView | null = null;
  private hemi: THREE.HemisphereLight;

  /**
   * Sảnh: dựng nhân vật thật (GlbCharacterModel) đứng trong cảnh bản đồ. `null` hoặc mảng rỗng = dọn hết.
   * `layout`: kiểu xếp + khung hình (lobbyViews.ts). `view`: chỗ đứng riêng (bỏ trống = chỗ của bản đồ đang dựng).
   * Gọi lại với danh sách mới thì nhân vật cũ được gỡ sạch trước (đổi bản đồ, phe, chế độ).
   */
  setLobbyCrew(spec: LobbyPerson[] | null, layout: LobbyLayout = 'line', view: LobbyView | null = null) {
    const old = this.lobbySpec, next = spec && spec.length ? spec : null;
    // Chỉ đổi chỗ đứng (`at`) của cùng những người đó → trượt tới chỗ mới, không dựng lại nhân vật
    if (!this.running && next && old && this.lobby.length === next.length && layout === this.lobbyLayout && view === this.lobbyView
      && next.every((s, i) => s.side === old[i].side && s.weapon === old[i].weapon && s.variant === old[i].variant && s.turn === old[i].turn && s.creature === old[i].creature)) {
      this.lobbySpec = next;
      const v = this.lobbyView ?? LOBBY_VIEWS[this.map.id];
      const reduce = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
      next.forEach((s, i) => {
        if (!s.at || !v) return;
        const l = this.lobby[i], [x, z] = this.lobbyWorld(v, s.at);
        if (Math.abs(x - l.c.pos.x) + Math.abs(z - l.c.pos.z) < 1e-3) return;
        if (reduce) { l.c.pos.set(x, this.lobbyGround(x, z), z); l.c.prevPos.copy(l.c.pos); l.glide = undefined; return; }
        l.glide = { fx: l.c.pos.x, fy: l.c.pos.y, fz: l.c.pos.z, tx: x, ty: this.lobbyGround(x, z), tz: z, t: 0 };
      });
      return;
    }
    this.lobbySpec = next;
    this.lobbyLayout = layout;
    this.lobbyView = view;
    if (!this.running) this.menuCamera(); else this.clearLobbyCrew();
  }

  /** Chỗ đứng sảnh [ngang, tiến về camera] → toạ độ thế giới (x, z). */
  private lobbyWorld(v: LobbyView, at: [number, number]): [number, number] {
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    return [v.x + rx * at[0] + fx * at[1], v.z + rz * at[0] + fz * at[1]];
  }

  /** Số nhân vật sảnh đang có trong cảnh (kiểm thử). */
  get lobbyCrewCount() { return this.lobby.length; }

  /** Chụp cảnh đang dựng (vẽ một khung rồi đọc ngay), cắt giữa theo tỉ lệ w×h → ảnh JPEG (ảnh nền thẻ chế độ ở sảnh). */
  /**
   * Khung bao từng nhân vật sảnh trên màn hình (tỉ lệ 0..1 của khung vẽ, gốc trên trái) — sảnh dùng để làm mờ nền
   * nhưng giữ nhân vật nét (lớp làm mờ có lỗ ở đúng chỗ nhân vật).
   */
  lobbyScreenBoxes(): { x: number; y: number; w: number; h: number }[] {
    this.camera.updateMatrixWorld();
    const out: { x: number; y: number; w: number; h: number }[] = [];
    const p = new THREE.Vector3();
    for (const { c } of this.lobby) {
      let x0 = 1, x1 = 0, y0 = 1, y1 = 0;
      for (const [dx, dy, dz] of [[-0.55, 0, -0.55], [0.55, 0, 0.55], [-0.55, 2.0, 0.55], [0.55, 2.0, -0.55], [0.55, 0, -0.55], [-0.55, 2.0, -0.55], [0.55, 2.0, 0.55], [-0.55, 0, 0.55]]) {
        p.set(c.pos.x + dx, c.pos.y + dy, c.pos.z + dz).project(this.camera);
        const sx = (p.x + 1) / 2, sy = (1 - p.y) / 2;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      out.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0 });
    }
    return out;
  }

  snapshot(w: number, h: number): string {
    this.render(1, 0);
    const src = this.renderer.domElement;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const k = Math.max(w / src.width, h / src.height), sw = w / k, sh = h / k;
    c.getContext('2d')!.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, 0, 0, w, h);
    return c.toDataURL('image/jpeg', 0.82);
  }

  private clearLobbyCrew() {
    // Ở sảnh: giữ mô hình lại (đổi phe / cấp / tab dựng lại 5 người mất 80–575 ms); vào trận thì giải phóng hết
    const keep = !this.running && !this.lobbyHold;
    for (const l of this.lobby) l.m.root.removeFromParent();
    this.lobby = [];
    // Vào trận vẫn giữ lại (bỏ bớt mẫu lâu không dùng): thoát ra là sảnh có người ngay, không dựng lại
    if (!keep) for (const [k, m] of this.lobbyPool) { if (this.lobbyPool.size <= Game.LOBBY_POOL) break; this.removeCharacterModel(m); this.lobbyPool.delete(k); }
    // Vào trận trên đúng bản đồ đang hiện ở sảnh thì useMap không gọi menuCamera → tự trả đèn trời về mức trong trận
    if (!keep) this.hemi.intensity = moodOf(this.map.id).skyK;
  }

  /** Mô hình nhân vật sảnh đã dựng, theo phe | bộ đồ | thứ tự trùng (dùng lại khi đổi phe, cấp Vua súng, tab). */
  private lobbyPool = new Map<string, GlbCharacterModel>();
  private lobbyWarmTimer = 0;
  /** Số mô hình sảnh giữ lại khi vào trận. */
  static readonly LOBBY_POOL = 28;

  private lobbyWeaponsWarm = false;
  /**
   * Một lần mỗi phiên, lúc sảnh rảnh: biên dịch sẵn shader của mọi súng cầm trên tay nhân vật (góc nhìn thứ ba), mỗi
   * khung gắn thêm một khẩu — đổi phe / cấp Vua súng lần đầu khỏi khựng 80–170 ms vì biên dịch súng mới.
   */
  private async warmLobbyWeapons() {
    if (this.lobbyWeaponsWarm || !hasCharacterModels()) return;
    this.lobbyWeaponsWarm = true;
    const frame = () => new Promise<void>((r) => requestAnimationFrame(() => setTimeout(r, 0)));
    for (const side of ['attack', 'defend'] as Side[]) {
      const c = new Character('', side === 'defend' ? 'blue' : 'orange', false);
      c.prepareRound(side, false);
      c.pos.set(0, -500, 0); c.prevPos.copy(c.pos);
      const m = new GlbCharacterModel(0);
      for (const id of Object.keys(WEAPONS) as WeaponId[]) {
        await frame();
        if (this.running) break;
        const w = newWeapon(id);
        const slot: Slot = w.def.kind === 'knife' ? 'knife' : w.def.kind === 'grenade' ? 'grenade' : w.def.kind === 'pistol' ? 'secondary' : 'primary';
        c.slots[slot] = w;
        c.current = slot;
        m.update(c, 1, 0, 0);
      }
      // Hiện hết các khẩu đã gắn (biên dịch chỉ xét vật đang hiện), biên dịch ngầm rồi bỏ mô hình tạm
      m.root.traverse((o) => { o.visible = true; });
      // Qua postfx (đích vẽ cảnh: màu tuyến tính, không tone map) → đúng biến thể shader sẽ dùng khi vẽ
      if (!this.running) await this.postfx.precompileMap(m.root).catch(() => {});
      m.dispose();
    }
  }

  /** Mô hình cho người thứ `n` cùng (phe, bộ đồ) trong danh sách sảnh: lấy lại cái đã dựng, chưa có thì dựng. */
  private lobbyModel(side: Side, variant: number, n: number, creature?: ZombieId) {
    const key = creature ? `quái|${creature}` : `${side}|${variant}|${n}`;   // mỗi loài một con
    let m = this.lobbyPool.get(key);
    if (!m) m = new GlbCharacterModel(variant); else this.lobbyPool.delete(key);
    this.lobbyPool.set(key, m);   // vừa dùng: xuống cuối hàng
    return m;
  }

  /**
   * Lúc sảnh rảnh: dựng sẵn (và biên dịch shader) các nhân vật của phe kia với cùng bộ đồ — bấm đổi phe là hiện ngay.
   */
  private warmLobbyOtherSide() {
    clearTimeout(this.lobbyWarmTimer);
    const spec = this.lobbySpec;
    if (!spec) return;
    this.lobbyWarmTimer = window.setTimeout(() => {
      if (this.running || this.lobbyHold || this.lobbySpec !== spec || !hasCharacterModels()) return;
      const seen = new Map<string, number>();
      const fresh: THREE.Object3D[] = [];
      spec.forEach((s, i) => {
        if (s.creature) return;   // quái vật không có phe để đổi
        const side: Side = s.side === 'defend' ? 'attack' : 'defend', variant = s.variant ?? i;
        const k = `${side}|${variant}`, n = seen.get(k) ?? 0;
        seen.set(k, n + 1);
        if (this.lobbyPool.has(`${k}|${n}`)) return;
        const c = new Character('', side === 'defend' ? 'blue' : 'orange', false);
        c.prepareRound(side, false);
        // Súng của phe kia: main.ts chọn theo phe (CREW_WEAPONS) → không biết trước; cầm súng mặc định của vòng
        const m = this.lobbyModel(side, variant, n);
        c.pos.set(0, -500, 0); c.prevPos.copy(c.pos);
        m.update(c, 1, 0, 0);
        fresh.push(m.root);
      });
      void this.warmLobbyWeapons();
      if (!fresh.length) return;
      // Biên dịch shader ngầm (không gắn vào cảnh → không hiện, không đổ bóng)
      const g = new THREE.Group();
      for (const r of fresh) g.add(r);
      void this.postfx.precompileMap(g).catch(() => {}).finally(() => { for (const r of fresh) if (r.parent === g) g.remove(r); });
    }, 1500);
  }

  private placeLobbyCrew() {
    this.clearLobbyCrew();
    const spec = this.lobbySpec, v = this.lobbyView ?? LOBBY_VIEWS[this.map.id];
    // Sảnh sáng hơn trong trận một chút (chỉ đổi cường độ đèn trời, không thêm đèn → không biên dịch lại shader)
    this.hemi.intensity = moodOf(this.map.id).skyK * (this.running || this.lobbyHold ? 1 : moodOf(this.map.id).lobby ?? LOBBY_FRAMING.skyBoost);
    if (!spec || !v || this.running || this.lobbyHold || !hasCharacterModels()) return;
    const f = LOBBY_FRAMING[this.lobbyLayout];
    const rx = Math.cos(v.yaw), rz = -Math.sin(v.yaw), fx = -Math.sin(v.yaw), fz = -Math.cos(v.yaw);
    const slots = lobbySlots(this.lobbyLayout, spec.length, f.spacing);
    const used = new Map<string, number>();
    spec.forEach((s, i) => {
      const [k, fwd] = s.at ?? slots[i];   // `at`: chỗ đứng riêng [ngang, tiến về camera] (Phòng tập: bia ở xa)
      const c = new Character('', s.side === 'defend' ? 'blue' : 'orange', false);
      c.prepareRound(s.side, false);
      if (s.weapon) {
        const w = newWeapon(s.weapon);
        const slot: Slot = w.def.kind === 'knife' ? 'knife' : w.def.kind === 'grenade' ? 'grenade' : w.def.kind === 'pistol' ? 'secondary' : 'primary';
        c.slots[slot] = w;
        c.current = slot;
      }
      const x = v.x + rx * k + fx * fwd, z = v.z + rz * k + fz * fwd;
      c.pos.set(x, this.lobbyGround(x, z), z);
      c.prevPos.copy(c.pos);
      c.yaw = v.yaw - k * 0.07 + (s.turn ?? 0);   // hơi quay vào giữa; `turn`: quay thêm (người chĩa súng sang bên)
      const variant = s.variant ?? i, key = `${s.side}|${variant}`, n = used.get(key) ?? 0;
      used.set(key, n + 1);
      const m = this.lobbyModel(s.side, variant, n, s.creature);
      if (s.creature) {
        c.current = 'knife';
        const l = ZOMBIES[s.creature].look;
        m.creature = { form: s.creature, scale: l.scale, arm: l.arm, head: l.head, finish: 'base', swing: null, cast: 0, guard: false };
      }
      m.update(c, 1, 0, 0);
      this.scene.add(m.root);
      this.lobby.push({ c, m });
    });
    this.renderer.shadowMap.needsUpdate = true;
    if (!this.lobbyCovered) this.warmLobbyOtherSide();   // sảnh ảnh tĩnh chỉ có một người ở khung xem trước, không đổi phe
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

  applySettings(updateGraphics = true) {
    const st = this.settings;
    // Tâm ngắm
    for (const id of ['crosshair', 'ch-preview']) {
      const el = document.getElementById(id);
      if (!el) continue;
      el.style.setProperty('--ch-color', CH_COLOR[st.chColor] ?? CH_COLOR.green);
      const [len] = CH_SIZE[st.chSize] ?? CH_SIZE.normal;
      el.style.setProperty('--ch-len', `${len}px`);
      el.style.setProperty('--ch-w', `${Number(st.chThick) || 2}px`);
      el.classList.toggle('nodot', st.chDot === 'off' && st.chStyle !== 'dot');
      el.classList.toggle('dotonly', st.chStyle === 'dot');
      el.classList.toggle('nooutline', st.chOutline === 'off');
      if (id === 'ch-preview') el.style.setProperty('--gap', `${(CH_GAP[st.chGap] ?? 4) + 1}px`);
    }
    this.hud.chGap = CH_GAP[st.chGap] ?? 4;
    this.hud.chDynamic = st.chDynamic !== 'off';
    // Tay súng
    const vx = VIEWMODEL_POS.x[st.vmX] ?? VIEWMODEL_POS.x.normal, vz = VIEWMODEL_POS.z[st.vmZ] ?? VIEWMODEL_POS.z.normal;
    this.viewmodel.offset.set(vx, vz[0], vz[1]);
    this.viewmodel.bobScale = { normal: 1, low: 0.4, off: 0 }[st.vmBob] ?? 1;
    this.audio.musicOn = st.music !== 'off';
    if (!this.audio.musicOn) this.audio.stopBuyMusic();
    // Sảnh có khung hình riêng (LOBBY_FRAMING.fov): đổi cài đặt bất kỳ (độ khó, âm thanh…) không được đổi góc nhìn sảnh
    // (trước: đặt fov theo cài đặt → bấm độ khó là nhân vật sảnh bị thu nhỏ / zoom ra)
    if (!this.running) {
      const fov = (this.lobbyView ?? LOBBY_VIEWS[this.map.id]) ? LOBBY_FRAMING.fov : st.fov;
      if (this.camera.fov !== fov) { this.camera.fov = fov; fitView(this.camera); this.shadows.updateFrustums(); }
    }
    this.syncFpsBox();
    this.audio.voiceOn = st.voice === 'on';
    this.voice.on = st.voice === 'on';
    this.voice.onTalk = (secs) => this.audio.duck('radio', secs);
    this.voice.volume = st.volume;
    if (st.ambient === 'on' && this.running) this.audio.startAmbient();
    if (st.ambient !== 'on') this.audio.stopAmbient();
    this.audio.setVolume(st.volume);
    if (updateGraphics) this.changeGraphics();
  }

  /** Mức đồ họa đang vẽ (khác `settings.quality` trong lúc chuẩn bị mức mới). */
  private gfxJob = 0;
  private gfxBusy = false;
  private gfxNote: HTMLElement | null = null;
  /**
   * Đổi mức đồ họa: vẽ tiếp mức cũ trong lúc card biên dịch shader của mức mới, xong mới đổi. Đổi ngay thì đứng hình 4–7 giây,
   * và mỗi vật lần đầu lọt vào tầm nhìn lại khựng thêm (người dùng 2026-12-27: "chỉnh đồ họa thì thỉnh thoảng giật").
   */
  private changeGraphics() {
    const q = this.settings.quality, job = ++this.gfxJob;
    if (this.appliedQuality === null || this.appliedQuality === q) { this.gfxEnd(); this.applyGraphics(); return; }
    this.gfxBusy = true;
    if (!this.gfxNote) { this.gfxNote = document.createElement('div'); this.gfxNote.id = 'gfx-note'; this.gfxNote.textContent = 'Đang đổi đồ họa…'; document.body.append(this.gfxNote); }
    this.gfxNote.classList.add('on');
    void this.warmVariant(q, 0).catch((e) => console.warn('Không biên dịch trước được mức đồ họa', e)).then(() => {
      if (job !== this.gfxJob) return;   // đã bấm mức khác
      this.gfxEnd();
      this.applyGraphics();   // bản đồ khác đã dựng mang shader mức cũ: màn hình tải trận sau biên dịch lại (readyMatch)
    });
  }
  private gfxEnd() { this.gfxBusy = false; this.gfxNote?.classList.remove('on'); }

  /** Biên dịch trước mọi thứ đang có (cảnh, tay súng, súng, lựu, quái vật) cho mức đồ họa `q` ở bậc giảm tải `perf`. */
  private async warmVariant(q: Settings['quality'], perf: number) {
    this.asVariant(q, perf, () => {
      if (this.running) this.compileMatch(); else this.postfx.precompileScene();
      if (q !== 'high' && q !== 'ultra') return;
      const solid: THREE.Mesh[] = [];   // ảnh pháp tuyến cho che sáng môi trường (GTAO)
      this.scene.traverseVisible((o) => { const m = o as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material) && !m.material.transparent) solid.push(m); });
      this.postfx.precompileAoOverride(solid, true);
    });
    await this.postfx.settle();
  }
  /** Chạy `compile` như thể đang vẽ ở mức đồ họa `q`, bậc giảm tải `perf`, rồi trả lại như cũ. */
  private asVariant(q: Settings['quality'], perf: number, compile: () => void) {
    const on = q !== 'low' && perf < 3, sm = this.renderer.shadowMap, was = { on: sm.enabled, cast: this.sun.castShadow }, cfg = on ? this.cascadeConfig(q, perf) : null;
    this.postfx.trial(this.postfx.usesPost(q), () => {
      sm.enabled = on;
      this.sun.castShadow = on && !cfg;
      try {
        this.shadows.trial(cfg, compile);
      }
      finally { sm.enabled = was.on; this.sun.castShadow = was.cast; }
    });
    sm.needsUpdate = true;
  }

  /** Áp mức đồ họa đang chọn ngay lập tức. */
  private applyGraphics() {
    const q = this.settings.quality;
    this.load.reset();
    const ratio = this.basePixelRatio();
    if (this.renderer.getPixelRatio() !== ratio) this.renderer.setPixelRatio(ratio);
    // Đổi mức đồ họa → thử lại đầy đủ hiệu ứng (bậc giảm tải tính lại từ đầu)
    if (this.appliedQuality !== q) { this.appliedQuality = q; this.postfx?.setPerf(0); }
    this.postfx?.setQuality(q, this.weakGpu());
    // Bước 4: hiệu ứng chiến đấu kiểu mới (lỗ đạn theo vật liệu, bụi, tia lửa, khói nòng) chỉ ở Cao / Cực cao
    this.effects.setFancy(q === 'high' || q === 'ultra');
    this.effects.gas.lite = q === 'low' || this.weakGpu();
    this.viewmodel.fancy = q === 'high' || q === 'ultra';
    // Mặt nước phản chiếu thật (thấy cả bóng mình) chỉ ở Cao / Cực cao
    this.water.enabled = q === 'high' || q === 'ultra';
    this.water.scale = this.weakGpu() ? LAKE.reflect.scale.weak : q === 'ultra' ? LAKE.reflect.scale.ultra : LAKE.reflect.scale.high;
    setPhotoSize(this.weakGpu() || q === 'low' ? 512 : 1024);
    this.applyShadows();
    this.applySurfaceTextures();
    this.resize();
  }

  /**
   * Bóng nhiều tầng theo mức đồ họa: Cực cao 4 tầng × 2048 tới 150 m; Cao 3 tầng × 2048 tới 110 m (card tích hợp:
   * 2 tầng tới 80 m). Đang giảm tải (máy yếu) → về bóng một tầng như mức Trung bình.
   */
  private cascadeConfig(q = this.settings.quality, perf: number = this.postfx?.perf ?? 0): CascadeConfig | null {
    if (perf >= 1 || (this.postfx?.safe ?? 0) >= 2) return null;
    if (q === 'ultra') return { cascades: 4, size: 2048, maxFar: 150 };
    if (q === 'high') return this.weakGpu() ? { cascades: 2, size: 2048, maxFar: 80 } : { cascades: 3, size: 2048, maxFar: 110 };
    return null;
  }

  /**
   * Ảnh bề mặt thật (vữa, bê tông, nhựa đường, gạch lát, gỗ, kim loại) ở mức Cao / Cực cao. Tải lần đầu khi cần;
   * card tích hợp dùng ảnh 512 thay vì 1024 cho nhẹ bộ nhớ. Thấp / Trung bình giữ bề mặt như cũ.
   */
  private surfaceOn() {
    const q = this.settings.quality;
    return (q === 'high' || q === 'ultra') && !this.detailRemoved;
  }

  private loadSurfaces() { return loadSurfaceTextures(new URL('../assets/tex/', location.href).href, this.weakGpu() ? 512 : 1024); }
  private applySurfaceTextures() {
    const on = this.surfaceOn();
    if (on && this.warmed) void this.loadSurfaces();   // ở sảnh chưa chơi trận nào thì chưa tải (readyMatch tải)
    setSurfaceTextures(on);
    setAtmosphere(this.scene.fog as THREE.Fog, on, FOG_NEAR, FOG_FAR, moodOf(this.map.id).visibility);
    if (this.mapRoot) this.showByQuality(this.mapRoot);
  }
  /**
   * Bật / tắt phần của bản đồ chỉ dành cho vài mức đồ họa. `userData.hq`: vết dán, mặt nước phản chiếu (Cao, Cực cao);
   * `lq`: bản thay thế của chúng (Thấp, Trung bình); `far`: cảnh ngoài khu chơi, mức Thấp không vẽ (người dùng 2027-01-02);
   * `bare`: nền thay cảnh ngoài ở mức Thấp.
   */
  private showByQuality(root: THREE.Object3D) {
    const hq = this.surfaceOn(), far = this.settings.quality !== 'low';
    root.traverse((o) => { const u = o.userData; if (u.hq) o.visible = hq; else if (u.lq) o.visible = !hq; else if (u.far) o.visible = far; else if (u.bare) o.visible = !far; });
  }

  /** Bóng đổ theo mức đồ họa và bậc giảm tải (máy yếu: 2048 → 1024 → tắt). */
  private applyShadows() {
    const q = this.settings.quality, perf = this.postfx?.perf ?? 0;
    const on = q !== 'low' && perf < 3;
    this.renderer.shadowMap.enabled = on;
    this.shadows.configure(on ? this.cascadeConfig() : null);
    this.sun.castShadow = on && !this.shadows.active;
    let size = q === 'ultra' ? 4096 : q === 'high' ? 3072 : 2048;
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
      applyMetalEnv(this.mapRoot, this.scene.environment);
      this.applySettings();
      this.hud?.message('Đã khôi phục card đồ họa.', 2);
    });
  }

  private resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const size = this.renderer.getSize(_renderSize);
    if (size.x !== w || size.y !== h) this.renderer.setSize(w, h);
    this.postfx?.setSize(w, h);
    this.camera.aspect = this.vmCamera.aspect = w / h;
    fitView(this.camera);
    this.vmCamera.updateProjectionMatrix();
    this.shadows.updateFrustums();
    this.restartBlackWatch();
  }

  // ───────────────────────── Trận đấu ─────────────────────────

  /** Dọn trận cũ, chuẩn bị trận mới (dùng chung cho chơi đơn, máy chủ phòng và máy khách). */
  private clearCharacterModels() {
    for (const model of this.models.values()) this.removeCharacterModel(model);
    this.models.clear();
    this.selfModel = null;
    this.clearShieldRings();
    this.hud.leaveMatch();
  }

  private removeCharacterModel(model: CharacterModel | GlbCharacterModel) {
    if (model instanceof GlbCharacterModel) model.dispose();
    model.root.removeFromParent();
  }

  private resetMatch() {
    void this.voice.prepare();   // tải tiếng bộ đàm thu sẵn; Đại Dịch và Vượt ải gọi lại với gói riêng
    this.restartBlackWatch();
    this.roundLog = [];
    if (this.settings.ambient === 'on') this.audio.startAmbient();
    this.clearCharacterModels();
    this.chars = [];
    this.bots = [];
    this.humans = [];
    this.practiceSpawns.clear();
    this.wetPrev.clear();
    this.painAt.clear();
    this.lastPing.clear();
    this.time = 0;
    this.sounds = [];
    this.chat.clear();
  }

  private newHuman(c: Character, input: InputSource, local: boolean): Human {
    const h: Human = { c, input, local, pickupLock: false, bombThrowAt: 0, pinAt: 0, stabAt: 0, buysThisRound: [], lastBuys: [] };
    this.humans.push(h);
    return h;
  }

  private addCharacterModel(c: Character) {
    // Mẫu nhân vật theo chỗ đã chia ở assignVariants (roster.ts)
    const m = hasCharacterModels() ? new GlbCharacterModel(c.id) : new CharacterModel(c.team, appearanceOf(c.name));
    this.models.set(c.id, m);
    this.scene.add(m.root);
  }

  /** Dựng mô hình nhân vật, bật HUD, vào trận. */
  private beginMatch() {
    // Không ai trong đội trùng mẫu; ai cũng ngẫu nhiên trong 8 mẫu của phe mình, chơi đơn thì theo mẫu đã bốc ở sảnh
    assignVariants(this.chars, this.player.id, this.mode === 'solo' && !this.match.practice ? this.playerVariant : null, this.lookSeed);
    this.tdmRadioAt = { blue: -1e9, orange: -1e9 };
    this.tdmChatNext = 0;
    this.tdmLeader = null;
    this.tdmSaid.clear();
    this.tdmTalkLevel = -1;
    this.soloTalk = this.match.ffa && !this.match.practice && this.mode !== 'client' ? new SoloTalk(talkRandom(performance.now() * 1000)) : null;
    for (const c of this.chars) this.addCharacterModel(c);
    this.portraitSide = null;
    this.hud.setRadarMode(this.ffa, this.inf?.rules.slots);
    this.hud.clearFeed();
    this.pings.clear();
    this.bombKnownByDefense = false;
    this.hud.show(true);
    this.running = true;
    this.paused = false;
    this.audio.ensure();
    this.syncFpsBox();
  }

  /** Bảng FPS (F3) chỉ hiện trong trận, ở sảnh thì ẩn (người dùng 2026-12-27). */
  private syncFpsBox() {
    const on = this.running && this.settings.showFps === 'on';
    this.fpsEl.classList.toggle('hidden', !on);
    document.body.classList.toggle('fps-on', on);
    document.body.classList.toggle('playing', this.running);   // trong trận ẩn con trỏ chuột
  }

  /** Trận trống không bot, tiền vô hạn, mua mọi nơi: script kiểm hình dùng (scripts/gun-*.mjs). Người chơi vào Khởi động ({@link startAim}). */
  startPractice(map = this.settings.map, targets = 0, side = this.settings.side) {
    this.practiceAutoRespawn = true;
    this.practiceInfiniteMagazine = false;
    this.practiceTargetNumber = 0;
    this.startMatch(undefined, undefined, { blue: 0, orange: targets }, { map, side });
  }

  /** Khởi động: thao trường riêng, không có bot; bài tập theo `cfg` (đổi lại được trong bảng tạm dừng). */
  startAim(cfg: AimConfig) {
    this.practiceAutoRespawn = this.practiceInfiniteMagazine = false;
    this.practiceTargetNumber = 0;
    this.startMatch(undefined, undefined, { blue: 0, orange: 0 }, { map: AIM_MAPS[0].id, side: this.settings.side, aim: cfg });
  }

  private setupAim(cfg: AimConfig) {
    const game = this, p = this.player, foe: Team = p.team === 'blue' ? 'orange' : 'blue';
    this.scene.add(this.aimDot ??= guideDot());
    (this.aimHud ??= new AimHud(document.getElementById('hud')!)).show(true);
    document.body.classList.add('aim');
    this.aim = new AimSession({
      get time() { return game.time; }, get boxes() { return game.boxes; }, player: p,
      addTarget: (name) => {
        const c = new Character(name, foe, false);
        c.side = this.match.sideOf[foe];
        c.prepareRound(c.side, false);
        c.slots.primary = newWeapon(c.side === 'attack' ? 'ak47' : 'm4a4'); c.current = 'primary';
        this.chars.push(c);
        assignVariants(this.chars, p.id);
        this.addCharacterModel(c);
        return c;
      },
      placePlayer: (at, gun) => {
        const slot = WEAPONS[gun].slot as 'primary' | 'secondary';
        if (p.slots[slot]?.def.id !== gun) p.slots[slot] = newWeapon(gun);
        p.prepareRound(p.side, true);
        p.current = slot; p.lastSlot = slot === 'primary' ? 'secondary' : 'knife';
        p.pos.set(at.x, 0, at.z); p.prevPos.copy(p.pos); p.yaw = at.yaw; p.pitch = 0;
        this.buyMenu.show(false);
      },
      clearMarks: () => this.effects.clearDecals(),
      beep: (f, d) => { if (!this.rehearsing) this.audio.beep(f, d, 0.12); },
    }, cfg);
    this.aim.keys = `${keybinds.label('aimRestart')}: chơi lại · Esc: đổi bài`;
  }

  private clearAim() {
    if (!this.aim) return;
    this.aim = null;
    this.aimHud?.show(false);
    this.aimDot?.removeFromParent();
    document.body.classList.remove('aim');
  }

  /** Vua súng: 16 người như Tử chiến, đi qua 8 nhóm vũ khí (VuaSung.md). */
  startGunGame(map: MapId) {
    this.gunGameNext = true;
    this.startDeathmatch(map);
  }

  /** Đấu đội 8 đấu 8 (Diem_Nong_Cap_Nhat_Dau_Doi_16_Nguoi.md mục 2). */
  startTeamDeathmatch(map: MapId = 'sa_pa') {
    this.teamDmNext = true;
    this.startDeathmatch(map);
  }

  /** Đại Dịch: 16 người, 12 vòng ở Di Tích Cổ (Diem_Nong_Dai_Dich_V4_1_1_Update.md). Muốn chơi luật V4 cũ: mở trang với `?daidich=4`. */
  startInfection(map: MapId = INFECTION_MAPS[0].id) {
    this.infectionNext = true;
    this.startDeathmatch(map);
  }

  /** Vượt ải, tổ đội 5 người cùng leo 12 tầng. */
  startVucDa(tier: Tier, map: MapId = VUC_DA_MAPS[0].id) {
    this.vucNext = tier;
    this.startDeathmatch(map);
  }
  /** Dựng bộ điều khiển Vực Đá, hình và HUD (sau khi có đủ người); chế độ khác thì gỡ. */
  private setupVucDa(tier: Tier) {
    const on = this.match.coop;
    this.clearVucDa();
    document.body.classList.toggle('vuc', on);
    this.input.reserved = on ? SKILL_KEYS : [];
    if (!on) return;
    this.vucHud ??= new VucDaHud(document.getElementById('hud') ?? document.body);
    const client = this.mode === 'client';
    const seed = client ? 1 : this.vucResume?.run.seed ?? Math.floor(Math.random() * 0x100000000);
    this.vuc = new VucDaMode(this, tier, seed, client);
    if (!client && !this.rehearsing) this.vuc.onSave = recordRun;
    this.vucStage = new VucDaStage(this.vuc, this.vucHud, { scene: this.scene, camera: this.camera, boxes: this.boxes, audio: this.audio, effects: this.effects, shake: (k) => { this.shake = Math.max(this.shake, k); }, announce: (x) => this.announce(x), monsterRadio: (x, secs) => this.hud.radio(this.vuc ? BOSSES[this.vuc.kind].name : '', x, false, 'orange', 'quai', secs), filmRadio: (name, x, mine) => this.hud.radio(name, x, mine, 'blue', 'phim'), voiceOn: () => this.settings.voice === 'on', dawn: (k) => this.vucDawn(k), reduced: () => this.settings.reducedFx === 'on' }, () => this.player);
    if (!client && !this.rehearsing) {
      const talk = this.vucTalk = new MateTalk(talkRandom(performance.now() * 1000)), boss = this.vucBossTalk = new BossTalk(talk), vuc = this.vuc, show = vuc.onFx;
      vuc.onFx = (e) => { show(e); talk.on(e, vuc); boss.on(e, vuc); };
    }
    this.vucSaid = { at: '', n: Infinity };
    void this.voice.prepare('boss');
    if (this.settings.voice === 'on') this.audio.preloadAnnouncer([...Array.from({ length: Math.max(...Object.values(VUC_RULES.spoken).map(Number)) }, (_, i) => `num_${i + 1}`), 'go']);
    this.vucHud.show(true);
    this.vucHud.onAct = (a, v) => { if (this.netCmd) this.netCmd({ k: 'vuc', a, v }); else this.vuc?.request(this.player, a, v); };
    this.shadows.track(this.scene, true);
  }
  private showYard(stage: number) {
    kheVongView().show(stage);
    const gorge = this.mapRoot.getObjectByName('khe-vong')?.children.find((g) => g.visible);
    if (gorge && !gorge.userData.yardReady) {
      if (this.detailRemoved) removeSurfaceDetail(gorge); else detailStatic(gorge);
      gorge.userData.yardReady = true;
    }
    this.shownYard = stage;
    yardAir.settle(stage);
    this.paintAir();
    this.effects.setSurfaces(this.mapRoot);
    this.shadows.track(this.scene, true);
  }
  /** Áp nắng, trời, sương, mây đang có của Vượt ải; lúc đi bộ sang sân kế là số trộn giữa hai sân. */
  private paintAir() {
    const a = yardAir, m = a.mood; a.paint(this.shownYard);
    this.applyMood(m);
    setLocalFill(a.fill);
    const sky = this.skyMat?.uniforms;
    if (!sky) return;
    sky.top.value.setHex(m.top); sky.mid.value.setHex(m.mid); sky.low.value.setHex(m.low);
    sky.sunCol.value.setHex(m.glow); sky.cloudCol.value.setHex(m.cloud);
    sky.clouds.value = a.clouds; sky.cloudsNext.value = a.next; sky.cloudK.value = a.cloudK; sky.moon.value.set(...a.moon); sky.moonK.value = a.moonK;
  }
  private updateYard(m: VucDaMode) {
    const eye = this.spectateTarget().pos, moved = yardAir.step(m.stage, m.march, eye.x, eye.z, m.time);
    if (m.stage !== this.shownYard) this.showYard(m.stage); else if (moved) this.paintAir();
    const next = m.nextStage;
    if (next !== this.preparingYard) {
      this.preparingYard = next;
      this.buildingYard = next ? kheVongView().prepare(next) : null;
    }
    if (this.buildingYard?.next().done) this.buildingYard = null;
    // Khe sắp tới dựng xong: đưa ảnh đất, đá của nó lên card, mỗi khung hình một ảnh, để lúc sang không khựng
    // Khe đang đứng cũng vậy: chơi tiếp bản lưu thì vào thẳng giữa khe, phim của boss bay cao nhìn thấy cả mấy sân chưa đi qua
    const photo = (next && !this.buildingYard ? kheVongView().upload(next) : null) ?? kheVongView().upload(m.stage); if (photo) this.renderer.initTexture(photo);
  }
  /** Bình minh sau khi hạ boss thứ mười hai. */
  private vucDawn(k: number) {
    const m = kheVongAir(this.shownYard || 1).mood, d = VUC_DAWN;
    this.sun.color.setHex(m.sun).lerp(new THREE.Color(d.sun), k); this.sun.intensity = m.sunK + (d.sunK - m.sunK) * k;
    this.hemi.color.setHex(m.sky).lerp(new THREE.Color(d.sky), k); this.hemi.intensity = m.skyK + (d.skyK - m.skyK) * k;
    (this.scene.fog as THREE.Fog).color.setHex(m.fog).lerp(new THREE.Color(d.fog), k);
    this.shadows.retint();
  }
  private clearVucDa() {
    if (this.vucStage && this.map.id === 'khe_vong') this.showYard(1);
    this.shownYard = 0;
    this.buildingYard = this.preparingYard = null;
    this.vucHud?.show(false);
    this.input.reserved = [];
    this.vucStage?.dispose();
    this.vuc = this.vucStage = this.vucTalk = this.vucBossTalk = null;
    document.body.classList.remove('vuc');
  }
  /** VucHost: báo trúng và báo hướng bị đánh cho đúng người. */
  vucHit(att: Character, weak: boolean, killed: boolean, dmg: number, impact?: VucImpact) {
    this.ui(att, 'hit', weak, killed, false, dmg, impact);
  }
  vucHurt(c: Character, x: number, z: number) { this.ui(c, 'hurt', x, z, 0); }
  /** Bảng kho súng / nâng cấp trên máy này. Trả true khi bảng giữ chuột và phím số. */
  private vucPanelInput(inp: InputSource): boolean {
    const m = this.vuc, hud = this.vucHud, p = this.player;
    if (!m || !hud) return false;
    if (m.frozen) return true;
    if (inp.wasPressed('F2')) hud.onAct('save');
    if (inp.wasPressed('KeyB')) hud.toggle(m, p);
    if (inp.wasPressed('Backquote')) hud.toggleSeals(m, p);
    if (inp.wasPressed('KeyH')) hud.toggleSeals(m, p, 'mine');
    hud.sync(m, p);
    if (!hud.panel && (m.phase === 'prep' || m.phase === 'station') && inp.wasPressed('KeyR')) { hud.onAct('ready'); return true; }
    const skill = SKILL_KEYS.findIndex((k) => rawPressed(inp, k));
    if (!hud.panel) { if (skill >= 0) hud.onAct('skill', skill); return false; }
    if (skill === 0) hud.swap(); else if (inp.wasPressed('KeyR')) hud.ready();
    this.panelKeys(inp, hud);
    return true;
  }
  /**
   * Phím số cho bảng đang mở; chuột trái bấm nút dưới mũi tên, chuột phải lùi lại. Bảng tự đóng khi chọn xong thì phím / cú bấm đó vẫn thuộc về bảng: nơi gọi trả true
   * cho hết nhịp này, và nút chuột đang giữ được bỏ, để số 2 không đổi súng, cú bấm không bắn (người dùng 2026-12-27).
   */
  private panelKeys(inp: InputSource, hud: { panel: unknown; back(): void; digit?(n: number): void }) {
    if (inp.wasClicked() && inp.locked) this.panelCursor.click();
    if (inp.wasRightClicked()) hud.back();
    for (let n = 1; n <= 9 && hud.panel; n++) if (rawPressed(inp, `Digit${n}`)) hud.digit?.(n);
    if (!hud.panel) this.input.mouseLeft = this.input.mouseRight = false;
  }

  /** Dựng bộ điều khiển Đại Dịch và giao diện riêng (sau khi có đủ người); chế độ khác thì gỡ. */
  private setupInfection() {
    const on = this.match.infection;
    document.body.classList.toggle('inf', on);
    // Bản luật chọn một lần cho cả trận; máy khách nhận bản của chủ phòng qua gói trạng thái
    if (on && this.mode !== 'client') { setInfectionVersion(preferredInfectionVersion()); setBalance(preferredBalance()); }
    this.inf = on ? new InfectionMode(this, this.mode === 'client') : null;
    this.infTalk = on && this.mode !== 'client' ? new InfectionTalk(talkRandom(performance.now() * 1000)) : null;
    if (this.inf && this.infTalk) this.inf.bots.onFetch = (c, cover) => this.infectionSay(this.inf!, (t, v) => t.fetching(c.id, cover?.id ?? null, v));
    if (on) this.infHud ??= new InfectionHud(document.getElementById('hud') ?? document.body);
    this.infHud?.show(on);
    this.infVisuals?.dispose();
    this.infVisuals = null;
    if (this.vmCreature) this.vmCreature.root.visible = false;
    if (!this.inf) return;
    this.inf.onEvent = (e) => this.presentInfection(e);
    this.inf.onFx = (c, fx) => this.presentInfectionFx(c, fx);
    this.infVisuals = new InfectionVisuals(this.scene, this.boxes);
    this.infVisuals.skinOf = (c) => { const M = this.models.get(c.id); return M instanceof GlbCharacterModel ? M.creatureSkin : null; };
    this.infVisuals.beasts.onSlam = (c, zap) => {
      const self = c === this.player || this.isSpectating(c);
      this.meleeSound('slam', c, 0.3); if (zap) this.meleeSound('spark_big', c, 0.3);
      if (self && !this.infHud?.reduced) this.shake = Math.max(this.shake, SLAM_SHAKE[1]);
    };
    this.infVisuals.heroes.onSlam = (c, sky) => {
      const self = c === this.player || this.isSpectating(c);
      this.meleeSound(sky ? 'slam_sky' : 'slam', c, 0.3);
      if (self && !this.infHud?.reduced) this.shake = Math.max(this.shake, SLAM_SHAKE[sky ? 1 : 0]);
    };
    this.vmCreature ??= new VmCreature(this.vmCamera);
    this.infHud!.onAct = (a, v) => this.inf?.act(a, v);
    this.infHud!.onPoints = () => this.audio.infectionScore();
    this.infCount = 0;
    void this.audio.preloadCries(HORDE_LINES.map(hordeLine));   // giọng bộ đàm của quái vật
    void this.audio.preloadMelee();
    this.meleeCues.clear();
    void this.voice.prepare('dich');
    if (this.settings.voice === 'on') this.audio.preloadAnnouncer([...Array.from({ length: INFECTION.prepSeconds }, (_, i) => `num_${i + 1}`), OPENING.file, 'infection_start', 'warriors_win', 'monsters_win', 'round_draw']);
  }

  /** Bot gõ chat ở Tử chiến và Vua súng (chỉ máy chủ phòng). */
  private soloTalk: SoloTalk | null = null;
  /** Cả phòng xếp từ hạng nhất: Vua súng theo cấp, Tử chiến theo mạng. */
  private soloRanked = () => (this.gunGame ? gunGameStandings(this.chars.map((c) => ({ c, level: c.gg.level, kills: c.gg.kills }))).map((x) => x.c) : deathmatchStandings(this.chars, this.match.tieSeed).map((x) => x.player))
    .map((c) => ({ id: c.id, name: c.name, bot: !c.human, alive: c.alive, kills: c.kills }));
  private soloSay(lines: SoloLine[] | undefined) {
    const match = this.match;
    for (const l of lines ?? []) setTimeout(() => { const c = this.chars.find((x) => x.id === l.by); if (c && this.running && this.match === match) this.showChat(c, l.text, 'all'); }, l.delay * 1000);
  }

  /** Bot nói bộ đàm / gõ chat trong Đại Dịch (chỉ máy chủ phòng). */
  private infTalk: InfectionTalk | null = null;
  private infTeam = (s: TalkSide): Team => (s === 'human' ? 'blue' : 'orange');
  private infSide = (c: Character): TalkSide => (c.team === 'blue' ? 'human' : 'zombie');
  /** Nói sau `delay` giây; bỏ nếu trận đã khác hoặc người nói đã đổi phe (khỏi lộ lời phe cũ cho phe mới). */
  private infLater(c: Character, side: TalkSide, delay: number, say: () => void) {
    const match = this.match;
    setTimeout(() => { if (this.running && this.match === match && c.team === this.infTeam(side)) say(); }, delay * 1000);
  }
  /** Sự kiện vừa xảy ra ở máy chủ phòng: bot nói gì. */
  private infectionTalk(m: InfectionMode, e: InfEvent) { this.infectionSay(m, (t, v) => t.on(e, v)); }
  private infectionSay(m: InfectionMode, lines: (t: InfectionTalk, v: TalkView) => TalkLine[]) {
    if (!this.infTalk) return;
    const members = this.chars.map((c) => ({ id: c.id, name: c.name, bot: !c.human, alive: c.alive, side: this.infSide(c), boss: m.slot(c).boss, hero: m.isHero(c) }));
    for (const l of lines(this.infTalk, { time: this.time, survivors: m.rules.survivors, members })) {
      const c = m.char(l.by);
      if (c) this.infLater(c, l.side, l.delay, () => { if (l.k === 'chat') this.showChat(c, l.text, l.scope); else if (c.alive) this.teamRadio(c, l.en, null, true, l.vi, false); });
    }
  }
  /** Tên nơi theo map; Đại Dịch không có khu A, B hay spawn nên gọi bằng tên thật của khu. */
  private placeAt(team: Team, x: number, z: number): string {
    const zone = this.inf && this.map.zones.find((n) => x >= n.minX && x <= n.maxX && z >= n.minZ && z <= n.maxZ);
    return zone ? zone.name : this.brains[team].placeName(x, z);
  }
  /** Bot đáp chat của người chơi: chat đội thì bot gần nhất cùng phe, chat cả phòng thì một bot bất kỳ, ưu tiên phe kia. */
  private infectionReply(p: Character, text: string, scope: ChatScope) {
    const talk = this.infTalk, m = this.inf;
    if (!talk || !m) return;
    const bots = this.chars.filter((c) => !c.human && (scope === 'all' || c.team === p.team));
    if (scope === 'all') {
      const foes = bots.filter((c) => c.team !== p.team), pool = foes.length ? foes : bots, c = pool[Math.floor(Math.random() * pool.length)], r = enemyReply(text);
      if (c && r) this.infLater(c, this.infSide(c), 0.8 + Math.random() * 1.2, () => this.showChat(c, r, 'all'));
      return;
    }
    const near = (l: Character[]) => l.sort((a, b) => a.pos.distanceToSquared(p.pos) - b.pos.distanceToSquared(p.pos))[0];
    const c = near(bots.filter((b) => b.alive)) ?? near(bots), side = this.infSide(p);
    const r = c && talk.teamReply(text, side, c.alive ? placeVi(this.placeAt(c.team, c.pos.x, c.pos.z)) : '');
    if (r) this.infLater(c, side, 0.8 + Math.random() * 0.8, () => this.showChat(c, r, 'team'));
  }

  /** Số vừa đọc của giọng đếm lùi. */
  private infCount = 0;
  /** 20 giây đầu vòng: mỗi giây hiện số và giọng đếm lùi (mọi máy, theo giờ của trận). */
  private infectionCountdown(m: InfectionMode) {
    const n = m.rules.phase === 'prep' ? Math.ceil(m.rules.timeLeft) : 0;
    if (this.curtain) return;
    this.infHud!.count(n);
    if (n === this.infCount || !this.mayCount) return;
    this.infCount = n;
    if (n > 0 && n <= INFECTION.prepSeconds && this.settings.voice === 'on' && !this.paused) this.countVoice(`num_${n}`);
  }
  /** Lần đếm lùi đang đọc của Vượt ải: đồng hồ nào, số nhỏ nhất đã đọc (không đọc lại khi giờ của máy khách nhích lên). */
  private vucSaid = { at: '', n: Infinity };
  /** Vượt ải: giọng Anh đếm lùi trước mỗi hiệp quái, trước boss và lúc sắp hết giờ chọn ấn; vào hiệp thì "Go!" (mọi máy, theo giờ của trận). */
  private vucCountdown(m: VucDaMode) {
    if (!this.mayCount) return;
    const at = `${m.floor}:${m.phase}:${m.wave}`, voice = this.settings.voice === 'on' && !this.paused;
    if (at !== this.vucSaid.at) {
      if (voice && m.phase === 'wave' && this.vucSaid.n < Infinity) this.countVoice('go');
      this.vucSaid = { at, n: Infinity };
    }
    const n = spokenSecond(m.phase, m.until - m.time);
    if (!n || n >= this.vucSaid.n || m.frozen) return;
    this.vucSaid.n = n;
    if (voice) this.countVoice(`num_${n}`);
  }
  /** Giọng đếm lùi; tắt giọng hoặc thiếu file thì kêu bíp. */
  private countVoice(name: string) {
    const beep = () => this.audio.beep(660, 0.12, 0.12);
    if (this.settings.voice !== 'on') beep(); else void this.audio.playAnnouncer(name, COUNT_GAIN).then((ok) => { if (!ok) beep(); });
  }

  /** Giọng dẫn trận Đại Dịch (cùng giọng đếm lùi) sau `delay` giây; thiếu file thì để máy đọc `text`. */
  private infectionVoice(name: string, text: string, delay: number) {
    const match = this.match;
    if (this.settings.voice === 'on') setTimeout(() => { if (this.running && this.match === match) void this.audio.playAnnouncer(name, COUNT_GAIN).then((ok) => { if (!ok) this.announce(text); }); }, delay * 1000);
  }

  /** Đầu vòng Đại Dịch: dọn cảnh và trạng thái tạm của người chơi (mode.ts gọi, mọi máy). */
  clearInfectionRound() {
    this.clearRoundVisuals();
    this.sounds = [];
    this.fireAcc.clear();
    this.painAt.clear();
    this.killerOf.clear();
    this.deathCam.id = -1;
    this.resetSpectate();
    for (const h of this.humans) { h.stabAt = h.pinAt = h.bombThrowAt = 0; }
  }

  /** Zombie bị hạ (luật đã nhận): ghi sổ và hiện bảng hạ gục như một lần hạ thường. */
  infectionKill(att: Character, vic: Character, def: WeaponDef, head: boolean, wallbang: boolean) {
    vic.alive = false;
    vic.health = 0;
    vic.deaths++;
    vic.deathTime = this.time;
    this.killerOf.set(vic.id, att.id);
    vic.vel.set(0, 0, 0);
    att.kills++;
    att.roundKills++;
    if (head) att.headshots++;
    this.presentKill(att, vic, def, head, null, wallbang);
    this.emit({ t: 'kill', a: att.id, v: vic.id, w: def.id, h: head ? 1 : 0, as: 0, p: wallbang ? 1 : 0 });
  }

  /** Tiếng vung xếp hàng chờ lưỡi, vuốt quét tới. */
  private meleeCues = new MeleeCues<Character>((c, name, lead) => this.meleeSound(name, c, 1.2, lead, MELEE_MIX.near.swing));
  /** Một tiếng cận chiến ở chỗ `c` (cao `up` mét); của mình hay của người đang xem thì nghe ngay bên tai. */
  private meleeSound(name: MeleeSound, c: Character, up: number, lead: number | null = null, ref: number = name.startsWith('slam') ? MELEE_MIX.near.slam : MELEE_MIX.near.hit) {
    if (c === this.player || this.isSpectating(c)) { this.audio.melee(name, null, lead, ref); return; }
    const at = c.pos.clone().setY(c.pos.y + up);
    this.audio.melee(name, at, lead, ref, at.distanceTo(this.camera.position));
  }

  /** Đòn vung và kỹ năng của zombie / Hero: tiếng, tia, vệt chém (mọi máy). */
  private presentInfectionFx(c: Character, fx: InfFx) {
    const m = this.inf, vis = this.infVisuals;
    if (this.infHud) this.infHud.reduced = this.settings.reducedFx === 'on';
    if (!m || !vis) return;
    if (fx.k === 'orb') { this.presentOrb(fx); return; }
    if (fx.k === 'hold') { if (c === this.player) this.audio.pinPull(); return; }
    if (fx.k === 'scratch') {
      const at = new THREE.Vector3(...fx.at.slice(0, 3) as [number, number, number]), kind = fx.at[6] as string;
      _n.set(...fx.at.slice(3, 6) as [number, number, number]);
      // Vết nằm đúng chỗ vuốt / lưỡi vừa quét qua, tính theo mắt và hướng quay của người đánh
      const marks = wallMarks(fx.hero ?? m.slot(c).cls, fx.skill ? 'e' : fx.heavy ? 'heavy' : 'light', fx.left, fx.step, c.eye(_eye).distanceTo(at)), right = _w.set(Math.cos(c.yaw), 0, -Math.sin(c.yaw));
      if (fx.hero) {
        this.effects.sword(at, _n, kind, fx.heavy, marks, right);
        if (!this.infHud?.reduced) {
          this.effects.meleeSparks(at, _n, slashHex(fx.hero), fx.heavy);
          vis.impact(_v.copy(at).addScaledVector(_n, 0.025), fx.hero, fx.heavy, this.time);
        }
      } else this.effects.claw(at, _n, kind, fx.heavy, marks, right);
      const own = c === this.player || this.isSpectating(c), sound = wallSound(fx.hero ? { hero: fx.hero } : { beast: m.slot(c).cls }, kind);
      if (sound && this.meleeCues.fresh(c.id, this.time)) this.audio.melee(sound, own ? null : at, fx.hero ? 0.03 : null, MELEE_MIX.near.hit, own ? 0 : at.distanceTo(this.camera.position));
      return;
    }
    if (fx.k === 'hit') this.meleeHit(c, fx.by);   // nhát kết liễu cũng phải nghe thấy
    if (!c.alive) return;
    if (fx.k === 'parry') {
      vis.heroes.parry(c, this.time);
      const mine = c === this.player || this.isSpectating(c);
      this.meleeSound('parry', c, 1.2);
      if (mine) { if (!this.infHud?.reduced) this.shake = Math.max(this.shake, HIT_SHAKE.thunder[0]); return; }   // trước mắt mình thì tấm chắn sét đã loé, không toé thêm mảnh che màn hình
      dirFromAngles(c.yaw, 0, _dir);
      this.effects.burst(_v.set(c.pos.x + _dir.x * 0.6, c.pos.y + 1.3, c.pos.z + _dir.z * 0.6), _n.set(0, 1, 0), HERO_LOOK.thunder.glow, 16, 4, 0.04);
      return;
    }
    if (fx.k === 'hit') {
      // Chớp trúng đòn trên người bị đánh; chính họ đã có màn đỏ và hướng đòn nên không vẽ trước mắt
      const by = this.chars.find((o) => o.id === fx.by), form = by && m.look(by)?.form;
      if (by) vis.shields.hit(c, by.pos, this.time);
      if (form && !this.infHud!.reduced && (by === this.player || this.isSpectating(by!))) this.shake = Math.max(this.shake, isHeroForm(form) ? HIT_SHAKE[form][fx.heavy ? 1 : 0] : RAKE_WEIGHT[form][fx.heavy ? 1 : 0] * CLAW_SHAKE[fx.heavy ? 1 : 0]);   // đánh trúng: máy quay rung theo
      if (!by || !form || this.infHud!.reduced || c === this.player || this.isSpectating(c)) return;
      _n.set(by.pos.x - c.pos.x, 0, by.pos.z - c.pos.z).normalize();
      _v.set(c.pos.x + _n.x * 0.34, c.pos.y + c.height() * 0.66, c.pos.z + _n.z * 0.34);
      vis.impact(_v, form, fx.heavy, this.time, by === this.player || this.isSpectating(by));
      this.effects.meleeSparks(_v, _n, slashHex(form), fx.heavy);
      return;
    }
    const s = m.slot(c), self = c === this.player || this.isSpectating(c), calm = this.infHud!.reduced, k = m.look(c);
    if (!k) return;
    if (fx.k === 'swing') {
      this.meleeCues.swing(c, s.role === 'hero' ? { hero: s.hero! } : { beast: s.boss ? 'boss' : s.cls }, fx.heavy ? 'heavy' : 'light', this.time);
      if (s.boss) { vis.shock(c, this.time, fx.heavy, m.look(c)?.swing?.arm === 'L'); }
      // Vệt nhìn từ ngoài; người đang vung thấy vệt riêng của góc nhìn thứ nhất (vmCreature)
      if (fx.heavy && s.role === 'hero') vis.heroSkill(c, s.hero!, 'heavy', this.time);
      if (s.role === 'zombie') vis.beastSwing(c, s.cls, fx.heavy, this.time);
      if (!calm && !self) vis.slash(c, k.form, fx.heavy ? 'heavy' : 'light', (s.role === 'hero' ? HEROES[s.hero!][fx.heavy ? 'heavy' : 'light'] : clawOf(s.boss, fx.heavy)).hits, this.time, k.swing?.arm === 'L');
      return;
    }
    const glow = s.role === 'zombie' ? ZOMBIES[s.cls].look.glow : HERO_LOOK[s.hero!].glow;
    // Quái vật dùng kỹ năng chỉ có tiếng gió, không kêu
    if (s.role === 'hero' && fx.key === 'E') this.meleeCues.swing(c, { hero: s.hero! }, 'e', this.time);
    else {
      if (s.role === 'hero') this.meleeCues.drop(c);   // lướt giữa chuỗi chém: các nhát chưa ra bị bỏ
      this.meleeSound('gust', c, 1.2, null, MELEE_MIX.near.swing);
    }
    if (s.boss) this.meleeSound('spark_big', c, 1.2);
    if (s.role === 'hero') vis.heroSkill(c, s.hero!, fx.key === 'E' ? 'e' : 'q', this.time);
    if (s.role === 'hero' && fx.key === 'E' && !calm && !self) vis.slash(c, s.hero!, 'e', HEROES[s.hero!].e.hits, this.time, false);
    if (s.role === 'zombie') { if (self) this.infHud!.cast(c.id, ZOMBIES[s.cls].kind, glow); vis.cast(c, s.cls, this.time); }
    // Ẩn Ảnh ẩn mình: không toé tia, khỏi lộ chỗ
    if (!calm && !self && s.cls !== 'shade') this.effects.burst(_v.set(c.pos.x, c.pos.y + 1.1, c.pos.z), _n.set(0, 1, 0), glow, 14, 3, 0.05);
  }

  /** Tiếng lưỡi, vuốt vào thân. Mình đánh hay mình bị đánh thì nghe ngay bên tai; một nhát trúng nhiều kẻ chỉ một tiếng. */
  private meleeHit(c: Character, id: number) {
    const m = this.inf!, by = this.chars.find((o) => o.id === id);
    if (!by || !this.meleeCues.fresh(id, this.time)) return;
    const s = m.slot(by), near = by === this.player || this.isSpectating(by) ? by : c;
    this.meleeSound(hitSound(s.role === 'hero' ? { hero: s.hero! } : { beast: s.cls }, m.slot(c).role === 'hero'), near, 1.2);
  }

  /** Bom ký sinh / bom xung lực chạm mặt, nổ, hết tầm: tiếng và tia (mọi máy). */
  private presentOrb(fx: Extract<InfFx, { k: 'orb' }>) {
    const calm = this.infHud!.reduced, at = new THREE.Vector3(fx.x, fx.y, fx.z), hex = fx.kind === 'impulse' ? ZOMBIES.frenzy.look.glow : ZOMBIES.healer.look.glow;
    if (fx.what === 'land') { this.audio.orbWarn(at, fx.kind === 'impulse'); return; }
    if (fx.what === 'boom') { this.audio.orbBoom(at, fx.kind === 'impulse'); this.infVisuals?.beasts.boom(at, fx.kind, this.time); }
    this.effects.burst(at, _n.set(0, 1, 0), hex, fx.what === 'fizz' ? 5 : calm ? 10 : 30, fx.what === 'fizz' ? 1 : 5, 0.06);
  }

  /** Hiển thị một sự kiện Đại Dịch (mọi máy). */
  presentInfection(e: InfEvent) {
    const m = this.inf, hud = this.infHud, p = this.player;
    if (!m || !hud) return;
    this.infectionTalk(m, e);
    const who = (id: number | null) => { const c = m.char(id); return c ? (c.isPlayer ? 'Bạn' : c.name) : ''; };
    if (e.t === 'prep' && this.mode === 'client') this.clearInfectionRound();
    if (e.t === 'infected') {
      const v = m.char(e.id);
      if (v) {
        this.infVisuals?.morph(v, 'infect', m.slot(v).cls, this.time);
        if (v.isPlayer || this.isSpectating(v)) this.shake = Math.max(this.shake, hud.reduced ? 0 : 0.5);
      }
      if (e.by === p.id && e.id !== p.id) hud.badge({ by: 'zombie', target: e.wasHero ? 'hero' : 'human', means: e.how ?? 'claw', lethal: true }, e.id);
      hud.feed(who(e.by), who(e.id), e.wasHero ? 'hạ Chiến Giáp' : e.how === 'parasite' ? 'lây bằng bom ký sinh' : 'lây nhiễm', e.by === p.id || e.id === p.id);
    } else if (e.t === 'heroDown') {
      if (e.by === p.id && m.rules.isZombieSide(m.slot(p))) hud.badge({ by: 'zombie', target: 'hero', means: 'claw', lethal: true }, e.id);
    } else if (e.t === 'turned') {
      const c = m.char(e.id);
      if (c) this.infVisuals?.morph(c, 'form', m.slot(c).cls, this.time);
    } else if (e.t === 'respawn') {
      const c = m.char(e.id);
      if (c) this.infVisuals?.morph(c, 'form', m.slot(c).cls, this.time);
    } else if (e.t === 'mark') { if (e.id === p.id) this.audio.siren(1); else this.audio.beep(980, 0.1, 0.1); }
    else if (e.t === 'cleansed') this.audio.beep(e.id === p.id || e.by === p.id ? 1180 : 900, 0.16, 0.14);
    else if (e.t === 'selected') { if (this.mode === 'client') this.grenades.clear(); for (const id of e.zombies) { const c = m.char(id); if (c) this.infVisuals?.morph(c, 'infect', m.slot(c).cls, this.time); } this.hud.radio('Quái vật', OPENING.vi, false, 'orange', 'quai'); if (this.settings.voice === 'on') void this.audio.playAnnouncer(OPENING.file, this.audio.voiceGain).then((ok) => { if (!ok) this.audio.siren(2); }); else this.audio.siren(2); this.infectionVoice('infection_start', 'Infection has started!', 2.3); }
    else if (e.t === 'hero') { const h = m.char(e.id); if (h) this.infVisuals?.morph(h, 'hero', e.hero, this.time); this.audio.stinger('mvp'); if (e.id !== p.id) this.announce('A hero has arisen!'); }
    else if (e.t === 'offer') { this.audio.siren(1); if (e.ids.includes(p.id)) this.announce('Hero power available!'); }
    else if (e.t === 'supplies') this.audio.beep(740, 0.14, 0.12);
    else if (e.t === 'prep') { this.infVisuals?.clearMorphs(); this.audio.beep(560, 0.2, 0.14); }
    else if (e.t === 'result') {
      if (this.mode === 'client') { this.grenades.clear(); m.orbs = []; m.mists = []; }
      this.audio.stinger(e.winner === 'draw' ? 'lose' : (e.winner === 'zombie') === m.rules.isZombieSide(m.slot(p)) ? 'win' : 'lose');
      // Bên nào thắng vòng thì giọng tiếng Anh báo tên bên đó (người dùng 2026-12-29); chờ hồi kèn mở đầu xong
      const [file, text] = INF_RESULT[e.winner];
      this.infectionVoice(file, text, 0.5);
    } else if (e.t === 'serum' && (e.id === p.id || e.by === p.id)) this.audio.beep(e.id === p.id ? 240 : 420, 0.25, 0.2);
    hud.event(e, m, p);
  }

  /** Bật / tắt giao diện riêng của Đấu đội khi dựng trận (mọi máy). */
  private setupTeamDm() {
    const on = this.match.teams;
    document.body.classList.toggle('tdm', on);
    if (on) this.tdmHud ??= new TdmHud(document.getElementById('hud') ?? document.body);
    this.tdmHud?.show(on);
  }

  startDeathmatch(map: MapId) {
    this.startMatch(undefined, undefined, undefined, undefined, map);
    this.streak = newStreak();
    this.audio.preloadAnnouncer(Object.values(STREAK_VOICE));
  }

  /**
   * Máy chủ phòng: bắt đầu trận online theo chế độ phòng chờ (đặt bom / Tử chiến / Vua súng) với độ khó bot đã chọn.
   * Tử chiến / Vua súng: người thật giữ đội (bộ đồ) ở phòng chờ, bot lấp đủ 16 người như chơi đơn.
   */
  startHosted(online: { key: string; name: string; team: Team }[], me: { name: string; team: Team }, bots: Record<Team, number>, mode: OnlineMode, map: MapId, difficulty: Difficulty): RosterEntry[] {
    if (mode === 'inf') map = INFECTION_MAPS[0].id;
    if (mode === 'vd') map = VUC_DA_MAPS[0].id;
    if (mode === 'tdm') map = TDM_MAPS[0].id;   // Đấu đội chỉ chơi ở bản đồ riêng
    this.onlineDifficulty = difficulty;
    this.gunGameNext = mode === 'gg';
    this.teamDmNext = mode === 'tdm';
    this.infectionNext = mode === 'inf';
    this.vucNext = mode === 'vd' ? tierOf(difficulty) : null;
    // Đại Dịch: ai cũng vào trận là người, chưa chia phe
    if (mode === 'inf' || mode === 'vd') { me = { ...me, team: 'blue' }; online = online.map((o) => ({ ...o, team: 'blue' })); }
    const roster = this.startMatch(online, me, bots, undefined, mode === 'bomb' ? undefined : map);
    if (mode !== 'bomb') {
      this.streak = newStreak();
      this.audio.preloadAnnouncer(Object.values(STREAK_VOICE));
    }
    return roster;
  }

  /**
   * Bắt đầu trận (chơi đơn hoặc máy chủ phòng). Chơi online: `online` là những người vào phòng (key, tên, đội),
   * `me` là tên / đội của chủ phòng; đội nào thiếu người thì bot vào thay đủ 5.
   * Trả về danh sách người trong trận (gửi cho các máy khách).
   */
  /** `bots`: số bot mỗi đội (chơi online, chủ phòng có thể kích bớt hoặc bỏ hết để đi xem map một mình); bỏ trống thì bot lấp đủ. */
  startMatch(online?: { key: string; name: string; team: Team }[], me?: { name: string; team: Team }, bots?: Record<Team, number>, practiceSetup?: { map: MapId; side: Settings['side']; aim?: AimConfig }, deathmatchMap?: MapId): RosterEntry[] {
    const practice = practiceSetup !== undefined;
    const deathmatch = deathmatchMap !== undefined;
    this.lobbyHold = true;
    this.clearLobbyCrew();
    this.useMap(deathmatchMap ?? practiceSetup?.map ?? this.settings.map);
    this.resetMatch();
    if (!online) this.resetNet();
    this.mode = online ? 'host' : 'solo';
    let side = practiceSetup?.side ?? (deathmatch ? this.settings.dmSide ?? 'defend' : this.settings.side);
    // Online Đấu đội / Vua súng: nhân vật ngẫu nhiên cả 16 mẫu nên phe của hai đội cũng bốc, không theo lựa chọn Tử chiến của chủ phòng
    if (online && deathmatch && (this.teamDmNext || this.gunGameNext)) side = 'random';
    if (side === 'random') side = Math.random() < 0.5 ? 'attack' : 'defend';
    this.lookSeed = practice ? null : this.nextLookSeed ?? Math.floor(Math.random() * 0x7fffffff);
    this.nextLookSeed = null;
    const infection = deathmatch && this.infectionNext;
    const coop = deathmatch ? this.vucNext : null;
    this.vucNext = null;
    if (infection || coop) side = 'defend';
    this.match = new Match(side, practice, deathmatch, deathmatch && this.teamDmNext, infection, !!coop);
    this.match.tieSeed = this.lookSeed ?? 0;
    this.gunGame = deathmatch && !this.teamDmNext && !infection && !coop && this.gunGameNext;
    this.gunGameNext = this.teamDmNext = this.infectionNext = false;
    this.inf = null;
    this.clearVucDa();
    this.clearAim();
    this.setupTeamDm();
    this.ggPicker = null;
    this.ggBotNadeAt.clear();
    this.ggNetPicker.clear();
    this.ggDuel = null;
    this.ggDuelDone = false;
    this.ggFrenzy = false;
    this.ggWinner = null;
    this.ggEventPlan = pickEvents();
    this.ggEventNow = null;
    this.ggWarned = -1;
    this.ggNemesis = { id: -1, count: 0, marked: false };
    this.timeScale = 1;

    this.setupGroupHud();
    document.body.classList.toggle('gg', this.gunGame);
    setDeathmatchCharacters(deathmatch);
    this.brains = this.makeBrains();
    if (!this.rehearsing) this.brains.blue.deaths.newMatch();   // chạy nháp thì kinh nghiệm bot không được phai đi
    // Bản đồ chiến thuật (góc nguy hiểm, thời gian chạy) tính sẵn một lần, không để khựng giữa trận
    if (!practice) tacticalMapFor(this.map, this.nav);
    // Chỗ đặt bom khuất lối vào của Thủ (người mang bom đặt ở đó)
    if (!practice && !deathmatch) hiddenPlantFor(this.map, this.nav);
    for (const t of ['blue', 'orange'] as Team[]) {
      this.brains[t].onSay = (c, text, pingAt) => {
        if (c.human || !c.alive) return;
        if (this.teamDm && !this.tdmRadioFree(t)) return;
        this.teamRadio(c, text, pingAt);
      };
      this.brains[t].onMapPing = (c, x, z, kind) => {
        if (c.human || !c.alive || this.ffa) return;
        const place = placeVi(this.brains[t].placeName(x, z));
        const label = kind === 'enemy' ? 'Địch' : kind === 'help' ? 'Cần hỗ trợ' : kind === 'retreat' ? 'Rút lui' : kind === 'coming' ? 'Đang tới' : kind === 'bomb' ? 'Lõi' : place;
        this.addPing(c, new THREE.Vector3(x, 1.2, z), kind, `${c.name}: ${label}`);
        this.pingBeep(c, kind === 'enemy' || kind === 'retreat' || kind === 'bomb');
      };
    }

    const roster: RosterEntry[] = [];
    const add = (c: Character, key?: string) => { this.chars.push(c); roster.push({ id: c.id, name: c.name, team: c.team, human: c.human, key }); };
    this.player = new Character(me?.name ?? 'Bạn', me?.team ?? 'blue', true);
    setLocalPlayerCharacter(this.player.id);
    this.buyMenu.setSolo(deathmatch || !!practiceSetup?.aim);   // Khởi động: bảng đủ mọi súng như chế độ giải trí
    add(this.player);
    this.newHuman(this.player, this.input, true);
    for (const o of online ?? []) {
      const c = new Character(o.name, o.team, false);
      c.human = true;
      add(c, o.key);
      this.newHuman(c, new NetInput(), false);
    }
    for (const team of ['blue', 'orange'] as Team[]) {
      if ((infection || coop) && team === 'orange') break;   // Đại Dịch: cả 16 người bắt đầu là phe người
      const names = (coop ? VUC_BOTS.map((b) => b.name) : infection ? [...NAMES.blue, ...NAMES.orange] : NAMES[team]).filter((n) => !this.chars.some((c) => c.name === n));
      const humans = this.chars.filter((c) => c.team === team).length;
      const teamSide: Side = team === 'blue' ? side : side === 'attack' ? 'defend' : 'attack';
      const full = deathmatch ? DEATHMATCH.perOutfit[outfitOf(teamSide)] : TEAM_SIZE;
      // Vượt ải chơi tiếp lượt đã lưu: đội đúng số người lúc lưu, không thêm bot giữa chừng
      const crew = Math.min(VUC_RULES.slots, this.vucResume?.team.length ?? VUC_RULES.slots);
      const size = coop ? (bots ? Math.min(crew, humans + bots.blue + bots.orange) : crew) : infection ? DEATHMATCH.playerCount : Math.min(full, bots ? humans + Math.max(0, bots[team]) : full);
      for (let i = humans, k = 0; i < size; i++, k++) {
        const c = new Character(practice ? `Bia ${++this.practiceTargetNumber}` : names[k] ?? `Bot ${k + 1}`, team, false);
        add(c);
        if (!practice && !infection && !coop) this.bots.push(this.brains[team].createBot(c, this.botDifficulty));
      }
    }
    for (const c of this.chars) {
      c.money = practice ? ECON.max : ECON.start;
      c.alive = false; // vòng đầu: ai cũng nhận đồ mặc định
    }
    this.match.noteEmptyTeam(this.chars);
    if (infection) this.infectionOutfits();
    this.setupInfection();
    this.setupVucDa(coop ?? 'thuong');
    this.beginMatch();
    this.startRound();
    if (practiceSetup?.aim) this.setupAim(practiceSetup.aim);
    this.prewarmMatch();
    return roster;
  }

  /**
   * Mọi chế độ, đầu trận: biên dịch sẵn shader của mọi súng (mỗi khẩu có hoa văn riêng = chương trình riêng) đúng như khi
   * cầm trên tay nhân vật trong cảnh chính (đèn, sương, bóng của map này), cùng nhân vật đã vào trận. Không làm thì lần đầu
   * một khẩu hiện ra (đổi súng ở Vua súng, nhặt súng, bot mua khẩu mới) Windows biên dịch giữa trận → khựng 0,1–0,3 giây.
   */
  private prewarmMatch() {
    try { if (localStorage.getItem('diem-nong-prewarm') === 'off') return; } catch { /* không có localStorage */ }   // để đo so sánh trước/sau
    const t0 = performance.now();
    // Vượt ải: tay và cuộn băng của động tác tự băng bó (phím G) dựng trước, để lượt biên dịch và đưa ảnh dưới đây làm luôn
    if (this.vuc && this.player) {
      this.viewmodel.prepareBandage(this.player);
      for (const m of this.models.values()) if ('prepareBandage' in m) m.prepareBandage();
    }
    // Súng / lựu góc nhìn thứ nhất theo phe người chơi: dựng sẵn (ẩn, không vẽ) trước lượt biên dịch để vải, da tay của phe đó
    // cũng được dịch luôn; ảnh đưa lên card ở dưới — lần rút đầu giữa trận khỏi dựng mô hình và tải ảnh (đo 2026-12-24: +3–5 ảnh mỗi khẩu lần đầu)
    // Nhân vật mặc đồ của phe ở lần cập nhật đầu: làm trước lượt biên dịch, không thì shader da, vải của họ dịch lúc vẽ khung đầu
    for (const c of this.chars) this.models.get(c.id)?.update(c, 1, 0, 0);
    const held = this.player ? this.viewmodel.prepareFor(this.player, this.match.deathmatch ? undefined : isFunGun) : [];
    const { g, clear } = this.compileMatch(false);
    // renderer.compile chỉ biên dịch shader, không đưa ảnh lên card đồ họa: lần vẽ đầu một khẩu / nhân vật mới vẫn phải
    // tải ảnh + tạo mipmap giữa trận. Đưa hết ảnh lên ngay ở đây (mỗi ảnh một lần; ảnh đã lên rồi thì Three bỏ qua).
    const seen = new Set<THREE.Texture>();
    const upload = (o: THREE.Object3D) => {
      const m = o as THREE.Mesh;
      if (!m.isMesh) return;
      for (const mt of Array.isArray(m.material) ? m.material : [m.material]) {
        for (const v of Object.values(mt)) {
          const t = v as THREE.Texture;
          if (t?.isTexture && !seen.has(t)) { seen.add(t); this.renderer.initTexture(t); }
        }
      }
    };
    g.traverse(upload);
    this.scene.traverse(upload);
    this.vmScene.traverse(upload);
    for (const t of held) if (!seen.has(t)) { seen.add(t); this.renderer.initTexture(t); }
    clear();
    void this.postfx.settle();
    if (import.meta.env.DEV) console.info(`prewarmMatch ${Math.round(performance.now() - t0)} ms`);
  }

  /** Biên dịch shader của mọi thứ sẽ hiện trong trận theo mức đồ họa đang đặt. `done`: gỡ đồ tạm khỏi cảnh luôn. */
  private compileMatch(done = true) {
    const g = new THREE.Group();
    for (const id of Object.keys(WEAPONS) as (keyof typeof WEAPONS)[]) {
      const m = weaponModel(id);
      if (m) g.add(m);
    }
    lookPrepare(g);
    g.add(bombWorkSamples(), lookSamples());
    g.position.set(0, -200, 0);
    this.scene.add(g);
    const bombShown = this.running && this.bombMesh.visible;
    this.bombMesh.visible = true;
    // Gắn bóng nhiều tầng (USE_CSM) như khi súng hiện ra giữa trận — thiếu bước này shader biên dịch sẵn là bản không bóng,
    // còn bản có bóng vẫn biên dịch giữa trận (đo 2026-12-22: mỗi lần khựng 150–330 ms trùng một shader GUN_PATTERN mới)
    this.shadows.track(g);
    this.shadows.track(this.scene, true);
    // (2026-12-24 đã thử hiện + vẽ thật mọi súng góc nhìn thứ nhất ở đây: tải chậm thêm 0,4–1 s mà không bớt khựng → bỏ.
    //  viewmodel.showAllFor() để lại cho lần sau.)
    this.postfx.precompileScene();
    // Ngắm ống (AWP, SSG…): tay súng bị ẩn → cảnh tay súng mất đèn lóe nòng, số đèn đổi → vỏ đạn văng (gắn ở vmCamera,
    // không ẩn theo tay súng) cần shader khác: lần ngắm đầu mỗi trận +1 shader, khựng 62–71 ms (qa 2026-12-24).
    // Chỉ biên dịch nhóm vỏ đạn với đèn lúc ngắm (biên dịch lại cả cảnh tay súng thì thêm ~40 shader thừa, tải chậm).
    const shells = this.vmCamera.getObjectByName('ShellEject');
    if (shells) {
      const vmShown = this.viewmodel.root.visible;
      this.viewmodel.root.visible = false;
      this.postfx.precompileWith(shells, this.vmCamera, this.vmScene);
      this.viewmodel.root.visible = vmShown;
    }
    if (this.inf) this.prewarmCreatures();
    const clear = () => {
      this.bombMesh.visible = done && bombShown;
      this.scene.remove(g);
    };
    if (done) clear();
    return { g, clear };
  }

  /** Đại Dịch: dựng hình và biên dịch shader của mọi dạng zombie / Hero trước vòng 1 (khỏi khựng lúc có người biến đổi). */
  private prewarmCreatures() {
    const g = new THREE.Group(), bone = new THREE.Object3D();
    for (const f of FORMS) g.add(creatureMesh(f, () => bone));
    const veil = creatureMesh('shade', () => bone);
    veil.material = creatureMaterial('veil');
    const active = creatureMesh('boss', () => bone);
    active.material = creatureMaterial('active');
    const weak = creatureMesh('boss', () => bone);
    weak.material = creatureMaterial('weak');
    g.add(veil, active, weak, handBomb('parasite'), handBomb('impulse'));
    g.position.set(0, -200, 0);
    this.scene.add(g);
    this.shadows.track(g);
    this.postfx.precompileScene();
    this.scene.remove(g);
    for (const o of g.children) (o as THREE.SkinnedMesh).skeleton?.dispose();
    const vm = this.vmCreature!, shown = this.viewmodel.root.visible;
    this.viewmodel.root.visible = false;
    vm.root.visible = true;
    const bombs = [handBomb('parasite'), handBomb('impulse')];   // quả bom cầm tay của Dược Thi, Cuồng Thi
    const faint = creatureMesh('shade', () => bone);   // tay Ẩn Ảnh lúc ẩn
    faint.material = creatureMaterial('fpVeil');
    vm.root.add(...bombs, faint);
    this.postfx.precompileWith(vm.root, this.vmCamera, this.vmScene);
    vm.root.remove(...bombs, faint);
    faint.skeleton.dispose();
    vm.root.visible = false;
    this.viewmodel.root.visible = shown;
    this.dropVeilWarm();
    const bones: [THREE.Object3D, THREE.Object3D] = [new THREE.Object3D(), new THREE.Object3D()], [tp, fp] = bones.map((b) => creatureMesh('shade', () => b));
    tp.material = creatureMaterial('veil'); fp.material = creatureMaterial('fpVeil');
    tp.castShadow = fp.castShadow = false;
    this.scene.add(tp); this.vmCamera.add(fp);
    this.veilWarm = { tp, fp, bones, left: 3 };
  }
  /**
   * Biên dịch sẵn chưa đủ với bản trong suốt: card chỉ dựng xong cách vẽ khi vẽ thật lần đầu, nên lần đầu Ẩn Ảnh bấm E từng khựng gần 0,1 giây
   * (đo 2026-12-29). Ba khung đầu trận vẽ thân và tay mờ nhỏ bằng một chấm trước ống kính, tay súng ẩn đúng như lúc đang là quái, rồi gỡ.
   */
  private drawVeilWarm() {
    const w = this.veilWarm;
    if (!w) return;
    if (w.left-- <= 0) { this.dropVeilWarm(); return; }
    this.viewmodel.root.visible = false;
    [this.camera, this.vmCamera].forEach((cam, i) => { cam.updateMatrixWorld(); w.bones[i].matrixWorld.copy(cam.matrixWorld).multiply(_warm.makeScale(0.002, 0.002, 0.002).setPosition(0, 0, -1)); });
  }
  private dropVeilWarm() {
    const w = this.veilWarm;
    if (!w) return;
    for (const o of [w.tp, w.fp]) { o.removeFromParent(); o.skeleton.dispose(); }
    this.veilWarm = null;
  }

  /** Đại Dịch: 8 người mặc đồ đặc nhiệm, 8 người mặc đồ khủng bố → đủ 16 mẫu nhân vật (chỉ là bộ đồ, không phải phe). */
  private infectionOutfits() {
    // Mẫu chia theo i % 8: mỗi cặp (i, i + 8) một người đặc nhiệm, một người thường phục. Chơi đơn: người chơi luôn là đặc nhiệm (mẫu bịt kín mặt)
    const n = ROSTER_PER_OUTFIT, me = this.mode === 'solo' ? this.chars.findIndex((c) => c.isPlayer) : -1;
    this.chars.forEach((c, i) => { const flip = me >= n && i % n === me % n; c.side = (i < n) !== flip ? 'defend' : 'attack'; });
  }

  /** Máy khách: dựng trận theo danh sách người của máy chủ phòng (trạng thái trận sẽ tới qua mạng). */
  startClient(roster: RosterEntry[], myId: number, blueSide: Side, map: MapId = 'hue', mode: OnlineMode = 'bomb', lookSeed: number | null = null) {
    this.lookSeed = lookSeed;
    this.lobbyHold = true;
    this.clearLobbyCrew();
    this.useMap(map);
    this.resetMatch();
    this.mode = 'client';
    const deathmatch = mode !== 'bomb';
    this.match = new Match(blueSide, false, deathmatch, mode === 'tdm', mode === 'inf', mode === 'vd');
    this.match.tieSeed = lookSeed ?? 0;
    this.inf = null;
    this.clearVucDa();
    this.gunGame = mode === 'gg';
    this.setupTeamDm();
    this.ggPicker = null;
    this.ggEventNow = null;
    this.ggFrenzy = false;
    this.ggWinner = null;
    this.ggDuel = null;
    this.timeScale = 1;
    this.setupGroupHud();
    document.body.classList.toggle('gg', this.gunGame);
    if (deathmatch) this.streak = newStreak();
    setDeathmatchCharacters(deathmatch);
    this.buyMenu.setSolo(deathmatch);
    for (const r of roster) {
      const c = new Character(r.name, r.team, r.id === myId, r.id);
      c.human = r.human;
      // Renderer có thể chạy trước khi gói trạng thái đầu tiên từ máy chủ phòng đến.
      c.prepareRound(this.match.sideOf[r.team], false);
      c.alive = false;
      this.chars.push(c);
      if (r.id === myId) { this.player = c; setLocalPlayerCharacter(c.id); }
    }
    this.match.noteEmptyTeam(this.chars);
    this.newHuman(this.player, this.input, true);
    if (mode === 'inf') this.infectionOutfits();
    this.setupInfection();
    this.setupVucDa('thuong');
    this.beginMatch();
    this.prewarmMatch();
  }

  /** Về chơi đơn: bỏ hết móc nối mạng. */
  resetNet() {
    this.mode = 'solo';
    this.netEmit = this.netUi = this.netCmd = this.clientTick = this.onHostTick = null;
    this.ground.onDrop = this.ground.onRemove = null;
    this.history = [];
  }

  /** Máy khách: vào vòng mới (trạng thái vòng mới đã tới cùng gói tin). */
  clientRound() {
    this.phase = 'freeze';
    this.roundElapsed = 0;
    this.clearRoundVisuals();
    this.deathCam.id = -1;
    this.presentRoundStart();
  }

  /** Máy chủ phòng: người chơi online rời phòng giữa trận → bot chơi thay. */
  humanLeft(c: Character) {
    const i = this.humans.findIndex((h) => h.c === c);
    if (i < 0) return;
    this.humans.splice(i, 1);
    c.human = false;
    c.pinPulled = false;
    this.cancelAction(c);
    // Đại Dịch: bot tiếp quản tại chỗ, giữ nguyên vai, máu, đạn, hồi chiêu, cấp (InfectionBots tự nhận người không phải human)
    if (!this.inf && !this.vuc) {
      const b = this.brains[c.team].createBot(c, this.botDifficulty);
      b.newRound();
      this.bots.push(b);
    }
    this.hud.message(`<small>${c.name} đã rời phòng — bot chơi thay</small>`, 2.5);
  }

  /** Máy chủ phòng: lệnh từ người chơi online (mua đồ, chat, ping…). */
  hostCommand(c: Character, cmd: Record<string, any>) {
    if (!this.running || !this.humanOf(c)) return;
    switch (cmd.k) {
      case 'buy': if (isBuyId(cmd.id) && this.canBuyNow(c)) this.buy(c, cmd.id, true); break;
      case 'sell': if (isBuyId(cmd.id) && this.canBuyNow(c) && (cmd.u ? this.undoable(c, cmd.id) : this.sellable(c, cmd.id))) this.sell(c, cmd.id, true); break;
      case 'req': if (isBuyId(cmd.id) && this.canBuyNow(c)) this.requestBuy(c, cmd.id); break;
      case 'bfor': if (isBuyId(cmd.id) && this.canBuyNow(c)) this.buyFor(c, Number(cmd.t), cmd.id); break;
      case 'rebuy': this.rebuy(c); break;
      case 'inf': this.inf?.request(c, cmd.a, cmd.v); break;
      case 'vuc': this.vuc?.request(c, cmd.a, cmd.v); break;
      case 'ggpick': this.ggNetPick(c, Number(cmd.i), !!cmd.eq); break;
      case 'quick': this.quickBuy(c, cmd.q === 'light' ? 'light' : 'full'); break;
      case 'chat': if (typeof cmd.tx === 'string' && cmd.tx.trim()) this.humanChat(c, cmd.tx, cmd.sc === 'all' ? 'all' : 'team'); break;
      case 'ping': this.playerPing(c); break;
      case 'mping': {
        const kinds: MapPingKind[] = ['enemy', 'coming', 'help', 'retreat', 'spot', 'go'];
        const kind = kinds.includes(cmd.pk) ? cmd.pk as MapPingKind : cmd.en ? 'enemy' : 'go';
        this.playerMapPing(c, Number(cmd.x) || 0, Number(cmd.z) || 0, kind);
        break;
      }
    }
  }

  /**
   * Máy khách: phím giao diện trên máy này (menu mua, bản đồ, ping, đổi người xem).
   * Trả về những phím không được gửi lên máy chủ phòng (vd. đang mở menu mua thì click không bắn).
   */
  clientLocal(): { move: boolean; press: boolean; fire: boolean } {
    const p = this.player, inp = this.input;
    if (this.paused) return { move: true, press: true, fire: true };
    if (this.vuc) {
      if (this.vucPanelInput(inp)) return { move: false, press: true, fire: true };
      if (inp.wasPressed('KeyZ') || inp.wasPressed('KeyX') || this.input.wasMiddleClicked()) this.netCmd?.({ k: 'ping' });
      if (!p.alive) this.spectateInput(inp);
      return { move: false, press: false, fire: !p.alive };
    }
    if (this.inf) {
      const busy = this.infectionPanelInput(inp);
      if (busy) { this.inf.lowerBomb(p); return { move: false, press: true, fire: true }; }
      if (!p.alive) { this.spectateInput(inp); return { move: true, press: true, fire: true }; }
      this.inf.aimInput(p, inp);   // chỉ để vẽ đường ném; máy chủ phòng mới ném
      if (inp.wasPressed('KeyF') && this.inf.isHuman(p) && !p.isReloading(this.time)) this.viewmodel.inspect();
      if (inp.wasPressed('KeyZ') || inp.wasPressed('KeyX')) this.netCmd?.({ k: 'ping' });
      if (this.mapOpen) { this.mapPingInput(inp, (x, z, kind) => this.netCmd?.({ k: 'mping', x, z, en: kind === 'enemy', pk: kind })); return { move: false, press: false, fire: true }; }
      return { move: false, press: false, fire: false };
    }
    // Vua súng: bảng chọn súng chạy trên máy này, khẩu đã chọn gửi lên máy chủ phòng; phím số không đổi súng khi bảng mở
    if (this.groupGuns && inp.wasPressed('KeyB')) this.ggTogglePicker();
    if (this.ggPicker && (this.time >= this.ggPicker.until || (p.alive && !this.ggSwapNow))) this.ggPicker = null;
    if (this.ggPanelInput(inp)) return { move: !p.alive, press: true, fire: true };
    if (!p.alive) {
      if (this.buyMenu.open) this.buyMenu.show(false);
      // Chết rồi vẫn giữ M ping bản đồ để chỉ huy đồng đội
      if (this.mapOpen) this.mapPingInput(inp, (x, z, kind) => this.netCmd?.({ k: 'mping', x, z, en: kind === 'enemy', pk: kind }));
      else this.spectateInput(inp);
      return { move: true, press: true, fire: true };
    }
    if (inp.wasPressed('KeyB') && !this.groupGuns) {
      if (this.buyMenu.open) this.buyMenu.show(false);
      else if (this.canPlayerBuy()) this.buyMenu.show(true);
      else this.hud.message(`<small>${this.shopClosedText()}</small>`, 1.5);
    }
    if (this.buyMenu.open && !this.canPlayerBuy()) this.buyMenu.show(false);
    if (this.buyMenu.open) {
      this.shopKeys(inp);
      return { move: false, press: true, fire: true };
    }
    if (inp.wasPressed('KeyF') && !p.isReloading(this.time)) this.viewmodel.inspect();
    if (inp.wasPressed('F1')) this.netCmd?.({ k: 'quick', q: 'full' });
    if (inp.wasPressed('F2')) this.netCmd?.({ k: 'quick', q: 'light' });
    if (inp.wasPressed('KeyZ') || inp.wasPressed('KeyX')) this.netCmd?.({ k: 'ping' });
    if (this.mapOpen) {
      this.mapPingInput(inp, (x, z, kind) => this.netCmd?.({ k: 'mping', x, z, en: kind === 'enemy', pk: kind }));
      return { move: false, press: false, fire: true };
    }
    return { move: false, press: false, fire: false };
  }

  /** Người thật để bot trong đội đi theo / tính tới (ưu tiên người chơi trên máy này). */
  private leaderOf(team: Team): Character | null {
    return this.humans.find((h) => h.local && h.c.team === team)?.c ?? this.humans.find((h) => h.c.team === team)?.c ?? null;
  }

  /** Dọn cảnh đầu vòng: vết đạn, đồ dưới đất, lựu, bom. */
  private clearRoundVisuals() {
    this.effects.clearDecals();
    this.ground.clear();
    this.grenades.clear();
    this.buyMenu.show(false);
    this.bombMesh.visible = false;
    this.bombLed.visible = false;
    this.spotted.blue.clear();
    this.spotted.orange.clear();
  }

  private startRound() {
    const m = this.match;
    this.phase = m.practice ? 'live' : 'freeze';
    this.roundElapsed = 0;
    this.sounds = [];
    this.fireAcc.clear();
    this.emit({ t: 'round' });
    this.clearRoundVisuals();
    this.bomb = { state: 'none', carrier: null, pos: new THREE.Vector3(), site: null, defuser: null };
    this.bombItem = null;
    for (const h of this.humans) {
      if (h.buysThisRound.length) h.lastBuys = h.buysThisRound;
      h.buysThisRound = [];
      h.bombThrowAt = h.stabAt = 0;
      h.pickupLock = false;
    }
    const reset = this.resetEconomy;
    this.resetEconomy = null;

    if (this.vuc) {
      this.phase = 'live'; this.portraitSide = null;
      if (this.vucResume) { this.vuc.resume(this.vucResume); this.vucResume = null; }
      else this.vuc.begin(!this.rehearsing);
      this.updateYard(this.vuc);
      return;
    }
    if (this.inf) {
      this.phase = 'live';
      this.portraitSide = null;
      this.inf.begin();
      return;
    }
    if (m.deathmatch) {
      for (const c of this.chars) this.respawnDeathmatch(c);
      this.presentRoundStart();
      return;
    }

    const attackYaw = spawnYaw(this.map.spawns.attack, this.map.spawns.defend);
    for (const team of ['blue', 'orange'] as Team[]) {
      const side = m.sideOf[team];
      const spawns = shuffle([...(side === 'attack' ? this.map.spawns.attack : this.map.spawns.defend)]);
      const members = this.chars.filter((c) => c.team === team);
      members.forEach((c, i) => {
        const sp = spawns[i % spawns.length];
        const keep = c.alive && reset === null;
        if (reset !== null) c.money = reset;
        c.prepareRound(side, keep);
        c.pos.set(sp.x + (Math.random() - 0.5), sp.y ?? 0, sp.z + (Math.random() - 0.5));
        c.prevPos.copy(c.pos);
        c.yaw = side === 'attack' ? attackYaw : spawnYaw(this.map.spawns.defend, this.map.spawns.attack);
        c.pitch = 0;
        if (m.practice) {
          if (!c.human) {
            const ground = supportBelow(this.boxes, c.pos.x, c.pos.y, c.pos.z, RADIUS, 4, 0.25);
            if (Number.isFinite(ground) && !blockedAt(this.boxes, c.pos.x, ground, c.pos.z, RADIUS, STAND_H)) {
              c.pos.y = c.prevPos.y = ground;
            }
            c.onGround = true;
          }
          this.practiceSpawns.set(c.id, { pos: c.pos.clone(), yaw: c.yaw });
        }
      });
      // Quả bom: nằm dưới đất ngay trước mặt cả đội Tấn công (BOMB_SPAWN) — ai đi qua (hoặc bấm E) thì nhặt
      if (side === 'attack' && !m.practice) {
        const bp = bombSpawnPoint(this.map.spawns.attack, attackYaw, (x, z, y) => this.nav.isFree(x, z, y));
        const at = new THREE.Vector3(bp.x, bp.y + 0.3, bp.z);
        const it = this.ground.drop(newWeapon('bom'), at, new THREE.Vector3(), -1, this.time);
        this.bomb.state = 'dropped';
        this.bomb.carrier = null;
        this.bomb.pos.copy(it.pos);
        this.bombItem = it;
      }
      if (m.practice) continue;
      const teamBots = this.bots.filter((b) => b.c.team === team);
      teamBots.forEach((b) => b.newRound());
      this.brains[team].newRound(side, teamBots, this.leaderOf(team));
      // Bot mua đồ theo tiền của cả đội
      this.brains[team].buyRound(teamBots, m, (c, id, payer) => this.buy(c, id, false, payer ?? c));
    }
    this.roundPlanter = this.roundDefuser = 0;
    this.presentRoundStart();
  }

  /** Hiển thị đầu vòng (máy khách gọi khi nhận sự kiện 'round', sau khi đã có trạng thái vòng mới). */
  presentRoundStart() {
    const m = this.match;
    if (this.inf || this.vuc) return;
    if (!m.deathmatch && !m.practice) this.hud.clearRoundStreak();
    if (m.sideOf[this.player.team] !== this.portraitSide) {
      this.portraitSide = m.sideOf[this.player.team];
      this.hud.buildPortraits(this.chars, m.ffa);
    }
    this.resetSpectate();
    // Máy khách đã hiện số này trước khi tin đầu vòng tới thì không đếm lại
    if (this.countdownShown !== Math.ceil(m.timeLeft)) this.countdownShown = -1;
    if (this.match.deathmatch && !this.match.infection && this.settings.voice === 'on') this.audio.preloadAnnouncer([...Array.from({ length: Math.ceil(this.match.timeLeft) }, (_, i) => `num_${i + 1}`), 'go']);
    this.audio.resume().then(() => { if (this.running && !this.paused && this.match.phase === 'freeze' && !this.match.deathmatch) this.audio.startBuyMusic(); });
    this.hud.damageReport(null, this.chars);
    this.hud.roundSummary('');
    if (this.gunGame) {
      this.hud.message(`Vua súng<small>${this.map.name} · 10 phút · ${LEVELS.length} cấp × ${GUN_GAME.killsPerLevel} mạng · Đủ mạng ở cấp Dao trước thì thắng · Chết rồi bấm B: chọn súng</small>`, 4);
      return;
    }
    if (m.teams) {
      this.hud.message(`Đấu đội<small>${this.map.name} · 8 đấu 8 · 12 phút · Mỗi 2 phút đổi nhóm súng · Chết rồi bấm ${keybinds.label('buy')}: chọn súng</small>`, 4);
      return;
    }
    if (m.deathmatch) {
      this.hud.message(`Tử chiến tự do<small>${this.map.name} · 10 phút · Bot ${({ easy: 'Dễ', normal: 'Thường', hard: 'Khó', nightmare: 'Ác mộng' })[this.botDifficulty] ?? ''} · Ai hạ nhiều nhất thắng</small>`, 4);
      return;
    }
    if (m.practice) return;
    const mySide = m.sideOf[this.player.team];
    const goal = mySide === 'attack' ? 'Phe tấn công — đặt Lõi Nóng ở khu A hoặc B' : 'Phe phòng thủ — giữ hai khu, gỡ Lõi Nóng nếu bị đặt';
    const carrierNote = mySide === 'attack' ? '<br>Lõi Nóng nằm ngay trước mặt đội: đi qua để nhặt · vào khu A/B, giữ E để đặt' : '';
    // Vòng cuối trước khi đổi phe: báo trước để người chơi biết tiền / súng sắp về lại từ đầu (hiệp phụ thì giữ)
    const switchNote = !m.lastRoundBeforeSwitch ? ''
      : m.overtime ? '<br><b>Hết vòng này đổi phe</b> · giữ nguyên tiền và súng'
      : '<br><b>Vòng cuối hiệp một — hết vòng này hai đội đổi phe</b> · tiền và súng về lại từ đầu, cứ tiêu hết tiền';
    this.hud.message(`Vòng ${m.round}${m.pistolRound ? ' · Vòng súng lục' : ''}<small>${goal} · Bấm B để mua đồ${carrierNote}${switchNote}</small>`, carrierNote || switchNote ? 5 : 3.5);
    if (switchNote) setTimeout(() => this.announce(m.overtime ? 'Sides switch after this round.' : 'Last round of the first half.'), 1200);
  }

  /** Máy chủ phòng: gửi sự kiện hiển thị cho các máy khách. */
  emit(e: NetEvent) { this.netEmit?.(e); }

  /** Lệnh giao diện cho người điều khiển nhân vật c: chạy ngay nếu là người trên máy này, gửi đi nếu là người chơi online. */
  ui(c: Character, m: UiMethod, ...a: unknown[]) {
    if (this.quietHit && m === 'hit' && !a[1]) return;
    if (c.isPlayer) this.runUi(m, a);
    else if (c.human) this.netUi?.(c, m, a);
  }

  /** Thực hiện lệnh giao diện trên máy này. */
  runUi(m: UiMethod, a: any[]) {
    switch (m) {
      case 'msg': this.hud.message(a[0], a[1]); break;
      case 'money': this.hud.moneyGain(a[0]); break;
      case 'hit':
        this.hud.hit(a[0], a[1], a[3] ?? 25); this.audio.hit(a[0], !!a[2]);
        if (this.vuc && a[4]) this.vucHud?.hits.add(a[4], a[3], a[0], a[1]);
        if (this.inf?.isHero(this.player)) this.infHud?.heroHit(this.inf.slot(this.player).hero!, !!a[1]);
        break;
      case 'damage': this.infHud?.hits.add(a[0], a[1], false, false); break;
      case 'infMelee': this.infHud?.meleeDamage(a[0], a[1]); break;
      case 'infScore': this.infHud?.damagePoints(a[0]); break;
      case 'hurt': this.hud.hurt(a[0], a[1], performance.now() / 1000); if (!a[2]) this.audio.hurt(); break;
      case 'hurtSnd': this.audio.hurt(); break;
      case 'cash': this.audio.cash(); break;
      case 'denied': this.audio.buyDenied(); break;
      case 'buySound': this.audio.buySound(a[0]); break;
      case 'ringing': this.audio.ringing(a[0]); break;
      case 'beep': this.audio.beep(a[0], a[1], a[2]); break;
      case 'whoosh': this.audio.whoosh(); break;
      case 'pin': this.audio.pinPull(); break;
      case 'scopeClick': this.audio.click(null, 2600); break;
      case 'vm':
        if (a[0] === 'throwBomb') this.viewmodel.throwBomb();
        else if (a[0] === 'knifeSwing') this.viewmodel.knifeSwing(!!a[1]);
        break;
      case 'buyNote': if (this.buyMenu.open) this.buyMenu.note(a[0], !!a[1]); else this.hud.message(`<small>${a[0]}</small>`, 1.6); break;
    }
  }

  /**
   * Tiếng phát ra từ một nhân vật: người trên máy này nghe như tiếng của mình (không định vị),
   * người khác nghe từ chỗ nhân vật đó. Máy chủ phòng gửi luôn cho các máy khách.
   */
  charSound(c: Character, kind: 'click' | 'reload' | 'knife' | 'defuse' | 'pain' | 'spinUp' | 'spinDown', arg = 0, emit = true) {
    const at = c.isPlayer ? null : c.pos;
    if (kind === 'pain') { if (c.isPlayer || c.pos.distanceTo(this.camera.position) < 40) this.audio.painCry(at, c.id); }
    else if (kind === 'click') this.audio.click(at, arg);
    else if (kind === 'reload') { const w = c.weapon; this.audio.reload(at, reloadOptsFor({ ...w.def, reloadTime: c.loadTime(w.def) }, Math.min(magOf(w) - w.mag, w.reserve))); }
    else if (kind === 'knife') this.audio.shot('knife', at);
    else if (kind === 'spinUp' || kind === 'spinDown') this.audio.barrelSpin(at, kind === 'spinUp');
    else if (kind === 'defuse') { if (c.isPlayer || this.decoyMask(c.pos) === 1) this.audio.defuseTick(at, arg); }
    if (emit) this.emit({ t: 'cs', c: c.id, k: kind, a: arg });
  }

  /** Luật trận (máy chủ phòng / chơi đơn): xử lý sự kiện đồng hồ trận rồi hiển thị + gửi cho máy khách. */
  private onMatchEvents(ev: string[]) {
    const m = this.match;
    for (const e of ev) {
      // Vua súng hết giờ mà dẫn đầu bằng nhau: chưa kết thúc, vào đấu dao (mục 8)
      if (e === 'matchOver' && this.gunGame && this.ggStartDuel()) continue;
      let info: Record<string, unknown> = {};
      if (e === 'live') {
        this.phase = 'live';
        // Tử chiến: hết đếm ngược mới tính bảo vệ hồi sinh
        if (m.deathmatch) for (const c of this.chars) if (c.alive) c.spawnProtectedUntil = this.time + (m.teams ? TDM.spawnProtectionSeconds : DEATHMATCH.spawnProtection);
      } else if (e === 'roundEnd') {
        this.phase = 'end';
        const r = m.lastRound!;
        if (r.reason === 'bomb') this.explodeBomb();
        this.cancelAllActions();
        // MVP của vòng: người đội thắng hạ nhiều nhất (bằng nhau thì xét sát thương)
        const mvp = this.chars.filter((c) => c.team === r.winner).sort((a, b) => b.roundKills - a.roundKills || b.damageDealt - a.damageDealt)[0];
        const mvpOk = !!mvp && mvp.roundKills > 0;
        if (mvpOk) mvp.mvps++;
        for (const t of ['blue', 'orange'] as Team[]) {
          const d = this.deadBotOf(t);
          if (!d) continue;
          this.deadChatAt[t] = -1e9;
          if (r.winner === t) this.deadSay(d, mvpOk && mvp.team === t && mvp !== d ? `GG ${mvp.name}, carried us!` : 'Nice round, team!',
            mvpOk && mvp.team === t && mvp !== d ? `${mvp.name} gánh team, đỉnh!` : 'Vòng đẹp lắm cả đội!');
          else if (Math.random() < 0.5) this.deadSay(d, 'Unlucky, we get the next one.', 'Tiếc quá, vòng sau lấy lại.');
        }
        // Tiền cuối vòng
        const income: Record<Team, number> = { blue: 0, orange: 0 };
        for (const t of ['blue', 'orange'] as Team[]) {
          const won = r.winner === t;
          income[t] = roundIncome(won, r.reason, m.lossStreak[t], m.sideOf[t], r.bombPlanted);
          for (const c of this.chars) if (c.team === t) c.money = addMoney(c.money, income[t]);
          const enemies = this.chars.filter((c) => c.team !== t);
          const allies = this.chars.filter((c) => c.team === t);
          this.brains[t].roundResult(won, { enemyDead: enemies.filter((c) => !c.alive).length, enemyTotal: enemies.length, planted: !!r.bombPlanted, allyDead: allies.filter((c) => !c.alive).length, defused: r.reason === 'defuse', reason: r.reason });
          // Đồng đội bot thỉnh thoảng chat đội cuối vòng
          const rc = roundEndChat(won);
          const mates = this.chars.filter((c) => c.team === t && !c.human);
          if (rc && this.humans.some((h) => h.c.team === t)) this.botChat(mates, rc, 'team');
        }
        info = { mvp: mvpOk ? mvp.id : 0, planter: this.roundPlanter, defuser: this.roundDefuser, income };
      } else if (e === 'overtime') {
        this.resetEconomy = RULES.otMoney;
      } else if (e === 'sidesSwitched' && !this.match.overtime) {
        this.resetEconomy = ECON.start;
      } else if (e === 'nextRound') {
        this.startRound();
        continue;
      } else if (e === 'matchOver' && !m.deathmatch) {
        this.botChat(this.chars.filter((c) => !c.human), 'gg', 'all');
      }
      this.emit({ t: 'match', e, info });
      this.presentMatchEvent(e, info);
    }
  }

  /** Hiển thị một sự kiện trận (mọi máy). */
  presentMatchEvent(e: string, info: any) {
    const m = this.match;
    if (e === 'live') {
      this.phase = 'live';
      this.audio.stopBuyMusic();
      this.audio.beep(880, 0.25, 0.15);
    } else if (e === 'roundEnd') {
      this.phase = 'end';
      const r = m.lastRound!;
      const mine = r.winner === this.player.team;
      const reason = { time: 'Hết giờ', elimination: 'Hạ hết đối thủ', bomb: 'Lõi đã nổ', defuse: 'Lõi đã được gỡ' }[r.reason];
      this.hud.message(`<span style="color:${r.winnerSide === 'attack' ? '#ff9a4d' : '#6c9dff'}">${SIDE_NAME[r.winnerSide]} thắng vòng</span><small>${reason} · ${m.score.blue} – ${m.score.orange}</small>`, 4.5);
      const winSide = m.sideOf[r.winner] === 'attack' ? 'Attackers win!' : 'Defenders win!';
      const lead = { bomb: 'The core has exploded. ', defuse: 'The core has been defused. ', elimination: '', time: '' }[r.reason];
      // Bom nổ: chờ tiếng nổ dứt rồi mới báo
      setTimeout(() => this.announce(lead + winSide), r.reason === 'bomb' ? 900 : 0);
      this.audio.beep(mine ? 660 : 330, 0.3, 0.2);
      const mvp = this.chars.find((c) => c.id === info.mvp);
      if (mvp) this.hud.mvp(mvp.name, mvp.roundKills, nameClass(mvp));
      this.audio.stinger(mvp?.isPlayer ? 'mvp' : mine ? 'win' : 'lose');
      this.roundLog.push({ winner: r.winner, reason: r.reason, winnerSide: r.winnerSide });
      const myIncome = info.income?.[this.player.team] ?? 0;
      this.hud.moneyGain(myIncome);
      // Tóm tắt: đặt / gỡ bom, tiền thưởng đội mình, chuỗi thua
      const who = (id: number) => { const c = this.chars.find((x) => x.id === id); return c ? (c.isPlayer ? 'Bạn' : c.name) : ''; };
      const lines: string[] = [];
      const bombLine = [info.planter && `Lõi đặt bởi <span class="who">${who(info.planter)}</span>`, info.defuser && `gỡ bởi <span class="who">${who(info.defuser)}</span>`].filter(Boolean).join(' · ');
      if (bombLine) lines.push(bombLine);
      if (mine) lines.push(`Đội bạn nhận <b>+$${myIncome}</b>`);
      else {
        const streak = m.lossStreak[this.player.team];
        lines.push(`Đội bạn nhận <b>+$${myIncome}</b> · <span class="bad">bậc tiền thua ${streak}/5</span> · thua tiếp vòng sau sẽ nhận $${lossBonus(streak + 1)}`);
      }
      this.hud.roundSummary(lines.join('<br>'));
      if (this.player.alive) this.hud.damageReport(this.player, this.chars, 6);
    } else if (e === 'overtime') {
      this.hud.message(`Hiệp phụ!<small>Hòa ${m.score.blue}–${m.score.orange} · mỗi người $${RULES.otMoney.toLocaleString('vi-VN')} · hơn 2 vòng trước sẽ thắng</small>`, 4);
    } else if (e === 'sidesSwitched' && m.overtime) {
      this.hud.message('Đổi phe!<small>Hiệp phụ · giữ nguyên tiền và súng</small>', 3);
      setTimeout(() => this.announce('Switching sides!'), 3500);
    } else if (e === 'sidesSwitched') {
      this.hud.message('Đổi phe!<small>Hết hiệp một · tiền và súng về lại từ đầu</small>', 3);
      setTimeout(() => this.announce('Switching sides!'), 3500);
    } else if (e === 'matchOver') {
      this.endMatch();
    }
  }

  private endMatch() {
    this.running = false;
    this.hud.show(false);
    this.buyMenu.show(false);
    document.exitPointerLock();
    const m = this.match;
    if (this.inf) { this.endInfection(); return; }
    if (this.vuc) { this.endVucDa(); return; }
    const won = m.matchWinner === this.player.team;
    let drawn = 0;   // bốc thăm chung hạt giống của trận: máy nào cũng ra cùng bảng cuối
    const ggOrder = this.gunGame ? finalRanking(this.chars, this.ggWinnerOf()?.id ?? null, () => tieDraw(m.tieSeed, this.chars[drawn++].id)) : [];
    const ggRank = ggOrder.indexOf(this.player) + 1;
    const draw = m.teams && !m.matchWinner;
    const standing = this.gunGame ? { rank: ggRank } : m.ffa ? deathmatchStandings(this.chars, m.tieSeed).find(({ player }) => player === this.player) : null;
    document.getElementById('end-title')!.textContent = standing ? `HẠNG ${standing.rank} / ${this.chars.length}` : draw ? 'HÒA' : won ? 'CHIẾN THẮNG' : 'THẤT BẠI';
    document.getElementById('end-score')!.innerHTML = this.gunGame ? `<span class="gg-end-score">${this.player.kills} hạ · ${this.player.deaths} chết</span>`
      : standing ? `${this.player.kills} mạng` : [m.score.blue, m.score.orange].map((v, i) => `<span style="color:${m.sideOf[i ? 'orange' : 'blue'] === 'attack' ? '#ff9a4d' : '#6c9dff'}">${v}</span>`).join(' – ');
    document.getElementById('end-table')!.innerHTML = this.gunGame ? this.ggTable(ggOrder) : this.hud.statsTable(this.chars, m, this.roundLog.length);
    document.getElementById('end-rounds')!.innerHTML = this.gunGame ? this.ggTitleHtml() : this.hud.roundHistory(this.roundLog);
    if (draw) setTimeout(() => this.announce('Match drawn.'), 2500);
    else if (!m.ffa) setTimeout(() => this.announce(won ? 'Victory! Your team wins the match!' : 'Defeat. The enemy team wins the match.'), 2500);
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.onMatchEnd();
  }

  /** Kết quả trận Đại Dịch: xếp hạng cá nhân + MVP (mục 6). */
  private endInfection() {
    const m = this.inf!, order = m.rules.ranking(), rank = order.indexOf(this.player.id) + 1, s = m.slot(this.player), w = m.rules.roundWins;
    document.getElementById('end-title')!.textContent = `HẠNG ${rank} / ${this.chars.length}`;
    document.getElementById('end-score')!.innerHTML = `${s.score} điểm`;
    document.getElementById('end-table')!.innerHTML = this.infHud!.endTable(m, order);
    document.getElementById('end-rounds')!.innerHTML = `<div class="gg-titles"><div class="gg-title"><b>MVP trận</b> ${m.char(order[0])?.name ?? ''} · ${m.rules.get(order[0]).score} điểm</div><div class="gg-title">Người thắng ${w.human} vòng · Quái vật thắng ${w.zombie} vòng${w.draw ? ` · Hòa ${w.draw}` : ''}</div></div>`;
    this.infHud!.show(false);
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.onMatchEnd();
  }

  /** Kết quả Vực Đá: thắng / thua, điểm từng người, cách né đòn cuối và mốc đã lưu. */
  private endVucDa() {
    if (this.vuc!.ended === 'suspended') { this.vucHud!.show(false); this.audio.stopAmbient(); this.audio.stopBuyMusic(); this.onRunSaved(this.vuc!.floor); return; }
    const e = this.vucHud!.end(this.vuc!, this.player);
    document.getElementById('end-title')!.textContent = e.title;
    document.getElementById('end-score')!.textContent = e.score;
    document.getElementById('end-table')!.innerHTML = e.table;
    document.getElementById('end-rounds')!.innerHTML = e.rounds;
    this.vucHud!.show(false);
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.onMatchEnd();
  }

  setPaused(p: boolean) {
    this.paused = p;
    if (p) this.panelCursor.update(false);
    // Tạm dừng: im hẳn (không còn nhạc mua đồ, tiếng bíp bom...); tiếp tục thì bật lại.
    // Chơi online trận vẫn chạy nên vẫn nghe tiếng.
    if (p && !this.online) { this.audio.stopBuyMusic(); this.audio.pause(); }
    else {
      this.audio.resume().then(() => { if (this.running && !this.paused && this.match.phase === 'freeze') this.audio.startBuyMusic(); });
    }
    this.onPauseChange(p);
  }

  quit() {
    assignVariants([]);   // sảnh chọn mẫu theo số của nó, không theo trận vừa rồi
    this.resetNet();
    this.audio.stopAmbient();
    this.audio.stopBuyMusic();
    this.audio.pause();
    this.running = false;
    this.paused = false;
    this.curtain = false;
    this.countdownShown = -1;   // thoát giữa lúc đếm: trận sau đếm lại từ đầu
    this.hud.show(false);
    this.panelCursor.update(false);
    if (document.pointerLockElement) document.exitPointerLock();   // ra sảnh là phải có chuột, kể cả khi bị rời phòng giữa trận
    this.buyMenu.show(false);
    this.ground.clear();
    this.grenades.clear();
    this.bombMesh.visible = false;
    this.clearCharacterModels();
    this.chars = [];
    this.inf = null;
    this.infHud?.show(false);
    this.infVisuals?.dispose();
    this.infVisuals = null;
    if (this.vmCreature) this.vmCreature.root.visible = false;
    document.body.classList.remove('inf');
    this.clearVucDa();
    this.clearAim();
    this.lobbyHold = false;
    this.menuCamera();
    this.syncFpsBox();
  }

  // ───────────────────────── Vòng lặp ─────────────────────────

  /**
   * Số khung/giây tối đa đang áp dụng (0 = không giới hạn): theo "Giới hạn FPS" trong Cài đặt, ở mọi màn hình
   * (trong trận, tạm dừng, menu chính) để FPS người chơi thấy luôn đúng mức đã chọn.
   */
  private frameCap(): number {
    return this.settings.fpsCap === 'off' ? 0 : Number(this.settings.fpsCap);
  }

  /**
   * Luôn vẽ theo requestAnimationFrame. Trên trình duyệt nó chạy đúng tần số quét màn hình (60/144Hz…);
   * vẽ nhanh hơn mức đó bằng setTimeout/MessageChannel thì khung thừa không bao giờ hiện lên, còn khung được hiện
   * lại cách nhau không đều → giật hơn cả 60 FPS. Launcher giữ vsync (tắt vsync gây khựng 100+ ms), nên giới hạn 120/180 chỉ có tác dụng khi màn hình quét nhanh hơn.
   */
  /** Tử chiến: loạt hạ của người chơi (Double, Multi…). */
  private streak = newStreak();

  private frame(now: number) {
    requestAnimationFrame((t) => this.frame(t));
    // Giới hạn FPS: bỏ qua lần gọi đến sớm (chừa 2 ms vì nhịp gọi lệch nhẹ)
    const cap = this.frameCap();
    if (cap > 0) {
      const iv = 1000 / cap;
      if (now < this.nextFrameAt - 2) return;
      this.nextFrameAt = now - this.nextFrameAt > iv ? now + iv : this.nextFrameAt + iv;
    }
    const rawDt = Math.max(0, (now - this.lastFrame) / 1000 || 0);   // vừa hiện lại: lastFrame do nhịp nền đặt có thể mới hơn vài ms
    const dt = Math.min(0.1, rawDt);
    this.lastFrame = now;
    // Bảng F3: chỉ FPS và Ping (người dùng 2026-12-31)
    this.fpsFrames++;
    if (now - this.fpsLast >= 1000) {
      if (!this.fpsEl.classList.contains('hidden')) this.fpsEl.textContent = `${Math.round(this.fpsFrames * 1000 / (now - this.fpsLast))} FPS  Ping ${Math.round(this.ping)} ms`;
      this.fpsFrames = 0; this.fpsLast = now;
    }
    this.adaptResolution(rawDt, this.frameCpu, now);
    const cpuFrom = performance.now();
    const alpha = this.advance(dt);
    if (!this.running) this.lobbyPaint?.();
    if (this.lobbyIdle || this.compiling) return;
    this.render(alpha, this.paused && !this.online ? 0 : dt);
    this.frameCpu = performance.now() - cpuFrom;
  }

  /** Sảnh phủ ảnh tĩnh kín màn hình (main.ts): không vẽ cảnh 3D nằm khuất phía sau, máy mát và bấm nút mượt hơn. */
  lobbyCovered = false;
  /** Vẫn vẽ khi: đang trong trận, hoặc khung xem trước ở Cài đặt chờ chụp. Dò màn hình đen thì làm trong trận. */
  private get lobbyIdle() { return this.lobbyCovered && !this.running && this.previewDirty <= 0; }

  /** Chạy mô phỏng thêm `dt` giây theo bước cố định; trả phần lẻ để nội suy hình. */
  private advance(dt: number): number {
    let alpha = 1;
    if (this.hold) return alpha;
    // Chơi online: trận không dừng khi một người mở menu tạm dừng (người đó chỉ đứng yên)
    if (this.running && (!this.paused || this.online)) {
      if (!this.paused) this.mouseLook();
      this.acc += dt * this.timeScale;
      let steps = 0;
      while (this.acc >= STEP && steps < 6) {
        if (this.mode === 'client') this.clientTick?.(STEP);
        else this.tick(STEP);
        this.acc -= STEP;
        steps++;
        if (!this.running) break;
      }
      if (steps === 6) this.acc = 0;
      alpha = this.acc / STEP;
    }
    return alpha;
  }

  /** Nhịp chạy nền khi thẻ / cửa sổ bị ẩn: Worker không bị trình duyệt hãm như setTimeout của trang. */
  private hiddenClock: Worker | null = null;
  private hiddenDt = 0;
  private watchHidden() {
    if (!document.hidden) { this.hiddenClock?.terminate(); this.hiddenClock = null; return; }
    if (this.hiddenClock) return;
    try {
      const url = URL.createObjectURL(new Blob([`setInterval(() => postMessage(0), ${1000 * STEP})`], { type: 'text/javascript' }));
      this.hiddenClock = new Worker(url);
      URL.revokeObjectURL(url);
      this.hiddenClock.onmessage = () => this.hiddenFrame();
    } catch (e) { console.warn('Không chạy nền được khi ẩn cửa sổ', e); }
  }

  /**
   * Trận online vẫn chạy khi thẻ bị ẩn (chủ phòng đứng thì cả phòng đứng). Hình chỉ vẽ 10 lần/giây để bảng, hiệu ứng, tiếng
   * theo kịp trận. Chơi một mình: không làm gì, trận đứng yên chờ người chơi quay lại.
   */
  private hiddenFrame() {
    if (!document.hidden || !this.running || !this.online) return;
    const now = performance.now(), dt = Math.min(0.1, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    const alpha = this.advance(dt);
    this.hiddenDt += dt;
    if (this.hiddenDt < 0.1) return;
    this.render(alpha, Math.min(0.1, this.hiddenDt));
    this.hiddenDt = 0;
  }

  private gpuLabel: string | null = null;
  /** Tên card đồ họa đang vẽ game (để so FPS giữa trình duyệt và launcher có cùng card không). */
  private gpuName() { return (this.gpuLabel ??= gpuNameOf(this.renderer.getContext())); }
  private weakGpu() { return isWeakGpu(this.gpuName()); }

  /** Độ phân giải gốc theo mức chất lượng (mức Cao: theo màn hình nhưng tối đa 1,25×). */
  private basePixelRatio() {
    const q = this.settings.quality;
    return q === 'low' ? 0.75 : q === 'medium' ? 1 : q === 'ultra' ? Math.max(1.25, Math.min(window.devicePixelRatio * 1.25, 2)) : Math.min(window.devicePixelRatio, 1.25);
  }

  /** Tự giảm tải khi FPS tụt, trả lại khi mượt: luật ở frameLoad.ts. `cpuMs`: phần JavaScript của khung vừa rồi. */
  private adaptResolution(rawDt: number, cpuMs: number, now: number) {
    if (!this.running || this.paused || this.gfxBusy || this.curtain || rawDt > 0.1 || rawDt <= 0) return;
    const act = this.load.step(rawDt, cpuMs, now, this.settings.quality === 'low', this.postfx.perf);
    if (!act) return;
    if ('perf' in act) { this.stepPerf(act.perf); return; }
    this.renderer.setPixelRatio(this.basePixelRatio() * act.scale);
    this.resize();
  }

  /** Đổi bậc giảm tải: cũng đổi kiểu bóng nên phải biên dịch trước như đổi mức đồ họa, không thì chính lúc đang giật lại đứng hình. */
  private perfReady = new Set<string>();
  private stepPerf(level: number) {
    const job = ++this.gfxJob, q = this.settings.quality;
    this.gfxBusy = true;
    const ready = level === 0 || (level === 1 && this.perfReady.has(`${this.map.id}|${q}`));   // bậc 0 dịch lúc vào trận, bậc 1 ở màn hình tải (rehearse)
    void (ready ? Promise.resolve() : this.warmVariant(q, level)).catch(() => { /* đổi luôn */ }).then(() => {
      if (job !== this.gfxJob) return;
      this.gfxBusy = false;
      this.postfx.setPerf(level);
      this.applyShadows();
      this.restartBlackWatch();
      this.load.settle();
      console.info(`Giảm tải bậc ${level}`);
    });
  }

  /** Có bảng mua / chọn súng / chọn quái đang mở trên máy này. */
  private get shopOpen() { return this.buyMenu.open || !!this.infHud?.panel || !!this.vucHud?.panel || !!this.ggPicker; }
  /** Mũi tên trong trận, chỉ có khi đang mở bảng. */
  private panelCursor = new PanelCursor();
  private mouseLook() {
    const d = this.input.consumeMouse();
    this.frameMouse = d;
    const panel = this.shopOpen;
    this.panelCursor.update(panel, d.x, d.y, this.input.locked, this.input.mouseLeft);
    if (panel) { this.frameMouse = { x: 0, y: 0 }; return; }
    if (this.vucStage?.scene) { this.frameMouse = { x: 0, y: 0 }; return; }   // đang chiếu phim: chuột không xoay nhân vật
    // Bản đồ lớn (giữ M): chuột điều khiển con trỏ ảo trên bản đồ, không xoay góc nhìn
    if (this.mapOpen) {
      // Đang giữ chuột trái: chuột kéo tay chỉ của vòng ping, con trỏ đứng yên
      if (this.wheel) { wheelDrag(this.wheel, d.x, d.y); this.frameMouse = { x: 0, y: 0 }; return; }
      // Bản đồ lớn xoay theo hướng nhìn: đổi độ dời chuột (màn hình) về độ dời trong thế giới
      const v = this.hud.bigMapView(this.mapYaw), k = 800 / 850, w = v.unmove(d.x * k, d.y * k);
      this.mapCursor.move(w.x, w.z, v.scale, ORIGIN, ORIGIN + MAP_SIZE);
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
    if (this.match.practice) this.tickPractice();
    if (this.deathmatch && !this.inf && !this.vuc && this.match.timeLeft > dt) {
      for (const c of this.chars) if (!c.alive && t - c.deathTime >= this.respawnDelay(c)) this.respawnDeathmatch(c);
    }
    if (this.gunGame) this.ggTick(t);
    else if (this.teamDm) this.tdmTick(t);
    if (this.soloTalk && this.match.phase === 'live') this.soloSay(this.soloTalk.tick(t, this.match.timeLeft, this.soloRanked, () => this.gunGame && (!!this.ggDuel || tiedLeaders(this.chars.map((c) => ({ c, ...c.gg }))).length > 1)));
    for (const c of this.chars) c.prevPos.copy(c.pos);
    this.aim?.tick(dt);   // sau khi chép chỗ cũ: bia đi vẫn nội suy mượt giữa hai nhịp

    for (const h of this.humans) this.humanControl(h, dt);
    this.nav.spentMs = 0;   // ngân sách tìm đường của nhịp này (THINK_SPREAD)
    for (const b of this.bots) b.update(this, dt);
    this.inf?.bots.update(dt);
    this.vuc?.bots.update(dt);
    this.separate();
    this.updateActions();
    this.stepKneel(dt);
    this.updateBurst();

    for (const c of this.chars) {
      if (!c.alive) {
        // Chết giữa không trung (đang nhảy): xác rơi thẳng xuống đất
        if (!c.onGround) { c.vel.x = c.vel.z = 0; c.move(0, 0, false, dt, this.boxes); }
        continue;
      }
      const h = this.humanOf(c);
      const firing = h ? h.input.mouseLeft && !(h.local && (this.buyMenu.open || this.paused)) : t - c.lastShotTime < 0.2;
      c.tickWeapon(t, dt, firing);
      this.stepMuffle(c, dt);
      const turn = c.tickSpin(t, dt); if (turn) this.charSound(c, turn);   // Thần Công: tiếng nòng quay / dừng
      const f = this.feet(c, dt);
      // Tiếng bước chân / tiếp đất: địch nghe được
      if (f.step) this.sounds.push({ pos: c.pos.clone(), radius: SOUND.step, team: c.team, sourceId: c.id, time: t, kind: 'step' });
      if (f.land) this.sounds.push({ pos: c.pos.clone(), radius: SOUND.land * (0.5 + 0.5 * f.land), team: c.team, sourceId: c.id, time: t, kind: 'land' });
    }

    this.updateBombThrow();
    for (const h of this.humans) {
      if (!h.stabAt || this.time < h.stabAt) continue;
      h.stabAt = 0;
      if (h.c.alive && h.c.weapon.def.kind === 'knife') this.withRewind(h, () => this.melee(h.c, true));
    }
    this.ground.update(dt, this.boxes);
    this.autoPickup();
    if (this.bomb.state === 'dropped' && this.bombItem) this.bomb.pos.copy(this.bombItem.pos);
    else if (this.bomb.state === 'carried' && this.bomb.carrier) this.bomb.pos.copy(this.bomb.carrier.pos);
    this.grenades.update(dt, t, this.boxes);
    this.decoyHits();
    this.fireDamage(dt);

    const alive = { blue: 0, orange: 0 };
    for (const c of this.chars) if (c.alive) alive[c.team]++;
    const ev = this.match.tick(dt, alive);
    this.roundElapsed = this.match.roundElapsed;
    if (this.inf) { this.inf.tick(dt); this.roundElapsed = this.match.roundElapsed; if (this.inf.rules.phase === 'over') ev.push('matchOver'); }
    if (this.vuc) { this.vuc.tick(dt); const cry = this.vucBossTalk?.tick(this.vuc); if (cry) this.vuc.fx({ k: 'bossSay', b: this.vuc.kind, ...cry }); const say = this.vucTalk?.tick(this.vuc); if (say) this.teamRadio(say.by, say.en, null, true, say.vi, say.urgent); if (this.vuc.phase === 'over') { this.match.phase = 'over'; ev.push('matchOver'); } }
    if (ev.length) this.onMatchEvents(ev);
    if (!this.running) { if (this.mode === 'host') this.onHostTick?.(true); return; }
    if (!this.inf && !this.vuc) for (const team of ['blue', 'orange'] as Team[]) {
      const teamBots = this.bots.filter((b) => b.c.team === team);
      this.brains[team].update(this, teamBots, this.leaderOf(team));
    }
    this.tickBuyRequests();
    // Địch bị đồng đội nhìn thấy → hiện trên radar
    for (const team of ['blue', 'orange'] as Team[]) for (const [id, seenAt] of this.brains[team].sighted) if (t - seenAt < 0.3) this.spotted[team].set(id, Math.max(t, this.spotted[team].get(id) ?? 0));
    // Người chơi thấy địch (dù mải bắn, không bấm Z) → địch hiện trên radar đội, đồng đội bot đọc được (người dùng 2026-12-21)
    // Đấu đội, Đại Dịch: bot không báo qua bảng thông tin nên cả phe (kể cả bot) nhìn thấy ai thì chấm người đó lên radar (Đại Dịch: người dùng 2026-12-28)
    if (!this.ffa && t - this.humanSightAt >= 0.25) {
      this.humanSightAt = t;
      for (const h of this.chars) {
        if (!(h.human || this.teamDm || this.inf) || !h.alive) continue;
        h.eye(_eye);
        dirFromAngles(h.yaw, h.pitch, _dir);
        for (const e of this.chars) {
          if (!e.alive || e.team === h.team || this.inf?.hidden(e)) continue;
          _w.set(e.pos.x, e.pos.y + 1.3, e.pos.z);
          _v.copy(_w).sub(_eye);
          const d = _v.length();
          if (d > 80 || _v.dot(_dir) / d < HUMAN_SIGHT_COS) continue;
          if (!lineOfSight(this.boxes, _eye, _w) || this.grenades.smokeBlocks(_eye, _w, this.time)) continue;
          this.spotted[h.team].set(e.id, Math.max(t, this.spotted[h.team].get(e.id) ?? 0));
        }
      }
    }
    this.deadBotPings(t);
    // Bot nhìn radar như người: địch đang hiện trên radar đội mình (2 giây gần nhất)
    if (!this.deathmatch) for (const team of ['blue', 'orange'] as Team[]) {
      const seen = this.chars.filter((c) => c.alive && c.team !== team && t - (this.spotted[team].get(c.id) ?? -10) < 2).map((c) => ({ id: c.id, x: c.pos.x, z: c.pos.z }));
      this.brains[team].radarView(this, seen);
    }
    this.sounds = this.sounds.filter((s) => t - s.time < 0.6);
    if (this.mode === 'host') { this.recordHistory(); this.onHostTick?.(); }
    this.input.endTick();
  }

  private tickPractice() {
    const p = this.player;
    p.money = ECON.max;
    for (const w of [p.slots.primary, p.slots.secondary]) {
      if (!w) continue;
      w.reserve = w.def.reserve;
      if (this.practiceInfiniteMagazine) w.mag = w.def.mag;
    }
    if (this.aim) { if (!p.alive && this.time - p.deathTime > 1) this.aim.restart(); return; }   // tự nổ lựu: làm lại
    for (const c of this.chars) {
      if (c.alive || this.time - c.deathTime < 2) continue;
      if (c === p || this.practiceAutoRespawn) this.resetPracticeCharacter(c);
    }
  }

  private shieldRings = new Map<number, THREE.Group>();
  private spareRings: THREE.Group[] = [];
  /** Hết trận: cất vòng của mọi người, trận sau lấy ra dùng lại. Không cất thì vòng của ai đang bất tử lúc thoát đứng lại mãi trong cảnh. */
  private clearShieldRings() {
    for (const g of this.shieldRings.values()) { g.visible = false; this.spareRings.push(g); }
    this.shieldRings.clear();
  }
  /** Vòng vàng quanh người đang bất tử sau hồi sinh (thấy ở cả góc nhìn thứ nhất lẫn thứ ba). */
  private updateShieldRings(alpha: number, view: Character) {
    for (const c of this.chars) {
      const left = c.alive && !this.inf?.turning(c) ? c.spawnProtectedUntil - this.time : 0;   // đang biến thành quái vật: hiệu ứng biến hình thay cho vòng vàng
      let g = this.shieldRings.get(c.id);
      if (left <= 0) { if (g) g.visible = false; continue; }
      if (!g && (g = this.spareRings.pop())) this.shieldRings.set(c.id, g);
      if (!g) {
        g = new THREE.Group();
        const mat = new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false });
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.62, 40), mat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        const wall = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.56, 1.9, 32, 1, true),
          new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.18, side: THREE.DoubleSide, depthWrite: false }));
        wall.position.y = 0.95;
        const top = ring.clone();
        top.position.y = 1.9;
        g.add(ring, wall, top);
        g.renderOrder = 5;
        this.scene.add(g);
        this.shieldRings.set(c.id, g);
      }
      g.visible = true;
      // Góc nhìn thứ nhất: chỉ vòng dưới chân (vách sát mắt che màn hình)
      const fp = c === view;
      g.children[1].visible = g.children[2].visible = !fp;
      const fade = Math.min(1, left / 0.25);
      for (const ch of g.children) ((ch as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = (ch === g.children[1] ? 0.18 : 0.9) * fade;
      g.position.copy(c.prevPos).lerp(c.pos, alpha);
      g.rotation.y = this.time * 2;
    }
    const left = view.alive && !this.inf?.turning(view) ? view.spawnProtectedUntil - this.time : 0;
    this.hud.spawnShield(left > 0 ? Math.min(1, left / 0.25) : 0);
  }

  private shopClosedText() {
    return 'Chỉ mua được ở khu xuất phát, trong thời gian mua đồ';
  }

  /** Ai tấn công thì hết bất tử ngay (Vua súng, Đấu đội). */
  private attackEndsGuard(c: Character) {
    if (this.gunGame) { this.ggAttackClosesPicker(c); c.spawnProtectedUntil = 0; }
    else if (this.inf) c.spawnProtectedUntil = 0;
    else if (this.vuc) this.vuc.attackEnds(c);
    else if (this.teamDm && this.match.phase === 'live') c.spawnProtectedUntil = 0;
  }

  /** Chỗ hồi sinh trong khu phe mình, tránh chồng người và tránh ngay trước mặt địch. Bản đồ không khai báo thì dùng chỗ xuất phát. */
  private teamSpawn(c: Character): { x: number; y?: number; z: number; yaw?: number } {
    const side = this.match.sideOf[c.team];
    const points = this.map.tdmSpawns?.[side] ?? this.map.spawns[side];
    const others = this.chars.filter((o) => o !== c && o.alive);
    const enemies = others.filter((o) => o.team !== c.team);
    return pickTeamSpawn(points, others.map((o) => o.pos), enemies.map((o) => o.pos), (e, p) =>
      lineOfSight(this.boxes, _eye.set(e.x, (e.y ?? 0) + 1.6, e.z), _w.set(p.x, (p.y ?? 0) + 1.3, p.z))) ?? points[0];
  }

  private respawnDeathmatch(c: Character) {
    const side = this.match.sideOf[c.team];
    const occupied = this.chars.filter((other) => other !== c && other.alive).map((other) => other.pos);
    const teams = this.match.teams;
    const spawn: { x: number; y?: number; z: number; yaw?: number } = teams ? this.teamSpawn(c) : pickDeathmatchSpawn(deathmatchSpawns(this.map, this.nav), occupied, c.deaths ? c.pos : undefined)
      ?? this.map.spawns[side][0];
    // Chết là mất chuỗi: thẻ hạ gục và băng rôn (HẠ ĐÔI, HẠ BA…) đếm lại từ đầu (người dùng 2026-12-19)
    c.prepareRound(side, false);
    c.spawnProtectedUntil = this.time + (this.gunGame ? GUN_GAME.spawnProtectionSeconds : teams ? TDM.spawnProtectionSeconds : DEATHMATCH.spawnProtection);
    if (c.isPlayer) this.ggSpawnGuardUntil = c.spawnProtectedUntil;
    // Người chơi online hồi sinh lúc bảng chọn súng (mở khi chết) còn hạn: bất tử tới khi chọn xong như người chơi trên máy này
    const np = this.ggNetPicker.get(c.id);
    if (np && this.time < np.until) { np.guard = c.spawnProtectedUntil; c.spawnProtectedUntil = Math.max(c.spawnProtectedUntil, np.until); }
    else if (np) this.ggNetPicker.delete(c.id);
    c.money = ECON.max;
    c.armor = teams && !TDM.autoRefillArmor ? 0 : 100;
    c.helmet = !teams || TDM.autoRefillHelmet;
    if (teams) {
      c.gg.level = tdmLevelAt(this.match.phase === 'freeze' ? 0 : this.match.roundElapsed);
      this.ggEquip(c);
      c.grenades = tdmGrenades();
      c.refreshGrenadeSlot();
    } else {
    // Súng đã mua giữ qua các lần hồi sinh; mới vào chỉ có súng lục (người dùng 2026-12-19).
    // Bot không mở menu mua: lần đầu tự "mua" một khẩu chính ngẫu nhiên trong DM_BOT_GUNS.
    if (!c.human && !c.isPlayer && !c.dmLoadout.primary) c.dmLoadout.primary = pickBotGun(DM_BOT_GUNS);
    if (c.dmLoadout.secondary) c.slots.secondary = newWeapon(c.dmLoadout.secondary);
    c.slots.primary = c.dmLoadout.primary ? newWeapon(c.dmLoadout.primary) : undefined;
    c.current = c.slots.primary ? 'primary' : 'secondary';
    c.lastSlot = c.slots.primary ? 'secondary' : 'knife';
    if (this.gunGame) {
      // Bảng chọn còn mở lúc hồi sinh (2 phút cuối hồi sinh ngay): giữ bảng, chọn xong mới đổi súng (mục 4)
      this.ggEquip(c);
    }
    }
    c.pos.set(spawn.x, spawn.y ?? 0, spawn.z);
    c.prevPos.copy(c.pos);
    c.onGround = true;
    const center = this.map.siteCenters[this.map.sites[0]];
    c.yaw = spawn.yaw ?? yawTo(center.x - spawn.x, center.z - spawn.z);
    c.pitch = 0;
    const bot = this.bots.find((b) => b.c === c);
    if (bot) {
      bot.brain.side = side;
      bot.newRound();
    }
    if (c.isPlayer) {
      this.deathCam.id = -1;
      this.resetSpectate();
      this.hud.damageReport(null, this.chars);
    }
  }

  /** Thời gian chờ hồi sinh: Vua súng 3 giây; 2 phút cuối gần như ngay (mục 4). */
  private respawnDelay(c?: Character) {
    if (!this.groupGuns) return DEATHMATCH.respawn;
    if (this.ggDuel) return Infinity;   // đấu dao: không ai hồi sinh
    const base = this.teamDm ? TDM.respawnSeconds : this.ggFrenzy ? GUN_GAME.frenzyRespawnSeconds : GUN_GAME.respawnSeconds;
    // Người chơi đang mở bảng chọn súng: chờ chọn xong, tối đa 5 giây kể từ lúc chết (người dùng 2026-12-23)
    if (c?.isPlayer && this.ggPicker) return Math.max(base, GUN_GAME.pickMaxSeconds);
    return base;
  }

  /** Vua súng: trang bị đúng cấp hiện tại (khẩu đã chọn, không thì khẩu đầu tiên) + dao. Đầy đạn. */
  private ggEquip(c: Character) {
    const lv = LEVELS[c.gg.level];
    // Bot chọn ngẫu nhiên một khẩu trong nhóm (một lần mỗi cấp); người chơi chưa chọn thì nhận khẩu đầu tiên
    if (!c.human && c.ggPick[c.gg.level] === undefined) c.ggPick[c.gg.level] = pickBotGun(lv.weapons);
    const id = c.ggPick[c.gg.level] ?? lv.weapons[0];
    c.slots = { knife: newWeapon('dao') };
    c.grenades = [];
    this.ggSpeed(c);
    if (this.ggDuel) {
      c.current = 'knife';
    } else if (lv.id === 'grenade') {
      c.grenades = ['luuNo'];
      c.refreshGrenadeSlot('luuNo');
      c.current = 'grenade';
    } else if (lv.id === 'knife') {
      c.current = 'knife';
    } else {
      const w = newWeapon(id);
      const slot = w.def.slot as Slot;
      c.slots[slot] = w;
      c.current = slot;
    }
    c.lastSlot = 'knife';
    // Súng mới luôn ở dáng thường: không tự vào ống ngắm (kể cả lượt ngắm lại sau khi kéo khóa nòng của khẩu cũ), không nạp dở
    c.scope = 0;
    c.rescopeLevel = 0;
    c.reloadEnd = 0;
    // Rút trọn hoạt ảnh của vũ khí mới (viewmodel tính đầu đoạn rút từ drawEnd - drawTime), chưa rút xong chưa bắn được
    c.drawEnd = this.time + c.weapon.def.drawTime;
    c.nextFire = Math.max(c.nextFire, c.drawEnd);
    // Đổi súng: mỗi nhóm một cao độ âm riêng (mục 9), viewmodel tự chạy hoạt ảnh rút súng mới
    if (c.isPlayer) { const f = 330 + c.gg.level * 70; this.audio.beep(f, 0.09, 0.12); setTimeout(() => this.audio.beep(f * 1.5, 0.12, 0.12), 90); }
  }

  /** Vua súng: att hạ một người bằng def. Đếm mạng, lên cấp, thắng (mục 2, 5, 8). */
  private ggKill(att: Character, def: WeaponDef, vic: Character, wallbang: Pierce = false) {
    this.ggNemesisTrack(att, vic);
    vic.ggStreak = 0;
    vic.ggStreakUntil = -1e9;
    vic.speedMul = 1;
    vic.ggLastKiller = att.id;
    // Đấu dao: người cuối cùng còn đứng thắng (mục 8)
    if (this.ggDuel) {
      this.ggDuel.delete(vic.id);
      if (this.ggDuel.size <= 1) this.ggWin(att);
      return;
    }
    // Trả thù: hạ đúng người vừa giết mình → hồi máu (mục 5), tính cả khi không đúng vũ khí cấp
    if (att.ggLastKiller === vic.id) {
      att.ggLastKiller = -1;
      att.health = Math.min(100, att.health + GUN_GAME.revengeHeal);
      if (att.isPlayer) this.hud.message(`<span style="color:#7dff9a">TRẢ THÙ!</span><small>+${GUN_GAME.revengeHeal} máu</small>`, 1.4);
    }
    if (!killCounts(att.gg.level, def)) return;
    if (att.isPlayer) this.ggBadges(att, def, wallbang);
    const before = new Map(this.chars.map((c) => [c.id, totalOf(c.gg)]));
    const r = addKill(att.gg);
    // Chuỗi 3 mạng liên tiếp không chết → chạy nhanh 5 giây (mục 5)
    att.ggStreak++;
    if (att.ggStreak % GUN_GAME.streakKills === 0) {
      att.ggStreakUntil = this.time + GUN_GAME.streakSpeedSeconds;
      if (att.isPlayer) this.hud.message(`<span style="color:#4fc3ff">CHUỖI ${att.ggStreak} MẠNG</span><small>Chạy nhanh ${GUN_GAME.streakSpeedSeconds} giây</small>`, 1.4);
    }
    this.ggSpeed(att);
    if (r === 'win') { this.ggWin(att); return; }
    this.ggChase(att, before);
    if (r === 'kill' && att.gg.level === LAST_LEVEL && att.gg.kills === GUN_GAME.killsPerLevel - 1) this.ggMatchPoint(att);
    if (r !== 'levelUp') return;
    const lv = LEVELS[att.gg.level];
    this.soloSay(this.soloTalk?.level(this.time, att.id, lv.name, att.gg.level === LAST_LEVEL, this.soloRanked()));
    if (att.isPlayer) this.announce(att.gg.level === LAST_LEVEL ? 'Knife level!' : 'Level up!');
    att.health = Math.min(100, att.health + GUN_GAME.levelUpHeal);
    if (att.isPlayer) {
      this.hud.message(`Lên cấp ${att.gg.level + 1}: ${lv.name}`, 2);
      this.audio.beep(990, 0.15, 0.15);
    }
    if (att.gg.level === LAST_LEVEL) this.ggKnifeAlert(att);
    // Lên cấp: đổi ngay sang súng nhóm mới, rồi cho 3 giây chọn khẩu khác (người dùng 2026-12-22)
    // Lên cấp: tự đưa khẩu đã chọn cho nhóm này (chưa chọn thì khẩu mặc định); muốn đổi thì bấm B (người dùng 2026-12-23)
    this.ggEquip(att);
    if (att.isPlayer && this.ggPicker && this.ggPicker.level !== att.gg.level) this.ggPicker = null;
  }

  /** Sự kiện đặc biệt (mục 7): báo trước 5 giây, bật / tắt đúng giờ, áp tốc độ và trọng lực cho cả phòng. */
  private ggEvents() {
    const live = this.match.phase === 'live' && !this.ggDuel;
    const elapsed = GUN_GAME.matchSeconds - this.match.timeLeft;
    const warn = live ? eventWarning(this.ggEventPlan, elapsed) : null;
    if (warn) {
      const n = Math.ceil(warn.inSeconds);
      if (n !== this.ggWarned) {
        this.ggWarned = n;
        this.hud.message(`<span style="color:#ffb13b">SỰ KIỆN: ${GUN_GAME_EVENTS.names[warn.id].toUpperCase()}</span><small>Bắt đầu sau ${n} giây · ${GUN_GAME_EVENTS.hints[warn.id]}</small>`, 1.05);
        this.audio.beep(520, 0.1, 0.12);
      }
    }
    const now = live ? eventAt(this.ggEventPlan, elapsed) : null;
    if (now === this.ggEventNow) return;
    const was = this.ggEventNow;
    this.ggEventNow = now;
    if (now) {
      this.hud.message(`<span style="color:#ffb13b">${GUN_GAME_EVENTS.names[now].toUpperCase()}!</span><small>${GUN_GAME_EVENTS.hints[now]} · ${GUN_GAME_EVENTS.durationSeconds} giây</small>`, 2.5);
      this.audio.siren(1);
      this.announce('Special event!');
    } else if (was) this.hud.message(`<small>Hết sự kiện ${GUN_GAME_EVENTS.names[was]}</small>`, 1.5);
    for (const c of this.chars) this.ggSpeed(c);
  }

  /** Khắc tinh (mục 9): ai hạ người chơi 3 lần liên tiếp thì bị đánh dấu; người chơi hạ được thì có âm thanh + huy hiệu. */
  private ggNemesisTrack(att: Character, vic: Character) {
    const n = this.ggNemesis;
    if (vic.isPlayer) {
      if (n.id === att.id) n.count++;
      else { n.id = att.id; n.count = 1; n.marked = false; }
      if (!n.marked && n.count >= GUN_GAME.nemesisKills) {
        n.marked = true;
        setTimeout(() => this.hud.message(`<span style="color:#ff4d6d">${att.name} là KHẮC TINH của bạn</span><small>Hạ ${n.count} lần liên tiếp · bị đánh dấu khi bạn nhìn thấy</small>`, 2.5), 1200);
      }
    } else if (att.isPlayer && vic.id === n.id && n.marked) {
      this.hud.message(`<span style="color:#ff4d6d">HẠ KHẮC TINH!</span><small>${vic.name}</small>`, 2.2);
      this.ggHud?.badge('Hạ khắc tinh');
      this.audio.stinger('mvp');
      this.ggNemesis = { id: -1, count: 0, marked: false };
    }
  }

  /** Huy hiệu mạng đẹp (mục 9) — chỉ để khoe: xuyên tường, đang nhảy, súng ngắm không bật ống. */
  private ggBadges(att: Character, def: WeaponDef, wallbang: Pierce) {
    if (wallbang) this.ggHud?.badge(wallbang === 'body' ? 'Bắn xiên' : 'Xuyên tường');
    if (!att.onGround) this.ggHud?.badge('Trên không');
    if (def.kind === 'sniper' && att.scope === 0) this.ggHud?.badge('Không ngắm');
  }

  /** Điểm trên màn hình cho sự kiện Lộ diện (mọi địch) và khắc tinh (khi người chơi nhìn thấy). */
  private ggMarkers(view: Character) {
    const out: { x: number; y: number; kind: 'reveal' | 'nemesis'; label?: string; size?: number }[] = [];
    const reveal = this.ggEventNow === 'reveal';
    const nem = this.ggNemesis.marked ? this.ggNemesis.id : -1;
    if (!reveal && nem < 0) return out;
    view.eye(_eye);
    const W = this.renderer.domElement.clientWidth, H = this.renderer.domElement.clientHeight;
    for (const c of this.chars) {
      if (!c.alive || c === view) continue;
      const isNem = c.id === nem;
      if (!reveal && !isNem) continue;
      _v.set(c.pos.x, c.pos.y + (isNem ? c.height() + 0.35 : 1.05), c.pos.z);
      // Khắc tinh: thấy ở mọi nơi trên bản đồ, xa thì chữ nhỏ, gần thì chữ to (người dùng 2026-12-22)
      const dist = _v.distanceTo(_eye);
      _w.copy(_v).project(this.camera);
      if (_w.z > 1 || Math.abs(_w.x) > 1.1 || Math.abs(_w.y) > 1.1) continue;
      out.push({ x: (_w.x + 1) / 2 * W, y: (1 - _w.y) / 2 * H, kind: isNem ? 'nemesis' : 'reveal', label: isNem ? 'Khắc tinh' : undefined,
        size: isNem ? Math.max(9, Math.min(26, 26 - (dist - 5) * 0.3)) : undefined });
    }
    return out;
  }

  /** Người thắng game: thắng sớm (đủ mạng cấp Dao / thắng đấu dao), không thì người dẫn đầu theo cấp lúc hết giờ. */
  private ggWinnerOf(): Character | null {
    return this.ggWinner ?? gunGameStandings(this.chars.map((c) => ({ c, ...c.gg })))[0]?.c ?? null;
  }

  /** Cuối trận Vua súng: chỉ một danh hiệu — Vua súng cho người thắng (người dùng 2026-12-22). */
  private ggTitleHtml(): string {
    const w = this.ggWinnerOf();
    return w ? `<div class="gg-titles"><div class="gg-title"><b>👑 Vua súng · Hạng 1</b> ${w.isPlayer ? 'Bạn' : w.name} · ${w.kills} hạ · ${w.deaths} chết · ${Math.round(w.damageDealt)} sát thương</div></div>` : '';
  }

  /** Bảng cuối trận Vua súng: Vua súng đứng đầu, còn lại theo hạ → chết ít → sát thương → ngẫu nhiên. */
  private ggTable(order: Character[]): string {
    // Hạng 1 (Vua súng) nằm ở ô danh hiệu phía trên; bảng bắt đầu từ hạng 2
    const rows = order.slice(1).map((c, i) => `<tr${c.isPlayer ? ' class="me"' : ''}><td>${i + 2}</td><td>${c.name}</td><td>${c.kills}</td><td>${c.deaths}</td><td>${Math.round(c.damageDealt)}</td></tr>`);
    return `<thead><tr><th>Hạng</th><th>Người chơi</th><th>Hạ</th><th>Chết</th><th>Sát thương</th></tr></thead><tbody>${rows.join('')}</tbody>`;
  }

  /** Tốc độ chạy: cấp Dao +15%, chuỗi 3 mạng +10%; trùng nhau thì lấy mức cao nhất (mục 5). */
  private ggSpeed(c: Character) {
    let m = LEVELS[c.gg.level].id === 'knife' ? GUN_GAME.knifeSpeedMultiplier : 1;
    if (this.time < c.ggStreakUntil) m = Math.max(m, GUN_GAME.streakSpeedMultiplier);
    if (this.ggEventNow === 'speed') m = Math.max(m, GUN_GAME_EVENTS.speedMultiplier);
    c.speedMul = m;
    c.gravityMul = this.ggEventNow === 'low_gravity' ? GUN_GAME_EVENTS.lowGravityMultiplier : 1;
  }

  /** Có người lên cấp Dao: còi, thông báo cả phòng, không lộ vị trí (mục 9). */
  private ggKnifeAlert(c: Character) {
    this.hud.message(`<span style="color:#ff6b5b">${c.isPlayer ? 'Bạn' : c.name} đã tới cấp DAO!</span>`, 2.5);
    this.audio.siren(2);
  }

  /** Mạng quyết định: c chỉ còn thiếu 1 mạng để thắng → cảnh báo cả phòng (mục 9). */
  private ggMatchPoint(c: Character) {
    this.hud.message(c.isPlayer ? '<span style="color:#ffd34d">CÒN 1 MẠNG LÀ THẮNG!</span>'
      : `<span style="color:#ff6b5b">${c.name} chỉ còn 1 mạng để thắng!</span>`, 2.5);
    this.audio.beep(c.isPlayer ? 1180 : 300, 0.3, 0.18);
    this.announce(c.isPlayer ? 'Match point!' : 'Final kill incoming!');
  }

  /** Bám đuổi (mục 9): người chơi bị vượt, hoặc chỉ còn kém người dẫn đầu 1 mạng. */
  private ggChase(att: Character, before: Map<number, number>) {
    const p = this.player, mine = totalOf(p.gg);
    if (att !== p) {
      if ((before.get(att.id) ?? 0) <= mine && totalOf(att.gg) > mine) this.hud.message(`<small>${att.name} đã vượt bạn</small>`, 1.6);
      return;
    }
    const lead = gunGameStandings(this.chars.filter((c) => c !== p).map((c) => ({ c, ...c.gg })))[0];
    if (lead && totalOf(lead) - mine === 1) this.hud.message(`<small>Chỉ còn kém ${lead.c.name} 1 mạng!</small>`, 1.6);
  }

  /**
   * Hết giờ mà dẫn đầu bằng nhau: những người đó đấu dao, cả phòng xem; người cuối cùng còn đứng thắng (mục 8).
   * Trả false nếu không hòa hoặc đã đấu rồi (đấu hết giờ vẫn hòa thì kết thúc theo bảng xếp hạng).
   */
  private ggStartDuel(): boolean {
    if (this.ggDuelDone) return false;
    const tied = tiedLeaders(this.chars.map((c) => ({ c, ...c.gg })));
    if (tied.length < 2) return false;
    this.ggDuelDone = true;
    this.ggDuel = new Set(tied.map((e) => e.c.id));
    this.ggPicker = null;
    const m = this.match;
    m.phase = 'live';
    m.timeLeft = GUN_GAME.duelSeconds;
    for (const c of this.chars) {
      if (this.ggDuel.has(c.id)) this.respawnDeathmatch(c);
      else if (c.alive) { c.alive = false; c.deathTime = this.time; }
    }
    this.resetSpectate();
    this.audio.siren(3);
    this.hud.message(`<span style="color:#ffd34d">HÒA! ĐẤU DAO</span><small>${tied.map((e) => e.c.isPlayer ? 'Bạn' : e.c.name).join(' vs ')}</small>`, 3.5);
    return true;
  }

  /** Vua súng: c đủ mạng ở cấp Dao → thắng ngay. */
  private ggWin(c: Character) {
    const m = this.match;
    if (m.phase === 'over') return;
    m.phase = 'over';
    m.timeLeft = 0;
    this.ggWinner = c;
    this.soloSay(this.soloTalk?.end(this.time, this.soloRanked()));
    this.ggDuel = null;
    this.hud.message(`<span style="color:#ffd34d">${c.isPlayer ? 'Bạn' : c.name} là VUA SÚNG!</span><small>Cú hạ cuối</small>`, 4);
    this.announce(c.isPlayer ? 'You are the king of guns!' : 'We have a winner!');
    // Cú hạ cuối chiếu chậm rồi mới sang màn kết quả (mục 9)
    this.timeScale = GUN_GAME.finalSlowMoScale;
    setTimeout(() => {
      this.timeScale = 1;
      if (this.running && this.gunGame) this.onMatchEvents(['matchOver']);
    }, GUN_GAME.finalSlowMoSeconds * 1000);
  }

  /**
   * Đang mở bảng chọn súng mà còn sống (đầu trận, lên cấp, 2 phút cuối hồi sinh ngay): bất tử tới khi đóng bảng.
   * Dùng chung vòng bảo vệ hồi sinh nên có viền vàng trên màn hình. Đóng bảng thì hết bất tử ngay.
   */
  private ggPickerShield(t: number) {
    const p = this.player;
    if (this.ggPicker && p.alive) {
      p.spawnProtectedUntil = Math.max(p.spawnProtectedUntil, this.ggPicker.until);
      this.ggPickShield = true;
    } else if (this.ggPickShield) {
      this.ggPickShield = false;
      // Đóng bảng: hết bất tử của bảng, nhưng vẫn giữ giây bảo vệ đầu tiên sau hồi sinh (người dùng 2026-12-22)
      if (p.alive) p.spawnProtectedUntil = Math.min(p.spawnProtectedUntil, Math.max(t, this.ggSpawnGuardUntil));
    }
  }

  /** Bắn / chém / ném trong lúc chọn súng: đóng bảng (giữ khẩu đang cầm) và mất bất tử, không lợi dụng được. */
  private ggAttackClosesPicker(c: Character) {
    if (c.isPlayer && this.ggPicker && c.alive) { this.ggPicker = null; this.ggPickerShield(this.time); }
    this.ggNetPicker.delete(c.id);   // người chơi online: bắn là bỏ bảng (máy họ cũng tự đóng bảng khi bấm bắn)
  }

  /** Máy chủ phòng: người chơi online chọn khẩu thứ i của cấp hiện tại (eq: đang sống vừa lên cấp → đổi súng ngay). */
  private ggNetPick(c: Character, i: number, eq: boolean) {
    if (!this.groupGuns || this.ggDuel) return;
    const list = LEVELS[c.gg.level]?.weapons;
    if (!list || !Number.isInteger(i) || i < 0 || i >= list.length) return;
    c.ggPick[c.gg.level] = list[i];
    // Còn sống thì chỉ đổi được trong 5 giây đầu trận (máy khách sửa lệnh cũng không đổi súng / nạp đầy đạn giữa trận được)
    if (eq && c.alive && this.ggSwapNow) this.ggSwap(c);
    this.ggNetPickerClose(c);
  }

  /**
   * Máy khách Vua súng: sau mỗi gói trạng thái của chính mình. Lên cấp lúc còn sống → mở bảng (đổi súng ngay khi chọn);
   * vừa chết ở cấp có nhiều khẩu → mở bảng chọn khẩu cho lần hồi sinh (như máy chủ phòng làm cho người chơi của nó).
   */
  clientGgWatch(prevLevel: number, wasAlive: boolean) {
    const p = this.player;
    if (!this.groupGuns) return;
    // Lên cấp: cùng tiếng báo như ggEquip phát cho người chơi trên máy chủ phòng (mỗi nhóm một cao độ)
    if (p.gg.level > prevLevel) { const f = 330 + p.gg.level * 70; this.audio.beep(f, 0.09, 0.12); setTimeout(() => this.audio.beep(f * 1.5, 0.12, 0.12), 90); }
    void wasAlive;
    // Bảng đang mở cho cấp cũ: đóng (bấm B lại để chọn khẩu của nhóm mới)
    if (this.ggPicker && this.ggPicker.level !== p.gg.level) this.ggPicker = null;
  }

  /** Máy chủ phòng → máy khách: trạng thái chung của trận Vua súng (sự kiện đang chạy, 2 phút cuối, đấu dao, người thắng). */
  netGg() {
    return this.gunGame ? { ev: this.ggEventNow, fr: this.ggFrenzy ? 1 : 0, du: this.ggDuel ? [...this.ggDuel] : 0, w: this.ggWinner?.id ?? 0 } : 0;
  }

  applyNetGg(o: ReturnType<Game['netGg']>) {
    if (!o) return;
    this.ggEventNow = o.ev;
    this.ggFrenzy = !!o.fr;
    this.ggDuel = Array.isArray(o.du) ? new Set(o.du) : null;
    this.ggWinner = o.w ? this.chars.find((c) => c.id === o.w) ?? null : null;
  }

  /** Vua súng: B mở / đóng bảng chọn súng của cấp hiện tại (lúc sống hay đang chờ hồi sinh). Không bấm thì dùng khẩu game đưa. */
  private ggTogglePicker() {
    const p = this.player;
    if (this.ggPicker) { this.ggPicker = null; return; }
    // Chọn súng trong 5 giây đầu trận (đổi ngay, người dùng 2026-12-25) hoặc khi đang chết (cho lần hồi sinh, 2026-12-23)
    if (p.alive && this.ggSwapNow && hasPicker(p.gg.level)) { this.ggPicker = { until: this.time + this.match.timeLeft, level: p.gg.level, levelUp: false }; return; }
    if (p.alive) { this.hud.message('<small>Chỉ chọn súng được khi đang chờ hồi sinh</small>', 1.2); return; }
    if (this.ggDuel || !hasPicker(p.gg.level)) { this.hud.message('<small>Cấp này không có súng để chọn</small>', 1.2); return; }
    this.ggPicker = { until: p.deathTime + GUN_GAME.pickMaxSeconds, level: p.gg.level, levelUp: false };
  }

  /** 5 giây đầu trận Vua súng / Đấu đội: đứng yên, còn sống vẫn đổi được súng. */
  private get ggSwapNow() { return this.groupGuns && this.match.phase === 'freeze'; }
  /** Đổi sang khẩu vừa chọn, giữ lựu đang mang (Đấu đội). */
  private ggSwap(c: Character) {
    const nades = c.grenades;
    this.ggEquip(c);
    if (this.teamDm) { c.grenades = nades; c.refreshGrenadeSlot(); }
  }

  /** Bảng chọn súng của nhóm đang mở trên máy này: chuột, phím số, ô tìm đều thuộc về bảng. Trả true khi bảng giữ phím và chuột. */
  private ggPanelInput(inp: InputSource): boolean {
    const hud = this.ggHud;
    if (!this.groupGuns || !this.ggPicker || !hud) return false;
    const open = () => !!this.ggPicker;
    this.panelKeys(inp, { get panel() { return open(); }, back: () => hud.shop.back() });
    return true;
  }
  /** Người chơi trên máy này lấy một khẩu trong bảng: còn sống (5 giây đầu trận) thì đổi ngay, đang chờ hồi sinh thì để lần sống lại. */
  private ggTake(id: WeaponId) {
    const pk = this.ggPicker, p = this.player, i = pk ? LEVELS[pk.level].weapons.indexOf(id) : -1;
    if (!pk || i < 0) return;
    const now = p.alive && p.gg.level === pk.level;
    p.ggPick[pk.level] = id;
    if (this.netCmd) this.netCmd({ k: 'ggpick', i, eq: now ? 1 : 0 });
    else if (now && p.slots[WEAPONS[id].slot as Slot]?.def.id !== id) this.ggSwap(p);
    this.ggPicker = null;
  }
  private setupGroupHud() {
    this.ggHud ??= new GunGameHud(document.getElementById('hud') ?? document.body);
    this.ggHud.shop.onTake = (id) => this.ggTake(id);
    this.ggHud.show(this.gunGame, this.teamDm);
  }

  /**
   * Đấu đội mỗi nhịp (máy chủ phòng): tới giờ thì cả phòng đổi sang nhóm súng kế. Ai đang sống đổi súng ngay như lúc lên cấp
   * ở Vua súng, giữ số lựu còn lại; ai đang chờ hồi sinh thì nhận nhóm mới khi sống lại.
   */
  private tdmTick(t: number) {
    const pk = this.ggPicker;
    if (this.match.phase === 'live') {
      const level = tdmLevelAt(this.match.roundElapsed);
      for (const c of this.chars) {
        if (c.gg.level === level) continue;
        c.gg.level = level;
        if (!c.alive) continue;
        const nades = c.grenades;
        this.ggEquip(c);
        c.grenades = nades;
        c.refreshGrenadeSlot();
      }
      this.tdmTalk(t, level);
    }
    if (pk && (t >= pk.until || (this.player.alive && !this.ggSwapNow) || pk.level !== this.player.gg.level)) this.ggPicker = null;
  }

  private tdmTalkLevel = -1;
  /** Đấu đội: bot nhắc nhóm súng mới qua bộ đàm, gõ chat theo diễn biến điểm (máy chủ phòng). */
  private tdmTalk(t: number, level: number) {
    const m = this.match;
    const teams: Team[] = ['blue', 'orange'];
    if (level !== this.tdmTalkLevel) {
      this.tdmTalkLevel = level;
      const call = TDM_GROUP_CALL[LEVELS[level].id];
      if (call) for (const team of teams) {
        const who = this.chars.find((c) => c.team === team && c.alive && !c.human);
        if (who) { this.tdmRadioAt[team] = t; this.teamRadio(who, call[0], null, true, call[1], false); }
      }
    }
    const once = (e: TdmChatEvent, run: () => void) => { if (!this.tdmSaid.has(e)) { this.tdmSaid.add(e); run(); } };
    const all = (e: TdmChatEvent) => { for (const team of teams) this.tdmType(this.botIn(team), e, 'all', true); };
    once('start', () => all('start'));
    const { blue, orange } = m.score;
    const leader: Team | null = blue === orange ? null : blue > orange ? 'blue' : 'orange';
    if (m.timeLeft <= TDM.lastCallSeconds) once('lastDraw', () => {
      for (const team of teams) this.tdmType(this.botIn(team), !leader ? 'lastDraw' : leader === team ? 'lastLead' : 'lastBehind', 'team', true);
    });
    if (m.timeLeft <= TDM.ggSeconds) once('end', () => all('end'));
    // Đổi đội dẫn điểm (không tính lần mở điểm đầu trận)
    if (leader && leader !== this.tdmLeader) {
      if (this.tdmLeader && t >= this.tdmChatNext) for (const team of teams) this.tdmType(this.botIn(team), leader === team ? 'lead' : 'behind', 'team', true);
      this.tdmLeader = leader;
    }
  }

  /** Một bot ngẫu nhiên của đội; người đang chờ hồi sinh rảnh tay nên được ưu tiên gõ chat. */
  private botIn(team: Team): Character | undefined {
    const bots = this.chars.filter((c) => c.team === team && !c.human);
    const dead = bots.filter((c) => !c.alive);
    const pool = dead.length ? dead : bots;
    return pool[Math.floor(Math.random() * pool.length)];
  }

  /** Bot gõ một câu chat Đấu đội sau 0,6–1,8 giây; cả phòng cách nhau TDM.chatGapSeconds trừ câu `must`. */
  private tdmType(c: Character | undefined, e: TdmChatEvent, scope: ChatScope, must = false) {
    if (!c || c.human || (!must && this.time < this.tdmChatNext)) return;
    const [a, b] = TDM.chatGapSeconds;
    this.tdmChatNext = this.time + a + Math.random() * (b - a);
    const match = this.match;
    setTimeout(() => { if (this.running && this.match === match) this.showChat(c, tdmChat(e), scope); }, 600 + Math.random() * 1200);
  }

  /** Đấu đội: đội này được nói bộ đàm lúc này không (cách nhau TDM.radioGapSeconds); được thì giữ lượt luôn. */
  private tdmRadioFree(team: Team): boolean {
    if (this.time - this.tdmRadioAt[team] < TDM.radioGapSeconds) return false;
    this.tdmRadioAt[team] = this.time;
    return true;
  }

  /** Vua súng mỗi nhịp: hết giờ chọn súng, hồi lựu, bot ném lựu, thời điểm 2 phút cuối. */
  private ggTick(t: number) {
    // Phút cuối điên cuồng (mục 6): báo một lần, nhạc dồn dập, hồi sinh gần như ngay
    if (!this.ggFrenzy && !this.ggDuel && this.match.phase === 'live' && this.match.timeLeft <= GUN_GAME.frenzyLastSeconds) {
      this.ggFrenzy = true;
      this.hud.message(`<span style="color:#ff6b5b">PHÚT CUỐI ĐIÊN CUỒNG!</span><small>Còn ${Math.round(GUN_GAME.frenzyLastSeconds / 60)} phút · hồi sinh ngay</small>`, 3);
      this.audio.siren(2);
      this.audio.startBuyMusic(0.26);
    }
    for (const c of this.chars) if (c.alive && c.ggStreakUntil > 0 && t >= c.ggStreakUntil) { c.ggStreakUntil = -1e9; this.ggSpeed(c); }
    this.ggEvents();
    const pk = this.ggPicker;
    // Hết giờ mà không chọn: đóng bảng, giữ khẩu đang có
    if (pk && (t >= pk.until || (this.player.alive && !this.ggSwapNow))) this.ggPicker = null;
    const nadeLv = LEVELS.findIndex((l) => l.id === 'grenade');
    for (const c of this.chars) {
      if (!c.alive || c.gg.level !== nadeLv) continue;
      if (!c.grenades.length && t - c.ggNadeAt >= GUN_GAME.grenadeRefillSeconds) {
        c.grenades = ['luuNo'];
        c.refreshGrenadeSlot('luuNo');
        // Cấp Lựu đạn luôn cầm lựu: hồi xong là tự rút lại, cả người chơi lẫn bot
        this.switchWeapon(c, 'grenade');
      }
    }
  }

  /**
   * BotWorld.modeControl — Vua súng điều khiển bot khi não bot không hợp (não bot viết cho súng):
   * - cầm dao (cấp Dao, đấu dao): thấy địch thì lao thẳng vào, trong tầm thì chém;
   * - cấp Lựu đạn: đứng lại, quay về địch và ném; địch sát dưới 6 m hoặc đang chờ hồi lựu thì lùi giữ khoảng cách.
   * Không thấy địch nào thì trả false để não bot tự đi tìm.
   */
  modeControl(c: Character, dt: number): boolean {
    if (!this.gunGame || c.human || this.match.phase !== 'live') return false;
    const lv = LEVELS[c.gg.level].id;
    const nade = lv === 'grenade' && !this.ggDuel;
    if (lv !== 'knife' && !nade && !this.ggDuel) return false;
    c.eye(_eye);
    let best: Character | null = null, bestD = Infinity;
    for (const e of this.chars) {
      if (!e.alive || e === c || (this.ggDuel && !this.ggDuel.has(e.id))) continue;
      const d = Math.hypot(e.pos.x - c.pos.x, e.pos.z - c.pos.z);
      if (d >= bestD || d > 40) continue;
      _w.set(e.pos.x, e.pos.y + 1.2, e.pos.z);
      if (!lineOfSight(this.boxes, _eye, _w)) continue;
      best = e; bestD = d;
    }
    if (!best) return false;
    const knife = this.ggDuel || lv === 'knife';
    if (!knife) {
      // Cấp Lựu đạn: dao không được tính mạng, nên lúc chờ hồi lựu chỉ giữ khoảng cách
      if (c.grenades.length && c.current !== 'grenade') this.switchWeapon(c, 'grenade');
      const dx = best.pos.x - c.pos.x, dz = best.pos.z - c.pos.z, d = bestD || 1;
      if (bestD >= 6) {
        c.move(0, 0, false, dt, this.boxes);
        if (c.grenades.length) this.ggBotThrow(c, this.time);
        else c.yaw = yawTo(dx, dz);
      } else {
        // Quá gần để ném mà không tự dính nổ: lùi ra, mặt vẫn nhìn địch
        c.yaw = yawTo(dx, dz);
        c.move(-dx / d, -dz / d, false, dt, this.boxes);
      }
      return true;
    }
    if (c.current !== 'knife') this.switchWeapon(c, 'knife');
    const dx = best.pos.x - c.pos.x, dz = best.pos.z - c.pos.z, d = bestD || 1;
    c.yaw = yawTo(dx, dz);
    c.pitch = 0;
    // Lách vật cản thấp bằng cách nhảy khi phía trước bị chặn
    const blocked = !this.nav.isFree(c.pos.x + dx / d * 0.8, c.pos.z + dz / d * 0.8, c.pos.y);
    c.move(d > 1.1 ? dx / d : 0, d > 1.1 ? dz / d : 0, blocked && c.onGround, dt, this.boxes);
    if (d <= c.weapon.def.range + 0.2) this.tryFire(c, true);
    return true;
  }

  /**
   * Bot ở cấp Lựu đạn: thấy địch trong 6–30 m thì quay về phía địch và ném (não bot chỉ biết ném theo bài, không ném khi đấu).
   * Mỗi bot tối đa 1 quả / 1,2 giây.
   */
  private ggBotThrow(c: Character, t: number) {
    if (!c.grenades.length || t - (this.ggBotNadeAt.get(c.id) ?? -1e9) < 1.2) return;
    if (c.current !== 'grenade') { this.switchWeapon(c, 'grenade'); return; }
    if (t < c.drawEnd) return;
    c.eye(_eye);
    let best: Character | null = null, bestD = Infinity;
    for (const e of this.chars) {
      if (!e.alive || e === c) continue;
      _w.set(e.pos.x, e.pos.y + 1, e.pos.z);
      const d = _w.distanceTo(_eye);
      if (d < 6 || d > 30 || d >= bestD || !lineOfSight(this.boxes, _eye, _w)) continue;
      best = e; bestD = d;
    }
    if (!best) return;
    this.ggBotNadeAt.set(c.id, t);
    // Ngắm trước một chút theo hướng địch đang chạy, rồi giải đường ném thật (nảy tường, rơi) như bot ném theo bài
    const lead = 0.6;
    _w.set(best.pos.x + best.vel.x * lead, best.pos.y, best.pos.z + best.vel.z * lead);
    const sol = solveThrow(this.boxes, _eye, _w, 'luuNo', 2.5);
    if (sol) {
      c.yaw = sol.yaw;
      c.pitch = sol.pitch - THROW.pitchBias;
      this.throwFor(c, sol.strength);
      return;
    }
    // Không giải được (bị che giữa đường): ném thẳng tay theo ước lượng
    c.yaw = yawTo(best.pos.x - c.pos.x, best.pos.z - c.pos.z);
    c.pitch = Math.min(35, 4 + bestD * 0.9) * DEG;
    this.throwFor(c, Math.min(1, 0.35 + bestD / 30));
  }

  private resetPracticeCharacter(c: Character) {
    const spawn = this.practiceSpawns.get(c.id);
    if (!spawn) return;
    c.prepareRound(c.side, c === this.player);
    c.pos.copy(spawn.pos);
    c.prevPos.copy(spawn.pos);
    c.yaw = spawn.yaw;
    c.pitch = 0;
    c.onGround = !c.human;
    if (c === this.player) this.hud.damageReport(null, this.chars);
  }

  /**
   * Mặt nước: vòng gợn quanh người đang lội, rồi vẽ ảnh phản chiếu (Cao / Cực cao, chỉ khi mặt nước trong tầm nhìn).
   * Nhân vật đang nhìn góc thứ nhất bình thường ẩn; trong ảnh phản chiếu thì hiện → đứng bờ / lội nước thấy bóng mình.
   */
  private renderWater(_alpha: number, _dt: number) {
    if (!this.water.present) return;
    const cam = this.camera.position, waders: Wader[] = [];
    for (const c of this.chars) {
      if (!c.alive || !inWater(c.pos.x, c.pos.y, c.pos.z)) continue;
      waders.push({ x: c.pos.x, z: c.pos.z, speed: c.hSpeed(), seed: c.id });
    }
    waders.sort((a, b) => Math.hypot(a.x - cam.x, a.z - cam.z) - Math.hypot(b.x - cam.x, b.z - cam.z));
    this.water.setWaders(waders);
    const self = this.selfModel;
    this.water.enabled = (this.settings.quality === 'high' || this.settings.quality === 'ultra') && this.postfx.perf < 2;
    this.water.render(this.renderer, this.scene, this.camera,
      self ? () => { setModelLayer(self.m.root, 0); } : undefined,
      self ? () => { setModelLayer(self.m.root, SELF_LAYER); } : undefined);
  }

  /**
   * Tiếng bước chân / tiếp đất của c trên máy này (máy nào cũng tự tính từ chuyển động, không cần gửi qua mạng).
   * Trả về có bước chân không và độ mạnh tiếp đất (0 = không) để máy chủ báo cho AI nghe.
   */
  feet(c: Character, dt: number): { step: boolean; land: number } {
    let step = false, land = 0;
    // Bước xuống nước (đi / chạy từ bờ xuống hồ): tiếng "tõm" một lần; nhảy xuống thì đã có tiếng tiếp đất dưới nước
    const wetNow = c.alive && inWater(c.pos.x, c.pos.y, c.pos.z);
    if (wetNow && !this.wetPrev.get(c.id) && c.landImpact <= 0) {
      const loud = WADE.enterLoud * Math.min(1, 0.4 + c.hSpeed() / 5);
      if (c.isPlayer) this.audio.splash(null, loud);
      else if (c.pos.distanceTo(this.camera.position) < 30) this.audio.splash(c.pos, loud * (c.team === this.player.team ? 0.7 : 1.2));
    }
    this.wetPrev.set(c.id, wetNow);
    if (footstepRadius({ onGround: c.onGround, speed: c.hSpeed(), walking: c.walking, crouch: c.crouchAmt }) > 0) {
      c.footTimer += dt;
      // Lội trong hồ: bước nặng, thưa hơn; tiếng nước thay cho tiếng giày
      const wet = inWater(c.pos.x, c.pos.y, c.pos.z);
      if (c.footTimer > (wet ? WADE.stepInterval : 0.36)) {
        c.footTimer = 0;
        step = true;
        if (c.isPlayer) (wet ? this.audio.wade(null, 0.5) : this.audio.footstep(null, 0.35));
        else if (c.pos.distanceTo(this.camera.position) < 40) {
          const loud = (c.team === this.player.team ? 0.6 : 1.4) * this.decoyMask(c.pos);
          if (wet) this.audio.wade(c.pos, loud); else this.audio.footstep(c.pos, loud);
        }
      }
    } else c.footTimer = 0.25;
    // Tiếp đất sau khi nhảy / rơi: có tiếng (cả khi đang đi bộ)
    if (c.landImpact > 0) {
      land = clamp((c.landImpact - 3) / 7, 0.25, 1);
      c.landImpact = 0;
      const wet = inWater(c.pos.x, c.pos.y, c.pos.z);
      if (c.isPlayer) (wet ? this.audio.splash(null, Math.max(0.5, land)) : this.audio.land(null, land * 0.6));
      else if (c.pos.distanceTo(this.camera.position) < 30) (wet ? this.audio.splash(c.pos, Math.max(0.5, land)) : this.audio.land(c.pos, land));
    }
    return { step, land };
  }

  // ───── Tua lại vị trí khi tính trúng đạn cho người chơi online ─────

  /** Vị trí từng nhân vật trong ~0,5 giây qua (máy chủ phòng). */
  history: { time: number; pos: Map<number, [number, number, number, number, number]> }[] = [];
  private recordHistory() {
    const pos = new Map<number, [number, number, number, number, number]>();
    for (const c of this.chars) if (c.alive) pos.set(c.id, [c.pos.x, c.pos.y, c.pos.z, c.crouchAmt, c.kneel]);
    this.history.push({ time: this.time, pos });
    if (this.history.length > 40) this.history.shift();
  }

  /**
   * Người chơi online bắn theo hình ảnh đã trễ một chút (đường truyền + nội suy): tạm đưa các nhân vật khác về đúng chỗ
   * người đó đang thấy rồi mới tính trúng đạn (tối đa lùi 0,4 giây), xong trả về chỗ cũ.
   */
  withRewind(h: Human, fn: () => void) {
    const vt = h.local || !(h.input instanceof NetInput) ? 0 : h.input.viewTime;
    const back = this.time - vt;
    if (!vt || back <= 0.01 || !this.history.length) { fn(); return; }
    const target = this.time - Math.min(0.4, back);
    let snap = this.history[0];
    for (const hs of this.history) if (Math.abs(hs.time - target) < Math.abs(snap.time - target)) snap = hs;
    const saved: [Character, number, number, number, number, number][] = [];
    for (const c of this.chars) {
      const p = snap.pos.get(c.id);
      if (!p || c === h.c || !c.alive) continue;
      saved.push([c, c.pos.x, c.pos.y, c.pos.z, c.crouchAmt, c.kneel]);
      c.pos.set(p[0], p[1], p[2]);
      c.crouchAmt = p[3]; c.kneel = p[4];
    }
    try { fn(); } finally {
      for (const [c, x, y, z, cr, kn] of saved) { c.pos.set(x, y, z); c.crouchAmt = cr; c.kneel = kn; }
    }
  }

  /** Điều khiển nhân vật của một người thật (người trên máy này hoặc người chơi online) trong một nhịp. */
  private humanControl(h: Human, dt: number) {
    const p = h.c;
    const local = h.local;
    if (h.input instanceof NetInput) {
      h.input.step();
      if (p.alive) { p.yaw = h.input.yaw; p.pitch = clamp(h.input.pitch, -89 * DEG, 89 * DEG); }
    }
    // Chơi online, đang mở menu tạm dừng: đứng yên
    let inp: InputSource = local && this.paused ? IDLE_INPUT : h.input;
    const t = this.time;
    if (this.vuc) {
      const busy = local && !this.paused && this.vucPanelInput(inp);
      if (!p.alive) { if (local && !busy) this.spectateInput(inp); return; }
      this.moveHuman(p, inp, true, dt);
      if (busy) { this.vuc.use(p, false, dt); return; }
      if (local && !this.paused && this.input.wasMiddleClicked()) this.playerPing(p);
      if (this.vuc.control(p, inp, dt)) return;
      inp = maskInput(inp);
    }
    // Đại Dịch: bảng shop / chọn chủng / chọn Hero của người trên máy này
    const infBusy = !!this.inf && local && !this.paused && this.infectionPanelInput(inp);
    if (!p.alive) {
      if (this.inf) { if (local && !infBusy) this.spectateInput(inp); return; }
      if (local) {
        if (this.buyMenu.open) this.buyMenu.show(false);
        // Vua súng: đang chờ hồi sinh vẫn bấm B chọn súng cho lần hồi sinh (mục 3)
        if (this.groupGuns && inp.wasPressed('KeyB')) this.ggTogglePicker();
        if (this.ggPanelInput(inp)) return;
        // Chết rồi vẫn giữ M ping bản đồ để chỉ huy đồng đội (click không đổi người xem)
        if (this.mapOpen) this.mapPingInput(inp, (x, z, kind) => this.playerMapPing(p, x, z, kind));
        else this.spectateInput(inp);
      }
      return;
    }
    // Menu mua đồ (người chơi online mở menu trên máy họ, mua bằng lệnh gửi lên)
    if (local && !this.inf && !this.vuc) {
      if (this.groupGuns && inp.wasPressed('KeyB')) this.ggTogglePicker();
      else if (inp.wasPressed('KeyB')) {
        if (this.buyMenu.open) this.buyMenu.show(false);
        else if (this.canPlayerBuy()) this.buyMenu.show(true);
        else this.hud.message(`<small>${this.shopClosedText()}</small>`, 1.5);
      }
      if (this.buyMenu.open && !this.canPlayerBuy()) this.buyMenu.show(false);
    }
    const menu = local && this.buyMenu.open;

    const canMove = this.match.phase !== 'freeze';
    if (!this.vuc) this.moveHuman(p, inp, canMove, dt);
    if (infBusy) { this.inf?.lowerBomb(p); return; }
    if (this.inf?.control(h, inp)) return;

    if (menu) {
      this.shopKeys(inp);
      return;
    }
    if (local && this.ggPanelInput(inp)) return;

    if (local && this.aim && inp.wasPressed('KeyT')) { this.aim.restart(); return; }
    // Vũ khí
    if (inp.wasPressed('Digit1') && !this.vuc?.swapGun(p)) this.switchWeapon(p, 'primary');   // Vượt ải: đang cầm súng chính thì đổi với súng tạo tác
    if (inp.wasPressed('Digit2')) this.switchWeapon(p, 'secondary');
    if (inp.wasPressed('Digit3')) this.switchWeapon(p, 'knife');
    if (inp.wasPressed('Digit4')) { if (p.current === 'grenade') p.cycleGrenade(t); else this.switchWeapon(p, 'grenade'); }
    if (inp.wasPressed('Digit5')) this.switchWeapon(p, 'bomb');
    if (inp.wasPressed('KeyQ')) this.switchWeapon(p, p.slots[p.lastSlot] ? p.lastSlot : p.bestSlot());
    if (inp.wasPressed('KeyR')) this.startReload(p);
    if (inp.wasPressed('KeyG')) this.dropCurrent(p);
    if (local) {
      if (inp.wasPressed('KeyF') && !p.isReloading(t)) this.viewmodel.inspect();
      if (inp.wasPressed('F1')) this.quickBuy(p, 'full');
      if (inp.wasPressed('F2')) this.quickBuy(p, 'light');
      if (inp.wasPressed('KeyZ') || inp.wasPressed('KeyX')) this.playerPing(p);
      // Giữ M: vòng ping / click lên bản đồ lớn để ping (không bắn)
      if (this.mapOpen) { this.mapPingInput(inp, (x, z, kind) => this.playerMapPing(p, x, z, kind)); return; }
    }

    // E: gỡ bom > đặt bom (không còn nhặt súng bằng E: vứt súng bằng G thì tự cầm khẩu dưới chân — người dùng 2026-12-21)
    if (inp.isDown('KeyE') && !p.action) {
      if (p.side === 'defend' && this.canDefuse(p)) this.startAction(p, 'defuse');
      else if (p.hasBomb && !h.bombThrowAt && this.canPlant(p)) this.startAction(p, 'plant');
    }

    const def = p.weapon.def;
    const w = p.weapon;
    // Chuột phải: ống ngắm / chế độ bắn / ống giảm thanh
    // Dao: chuột phải = đâm mạnh (chậm, sát thương lớn)
    if (def.kind === 'knife' && inp.wasRightClicked() && p.canFire(t) && this.match.phase !== 'freeze') this.startStab(h);
    if (inp.wasRightClicked()) {
      if (def.scope && t >= p.drawEnd && !p.reloadEnd) {
        p.scope = (p.scope + 1) % (def.scope.fov.length + 1);
        p.rescopeLevel = 0;
        this.ui(p, 'scopeClick');
      } else if (def.burst && !p.burstLeft && t >= p.drawEnd && !p.reloadEnd) {
        w.burstMode = !w.burstMode;
        this.ui(p, 'msg', `<small>${w.burstMode ? 'Chế độ bắn loạt 3 viên' : def.automatic ? 'Chế độ tự động' : 'Chế độ bắn từng viên'}</small>`, 1.2);
      } else p.startMuffle(t);   // tháo / lắp ống giảm thanh: xong mới đổi (stepMuffle)
    }

    if (def.kind === 'grenade') {
      // Rút chốt khi bấm, ném khi thả: trái = ném xa, phải = ném gần, cả hai = vừa
      // Phải rút chốt xong (PIN_TIME) mới ném: thả sớm thì lựu bay ngay khi rút xong
      if (!p.pinPulled && (inp.mouseLeft || inp.mouseRight) && p.canFire(t) && !(this.deathmatch && this.match.phase === 'freeze') && (!this.vuc || this.vuc.fighting)) {   // Vực Đá: chưa có quái thì giữ lựu lại
        p.pinPulled = true;
        h.pinAt = t;
        h.pinSingleAt = undefined;
        p.throwStrength = inp.mouseLeft ? 1 : 0.35;
        this.ui(p, 'pin');
      }
      if (p.pinPulled) {
        if (inp.mouseLeft && inp.mouseRight) {
          p.throwStrength = 0.6;
          h.pinSingleAt = undefined;
        } else if (inp.mouseLeft || inp.mouseRight) {
          h.pinSingleAt ??= t;
          if (p.throwStrength !== 0.6 || t - h.pinSingleAt >= 0.12) p.throwStrength = inp.mouseLeft ? 1 : 0.35;
        } else if (t - h.pinAt >= PIN_TIME) this.throwGrenade(p);
      }
    } else if (def.kind === 'bomb') {
      if (inp.mouseLeft && !p.action && !h.bombThrowAt && this.canPlant(p)) this.startAction(p, 'plant');
    } else if (def.id === 'r8') {
      // Bấm chuột trái là đạn ra ngay ở đúng chỗ tâm đang chỉ (người dùng 2026-12-25); giữ chuột phải = quạt cò
      if (this.match.phase !== 'freeze' && p.canFire(t)) {
        if (inp.mouseRight) this.withRewind(h, () => this.fireBullet(p, true));
        else if (inp.wasClicked()) this.withRewind(h, () => this.fireBullet(p));
      }
    } else if (def.automatic && !w.burstMode ? inp.mouseLeft : inp.wasClicked()) {
      if (p.weapon.mag === 0 && def.kind !== 'knife') {
        if (inp.wasClicked()) { this.ui(p, 'beep', 1400, 0.03, 0.08); this.startReload(p); }
      } else this.withRewind(h, () => this.tryFire(p, true));
    }
    if (!inp.mouseLeft) p.semiReady = true;
    // Hết đạn trong băng: tự nạp ngay khi phát cuối xong (không cần bấm R hay bấm bắn lần nữa)
    const held = p.weapon;
    if (held.mag === 0 && held.reserve > 0 && p.burstLeft <= 0 && t >= p.nextFire && t >= p.drawEnd && p.reloadEnd === 0) this.startReload(p);
  }

  /** Phím của bảng Đại Dịch trên máy này (không đụng luật: chỉ gửi yêu cầu). Trả true khi bảng đang mở, chuột / phím số thuộc về bảng. */
  private infectionPanelInput(inp: InputSource): boolean {
    const m = this.inf, hud = this.infHud, p = this.player;
    if (!m || !hud) return false;
    if (inp.wasPressed('KeyB')) hud.toggle(m, p);
    // E mở bảng Hero khi đang được mời (người dùng 2026-12-26), kể cả lúc đang dính ký sinh (người dùng 2026-12-28)
    const f = m.slot(p).offer && inp.wasPressed('KeyE');
    if (f) { if (hud.panel === 'hero') hud.close(); else hud.open('hero', m, p); }
    hud.sync(m, p);
    if (!hud.panel) return f;
    this.panelKeys(inp, hud);
    return true;
  }

  /** Di chuyển theo phím WASD / nhảy / ngồi / đi chậm (máy chủ phòng và máy khách dự đoán dùng chung). */
  moveHuman(p: Character, inp: InputSource, canMove: boolean, dt: number) {
    let f = 0, s = 0;
    const vuc = this.vuc, crawl = !!vuc && vuc.slot(p).state !== 'up';
    if (vuc?.scene || vuc?.frozen) canMove = false;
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
    p.wantCrouch = inp.isDown('ControlLeft') || inp.isDown('ControlRight') || inp.isDown('KeyC') || crawl;
    p.move(wx, wz, canMove && !crawl && inp.isDown('Space'), dt, this.boxes);
  }

  /** Đẩy các nhân vật tách nhau (không đứng chồng lên nhau). */
  private separate() {
    // Vực Đá: người đang thao tác hoặc gục đứng yên; không xô đẩy
    const v = this.vuc, list = this.chars.filter((c) => c.alive && (!v || (v.standing(c) && !v.slot(c).use)));
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
      const d = Math.hypot(dx, dz);
      if (d < 0.8 && Math.abs(a.pos.y - b.pos.y) < 1.5) {
        const nx = d > 1e-3 ? dx / d : 1, nz = d > 1e-3 ? dz / d : 0;
        const push = (0.8 - d) * 8;
        if (!a.action && (!this.match.practice || a.human)) { a.vel.x -= nx * push; a.vel.z -= nz * push; }
        if (!b.action && (!this.match.practice || b.human)) { b.vel.x += nx * push; b.vel.z += nz * push; }
      }
    }
  }

  // ───────────────────────── Mua đồ ─────────────────────────

  private buyerOf(c: Character): Buyer {
    return {
      money: c.money, side: c.side, fun: this.match.deathmatch || !!this.aim, armor: c.armor, helmet: c.helmet, kit: c.kit, grenades: c.grenades,
      primaryId: c.slots.primary?.def.id ?? null, secondaryId: c.slots.secondary?.def.id ?? null,
    };
  }

  inBuyZone(c: Character) { return inRect(this.map.buyZones[c.side], c.pos.x, c.pos.z); }
  canPlayerBuy() { return this.canBuyNow(this.player); }
  /** c đang mua được đồ không (còn sống, trong thời gian mua, đứng ở khu xuất phát). */
  canBuyNow(c: Character) {
    return !this.groupGuns && !this.inf && !this.vuc && this.running && c.alive && (this.match.practice || (this.match.canBuy && (this.match.deathmatch || this.inBuyZone(c))));
  }

  /** Món c mua trong vòng này (còn bán lại được), kèm ô súng nếu là súng. */
  private purchaseOf(c: Character, id: BuyId): { p: Purchase; slot?: 'primary' | 'secondary' } | null {
    const round = this.match.round;
    if (isWeaponBuy(id) && WEAPONS[id].kind === 'grenade' && !c.grenades.includes(id as GrenadeId)) return null;
    if (isWeaponBuy(id) && WEAPONS[id].kind !== 'grenade') {
      const slot = WEAPONS[id].slot as 'primary' | 'secondary';
      const w = c.slots[slot];
      return w?.def.id === id && w.bought?.round === round ? { p: w.bought, slot } : null;
    }
    const g = [...c.gearBuys].reverse().find((x) => x.id === id && x.round === round);
    return g ? { p: g } : null;
  }
  /**
   * Click trái vào món này là bán lại (hoàn tác) chứ không mua. Lựu: chỉ khi không mua thêm loại đó được nữa,
   * để vẫn mua được quả thứ hai; chuột phải thì luôn hoàn tác (`undoable`).
   */
  sellable(c: Character, id: BuyId) {
    if (!this.purchaseOf(c, id)) return false;
    return !(isWeaponBuy(id) && WEAPONS[id].kind === 'grenade' && this.checkFor(c, id).ok);
  }
  /** Món mua trong vòng này còn hoàn tác được (chuột phải trong menu mua: lựu, giáp, bộ gỡ bom). */
  undoable(c: Character, id: BuyId) { return !!this.purchaseOf(c, id); }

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
    const h = this.humanOf(pc.payer);
    if (h) {
      const i = h.buysThisRound.lastIndexOf(pc.id as BuyId);
      if (i >= 0) h.buysThisRound.splice(i, 1);
    }
  }

  /** Bán lại món đã mua trong vòng: hoàn đủ tiền cho người đã trả. */
  sell(c: Character, id: BuyId, isPlayer: boolean): boolean {
    if (this.teamDm) return false;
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
        // Trả lại giáp / mũ như trước khi mua (giáp mang từ vòng trước không bị mất)
        if (pc.prev) { c.armor = pc.prev.armor; c.helmet = pc.prev.helmet; }
        else {
          c.helmet = false;
          if (!c.gearBuys.some((x) => x.id === 'vest' && x.round === pc.round)) c.armor = 0;
        }
      } else if (id === 'vest') {
        // Bán giáp thì bán luôn mũ mua thêm trong vòng
        const helm = c.gearBuys.find((x) => x.id === 'vestHelmet' && x.round === pc.round);
        if (helm) { c.gearBuys.splice(c.gearBuys.indexOf(helm), 1); this.refund(helm); }
        c.armor = pc.prev?.armor ?? 0;
        c.helmet = pc.prev?.helmet ?? false;
      } else {
        // Lựu: bỏ một quả loại đó (quả mua trong vòng này)
        c.grenades.splice(c.grenades.lastIndexOf(id as GrenadeId), 1);
        const held = c.current === 'grenade';
        c.refreshGrenadeSlot(held ? c.slots.grenade?.def.id as GrenadeId : undefined);
        if (held && !c.slots.grenade) {
          c.pinPulled = false;
          c.current = c.bestSlot();
          c.drawEnd = this.time + c.weapon.def.drawTime;
        }
      }
    }
    if (isPlayer) { this.ui(c, 'cash'); this.ui(c, 'msg', `<small>Đã bán ${this.itemName(id)} · hoàn $${pc.cost}</small>`, 1.2); }
    return true;
  }

  private itemName(id: BuyId) { return BUY_ITEMS.find((i) => i.id === id)?.name ?? WEAPONS[id as WeaponId]?.name ?? id; }

  /**
   * Mua 1 món cho c, payer trả tiền (mặc định chính c).
   * Đổi sang súng khác cùng ô trong thời gian mua: súng vừa mua được hoàn tiền;
   * súng mang từ vòng trước thì bị vứt xuống đất (đồng đội nhặt được).
   */
  buy(c: Character, id: BuyId, isPlayer: boolean, payer: Character = c): boolean {
    if (this.teamDm) return false;   // Đấu đội không có cửa hàng: súng phát theo nhóm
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
      if (isPlayer) { this.ui(c, 'denied'); this.ui(c, 'msg', `<small>${chk.reason}</small>`, 1.2); }
      return false;
    }
    if (swap) this.refund(swap);
    payer.money -= chk.cost;
    const pc: Purchase = { id, cost: chk.cost, payer, round };
    if (id === 'vest' || id === 'vestHelmet') pc.prev = { armor: c.armor, helmet: c.helmet };
    if (id === 'vest') { c.armor = 100; c.gearBuys.push(pc); }
    else if (id === 'vestHelmet') { c.armor = 100; c.helmet = true; c.gearBuys.push(pc); }
    else if (id === 'kit') { c.kit = true; c.gearBuys.push(pc); }
    else if (isWeaponBuy(id)) {
      const def = WEAPONS[id];
      if (def.kind === 'grenade') {
        c.grenades.push(id as GrenadeId);
        c.gearBuys.push(pc); // để hoàn tác được trong vòng
        c.refreshGrenadeSlot();
      } else {
        const slot = def.slot as 'primary' | 'secondary';
        if (old && !swap && !this.deathmatch && !this.aim) {
          c.eye(_eye);
          this.ground.drop(old, _eye.setY(c.pos.y + 1), _v.set(Math.sin(c.yaw) * -1.5, 1, Math.cos(c.yaw) * -1.5), c.id, this.time);
        }
        const w = newWeapon(id);
        w.bought = pc;
        c.slots[slot] = w;
        if (this.deathmatch) c.dmLoadout[slot] = id as GunId;
        if (this.aim && isPlayer) { this.aim.cfg.gun = id as WeaponId; saveAim(this.aim.cfg); }   // lần sau vào cầm lại khẩu này
        c.current = slot;
        c.lastSlot = slot === 'primary' ? (c.slots.secondary ? 'secondary' : 'knife') : (c.slots.primary ? 'primary' : 'knife');
        c.drawEnd = this.time + def.drawTime;
        c.scope = 0;
        c.reloadEnd = 0;
      }
    }
    // Tử chiến: mua mọi lúc, không tính tiền
    if (this.deathmatch) payer.money = ECON.max;
    if (isPlayer && payer === c) this.humanOf(c)?.buysThisRound.push(id);
    if (isPlayer || payer.human) {
      const kind = id === 'vest' || id === 'vestHelmet' ? 'gear' : id === 'kit' ? 'kit'
        : WEAPONS[id as keyof typeof WEAPONS].kind === 'grenade' ? 'grenade'
        : WEAPONS[id as keyof typeof WEAPONS].slot === 'secondary' ? 'pistol' : 'gun';
      this.ui(isPlayer ? c : payer, 'buySound', kind);
    }
    return true;
  }

  /** Kiểm tra mua súng id cho c, bỏ qua tiền (người trả có thể là đồng đội). */
  private giftCheck(c: Character, id: BuyId) {
    if (!isWeaponBuy(id) || WEAPONS[id].kind === 'grenade') return { ok: false, cost: 0, reason: 'Chỉ mua súng cho đồng đội được' };
    return checkBuy(id, { ...this.buyerOf(c), money: Number.MAX_SAFE_INTEGER });
  }

  /**
   * Chuột phải trong menu: nhờ đồng đội mua súng này. Yêu cầu hiện trên thẻ của mình ở menu mua của cả đội;
   * đồng đội là người thì tự bấm mua giúp, bot giàu nhất đủ tiền thì mua sau ECON.giftDelay giây (tickBuyRequests).
   * Chuột phải lần nữa vào cùng súng: huỷ nhờ.
   */
  requestBuy(p: Character, id: BuyId) {
    if (this.teamDm) return;
    // Chú thích hiện ngay trong menu mua đồ (lời nhắn giữa màn hình bị menu che mất)
    const fail = (text: string) => { this.ui(p, 'beep', 220, 0.08, 0.1); this.ui(p, 'buyNote', text); };
    if (!isWeaponBuy(id) || WEAPONS[id].kind === 'grenade') return fail('Đồng đội không mua lựu, giáp cho bạn được <small>chỉ nhờ mua súng</small>');
    const pre = this.giftCheck(p, id);
    if (!pre.ok) return fail(pre.reason ?? 'Không mua được');
    if (p.buyReq?.id === id) { p.buyReq = null; return this.ui(p, 'buyNote', `Đã huỷ nhờ mua ${this.itemName(id)}`, 1); }
    const able = this.chars.some((c) => c.team === p.team && c !== p && c.alive && c.money >= pre.cost);
    if (!able) return fail(`Không ai trong team đủ tiền mua cho bạn <small>${this.itemName(id)} $${pre.cost}</small>`);
    p.buyReq = { id: id as WeaponId, at: this.time };
    this.askRadio(p, id as WeaponId);
    this.ui(p, 'cash');
    this.ui(p, 'buyNote', `Đã nhờ đồng đội mua ${this.itemName(id)} $${pre.cost} <small>chuột phải lần nữa để huỷ</small>`, 1);
  }

  /** payer bấm mua súng id cho đồng đội có id targetId (payer trả tiền). */
  buyFor(payer: Character, targetId: number, id: BuyId) {
    if (this.teamDm) return;
    const fail = (text: string) => { this.ui(payer, 'denied'); this.ui(payer, 'buyNote', text); };
    const t = this.chars.find((c) => c.id === targetId);
    if (!t || t === payer || t.team !== payer.team || !t.alive) return fail('Không mua cho người này được');
    const pre = this.giftCheck(t, id);
    if (!pre.ok) return fail(pre.reason ?? 'Không mua được');
    if (payer.money < pre.cost) return fail(`Bạn không đủ tiền <small>${this.itemName(id)} $${pre.cost}</small>`);
    if (!this.buy(t, id, false, payer)) return fail('Không mua được');
    if (t.buyReq?.id === id) t.buyReq = null;
    if (t.isPlayer || t.human) this.ui(t, 'buyNote', `${payer.name} đã mua ${this.itemName(id)} cho bạn`, 1);
    this.giftVoice(payer, t, id);
  }

  /** Máy chủ: bot mua giúp người chơi đã nhờ; bỏ yêu cầu khi hết giờ mua, người nhờ đã có súng đó hoặc đã chết. */
  private tickBuyRequests() {
    for (const c of this.chars) {
      const r = c.buyReq;
      if (!r) continue;
      const slot = WEAPONS[r.id].slot as 'primary' | 'secondary';
      if (!this.match.canBuy || !c.alive || c.slots[slot]?.def.id === r.id) { c.buyReq = null; continue; }
      // Yêu cầu của bot chờ người chơi bấm; yêu cầu của người chơi thì bot giúp sau một nhịp
      if (!(c.human || c.isPlayer) || this.time - r.at < ECON.giftDelay) continue;
      const pre = this.giftCheck(c, r.id);
      const mates = this.chars.filter((m) => m.team === c.team && m !== c && m.alive && m.money >= pre.cost);
      const bot = mates.filter((m) => !m.human && !m.isPlayer).sort((a, b) => b.money - a.money)[0];
      if (bot) {
        c.buyReq = null;
        if (pre.ok && this.buy(c, r.id, false, bot)) this.giftVoice(bot, c, r.id);
      } else if (!mates.length) {
        c.buyReq = null;
        this.ui(c, 'buyNote', `Không ai trong team còn đủ tiền mua ${this.itemName(r.id)} cho bạn`);
      }
    }
  }

  /** Bộ đàm khi nhờ mua súng (kiểu Valorant): giọng tiếng Anh, chữ tiếng Việt "Tôi muốn mua khẩu … này". Cả đội nghe / thấy.
   * Chỉ người chơi nhờ mua (dành cho chơi online); bot không tự nhờ mua (người dùng 2026-12-14). */
  private askRadio(c: Character, id: WeaponId) {
    const noun = ({ rifle: 'rifle', smg: 'SMG', shotgun: 'shotgun', sniper: 'sniper', pistol: 'pistol' } as Record<string, string>)[WEAPONS[id].kind] ?? 'gun';
    this.teamRadio(c, `I'd like this ${noun}. Can someone buy it for me?`, null, true, `Tôi muốn mua khẩu ${this.itemName(id)} này!`, false);
  }

  /**
   * Bộ đàm khi đồng đội mua súng hộ (kiểu Valorant), tự động: người mua nói đã mua súng cho bạn,
   * khoảng 1,6 giây sau người được mua tự nói cảm ơn. Giọng đọc tiếng Anh, chữ hiện tiếng Việt. Cả đội đều nghe / thấy.
   */
  private giftVoice(mate: Character, p: Character, id: BuyId) {
    if (!isWeaponBuy(id)) return;
    const pick = (a: [string, string][]) => a[Math.floor(Math.random() * a.length)];
    const noun = ({ rifle: 'rifle', smg: 'SMG', shotgun: 'shotgun', sniper: 'sniper', pistol: 'pistol' } as Record<string, string>)[WEAPONS[id].kind] ?? 'gun';
    const gun = this.itemName(id);
    const [en, vi] = pick([
      [`Got you a ${noun}!`, `Mua cho ông khẩu ${gun} rồi đó!`],
      [`Here, take this ${noun}!`, `Cầm lấy khẩu ${gun} này!`],
      [`Buying you a ${noun}, catch!`, `Mua ${gun} cho ông đây, cầm lấy!`],
      [`I got you. One ${noun}, coming up!`, `Có ngay! Một khẩu ${gun} cho ông!`],
    ]);
    this.teamRadio(mate, en, null, true, vi, false);
    const [ten, tvi] = pick([
      ['Thanks!', 'Cảm ơn nha!'],
      ['Thank you!', `Cảm ơn ${mate.name}!`],
      ['Thanks, buddy!', 'Cảm ơn ông bạn!'],
      ['Appreciate it!', 'Cảm ơn nhiều!'],
      ["You're the best!", 'Đỉnh quá, cảm ơn!'],
    ]);
    setTimeout(() => { if (this.running && p.alive) this.teamRadio(p, ten, null, true, tvi, false); }, 1600);
  }

  /** Giọng dẫn trận tiếng Anh; máy không có giọng thì kêu chuông. */
  private announce(text: string) {
    // Đặt lõi: giọng dẫn trận nói gì thì radio hiện chữ tiếng Việt câu đó (người dùng 2027-01-02)
    if (!this.match.deathmatch && !this.inf && !this.vuc && !this.rehearsing && REFEREE[text]) this.hud.radio('Thông báo', REFEREE[text], false, this.player.team, 'bao');
    if (this.settings.voice !== 'on') return;
    if (!this.voice.announce(text)) this.audio.chime();
  }

  // ───────────────────────── Ping ─────────────────────────

  private lastPing = new Map<number, number>();
  /** Con trỏ ảo trên bản đồ lớn (toạ độ thế giới) và bản đồ lớn đang hiện hay không. */
  private mapCursor = new MapCursor();
  /** Hướng xoay bản đồ lớn: hướng nhìn lúc mở (chuột điều khiển con trỏ nên hướng nhìn đứng yên khi đang mở). */
  private mapYaw = 0;
  private mapShown = false;
  /** Vòng ping đang mở (giữ chuột trái trên bản đồ lớn): chỗ ping và độ kéo chuột (pixel). */
  private wheel: { x: number; z: number; dx: number; dy: number } | null = null;

  /**
   * Chuột trên bản đồ lớn: nhấn trái mở vòng ping tại con trỏ, thả ra thì ping theo hướng kéo (không kéo: ping mặc định / chỉ đường);
   * chuột phải: đi tới đây.
   */
  private mapPingInput(inp: InputSource, send: (x: number, z: number, kind: MapPingKind) => void) {
    if (this.ffa) return;
    if (inp.wasClicked() && !this.wheel) this.wheel = { x: this.mapCursor.x, z: this.mapCursor.z, dx: 0, dy: 0 };
    if (this.wheel && !inp.mouseLeft) {
      const w = this.wheel;
      this.wheel = null;
      send(w.x, w.z, wheelPick(w.dx, w.dy) ?? 'spot');   // click nhanh = ping mặc định / chỉ đường (người dùng 2026-12-20)
    }
    if (inp.wasRightClicked() && !this.wheel) send(this.mapCursor.x, this.mapCursor.z, 'go');
  }
  /** Đang giữ M để xem bản đồ lớn. */
  /** Cập nhật menu mua: bảng đội bên trái và lưới món (của mình, hoặc của đồng đội đang mua cho). */
  private refreshBuyMenu(p: Character, buyLeft: number | null) {
    const team = this.chars.filter((c) => c.team === p.team).sort((a, b) => (a === p ? -1 : b === p ? 1 : a.id - b.id));
    this.buyMenu.team(team.map((c) => ({
      id: c.id, name: c.name, me: c === p, alive: c.alive, money: c.money, armor: c.armor, helmet: c.helmet,
      primary: c.slots.primary?.def.id ?? null, secondary: c.slots.secondary?.def.id ?? null, nades: [...c.grenades],
      portrait: portraitUrl(outfitOf(c.side), c.id),
      req: c.buyReq ? { id: c.buyReq.id, cost: this.giftCheck(c, c.buyReq.id).cost } : null,
    })), p.money);
    const tid = this.buyMenu.target;
    const t = tid === null ? undefined : team.find((c) => c.id === tid && c !== p && c.alive);
    const owns = (c: Character) => (id: BuyId) => c.slots.primary?.def.id === id || c.slots.secondary?.def.id === id;
    if (t) {
      this.buyMenu.refresh({ ...this.buyerOf(t), money: p.money }, buyLeft, owns(t), () => 0, (id) => {
        const chk = this.giftCheck(t, id);
        return chk.ok && p.money < chk.cost ? { ok: false, cost: chk.cost, reason: 'Không đủ tiền' } : chk;
      });
    } else {
      this.buyMenu.refresh(this.buyerOf(p), buyLeft, owns(p), (id) => (this.sellable(p, id) ? this.purchaseOf(p, id)!.p.cost : 0), (id) => this.checkFor(p, id));
    }
  }

  /** Phím trên menu mua: số chọn cột rồi chọn món, chuột trái mua, chuột phải nhờ mua, Backspace lùi lại, R mua lại, F1 F2 mua nhanh, E đồng đội, F nhờ mua, G mua giúp. */
  private shopKeys(inp: InputSource) {
    const menu = this.buyMenu;
    if (menu.solo) { this.panelKeys(inp, menu); return; }
    if (inp.wasPressed('KeyR')) menu.onRebuy();
    if (inp.wasPressed('F1')) menu.onQuick('full');
    if (inp.wasPressed('F2')) menu.onQuick('light');
    if (inp.wasPressed('KeyE')) menu.nextMate();
    if (inp.wasPressed('KeyF')) menu.ask();
    if (inp.wasPressed('KeyG')) menu.gift();
    if (inp.wasClicked() && inp.locked) this.panelCursor.click();
    if (inp.wasRightClicked() && !(inp.locked && this.panelCursor.click(true))) menu.back();
    for (let n = 1; n <= 9; n++) if (this.input.rawPressed(`Digit${n}`) || this.input.rawPressed(`Numpad${n}`)) this.buyMenu.pressNumber(n);
    if (this.input.rawPressed('Backspace')) this.buyMenu.back();
  }

  private get mapOpen() { return this.input.isDown('KeyM') && !this.shopOpen && this.input.locked; }

  /**
   * Hiện một dòng chat trên máy này (nếu người này được thấy) và gửi cho các máy khách.
   * Chat đội chỉ người cùng đội thấy.
   */
  showChat(c: Character, text: string, scope: ChatScope, emit = true) {
    if (scope === 'all' || c.team === this.player.team) this.chat.add(c.name, text, scope, nameClass(c), c.isPlayer);
    if (emit) this.emit({ t: 'chat', c: c.id, tx: text, sc: scope });
  }

  /**
   * Người thật gửi chat (người trên máy này, hoặc người chơi online qua máy chủ phòng). Chat đội: đồng đội AI hiểu lệnh
   * đơn giản ("rush B", "giữ A", "cứu", "theo tôi") và làm theo như khi ping bản đồ; chat 2 đội: bot đối thủ thỉnh thoảng đáp lại.
   */
  humanChat(p: Character, text: string, scope: ChatScope) {
    text = text.slice(0, 120);
    if (this.ffa) {
      this.showChat(p, text, 'all');
      const r = enemyReply(text);
      if (r) this.botChat(this.chars.filter((c) => !c.human), r, 'all');
      return;
    }
    this.showChat(p, text, scope);
    if (this.inf) { this.infectionReply(p, text, scope); return; }
    if (scope === 'all') {
      const r = enemyReply(text);
      if (r) this.botChat(this.chars.filter((c) => c.team !== p.team && !c.human), r, 'all');
      return;
    }
    if (this.teamDm) {
      const help = parseCommand(text)?.kind === 'help' && p.alive && this.match.phase === 'live';
      const coming = help ? this.brains[p.team].playerHelp(this, p, p.pos.clone().setY(1.2)) : [];
      if (help) this.addPing(p, p.pos.clone().setY(1.2), 'help', 'Cần hỗ trợ');
      const say = tdmTeamReply(text, coming.length > 0);
      if (say) this.botChat(coming.length ? coming : this.chars.filter((c) => c.team === p.team && !c.human), say, 'team');
      return;
    }
    let cmd = parseCommand(text);
    if (cmd && (!p.alive || this.match.phase !== 'live' || (cmd.kind === 'site' && !this.map.sites.includes(cmd.site)))) cmd = null;
    if (cmd) {
      const brain = this.brains[p.team];
      const at = cmd.kind === 'site'
        ? new THREE.Vector3(this.map.siteCenters[cmd.site].x, 1.2, this.map.siteCenters[cmd.site].z)
        : p.pos.clone().setY(1.2);
      const coming = brain.playerCall(this, p, at, false);
      this.addPing(p, at, 'spot', cmd.kind === 'site' ? `Site ${cmd.site}` : 'Theo tôi');
      if (coming.length) {
        this.botChat(coming, cmd.kind === 'site' ? `Rõ, đang tới khu ${cmd.site}.` : 'Rõ, tôi đang tới.', 'team');
      } else {
        this.botChat(this.chars.filter(c => c.team === p.team && c.alive && !c.human), 'Chưa thể tới hỗ trợ lúc này.', 'team');
      }
      return;
    }
    const r = teamReply(text, cmd, this.match.sideOf[p.team]);
    if (r) this.botChat(this.chars.filter((c) => c.team === p.team && !c.human), r, 'team');
  }

  /** Một bot (ưu tiên còn sống) trong `from` chat sau 0,8–2 giây. */
  private botChat(from: Character[], text: string, scope: ChatScope) {
    const pool = from.filter((c) => c.alive).length ? from.filter((c) => c.alive) : from;
    const c = pool[Math.floor(Math.random() * pool.length)];
    if (!c) return;
    setTimeout(() => { if (this.running) this.showChat(c, text, scope); }, 800 + Math.random() * 1200);
  }

  /** Bộ đàm của một người trong đội (giọng tiếng Anh, chữ tiếng Việt): người cùng đội thấy. */
  teamRadio(c: Character, en: string, pingAt?: THREE.Vector3 | null, emit = true, vi?: string, urgent = c.isPlayer) {
    if (this.ffa) return;
    if (c.team === this.player.team) {
      this.hud.radio(c.name, vi ?? radioVi(en), c.isPlayer, nameClass(c));
      // Quái vật Đại Dịch nói cùng một giọng quái (người dùng 2026-12-29); câu gọi tên khu vực chưa thu sẵn thì đọc bằng giọng máy hạ trầm
      const monster = !!this.inf && this.infSide(c) === 'zombie';
      if (!monster || !this.voice.on || !this.audio.hordeSay(en)) this.voice.say(en, (this.inf ? this.chars : this.chars.filter((o) => o.team === c.team)).indexOf(c), urgent, monster);   // theo chỗ trong đội: năm người năm giọng khác nhau
      if (pingAt && !c.human) this.pings.add(pingAt.clone().setY(pingAt.y + 1.2), 'enemy', c.id, `${c.name}: địch`);
    }
    if (emit) this.emit({ t: 'radio', c: c.id, tx: en, pg: pingAt && !c.human ? v3(pingAt) : undefined, vi, ur: urgent });
  }

  /**
   * Phe Phòng thủ vừa bắn chết người cầm bom: một bot cùng đội (người bắn nếu là bot, không thì bot còn sống gần bom
   * nhất) ping chỗ bom nằm và báo "Bom ở đây!" (người dùng 2026-12-13). Chờ bom rơi chạm đất rồi mới ping.
   */
  private pingDroppedBomb(killer: Character) {
    const team = killer.team;
    setTimeout(() => {
      const it = this.bombItem;
      if (!this.running || !it || this.bomb.state !== 'dropped' || !this.bombKnownByDefense) return;
      // Chỉ bot đang thấy quả bom mới ping (người dùng 2026-12-14: không ai thấy thì không hiện icon bom)
      const bots = this.chars.filter((c) => c.team === team && c.alive && !c.human && this.seesBomb(c, it.pos));
      const by = bots.includes(killer) ? killer
        : bots.sort((a, b) => Math.hypot(a.pos.x - it.pos.x, a.pos.z - it.pos.z) - Math.hypot(b.pos.x - it.pos.x, b.pos.z - it.pos.z))[0];
      if (!by) return;
      this.addPing(by, it.pos.clone().setY(it.pos.y + 0.6), 'bomb', `${by.name}: lõi ở đây`);
      this.pingBeep(by, true);
      this.teamRadio(by, 'The core is here', null, true, 'Lõi ở đây!');
    }, 900);
  }

  /** c còn sống và đang nhìn thấy quả bom nằm ở `at` (trong nón nhìn, không vướng tường / khói). */
  private seesBomb(c: Character, at: THREE.Vector3) {
    if (!c.alive) return false;
    _w.set(at.x, at.y + 0.15, at.z);
    return seePoint(this.boxes, c.eye(_eye), c.yaw, _w, (a, b) => this.smokeBlocks(a as THREE.Vector3, b as THREE.Vector3));
  }

  /** Dấu ping của c (người cùng đội thấy). */
  addPing(c: Character, at: THREE.Vector3, kind: PingKind, label: string, emit = true) {
    if (c.team === this.player.team) this.pings.add(at, kind, c.id, label);
    if (emit) this.emit({ t: 'ping', c: c.id, p: v3(at), k: kind, l: label });
  }

  /** Tiếng bíp ping cho người cùng đội. */
  pingBeep(c: Character, enemy: boolean) {
    if (c.team === this.player.team) this.audio.beep(enemy ? 990 : 740, 0.07, 0.12);
  }

  /**
   * Ping trên bản đồ lớn (giữ M). Đồng đội AI làm theo:
   * - enemy (kéo lên, Báo động địch / nguy hiểm): phe Thủ ping gần khu bom thì cả đội về thủ khu đó; không thì 2 đồng đội gần nhất tới.
   * - coming (kéo phải, Đang tiến đến): báo đội mình đang xoay / tới hỗ trợ chỗ đó — chỉ báo tin, bot đáp lại.
   * - help (kéo xuống, Yêu cầu hỗ trợ): 2 đồng đội gần nhất tới cứu / trade / giữ mục tiêu.
   * - retreat (kéo trái, Rút lui): đồng đội ở gần chỗ ping bỏ góc, lùi về phía nhà.
   * - spot (click không kéo, Ping mặc định / chỉ đường): rủ đội tới đẩy khu / giữ góc / kiểm tra (như go).
   * - go (chuột phải): đi / đánh tới đó — phe Công ping vào khu / đường vào khu thì cả đội đánh khu đó.
   */
  playerMapPing(p: Character, x: number, z: number, kind: MapPingKind) {
    const h = this.humanOf(p);
    const now = performance.now();
    if (!h || this.vuc || now - (this.lastPing.get(p.id) ?? 0) < 400) return;
    this.lastPing.set(p.id, now);
    const brain = this.brains[p.team];
    const at = new THREE.Vector3(x, 1.2, z);
    if (this.inf) {
      // Đại Dịch: chỉ đặt dấu cho đồng đội thấy, bot không nhận lệnh
      const pk: PingKind = kind === 'go' ? 'spot' : kind;
      this.addPing(p, at, pk, { enemy: 'Địch', coming: 'Đang tới', help: 'Cần hỗ trợ', retreat: 'Rút lui', spot: 'Tới đây', go: 'Tới đây' }[kind]);
      this.pingBeep(p, kind === 'enemy');
      this.emit({ t: 'beep', c: p.id, en: kind === 'enemy' });
      return;
    }
    const place = brain.placeName(x, z), vi = placeVi(place);
    let coming: Character[] = [];
    let en: string, viText: string | undefined, label: string, pk: PingKind, loud: boolean;
    switch (kind) {
      case 'enemy':
      case 'go':
      case 'spot': {
        const enemy = kind === 'enemy';
        coming = brain.playerCall(this, p, at, enemy);
        // Đã chết: chỉ huy từ xa (không "đi cùng tôi")
        if (kind === 'spot') {
          en = p.alive ? `${place}, with me!` : `Check ${place}!`;
          viText = `Tới ${vi}!`;
          label = vi; pk = 'spot'; loud = false;
          break;
        }
        en = p.alive ? (enemy ? `Enemy ${place}! Come with me!` : `Go ${place}, with me!`) : (enemy ? `Enemy ${place}! Go help!` : `Go ${place}!`);
        label = enemy ? 'Địch' : vi; pk = enemy ? 'enemy' : 'spot'; loud = enemy;
        break;
      }
      case 'help':
        coming = brain.playerHelp(this, p, at);
        en = `Need support, ${place}!`; viText = `Cần hỗ trợ ở ${vi}!`;
        label = 'Cần hỗ trợ'; pk = 'help'; loud = false;
        break;
      case 'coming':
        en = `On my way to ${place}!`; viText = `Tôi đang tới ${vi}!`;
        label = 'Đang tới'; pk = 'coming'; loud = false;
        break;
      case 'retreat':
        coming = brain.playerRetreat(this, at);
        en = `Fall back from ${place}!`; viText = `Rút khỏi ${vi}!`;
        label = 'Rút lui'; pk = 'retreat'; loud = true;
        break;
    }
    this.addPing(p, at, pk, label);
    this.teamRadio(p, en, null, true, viText);
    this.pingBeep(p, loud);
    this.emit({ t: 'beep', c: p.id, en: loud });
    const mates = this.chars.filter((c) => c.team === p.team && !c.human && c.alive);
    const m = coming.find((c) => !c.human) ?? (kind === 'coming' && Math.random() < 0.6 ? mates[Math.floor(Math.random() * mates.length)] : undefined);
    if (!m) return;
    const ren = kind === 'coming' ? 'Copy that!' : kind === 'retreat' ? 'Falling back!'
      : coming.length >= 3 ? `Copy, all of us going ${place}!` : kind === 'go' ? `On my way to ${place}!` : `Copy, coming to ${place}!`;
    setTimeout(() => { if (m.alive && this.running) this.teamRadio(m, ren); }, 700);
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
      if (!c.alive || !areOpponents(view, c, this.ffa) || this.inf?.hidden(c)) continue;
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

  playerPing(p: Character) {
    if (this.ffa) return;
    const now = performance.now();
    if (!p.alive || now - (this.lastPing.get(p.id) ?? 0) < 600) return;
    this.lastPing.set(p.id, now);
    if (this.vuc) { this.vuc.request(p, 'ping', 0); return; }
    p.eye(_eye);
    dirFromAngles(p.yaw, p.pitch, _dir);
    // Địch trong góc 5° quanh tâm ngắm và không bị che
    let enemy: Character | null = null, bestCos = Math.cos(5 * DEG);
    for (const c of this.chars) {
      if (!c.alive || c.team === p.team || this.inf?.hidden(c)) continue;   // Ẩn Ảnh đang ẩn thì ping không lộ
      _v.set(c.pos.x, c.pos.y + 1.3, c.pos.z).sub(_eye);
      const d = _v.length();
      const cos = _v.dot(_dir) / d;
      if (cos > bestCos && d < 80 && lineOfSight(this.boxes, _eye, _w.set(c.pos.x, c.pos.y + 1.3, c.pos.z)) && !this.grenades.smokeBlocks(_eye, _w, this.time)) {
        bestCos = cos; enemy = c;
      }
    }
    const brain = this.brains[p.team];
    // Không có địch dưới tâm: tâm chỉ vào quả bom (rơi hoặc đã đặt) đang nhìn thấy → ping bom, bộ đàm "Bom ở đây!"
    // (người dùng 2026-12-20)
    if (!enemy && (this.bomb.state === 'dropped' || this.bomb.state === 'planted')) {
      _w.set(this.bomb.pos.x, this.bomb.pos.y + 0.15, this.bomb.pos.z);
      _v.copy(_w).sub(_eye);
      const d = _v.length();
      if (d < 80 && _v.dot(_dir) / d > Math.cos(Math.max(4 * DEG, Math.atan(0.6 / d))) && lineOfSight(this.boxes, _eye, _w) && !this.grenades.smokeBlocks(_eye, _w, this.time)) {
        const at = _w.clone().setY(_w.y + 0.6);
        const place = brain.placeName(at.x, at.z);
        this.addPing(p, at, 'bomb', 'Lõi ở đây');
        this.teamRadio(p, `Core's here, ${place}!`, null, true, `Lõi ở đây, ${placeVi(place)}!`);
        this.pingBeep(p, true);
        this.emit({ t: 'beep', c: p.id, en: true });
        const mates = this.chars.filter((c) => c.team === p.team && !c.human && c.alive);
        if (mates.length && Math.random() < 0.6) {
          const m = mates[Math.floor(Math.random() * mates.length)];
          setTimeout(() => { if (m.alive && this.running) this.teamRadio(m, 'Copy, core spotted!'); }, 900);
        }
        return;
      }
    }
    let at: THREE.Vector3;
    if (enemy) {
      at = enemy.pos.clone().setY(enemy.pos.y + 2.1);
      this.spotted[p.team].set(enemy.id, this.time + 3); // hiện trên radar đội mình thêm vài giây
      brain.report(enemy, enemy.pos, this.time); // bot đồng đội biết vị trí địch
    } else {
      const hit = raycastWorld(this.boxes, _eye, _dir, 80);
      at = _eye.clone().addScaledVector(_dir, hit ? Math.max(0, hit.t - 0.2) : 25);
    }
    const place = this.placeAt(p.team, at.x, at.z);
    const en = enemy ? `Enemy spotted, ${place}!` : `Watch ${place}!`;
    this.addPing(p, at, enemy ? 'enemy' : 'spot', enemy ? 'Địch' : placeVi(place));
    this.teamRadio(p, en);
    this.pingBeep(p, !!enemy);
    this.emit({ t: 'beep', c: p.id, en: !!enemy });
    // Một đồng đội AI đáp lại
    const mates = this.chars.filter((c) => c.team === p.team && !c.human && c.alive);
    if (this.inf) {
      const side = this.infSide(p), r = mates.length ? this.infTalk?.pingReply(side) : null, m = mates[Math.floor(Math.random() * mates.length)];
      if (r) this.infLater(m, side, 0.9, () => { if (m.alive) this.teamRadio(m, r[0], null, true, r[1]); });
      return;
    }
    if (mates.length && Math.random() < 0.6) {
      const m = mates[Math.floor(Math.random() * mates.length)];
      const ren = this.teamDm ? 'Copy that!' : enemy ? (Math.random() < 0.5 ? 'Copy, I see them!' : 'On my way!') : (Math.random() < 0.5 ? 'Copy that!' : "I'll watch it!");
      setTimeout(() => { if (m.alive && this.running) this.teamRadio(m, ren); }, 900);
    }
  }

  /** Mua lại như vòng trước. */
  /**
   * Mua nhanh. full: súng chính tốt nhất mà vẫn đủ tiền mua giáp + mũ, rồi giáp, bộ gỡ bom (phòng thủ),
   * lựu khói, chớp, nổ. light: giáp (+ mũ nếu đủ) và lựu chớp, lựu khói.
   */
  quickBuy(p: Character, kind: 'full' | 'light') {
    if (this.teamDm) return;
    if (!this.canBuyNow(p)) return;
    const bought: string[] = [];
    const tryBuy = (id: BuyId) => { if (this.checkFor(p, id).ok && this.buy(p, id, true)) bought.push(this.itemName(id)); };
    const armorCost = () => (this.checkFor(p, 'vestHelmet').ok ? this.checkFor(p, 'vestHelmet').cost : 0);
    if (kind === 'full' && !p.slots.primary) {
      const side = p.side;
      const pool = BUY_ITEMS.filter((i) => (i.group === 'rifle' || i.group === 'smg') && (i.side === 'both' || i.side === side) && !(WEAPONS[i.id as keyof typeof WEAPONS].scope && WEAPONS[i.id as keyof typeof WEAPONS].scope!.sight !== 'dot'))
        .sort((a, b) => (a.group === b.group ? 0 : a.group === 'rifle' ? -1 : 1) || WEAPONS[b.id as keyof typeof WEAPONS].price - WEAPONS[a.id as keyof typeof WEAPONS].price);
      const pick = pool.find((i) => this.checkFor(p, i.id).ok && p.money >= this.checkFor(p, i.id).cost + armorCost())
        ?? pool.find((i) => this.checkFor(p, i.id).ok);
      if (pick) tryBuy(pick.id);
    }
    if (this.checkFor(p, 'vestHelmet').ok) tryBuy('vestHelmet'); else tryBuy('vest');
    if (kind === 'full' && p.side === 'defend') tryBuy('kit');
    const nades: BuyId[] = kind === 'full' ? ['luuKhoi', 'luuChop', 'luuNo'] : ['luuChop', 'luuKhoi'];
    for (const id of nades) tryBuy(id);
    this.ui(p, 'msg', bought.length ? `<small>Mua nhanh: ${bought.join(' · ')}</small>` : '<small>Không đủ tiền mua thêm</small>', 1.8);
    if (!bought.length) this.ui(p, 'denied');
  }

  rebuy(p: Character) {
    if (this.teamDm) return;
    const h = this.humanOf(p);
    if (!h || !this.canBuyNow(p)) return;
    for (const id of h.lastBuys) {
      const chk = checkBuy(id, this.buyerOf(p));
      if (chk.ok) this.buy(p, id, true);
    }
  }

  // ───────────────────────── Bom ─────────────────────────

  /** Khu đặt bom chứa (x, z) — dưới nước không tính (mapData.bombsiteAt). */
  inBombsite(x: number, z: number): SiteId | null {
    return bombsiteAt(this.map, x, z);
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
      this.charSound(c, 'click', 1500);
      // Tiếng đặt bom: phe Phòng thủ gần đó nghe thấy
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.plant, team: c.team, sourceId: c.id, time: t, kind: 'plant' });
    } else {
      if (!this.canDefuse(c)) return false;
      c.scope = 0;
      c.action = { kind, start: t, end: t + (c.kit ? RULES.defuseKitTime : RULES.defuseTime) };
      this.bomb.defuser = c;
      c.plantDigit = -1;
      this.charSound(c, 'click', 1100);
      // Tiếng gỡ bom: phe Tấn công gần đó nghe thấy
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.defuse, team: c.team, sourceId: c.id, time: t, kind: 'defuse' });
    }
    c.vel.x = c.vel.z = 0;
    c.kneelAt = kneelSpot({ boxes: this.boxes, surfaces: null }, c.pos, c.yaw, kind === 'defuse' ? this.bomb.spot ?? this.bombMesh.position : null);
    return true;
  }

  cancelAction(c: Character) {
    const a = c.action;
    if (!a) return;
    c.action = null;
    if (a.kind === 'defuse' && this.bomb.defuser === c) this.bomb.defuser = null;
    if (a.kind === 'plant' && !c.human) c.current = c.bestSlot();
  }

  /** Vùng trúng đạn hạ theo người quỳ đặt / gỡ bom (cùng nhịp với hình người thứ ba, tpBomb.ts). */
  private stepKneel(dt: number) {
    for (const c of this.chars) {
      const acted = c.workBreak.step(c, this.time);
      if (c.action || c.kneel > 0) c.kneel = c.alive ? kneelStep(c.kneel, c.action, acted, this.time, dt) : 0;
    }
  }

  private cancelAllActions() { for (const c of this.chars) this.cancelAction(c); }

  private updateActions() {
    const t = this.time;
    for (const c of this.chars) {
      const a = c.action;
      if (!a) continue;
      let ok = c.alive && this.match.phase === 'live';
      const h = ok ? this.humanOf(c) : null;
      if (h) ok = h.input.isDown('KeyE') || (a.kind === 'plant' && h.input.mouseLeft);
      if (ok && a.kind === 'plant') ok = c.hasBomb && !!this.inBombsite(c.pos.x, c.pos.z) && !this.match.bombPlanted;
      if (ok && a.kind === 'defuse') ok = this.bomb.state === 'planted' && Math.hypot(c.pos.x - this.bomb.pos.x, c.pos.z - this.bomb.pos.z) < 2;
      if (!ok) { this.cancelAction(c); continue; }
      if (a.kind === 'plant') {
        // Gõ mã: mỗi chữ số một tiếng bíp (đồng bộ với hoạt ảnh tay trên bom)
        const typing = ((t - a.start) / (a.end - a.start) - 0.2) / 0.75;
        const digit = Math.floor(typing * PLANT_DIGITS + 1e-6);
        if (typing >= 0 && digit < PLANT_DIGITS && digit !== (c.plantDigit ?? -1)) {
          c.plantDigit = digit;
          this.charSound(c, 'click', 1700 + (digit % 3) * 180);
        }
      } else {
        // Gỡ bom: tiếng dụng cụ lặp lại mỗi 0,45 giây, phe Tấn công gần đó nghe thấy suốt lúc gỡ
        const tick = Math.floor((t - a.start) / 0.45);
        if (tick !== (c.plantDigit ?? -1)) {
          c.plantDigit = tick;
          this.charSound(c, 'defuse', tick);
          this.sounds.push({ pos: c.pos.clone(), radius: SOUND.defuse, team: c.team, sourceId: c.id, time: t, kind: 'defuse' });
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
    this.ui(c, 'money', ECON.plantPersonal);
    this.roundPlanter = c.id;
    this.bomb = { state: 'planted', carrier: null, pos: new THREE.Vector3(c.pos.x, c.pos.y, c.pos.z), site: this.inBombsite(c.pos.x, c.pos.z), defuser: null };
    this.presentPlant(c, this.bomb.pos, this.bomb.site);
    this.bomb.spot = { x: this.bombMesh.position.x, z: this.bombMesh.position.z };
    this.emit({ t: 'plant', c: c.id, p: v3(this.bomb.pos), s: this.bomb.site });
    for (const t of ['blue', 'orange'] as Team[]) {
      const teamBots = this.bots.filter((b) => b.c.team === t);
      this.brains[t].onBombPlanted(this, teamBots);
    }
  }

  /** Hiển thị bom vừa đặt (mọi máy). */
  presentPlant(c: Character, pos: THREE.Vector3, site: SiteId | null) {
    // Bom nằm trước mũi chân (đúng chỗ tay góc nhìn thứ nhất vừa đặt xuống); bomb.pos (luật) vẫn là chỗ người đứng
    plantSpot(pos, c.yaw, this.bombMesh.position);
    this.bombMesh.rotation.y = c.yaw;
    this.bombMesh.visible = true;
    this.nextBeep = this.time;
    this.hud.message(`<span style="color:#ff5a4a">Lõi đã đặt</span><small>Khu ${site} · ${c.name}</small>`, 3);
    this.announce('The core has been planted!');
  }

  /** Hiển thị bom vừa gỡ xong (mọi máy). */
  presentDefuse() {
    this.bombLed.visible = false;
    this.audio.click(null, 900);
  }

  private completeDefuse(c: Character) {
    const ev: string[] = [];
    if (!this.match.defuse(ev)) return;
    c.money = addMoney(c.money, ECON.defusePersonal);
    this.ui(c, 'money', ECON.defusePersonal);
    this.roundDefuser = c.id;
    this.bomb.state = 'none';
    this.presentDefuse();
    this.emit({ t: 'defuse' });
    this.onMatchEvents(ev);
  }

  /** Hiển thị bom nổ (mọi máy). */
  /** Mặt đất ngay dưới một điểm (−∞: không có trong 6 m). */
  private floorUnder(p: THREE.Vector3) { return supportBelow(this.boxes, p.x, p.y + 0.15, p.z, 0.05, 6); }

  presentExplode(p: THREE.Vector3) {
    this.boom.at = this.time;
    this.boom.pos.copy(p);
    this.bombMesh.visible = false;
    this.bombLed.visible = false;
    this.effects.blast('bomb', p, this.floorUnder(p));
    this.effects.burst(_v.copy(p).setY(p.y + 0.3), _n.set(0, 1, 0), 0x3a332c, 70, 15, 0.09, 1.6);   // đất đá, mảnh vụn
    this.audio.explosion(p.clone(), true);
    const d0 = p.distanceTo(this.camera.position);
    this.shake = Math.max(this.shake, clamp(1.4 - d0 / 60, 0.2, 1.4));
  }

  private explodeBomb() {
    const p = this.bomb.pos;
    this.presentExplode(p);
    this.emit({ t: 'boom', p: v3(p) });
    for (const c of this.chars) {
      if (!c.alive) continue;
      const d = c.pos.distanceTo(p);
      const dmg = BOMB_BLAST.damage * Math.exp(-(d * d) / (2 * BOMB_BLAST.sigma * BOMB_BLAST.sigma));
      if (dmg < 1) continue;
      const r = computeDamage({ base: dmg, armorPen: 0.5, rangeMod: 1, distance: 0, group: 'chest', armor: c.armor, helmet: c.helmet });
      c.health -= r.health;
      c.armor = Math.max(0, c.armor - r.armor);
      this.ui(c, 'hurtSnd');
      if (c.health <= 0) this.kill(null, c, WEAPONS.bom, false);
    }
    this.bomb.state = 'none';
  }

  private updateBombVisual(dt: number) {
    // Đang gỡ: nắp bàn phím (bản lề mép xa người gỡ) lật ra sau bom theo tiến độ — cùng nhịp tay góc nhìn thứ nhất.
    // Người gỡ xoay quả bom (hình) về phía mình, cắt dây nào thì dây đó đứt: người ngoài cũng thấy như người gỡ (tpBomb.ts).
    const dz = this.bomb.state === 'planted' ? this.bomb.defuser : null;
    const da = dz?.action?.kind === 'defuse' ? dz.action : null;
    // Gỡ xong (state 'none') thì để nguyên nắp mở, dây đứt
    if (this.bomb.state === 'planted') poseDefusedBomb(this.bombMesh, da ? dz : null, this.time);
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

  private dropItem(c: Character, slot: Slot, speed: number, aim = false, beside = false) {
    const w = c.slots[slot];
    if (!w) return null;
    delete c.slots[slot];
    c.eye(_eye);
    let it: GroundItem;
    if (beside) {
      // Văng sang ngang cạnh xác (bên trái / phải ngẫu nhiên): xác ngã theo trục trước–sau không đè lên
      dirFromAngles(c.yaw, 0, _dir);
      const s = Math.random() < 0.5 ? -1 : 1, sx = _dir.z * s, sz = -_dir.x * s, D = DEATH_BOMB_DROP;
      const from = new THREE.Vector3(c.pos.x + sx * D.side, c.pos.y + 0.6, c.pos.z + sz * D.side);
      it = this.ground.drop(w, from, _v.set(sx * D.speed, D.up, sz * D.speed), c.id, this.time);
    } else {
      // aim: ném theo hướng nhìn (lên cao được), không thì thả hơi chếch lên trước mặt
      dirFromAngles(c.yaw, aim ? clamp(c.pitch, -0.6, 0.7) + 0.12 : Math.min(c.pitch, 0.2) + 0.15, _dir);
      const vel = _v.copy(_dir).multiplyScalar(speed).add(_w.set(c.vel.x, 0, c.vel.z));
      it = this.ground.drop(w, _eye.clone().addScaledVector(_dir, 0.4).setY(c.pos.y + Math.min(1.3, c.eyeHeight() - 0.2)), vel, c.id, this.time);
    }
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

  /** Bot ném bom về hướng `yaw` (về phía đồng đội) mà không cần quay người: cẩm nang T-BOM-06. */
  dropBomb(c: Character, yaw: number): boolean {
    if (!c.alive || !c.hasBomb || c.human) return false;
    const y0 = c.yaw, p0 = c.pitch;
    c.yaw = yaw; c.pitch = 0.25;
    const it = this.dropItem(c, 'bomb', 7, true);
    c.yaw = y0; c.pitch = p0;
    return !!it;
  }

  /** Phím G: vứt vũ khí đang cầm (không vứt được dao, lựu). */
  dropCurrent(c: Character) {
    if (this.deathmatch) return;
    const s = c.current;
    if (s !== 'primary' && s !== 'secondary' && s !== 'bomb') return;
    const h = this.humanOf(c);
    if (s === 'bomb' && h) {
      // Ném bom: vung tay trước, bom rời tay ở giữa động tác
      if (h.bombThrowAt || c.action || this.time < c.drawEnd) return;
      h.bombThrowAt = this.time + ViewModel.BOMB_THROW_TIME * 0.5;
      this.ui(c, 'vm', 'throwBomb');
      this.ui(c, 'whoosh');
      return;
    }
    // Dưới chân có súng (chọn trước khi vứt để không nhặt lại khẩu vừa vứt): vứt xong cầm khẩu đó lên luôn
    const under = h && s !== 'bomb' ? this.pickupCandidate(c, s) : null;
    this.dropItem(c, s, s === 'bomb' ? 7 : 4.5, s === 'bomb');
    if (under && this.ground.list.includes(under)) this.takeItem(c, under, true);
  }

  /** Gọi mỗi tick: thả bom khi động tác ném của người chơi tới lúc rời tay. */
  private updateBombThrow() {
    for (const h of this.humans) {
      if (!h.bombThrowAt || this.time < h.bombThrowAt) continue;
      h.bombThrowAt = 0;
      const p = h.c;
      if (!p.alive || !p.hasBomb || p.current !== 'bomb') continue;
      if (this.dropItem(p, 'bomb', 7.5, true)) this.ui(p, 'msg', '<small>Đã ném lõi</small>', 1.2);
    }
  }

  /**
   * Súng nằm dưới chân (trong PICKUP_FEET m) để đổi khi bấm G: ưu tiên súng cùng ô với khẩu đang vứt (`slot`),
   * không có thì súng của ô đang trống. Không tính bom.
   */
  private pickupCandidate(c: Character, slot: Slot = c.current): GroundItem | null {
    if (this.groupGuns) return null;
    let best: GroundItem | null = null, bestScore = -Infinity;
    for (const it of this.ground.list) {
      const def = it.w.def;
      if (def.kind === 'bomb') continue;
      if (def.slot !== slot && c.slots[def.slot]) continue;
      const d = Math.hypot(it.pos.x - c.pos.x, it.pos.z - c.pos.z);
      if (d > PICKUP_FEET || Math.abs(it.pos.y - c.pos.y) > 1.6) continue;
      const score = (def.slot === slot ? 10 : 0) - d;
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
      this.bombKnownByDefense = false;
      this.ui(c, 'msg', '<small>Đã nhặt lõi</small>', 1.2);
      // Phe Phòng thủ không có thông báo nhặt bom; bot phe Thủ nào tận mắt thấy người nhặt thì radio cho đội, không ai
      // thấy thì thôi (người dùng 2026-12-14)
      const saw = this.chars.find((d) => !d.human && d.alive && d.side !== 'attack' && d.team !== c.team
        && seeEnemy(this.boxes, d.eye(_eye), d.yaw, c.pos, c.height(), Infinity, (a, b) => this.smokeBlocks(a as THREE.Vector3, b as THREE.Vector3)));
      if (saw) this.teamRadio(saw, 'They picked up the core', null, true, 'Địch đã nhặt lõi!');
      this.charSound(c, 'click', 1300);
      return true;
    }
    const slot = def.slot as 'primary' | 'secondary';
    if (c.slots[slot] && !swap) return false;
    this.ground.remove(it);
    if (c.slots[slot]) this.dropItem(c, slot, 2.5);
    c.slots[slot] = it.w;
    if (swap || !c.human) {
      if (c.current !== slot) c.lastSlot = c.current;
      c.current = slot;
      c.drawEnd = this.time + def.drawTime;
      c.reloadEnd = 0;
      c.scope = 0;
    }
    this.charSound(c, 'click', 1300);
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
      const fresh = (i: GroundItem) => !(i.droppedBy === c.id && this.time - i.droppedAt < AUTO_PICKUP.regrabDelay);
      // Bom: phe Tấn công đi ngang qua là nhặt, không cần bấm E (bán kính rộng hơn súng)
      const it = (c.side === 'attack' && !c.hasBomb
        ? this.ground.nearest(c.pos.x, c.pos.y, c.pos.z, AUTO_PICKUP.bombRadius, (i) => i.w.def.kind === 'bomb' && fresh(i))
        : null)
        ?? this.ground.nearest(c.pos.x, c.pos.y, c.pos.z, AUTO_PICKUP.gunRadius, (i) =>
          i.w.def.kind !== 'bomb' && fresh(i) && !c.slots[i.w.def.slot]);
      if (it) this.takeItem(c, it, false);
    }
  }

  // ───────────────────────── Lựu đạn ─────────────────────────

  private throwGrenade(c: Character) {
    const w = c.slots.grenade;
    c.pinPulled = false;
    if (!w || (this.inf && !this.inf.canShoot(c)) || (this.vuc && !this.vuc.canShoot(c))) return;
    const type = w.def.id as GrenadeId;
    const i = c.grenades.indexOf(type);
    if (i < 0) return;
    c.grenades.splice(i, 1);
    this.attackEndsGuard(c);
    if (this.gunGame) c.ggNadeAt = this.time;
    c.eye(_eye);
    dirFromAngles(c.yaw, c.pitch + 0.06, _dir);
    const speed = 4 + 15 * c.throwStrength;
    // Làm tròn như khi gửi qua mạng: máy khách tự mô phỏng quả lựu y hệt máy chủ phòng
    const vel = round3(_v.copy(_dir).multiplyScalar(speed).addScaledVector(c.vel, 0.9));
    const o = throwOrigin(_eye, _dir, THROW.offset, this.boxes);
    const origin = round3(new THREE.Vector3(o.x, o.y, o.z));
    this.grenades.throw(c, type, origin, vel);
    this.presentThrow(c, type);
    // Ai ném lựu (người chơi hay đồng đội) cũng hô "Fire in the hole!" bằng giọng tiếng Anh (người dùng 2026-12-21)
    if (!this.ffa && ((!this.teamDm && !this.inf) || c.human || (this.inf && Math.random() < TDM.nadeCallChance && this.infTalk?.radioFree('human', this.time)) || (this.teamDm && Math.random() < TDM.nadeCallChance && this.tdmRadioFree(c.team)))) this.teamRadio(c, 'Fire in the hole!', null, true, `Ném ${NADE_VI[type]}!`, false);
    this.emit({ t: 'nade', c: c.id, ty: type, o: v3(origin, 1000), v: v3(vel, 1000), l: c.throwStrength < 0.6 ? 1 : undefined });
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

  /** Hiển thị động tác ném lựu (mọi máy). */
  presentThrow(c: Character, type: GrenadeId, lob = c.throwStrength < 0.6) {
    if (c.isPlayer || this.isSpectating(c)) { this.viewmodel.throwGrenade(type, lob); this.audio.whoosh(); }
    this.audio.click(c.isPlayer ? null : c.pos, 600);
  }

  /** Bot ném lựu đang cầm theo hướng nhìn, lực 0..1 (bot đứng yên lúc ném). */
  throwFor(c: Character, strength = 1) { c.throwStrength = strength; this.throwGrenade(c); }

  /** Lựu chớp và lựu mồi đang bay (lựu mồi trông như chớp: bot địch có thể bị lừa quay mặt đi). */
  flashesInAir() { return this.grenades.projectiles.filter((p) => p.type === 'luuChop' || p.type === 'luuMoi'); }

  /** Có lựu mồi đang bắn gần điểm này không (BotWorld: bot không nghe được bước chân / gỡ bom bị át). */
  decoyNear(x: number, z: number) { return this.grenades.decoyNear(x, z, this.time); }

  /**
   * Hệ số âm lượng tiếng bước chân / gỡ bom người chơi nghe được: lựu mồi đang bắn gần tai mình hoặc gần nguồn
   * thì tiếng bị át gần hết (gỡ bom: tắt hẳn tiếng tích tắc).
   */
  private decoyMask(pos: THREE.Vector3): number {
    const ear = this.camera.position;
    return this.grenades.decoyNear(ear.x, ear.z, this.time) || this.grenades.decoyNear(pos.x, pos.z, this.time) ? 0.2 : 1;
  }

  /**
   * Lựu mồi bắn giả một phát (mọi máy tự mô phỏng): tiếng súng của khẩu người ném đang mang, nghe như người thật bắn.
   * Máy chủ / chơi đơn: ghi tiếng súng như của chính người ném → bot địch nghe thấy, báo đội, đi kiểm tra.
   */
  private onDecoyShot(pos: THREE.Vector3, owner: Character, gun: WeaponId) {
    const def = WEAPONS[gun];
    if (pos.distanceTo(this.camera.position) < 90) this.audio.shot(def.sound, pos.clone(), def.id);
    if (this.mode === 'client') return;
    this.sounds.push({ pos: pos.clone(), radius: def.sound === 'silenced' ? SOUND.silenced : def.soundRadius, team: owner.team, sourceId: owner.id, time: this.time, kind: 'shot', shotSound: def.sound });
  }

  /** Lựu mồi đang bay trúng thẳng người (không phải đồng đội): mất 1 máu, quả lựu bật ngược lại. Mỗi quả tính một lần. */
  private decoyHits() {
    for (const p of this.grenades.projectiles) {
      if (p.type !== 'luuMoi' || p.hit || p.vel.lengthSq() < 9) continue;
      for (const c of this.chars) {
        if (!c.alive || c === p.owner || c.team === p.owner.team) continue;
        if (Math.hypot(p.pos.x - c.pos.x, p.pos.z - c.pos.z) > 0.38 || p.pos.y < c.pos.y || p.pos.y > c.pos.y + c.height()) continue;
        p.hit = true;
        p.vel.x *= -0.3; p.vel.z *= -0.3;
        this.applyDamage(p.owner, c, WEAPONS.luuMoi, GRENADE_RULES.decoyHitDamage, 1, 'chest', 0, true);
        break;
      }
    }
  }

  /** Chấm giả trên radar của đội `team`: lựu mồi của địch vừa bắn (trông như chấm của chính người ném). */
  private decoyBlips(team: Team) {
    return this.grenades.decoys
      .filter((d) => d.owner.team !== team && this.time - d.lastShot < GRENADE_RULES.decoyBlip)
      .map((d) => ({ c: d.owner, x: d.pos.x, z: d.pos.z }));
  }

  /** Hiển thị lựu nổ (mọi máy: máy khách tự mô phỏng quả lựu nên tự gọi). */
  private presentDetonate(type: GrenadeId, pos: THREE.Vector3, fizzled: boolean) {
    _n.set(0, 1, 0);
    if (type === 'luuNo') {
      this.effects.blast('he', pos, this.floorUnder(pos));
      this.effects.burst(pos, _n, 0x453d34, 24, 7, 0.035, 0.8);   // đất đá vụn
      this.audio.explosion(pos.clone(), false);
      const d0 = pos.distanceTo(this.camera.position);
      if (d0 < 20) this.shake = Math.max(this.shake, 0.6 * (1 - d0 / 20));
    } else if (type === 'luuChop') {
      this.effects.blast('flash', pos, this.floorUnder(pos));
      this.audio.flashbang(pos.clone());
    } else if (type === 'luuChay') {
      this.effects.blast(fizzled ? 'fizzle' : 'ignite', pos, this.floorUnder(pos));
    } else if (type === 'luuMoi') {
      // Hết giờ: nổ lách tách nhỏ
      this.effects.blast('decoy', pos, this.floorUnder(pos));
      if (pos.distanceTo(this.camera.position) < 40) this.audio.shot('pistol', pos.clone());
    }
  }

  private onDetonate(type: GrenadeId, pos: THREE.Vector3, owner: Character, fizzled: boolean) {
    const t = this.time;
    this.presentDetonate(type, pos, fizzled);
    if (this.mode === 'client') return;
    if (this.vuc) { if (type === 'luuNo') this.vuc.blast(owner, pos); return; }   // không gây sát thương cho đồng đội
    if (type === 'luuNo') {
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      const src = _w.set(pos.x, pos.y + 0.3, pos.z);
      let damaged = 0;
      for (const c of this.chars) {
        // Tử chiến / Vua súng: ai cũng là địch (trước đây cùng 'đội' trang phục thì lựu không gây sát thương)
        if (!c.alive || (c !== owner && !areOpponents(owner, c, this.ffa))) continue;
        const target = c.sightFeet(_v); target.y += c.sightHeight() * 0.6;
        const d = target.distanceTo(src);
        if (d > GRENADE_RULES.heRadius || !lineOfSight(this.boxes, src, target)) continue;
        const dmg = GRENADE_RULES.heDamage * Math.pow(1 - d / GRENADE_RULES.heRadius, 1.2);
        if (c.team !== owner.team) damaged++;
        this.applyDamage(owner, c, WEAPONS.luuNo, dmg, 0.575, 'chest', 0);
      }
      this.inf?.rescueBlast(owner, pos);
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged, fizzled }, t);
    } else if (type === 'luuChop') {
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      const src = _w.set(pos.x, pos.y + 0.15, pos.z);
      let blinded = 0;
      for (const c of this.chars) {
        if (!c.alive || (this.inf && c !== owner && c.team === owner.team)) continue;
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
        if (dur > 1.5) this.ui(c, 'ringing', Math.min(3, dur * 0.6));
        if (c.team !== owner.team && dur >= LINEUPS.flashMinBlind) blinded++;
      }
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded, damaged: 0, fizzled }, t);
    } else if (type === 'luuKhoi') {
      // Tiếng khói bung: phe kia nghe thấy → biết sắp bị ập vào khu này
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged: 0, fizzled }, t);
    } else if (type === 'luuChay') {
      this.sounds.push({ pos: pos.clone(), radius: SOUND.nade, team: owner.team, sourceId: owner.id, time: t, kind: 'nade' });
      this.brains[owner.team].nadeResult(owner, type, pos, { blinded: 0, damaged: 0, fizzled }, t);
    } else if (type === 'luuMoi') {
      // Tự nổ nhỏ khi hết tiếng: tối đa decoyDamage máu khi đứng sát ngay trên quả lựu
      const src = _w.set(pos.x, pos.y + 0.2, pos.z);
      for (const c of this.chars) {
        // Tử chiến / Vua súng: ai cũng là địch (trước đây cùng 'đội' trang phục thì lựu không gây sát thương)
        if (!c.alive || (c !== owner && !areOpponents(owner, c, this.ffa))) continue;
        const target = _v.set(c.pos.x, c.pos.y + 0.3, c.pos.z);
        const d = target.distanceTo(src);
        if (d > GRENADE_RULES.decoyRadius || !lineOfSight(this.boxes, src, target)) continue;
        const dmg = Math.round(GRENADE_RULES.decoyDamage * (1 - d / GRENADE_RULES.decoyRadius));
        if (dmg >= 1) this.applyDamage(owner, c, WEAPONS.luuMoi, dmg, 1, 'legs', 0, true);
      }
    }
  }

  /** Lửa: gây sát thương theo thời gian (không tính giáp). */
  private fireDamage(dt: number) {
    for (const c of this.chars) {
      if (!c.alive) continue;
      const f = this.grenades.fireAt(c.pos.x, c.pos.y, c.pos.z);
      if (this.inf && !(this.inf.isZombie(c) && f && this.inf.isHuman(f.owner))) { this.fireAcc.delete(c.id); continue; }
      if (!f || (f.owner !== c && !areOpponents(f.owner, c, this.ffa))) { this.fireAcc.delete(c.id); continue; }
      const acc = (this.fireAcc.get(c.id) ?? 0) + GRENADE_RULES.fireDps * dt;
      const whole = Math.floor(acc);
      this.fireAcc.set(c.id, acc - whole);
      if (whole > 0) {
        // Kêu đau khi bị cháy (thay tiếng rè), mỗi người cách nhau ~0,7–1,1 giây; quái vật Đại Dịch thì không kêu
        if (!this.inf?.isZombie(c) && this.time >= (this.painAt.get(c.id) ?? 0)) {
          this.painAt.set(c.id, this.time + 0.7 + Math.random() * 0.4);
          this.charSound(c, 'pain', 0);
        }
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

  /** Tháo / lắp ống giảm thanh: tiếng vặn theo đúng nhịp tay, xong thì báo cho người chơi. */
  private stepMuffle(c: Character, dt: number) {
    const m = c.muffle;
    if (!m) return;
    const t = this.time, len = m.end - m.start;
    for (const f of muffleBeats((t - dt - m.start) / len, (t - m.start) / len, !!m.w.suppressorOff)) this.charSound(c, 'click', f);
    if (c.tickMuffle(t)) this.ui(c, 'msg', `<small>${m.w.suppressorOff ? 'Đã tháo ống giảm thanh' : 'Đã lắp ống giảm thanh'}</small>`, 1.2);
  }
  startReload(c: Character) {
    if (c.startReload(this.time)) {
      this.charSound(c, 'reload');
      this.sounds.push({ pos: c.pos.clone(), radius: SOUND.reload, team: c.team, sourceId: c.id, time: this.time, kind: 'reload' });
    }
  }

  tryFire(c: Character, _press: boolean) {
    if (this.match.phase === 'freeze' || !c.canFire(this.time)) return;
    if ((this.inf && !this.inf.canShoot(c)) || (this.vuc && !this.vuc.canShoot(c))) return;
    this.attackEndsGuard(c);
    const def = c.weapon.def;
    if (def.kind === 'grenade' || def.kind === 'bomb') return;
    if (!def.automatic && !c.semiReady && c.human) return;
    c.semiReady = false;
    if (def.kind === 'knife') { this.melee(c); return; }
    if (def.spinUp?.hold) { c.trigAt = this.time; if (c.spin < 1) return; }   // súng 6 nòng: quay đủ đà mới ra đạn
    this.fireBullet(c);
    if (def.burst && c.weapon.burstMode) {
      c.burstLeft = Math.min(2, c.weapon.mag);
      c.burstNext = this.time + 0.055;
      c.nextFire = this.time + 0.5;
    }
  }

  /** Các viên còn lại của loạt 3 viên. */
  private updateBurst() {
    for (const c of this.chars) {
      if (c.burstLeft <= 0) continue;
      if (!c.alive || c.weapon.mag <= 0 || !c.weapon.burstMode || !c.weapon.def.burst) { c.burstLeft = 0; continue; }
      if (this.time >= c.burstNext) {
        this.fireBullet(c);
        c.burstLeft--;
        c.burstNext = this.time + 0.055;
        c.nextFire = Math.max(c.nextFire, this.time + 0.45);
      }
    }
  }

  /** Mã phát súng: mọi viên của một phát (súng săn) chung một mã. */
  private shotNo = 0;
  private fireBullet(c: Character, fanning = false) {
    if ((this.inf && !this.inf.canShoot(c)) || (this.vuc && !this.vuc.canShoot(c))) return;
    this.shotNo++;
    if (c.isPlayer) this.aim?.shot();
    const t = this.time;
    const w = c.weapon;
    const def = shotDefinition(w.def, w.suppressorOff);
    if (!this.ffa || this.gunGame) w.mag--;   // Vua súng tốn đạn, phải nạp (người dùng 2026-12-23)
    if (c.isReloading(t)) c.reloadEnd = 0; // súng nạp từng viên: bắn thì ngừng nạp
    const [ry, rp] = patternAt(def, c.recoil);
    const baseInacc = c.inaccuracy() + (fanning ? def.fan?.spread ?? 0 : 0);
    c.recoil += w.suppressorOff ? 1.15 : 1;
    // Súng quay nòng: bắn liền mạch thì nhanh dần, ngừng bắn là quay về chậm
    if (def.spinUp && !def.spinUp.hold) {
      const gap = t - c.lastShotTime;
      c.spin = gap < 0.3 ? Math.min(1, c.spin + gap / def.spinUp.time) : 0;
    }
    c.lastShotTime = t;
    // Súng bắn rất nhanh (từ 1000 viên/phút): trừ phần lẻ của nhịp 1/60 giây, không thì tốc độ thật thấp hơn thông số cả chục phần trăm
    const late = def.rpm >= FAST_RPM ? t - c.nextFire : 0, from = late > 0 && late < STEP * 2 ? c.nextFire : t;
    c.nextFire = from + 60 / (fanning && def.fan ? def.fan.rpm : currentRpm(def, c.spin, c.scope > 0)) / (this.vuc?.fireRate(c) ?? 1);
    // Súng bắn tỉa: bắn xong bỏ ống, kéo khóa nòng rồi ngắm lại
    if (def.scope && c.scope > 0 && !def.scope.keep) { c.rescopeLevel = c.scope; c.rescopeAt = c.nextFire; c.scope = 0; }
    c.eye(_eye);
    const pellets = def.pellets ?? 1;
    const inaccTh = Math.random() * Math.PI * 2, inaccR = baseInacc * Math.sqrt(Math.random());
    let end = new THREE.Vector3();
    const fx: ShotFx = { imp: [], blood: [] };
    for (let k = 0; k < pellets; k++) {
      let yawOff = Math.cos(inaccTh) * inaccR, pitchOff = Math.sin(inaccTh) * inaccR;
      if (def.pelletSpread) {
        const th = Math.random() * Math.PI * 2, r = def.pelletSpread * Math.sqrt(Math.random());
        yawOff += Math.cos(th) * r; pitchOff += Math.sin(th) * r;
      }
      dirFromAngles(c.yaw - ry * DEG + yawOff * DEG, c.pitch + rp * DEG + pitchOff * DEG, _dir);
      end = this.traceShot(c, def, _eye, _dir, k === 0, fx);
      if (c.isPlayer) this.aim?.bullet(end);
    }

    this.presentShot(c, def, end, fx);
    this.emit({ t: 'shot', c: c.id, w: def.id, e: v3(end), i: fx.imp, b: fx.blood, p: fx.pen, z: fx.arc, u: w.suppressorOff ? 1 : undefined });
    this.sounds.push({ pos: c.pos.clone(), radius: def.sound === 'silenced' ? SOUND.silenced : def.soundRadius, team: c.team, sourceId: c.id, time: t, kind: 'shot', shotSound: def.sound });
    // Bắn không giảm thanh: hiện trên radar phe địch vài giây (để chấm giả của lựu mồi trông như người bắn thật)
    if (def.sound !== 'silenced') { const foe: Team = c.team === 'blue' ? 'orange' : 'blue'; this.spotted[foe].set(c.id, Math.max(t, this.spotted[foe].get(c.id) ?? 0)); }
  }

  /** Hiển thị một phát bắn (mọi máy): lỗ đạn, máu, vệt đạn, lửa đầu nòng, tiếng súng. */
  presentShot(c: Character, def: WeaponDef, end: THREE.Vector3, fx: ShotFx) {
    for (const p of fx.pen ?? []) {
      this.effects.pierce(_v.set(p[0] as number, p[1] as number, p[2] as number), _n.set(p[3] as number, p[4] as number, p[5] as number), p[6] as string, !!p[7]);
    }
    for (const i of fx.imp) {
      _v.set(i[0] as number, i[1] as number, i[2] as number);
      _n.set(i[3] as number, i[4] as number, i[5] as number);
      this.effects.impact(_v, _n, i[6] as any);
      if (i[7] && _v.distanceTo(this.camera.position) < 25) {
        if (i[6] === 'water') this.audio.splash(_v.clone(), 0.32);
        else this.audio.impact(_v.clone(), i[6] as string);
      }
    }
    if (this.settings.hitFx === 'on') {
      for (const b of fx.blood) if (b[6] === 2) { this.effects.burst(_v.set(b[0], b[1], b[2]), _n.set(b[3], b[4], b[5]), b[7] ? 0xffb030 : 0x3a3e44, b[7] ? 9 : 6, b[7] ? 4 : 2.4, b[7] ? 0.05 : 0.06); } else this.effects.burst(_v.set(b[0], b[1], b[2]), _n.set(b[3], b[4], b[5]), TEAM_HIT[b[6] ? 'orange' : 'blue'], b[7] ? 10 : 6, 2, 0.05);
    }
    if (fx.arc?.length) {
      for (const a of fx.arc) this.effects.arcs.add(_v.fromArray(a, 0), _n.fromArray(a, 3), def.tracer ?? 0x9fe0ff);
      if (_v.fromArray(fx.arc[0], 0).distanceTo(this.camera.position) < 40) this.audio.zap(_v.clone(), false);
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
      this.shotTrail(c, def, muzzle, end, fx, !c.isPlayer || !!def.tracer || Math.random() < 0.35);
      // Ánh lửa đầu nòng chiếu lên cảnh xung quanh (tường, đất) như khi bot bắn
      if (def.sound !== 'silenced') this.effects.muzzleLight(muzzle);
      // Khói mỏng đầu nòng (mức Cao / Cực cao)
      if (!def.forge || def.id === 'forge_cannon' || def.id === 'forge_drum') this.effects.muzzleSmoke(muzzle, _dir.copy(end).sub(muzzle).normalize());
      this.audio.shot(def.sound, null, def.id);
    } else {
      model.muzzleWorld(muzzle);
      this.shotTrail(c, def, muzzle, end, fx, true);
      if (!this.isSpectating(c) && def.sound !== 'silenced' && def.id !== 'forge_flame' && def.id !== 'forge_ray') {
        const big = def.kind === 'shotgun' || def.kind === 'sniper' || (def.kind === 'rifle' && def.sound === 'heavy');
        this.effects.muzzleFlash(muzzle, this.camera, _dir.copy(end).sub(muzzle).normalize(), big);
      }
      this.audio.shot(def.sound, this.isSpectating(c) ? null : muzzle, def.id);
    }
  }

  /** Vệt của một phát bắn. Súng lò rèn và súng được cường hóa (ấn của Vượt ải) có hình riêng; `plain`: súng thường thì có vẽ vệt đạn lần này không. */
  private shotTrail(c: Character, def: WeaponDef, from: THREE.Vector3, end: THREE.Vector3, fx: ShotFx, plain: boolean) {
    const show = this.vucStage?.visuals, light = show ? lightOf(this.vuc, c) : null, own = def.id === 'forge_flame' || def.id === 'forge_crossbow';
    show?.statShot(c, def, end);
    if (show && def.forge) {
      show.forgeShot(def.id, c, from, end, [...fx.imp.map((i) => ({ x: +i[0], y: +i[1], z: +i[2], wall: true })), ...fx.blood.map((b) => ({ x: b[0], y: b[1], z: b[2], wall: false }))]);
      if (def.id === 'forge_cannon') this.audio.explosion(end.clone(), false);
    }
    if (own) return;   // luồng lửa và mũi tên thay hẳn vệt đạn
    if (show && light) show.lightShot(light, c, from, end);
    if (plain || light) this.effects.tracer(from, end, light ? LIGHT_GUNS[light].tracer : def.tracer);
  }

  private shapeCheck: ShapeCheck = (b, o, d, tIn, tOut, n) => this.effects.surfaces?.shapeHit(b, o, d, tIn, tOut, n);

  /** Một đường đạn (có xuyên vật mỏng). Trả về điểm cuối để vẽ vệt đạn. */
  private traceShot(c: Character, def: WeaponDef, eye: THREE.Vector3, dir: THREE.Vector3, sound: boolean, fx: ShotFx): THREE.Vector3 {
    // Hộp thô (tán cây, sạp, thùng…) đối chiếu với hình thật: không có “diện tích ảo” chặn đạn / để lỗ giữa không trung
    const grid = this.effects.surfaces;
    const waterHit = this.water.hitDistance(eye, dir, def.range);
    let floorY = 0;
    if (waterHit !== null && eye.y + dir.y * waterHit < -0.005 && eye.y >= 0) {
      const atFloor = _v.copy(eye).addScaledVector(dir, -eye.y / dir.y);
      // Hồ/kênh thấp hơn y=0: điểm trên mặt phẳng này có thể nằm ở giữa khoảng nước.
      if (this.water.hitDistance(atFloor, _n.set(0, -1, 0), 4) !== null) floorY = -Infinity;
    }
    const tr = traceBullet(this.boxes, eye, dir, def.range, def.penetration, grid ? this.shapeCheck : undefined, floorY, def.wallPierce);
    let maxT = tr.stopT;
    let victim: Character | null = null, group: HitGroup = 'chest';
    const ff = this.inf ? false : this.teamDm ? TDM.friendlyFire : this.settings.ff === 'on';
    for (const o of this.chars) {
      if (!o.alive || o === c || (!ff && !areOpponents(c, o, this.ffa))) continue;
      // Loại nhanh theo khoảng cách tới tia
      _v.copy(o.pos).sub(eye);
      const along = _v.dot(dir);
      if (along < 0 || along > maxT + 1) continue;
      for (const hb of o.hitboxes()) {
        const tt = rayAABB(eye, dir, hb.box, maxT);
        if (tt >= 0 && tt < maxT) { maxT = tt; victim = o; group = hb.group; }
      }
    }
    // Đại Dịch: đạn trúng lớp ký sinh trên đồng đội bị đánh dấu là cứu, không gây sát thương và không chặn đạn
    if (this.inf) for (const o of this.chars) {
      if (o === c || !o.alive || !this.inf.marked(o)) continue;
      const p = PARASITE.hitPad;
      if (o.hitboxes().some(({ box: b }) => rayAABB(eye, dir, { ...b, minX: b.minX - p, maxX: b.maxX + p, minY: b.minY - p, maxY: b.maxY + p, minZ: b.minZ - p, maxZ: b.maxZ + p }, maxT) >= 0)) this.inf.rescueShot(c, o, this.shotNo);
    }
    const beast = !victim && this.vuc?.trace(eye, dir, maxT) || null;   // quái, boss, dây kéo, kén
    if (beast) maxT = beast.t;
    let hitsWater = waterHit !== null && (waterHit < maxT || (!victim && !beast && tr.stopHit && !tr.stopHit.box && waterHit <= maxT + 0.005));
    // Bể nước (đài phun…): hộp va chạm là khối đặc cao tới thành bể, nằm trên mặt nước. Đạn dừng ở nóc hộp mà ngay
    // dưới đó có mặt nước thật → trúng nước (tóe nước, không để lỗ đạn nổi trên mặt nước).
    if (!hitsWater && !victim && !beast && waterHit !== null && tr.stopHit?.box && tr.stopHit.ny > 0.7 && waterHit - maxT < WATER_UNDER_TOP / Math.max(0.05, -dir.y)) {
      const top = _v.copy(eye).addScaledVector(dir, maxT);
      const below = this.water.hitDistance(top, _n.set(0, -1, 0), WATER_UNDER_TOP);
      if (below !== null) { hitsWater = true; }
    }
    if (hitsWater && !victim) maxT = waterHit!;
    // Xiên qua người (người với người): đi tiếp tới tường, mặt nước hoặc đủ số người; Đại Dịch giữ luật một viên một con
    const behind: { o: Character; t: number; group: HitGroup }[] = [];
    if (victim && !this.inf) {
      const stop = Math.min(tr.stopT, waterHit ?? Infinity);
      for (const o of this.chars) {
        if (!o.alive || o === victim || !areOpponents(c, o, this.ffa)) continue;
        const along = _v.copy(o.pos).sub(eye).dot(dir);
        if (along < 0 || along > stop + 1) continue;
        let t = stop, g: HitGroup | null = null;
        for (const hb of o.hitboxes()) { const tt = rayAABB(eye, dir, hb.box, t); if (tt >= maxT && tt < t) { t = tt; g = hb.group; } }
        if (g) behind.push({ o, t, group: g });
      }
      behind.sort((a, b) => a.t - b.t).splice(BODY_PIERCE.maxVictims - 1);
    }
    const reach = behind.at(-1)?.t ?? maxT;
    const decalLimit = hitsWater ? Math.min(waterHit!, tr.stopT - 0.01) : reach;
    // Lỗ đạn ở các lớp vật đã xuyên qua (vẽ lên mặt hình thật trong đoạn đạn đi qua hộp: Effects.pierce)
    for (const l of tr.layers) {
      if (l.tIn > decalLimit) break;
      const out = l.tOut < decalLimit;
      (fx.pen ??= []).push([...v3(_v.copy(eye).addScaledVector(dir, l.tIn)), ...v3(_v.copy(eye).addScaledVector(dir, Math.min(l.tOut, decalLimit))), l.box.kind, out ? 1 : 0]);
    }
    const end = new THREE.Vector3().copy(eye).addScaledVector(dir, reach);
    if (hitsWater) fx.imp.push(impactRec(_v.copy(eye).addScaledVector(dir, waterHit!), { x: 0, y: 1, z: 0 }, 'water', sound));
    if (victim) {
      for (const h of [{ o: victim, t: maxT, group }, ...behind]) {
        if (!h.o.isSpawnProtected(this.time)) fx.blood.push([...v3(_v.copy(eye).addScaledVector(dir, h.t)), ...v3(_n.copy(dir).negate()), h.o.team === 'orange' ? 1 : 0, h.group === 'head' ? 1 : 0]);
        // Bắn xuyên: đạn đã đi qua ít nhất một vật trước khi trúng (biểu tượng xuyên vật trên bảng hạ gục)
        const wallbang: Pierce = h.o !== victim ? 'body' : tr.layers.some((l) => l.tOut <= h.t);   // người đứng sau: xiên qua người trước
        // Người phía sau tính như đứng ở khoảng cách người trước: phát giết người trước thì cũng giết người sau
        this.applyDamage(c, h.o, def, def.damage * traceMulAt(tr, h.t), def.armorPen, h.group, maxT, false, wallbang);
      }
      if (def.arc && this.inf) fx.arc = this.arcZombies(c, victim, def, end);
    } else if (beast) {
      const hot = this.vuc!.hot(beast);
      if (def.arc) fx.arc = this.vuc!.arc(c, beast, def, end);
      fx.blood.push([...v3(end), ...v3(_n.copy(dir).negate()), 2, hot ? 1 : 0]);
      this.vuc!.shot(c, beast, def, traceMulAt(tr, beast.t), dir);
    } else if (!hitsWater && tr.stopHit) {
      fx.imp.push(impactRec(end, { x: tr.stopHit.nx, y: tr.stopHit.ny, z: tr.stopHit.nz }, tr.stopHit.box?.kind ?? 'floor', sound));
    }
    if (def.forge && this.vuc) end.copy(this.vuc.forge.shot(c, def, beast, dir, end) ?? end);   // súng lò rèn: xuyên, nổ, phun, dội sóng
    return end;
  }

  /** Lươn Điện trong Đại Dịch: điện nảy từ con vừa trúng sang các con đứng gần mà không bị tường chắn. Trả về các tia để vẽ. */
  private arcZombies(c: Character, vic: Character, def: WeaponDef, at: THREE.Vector3): number[][] {
    const a = def.arc!, d = (o: Character) => o.pos.distanceTo(vic.pos), chest = (o: Character) => ({ x: o.pos.x, y: o.pos.y + 1.05, z: o.pos.z });
    const near = this.chars.filter((o) => o !== vic && o.alive && this.inf!.isZombie(o) && !o.isSpawnProtected(this.time) && d(o) <= a.range && lineOfSight(this.boxes, chest(vic), chest(o)))
      .sort((x, y) => d(x) - d(y)).slice(0, a.count);
    const from = v3(at), out: number[][] = [];
    this.quietHit = true;
    for (const o of near) { const p = chest(o); out.push([...from, ...v3(_v.set(p.x, p.y, p.z))]); this.applyDamage(c, o, def, def.damage * a.mul, 1, 'chest', 0, true); }
    this.quietHit = false;
    return out;
  }
  /** Đang tính tia điện nảy: chỉ báo tiếng / dấu trúng khi hạ gục, không thì mỗi phát kêu bốn lần. */
  private quietHit = false;

  /** Bắt đầu đòn đâm: động tác kéo về rồi thọc tới, sát thương tính lúc lưỡi đâm ra. */
  private startStab(h: Human) {
    const t = this.time, c = h.c;
    c.nextFire = t + KNIFE_HEAVY_TIME + 0.15;
    c.lastShotTime = t;
    this.ui(c, 'vm', 'knifeSwing', true);
    h.stabAt = t + KNIFE_HEAVY_TIME * 0.4;
  }

  /** heavy = đòn đâm (chuột phải), tầm ngắn hơn. Sau lưng thì chém hay đâm đều chết ngay ({@link MELEE}). */
  private melee(c: Character, heavy = false) {
    const t = this.time;
    this.attackEndsGuard(c);
    if (!heavy) {
      c.nextFire = t + 60 / c.weapon.def.rpm;
      c.lastShotTime = t;
    }
    let slash: (number | string)[] | null = null;
    dirFromAngles(c.yaw, c.pitch, _dir);
    c.eye(_eye);
    if (this.vuc?.stab(c, _eye, _dir, heavy ? MELEE.stabRange : c.weapon.def.range, heavy)) { this.presentMelee(c, heavy, null); this.emit({ t: 'melee', c: c.id, h: heavy ? 1 : 0, s: null }); return; }
    const range = heavy ? MELEE.stabRange : c.weapon.def.range;
    let best: Character | null = null, bestT = range, grp: HitGroup = 'chest';
    const wall = raycastWorld(this.boxes, _eye, _dir, bestT);
    if (wall) bestT = wall.t;
    const ff = this.inf ? false : this.teamDm ? TDM.friendlyFire : this.settings.ff === 'on';
    for (const o of this.chars) {
      if (!o.alive || o === c || (!ff && !areOpponents(c, o, this.ffa))) continue;
      for (const hb of o.hitboxes()) {
        // Hộp nới rộng cho dễ chém
        const b = { ...hb.box, minX: hb.box.minX - 0.15, maxX: hb.box.maxX + 0.15, minZ: hb.box.minZ - 0.15, maxZ: hb.box.maxZ + 0.15 };
        const tt = rayAABB(_eye, _dir, b, bestT);
        if (tt >= 0 && tt < bestT) { bestT = tt; best = o; grp = hb.group === 'head' ? 'chest' : hb.group; }
      }
    }
    if (best) {
      const back = Math.cos(best.yaw - c.yaw) > MELEE.backCos;
      const def = c.weapon.def;
      const dmg = back ? MELEE.back : heavy ? MELEE.stab : def.damage;
      this.applyDamage(c, best, def, dmg, def.armorPen, grp, bestT);
    } else {
      slash = this.wallMark(c, range);
    }
    this.presentMelee(c, heavy, slash);
    this.emit({ t: 'melee', c: c.id, h: heavy ? 1 : 0, s: slash });
  }

  /**
   * Chỗ lưỡi dao / vuốt của `c` chạm mặt hình thật trong tầm, theo hướng nhìn; null: không chạm. Qua mặt nước thì trả điểm trên mặt
   * nước (loại 'water': chỉ toé nước), không để vết dưới nước (người dùng 2026-12-25).
   */
  wallMark(c: Character, range: number): (number | string)[] | null {
    dirFromAngles(c.yaw, c.pitch, _dir);
    c.eye(_eye);
    const water = this.water.hitDistance(_eye, _dir, range), hit = this.effects.surfaces?.along(_eye, _dir, range, _n);
    if (water !== null && (hit == null || water < hit + WATER_TIE)) return impactRec(_v.copy(_eye).addScaledVector(_dir, water), { x: 0, y: 1, z: 0 }, 'water', false);
    if (hit == null) {   // chỉ chạm tán lá: lá bay, không để vết
      const leaf = this.effects.surfaces?.along(_eye, _dir, range, _n, true);
      return leaf == null ? null : impactRec(_v.copy(_eye).addScaledVector(_dir, leaf), _n, 'foliage', false);
    }
    // Mắt cũng ở dưới mặt nước (ngồi chỗ sâu): tia không cắt mặt nước nhưng chỗ chạm vẫn ngập
    if (this.water.hitDistance(new THREE.Vector3().copy(_eye).addScaledVector(_dir, hit).setY(_eye.y + _dir.y * hit + UNDER_WATER), _w.set(0, -1, 0), UNDER_WATER + WATER_TIE) !== null) return null;
    const wall = raycastWorld(this.boxes, _eye, _dir, range);
    const kind = wall?.box?.kind ?? (Math.abs(_n.y) > 0.7 ? 'floor' : 'wall');
    return impactRec(_v.copy(_eye).addScaledVector(_dir, hit), _n, kind, false);
  }

  /** Hiển thị nhát dao (mọi máy): động tác, tiếng, vết dao trên tường. */
  presentMelee(c: Character, heavy: boolean, slash: (number | string)[] | null) {
    if (!heavy && (c.isPlayer || this.isSpectating(c))) this.viewmodel.knifeSwing(false);
    this.audio.shot('knife', c.isPlayer ? null : c.pos);
    if (!slash) return;
    const at = new THREE.Vector3(slash[0] as number, slash[1] as number, slash[2] as number);
    _n.set(slash[3] as number, slash[4] as number, slash[5] as number);
    const kind = slash[6] as any;
    if (kind === 'water') {
      this.effects.impact(at, _n, 'water');
      if (at.distanceTo(this.camera.position) < 25) this.audio.splash(c.isPlayer ? null : at, 0.32);
      return;
    }
    this.effects.slash(at, _n, kind, heavy);
    if (kind === 'foliage') { this.audio.impact(at, kind); return; }
    if (at.distanceTo(this.camera.position) < 25) this.audio.knifeWall(c.isPlayer ? null : at, kind === 'car' || kind === 'truck' || kind === 'moto');
  }

  /** Gây sát thương; raw = bỏ qua vùng trúng và giáp (lửa). */
  private applyDamage(att: Character, vic: Character, def: WeaponDef, base: number, armorPen: number, group: HitGroup, dist: number, raw = false, wallbang: Pierce = false) {
    if (this.inf) { this.inf.damage(att, vic, def, base, armorPen, group, dist, raw, !!wallbang); return; }
    if (this.vuc) return;   // PvE: đồng đội không làm nhau mất máu
    if (!vic.alive || vic.isSpawnProtected(this.time)) return;
    if (this.aim && att !== vic) { if (!this.aim.counts(group === 'head')) return; if (isGun(def)) this.aim.hit(this.shotNo); }
    // Vua súng — sự kiện Chỉ headshot: đạn chỉ gây sát thương khi trúng đầu; lựu và dao vẫn bình thường
    if (this.ggEventNow === 'headshot_only' && att !== vic && (def.slot === 'primary' || def.slot === 'secondary') && group !== 'head') return;
    const enemyHit = areOpponents(att, vic, this.ffa);
    if (att !== vic && !enemyHit && !raw) base *= 0.5; // bắn trúng đồng đội: nửa sát thương
    const r = raw ? { health: Math.floor(base), armor: 0 }
      : computeDamage({ base, armorPen, rangeMod: def.rangeMod, distance: dist, group, armor: vic.armor, helmet: vic.helmet });
    const dealt = Math.min(r.health, Math.max(0, vic.health));
    // Vua súng — sự kiện Hút máu: hồi một nửa sát thương gây ra (tự gây sát thương thì không)
    if (this.ggEventNow === 'lifesteal' && att !== vic && dealt > 0 && att.alive) att.health = Math.min(100, att.health + dealt * GUN_GAME_EVENTS.lifestealRatio);
    const hadHelmet = vic.helmet;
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
    if (enemyHit) att.damageDealt += Math.min(r.health, Math.max(0, vic.health + r.health));
    // Nạn nhân chỉ biết HƯỚNG bị bắn (sai số như nghe), không biết chính xác vị trí kẻ bắn
    if (!this.match.practice && !this.deathmatch && enemyHit) this.brains[vic.team].report(att, this.guessFrom(vic, att), this.time, 'hurt');
    const killed = vic.health <= 0;
    if (att !== vic) this.ui(att, 'hit', group === 'head', killed, group === 'head' && hadHelmet && !killed && !raw, dealt);
    this.ui(vic, 'hurt', att.pos.x, att.pos.z, raw ? 1 : 0); // lửa: không phát tiếng trúng đòn (đã có tiếng kêu đau)
    if (killed) this.kill(att, vic, def, group === 'head' && !raw, wallbang);
  }

  private kill(att: Character | null, vic: Character, def: WeaponDef, head: boolean, wallbang: Pierce = false) {
    vic.alive = false;
    vic.health = 0;
    vic.deaths++;
    vic.deathTime = this.time;
    if (att && att !== vic) this.killerOf.set(vic.id, att.id); else this.killerOf.delete(vic.id);
    vic.vel.set(0, 0, 0);
    this.cancelAction(vic);
    // Rơi bom và súng tốt nhất
    const hadBomb = vic.hasBomb;
    if (vic.hasBomb) this.dropItem(vic, 'bomb', 1, false, true);
    // Hạ người cầm bom: đội hạ biết bom rơi chỗ đó (bot phe Thủ ra canh bom)
    if (hadBomb && att && att !== vic && att.team !== vic.team) {
      this.brains[att.team].onEnemyBombDrop();
      this.bombKnownByDefense = true;
      this.pingDroppedBomb(att);
    }
    if (!this.match.practice && !this.deathmatch) {
      if (vic.slots.primary) this.dropItem(vic, 'primary', 1.5);
      else if (vic.slots.secondary) this.dropItem(vic, 'secondary', 1.5);
    }
    let assister: Character | null = null;
    if (att && areOpponents(att, vic, this.ffa)) {
      att.kills++;
      att.roundKills++;
      if (head) att.headshots++;
      if (this.deathmatch) {
        this.brains[vic.team].botOf(vic)?.decisions.death(vic.id, this.time);
        this.brains[att.team].botOf(att)?.decisions.kill(att.id, this.time);
        if (this.gunGame) this.ggKill(att, def, vic, wallbang);
        if (this.soloTalk && this.match.phase === 'live') this.soloSay(this.soloTalk.kill(this.time, att.id, vic.id, att.roundKills, this.soloRanked()));
        if (this.teamDm) {
          if (tdmKillScores(att, vic, this.match.phase)) this.match.score[att.team]++;
          let best = 0;
          for (const [id, dmg] of vic.damageThisRound) {
            const a = id === att.id || dmg < 40 ? undefined : this.chars.find((c) => c.id === id);
            if (!a || a.team === vic.team) continue;
            a.assists++;
            if (dmg > best) { best = dmg; assister = a; }
          }
          // Bot báo bộ đàm vừa hạ ở đâu, đồng đội gần đó báo người ngã; thỉnh thoảng gõ chat
          if (!att.human) this.brains[att.team].killCall(this, att, vic);
          this.brains[vic.team].mateDownCall(vic);
          if (!att.human && TDM.streakChat.includes(att.roundKills)) this.tdmType(att, 'streak', 'all');
          else if (!vic.human && Math.random() < TDM.deathChatChance) this.tdmType(vic, 'death', 'all');
        }
      } else {
        att.money = addMoney(att.money, def.killReward);
        this.ui(att, 'money', def.killReward);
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
        if (!this.match.practice) {
          this.brains[att.team].forget(vic.id);
          const guess = this.guessFrom(vic, att);
          this.brains[vic.team].report(att, guess, this.time, 'hurt');
          this.brains[vic.team].onDeath(this, this.bots.filter((b) => b.c.team === vic.team), vic, att, guess);
          this.brains[att.team].onKill(att, this);
          if (!this.deathmatch && att.team !== vic.team) this.deadCheer(att, head);
        }
      }
    }
    if (!this.deathmatch && att && att !== vic && att.team === vic.team) {
      att.money = Math.max(0, att.money - TEAMKILL_PENALTY);
      this.ui(att, 'msg', `<span style="color:#ff6b5b">Bạn đã hạ đồng đội</span><small>Phạt -$${TEAMKILL_PENALTY}</small>`, 2.5);
    }
    this.presentKill(att, vic, def, head, assister, wallbang);
    this.emit({ t: 'kill', a: att?.id ?? 0, v: vic.id, w: def.id, h: head ? 1 : 0, as: assister?.id ?? 0, p: wallbang === 'body' ? 2 : wallbang ? 1 : 0 });
    if (att?.isPlayer && vic !== att) this.aim?.down(vic, head);
  }

  /** Hiển thị một lần hạ gục (mọi máy): bảng hạ gục, biểu tượng, bảng sát thương, thông báo. */
  presentKill(att: Character | null, vic: Character, def: WeaponDef, head: boolean, assister: Character | null, wallbang: Pierce = false) {
    if (this.aim) { if (att?.isPlayer && vic !== att) this.audio.killSound(1, head); return; }   // hạ liên tục: chỉ tiếng, không bảng, không huy hiệu
    // Biểu tượng hạ gục: của mình, hoặc của người đang được xem khi mình đã chết
    if (att && areOpponents(att, vic, this.ffa) && (att.isPlayer || this.isSpectating(att))) {
      // Đại Dịch: người chơi có huy hiệu riêng (infectionBadges.ts) thay biểu tượng đếm mạng
      if (this.inf && att.isPlayer) {
        // Quái hạ Hero cũng gửi kill bằng dao. Huy hiệu cào của đòn đó do heroDown xử lý.
        if (att.team === 'blue') {
          const means = def.kind === 'grenade' ? 'grenade' : def.kind === 'knife' ? 'knife' : 'gun';
          const hero = means === 'knife' && this.inf.slot(att).hero;
          this.infHud?.badge({ by: hero ? 'hero' : 'human', target: 'zombie', means, head, lethal: true }, vic.id);
        }
      } else if (!this.inf) this.hud.killBanner(att, head, !this.deathmatch);
      this.audio.killSound(att.roundKills, head);
      // Tử chiến: xướng chuỗi hạ gục (killstreak.ts) cho người chơi trên máy này
      if (this.deathmatch && !this.inf && att.isPlayer) {   // Đại Dịch có thông báo riêng
        const call = streakCall(this.streak, { time: this.time, streak: att.roundKills, head, knife: def.kind === 'knife',
          firstOfMatch: this.chars.reduce((n, c) => n + c.kills, 0) === 1 });
        if (call) {
          this.audio.streakSting(call.level);
          // Giọng xướng riêng (file); chưa tải được thì dùng giọng máy
          const file = STREAK_VOICE[call.text];
          setTimeout(() => void this.audio.playAnnouncer(file).then((ok) => { if (!ok) this.announce(call.text); }), 180);
          this.hud.message(`<span class="streak-call l${call.level}">${call.text.replace('!', '').toUpperCase()}</span>`, 1.6);
        }
      }
    }
    if (this.deathmatch && vic.isPlayer) this.streak = newStreak();
    const hero = this.inf && att && this.inf.isHero(att) ? this.inf.slot(att).hero : null;   // Hero hạ: biểu tượng kiếm của Hero
    this.hud.kill(att && att !== vic ? att : null, vic, def.id, head, !!att?.isPlayer || vic.isPlayer || !!assister?.isPlayer, assister, wallbang, hero ? heroIcon(hero) : !this.inf || !att ? '' : att.team === 'orange' ? CLAW : def.kind === 'knife' ? KNIFE : '');
    if (this.inf) return;   // Đại Dịch có thông báo và bảng riêng (infectionHud.ts)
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

  private resetSpectate() { this.spec.reset(); this.specPickAt = -Infinity; }

  /** Đã chết: những người mình được xem lúc này; null là đang ở chỗ mình (còn sống, sắp hồi sinh, 1,5 giây đầu xem xác mình). */
  private spectatePool(): Character[] | null {
    const p = this.player;
    if (p.alive) return null;
    if (this.ggDuel) {
      const pool = this.chars.filter((c) => c.alive && this.ggDuel!.has(c.id));
      if (pool.length) return pool;
    }
    if (this.inf && this.inf.role(p) === 'eliminated' && this.time - p.deathTime > SPECTATE_AFTER) {
      // Chỉ xem phe mình: Hero ngã xem phe người, zombie bị kết liễu xem zombie. Phe mình không còn ai đang sống thì ở lại xác mình
      const inf = this.inf, me = inf.slot(p), pool = this.chars.filter((c) => c.alive && inf.rules.sameSide(me, inf.slot(c)));
      if (pool.length) return pool;
    }
    if (this.vuc) { const up = this.vuc.up(); return up.length ? up : null; }
    if (this.deathmatch || this.match.phase === 'over' || this.time - p.deathTime < SPECTATE_AFTER) return null;
    return this.chars.filter((c) => c.alive && c.team === p.team);
  }

  private spectateTarget(): Character {
    const pool = this.spectatePool();
    if (!pool) return this.player;
    // Vòng đã kết thúc: người đang xem chết vì bom nổ thì camera ở lại chỗ họ, bấm chuột mới sang người khác
    const stay = this.match.phase === 'end' && !this.inf && !this.vuc ? this.chars.find((c) => c.id === this.spec.id) : null;
    const on = stay ?? this.spec.of(this.chars, pool);
    if (on) return on;
    // Cả đội bị hạ: đứng ở xác người bị hạ cuối cùng
    const last = this.chars.filter((c) => c.team === this.player.team).reduce((a, c) => (c.deathTime > a.deathTime ? c : a), this.player);
    this.spec.id = last.id;
    return last;
  }

  /** Đã chết: chuột trái sang đồng đội tiếp theo, chuột phải về người trước; cả lúc đếm ngược hết vòng. */
  private spectateInput(inp: InputSource) {
    const dir = inp.wasClicked() ? 1 : inp.wasRightClicked() ? -1 : 0, pool = dir ? this.spectatePool() : null;
    if (!dir || !pool?.length) return;
    this.spectateTarget();   // chốt người đang xem rồi mới bước
    this.spec.step(this.chars, pool, dir);
    this.specPickAt = this.time;
  }

  /** Đội người chơi không còn ai sống. */
  private teamLost() {
    return !this.chars.some((c) => c.alive && c.team === this.player.team);
  }

  /**
   * Camera xác: đứng yên sau lưng xác (chỉ lùi rất chậm, tối đa 0,8 m), không bay vòng.
   * 1,5 giây đầu quay nhanh nhưng êm về phía kẻ vừa hạ; sau đó giữ nguyên hướng nhìn.
   */
  deathCam = { id: -1, yaw: 0, pitch: -0.6, back: 0 };
  private updateDeathCam(v: Character, dt: number) {
    const dc = this.deathCam;
    if (dc.id !== v.id) { dc.id = v.id; dc.yaw = v.yaw; dc.pitch = -0.6; dc.back = 0; }
    dc.back = Math.min(0.8, dc.back + dt * 0.12);
    // Chỗ đặt camera: sau lưng, cao hơn xác; lùi lại nếu vướng tường/mái
    const body = _w.copy(this.camera.position); body.y += 1;
    _dir.set(Math.sin(v.yaw) * 2.5, 1.2, Math.cos(v.yaw) * 2.5);
    const want = _dir.length() * (1 + dc.back / 2.5);
    _dir.normalize();
    const hit = raycastWorld(this.boxes, body, _dir, want);
    const dist = hit ? Math.max(0.6, hit.t - 0.3) : want;
    this.camera.position.copy(body).addScaledVector(_dir, dist);
    // Hướng nhìn: về kẻ hạ (1,5 giây đầu), không thì về hướng bị bắn
    if (this.time - v.deathTime < 1.5) {
      const k = this.chars.find((c) => c.id === this.killerOf.get(v.id));
      const tgt = k ? _n.set(k.pos.x, k.pos.y + k.eyeHeight(), k.pos.z)
        : this.time - v.lastHurtTime < 3 ? _n.set(v.lastHurtFrom.x, v.lastHurtFrom.y + 1.4, v.lastHurtFrom.z) : null;
      if (tgt) {
        _v.copy(tgt).sub(this.camera.position);
        const ty = Math.atan2(-_v.x, -_v.z);
        const tp = Math.max(-1.1, Math.min(0.5, Math.atan2(_v.y, Math.hypot(_v.x, _v.z))));
        const r = Math.min(1, dt * 6);
        dc.yaw += wrapAngle(ty - dc.yaw) * r;
        dc.pitch += (tp - dc.pitch) * r;
      }
    }
    this.camera.rotation.set(dc.pitch, dc.yaw, 0, 'YXZ');
  }

  /**
   * Số đồng đội đã chết đang xem nhân vật `view`. Bot chết xem người chơi nếu người chơi còn sống,
   * không thì chia đều theo id cho đồng đội còn sống; người chơi đã chết thì tính là đang xem `view`.
   */
  private viewerCount(view: Character): number {
    if (this.deathmatch || !view.alive) return 0;
    const team = this.player.team;
    const alive = this.chars.filter((c) => c.alive && c.team === team);
    if (!alive.length) return 0;
    let n = 0;
    for (const c of this.chars) {
      if (c.alive || c.team !== team) continue;
      if (c.isPlayer) { if (view !== c) n++; continue; }
      if (this.watchedBy(c) === view) n++;
    }
    return n;
  }

  /**
   * Đồng đội còn sống mà bot đã chết `c` đang "xem": người chơi cùng đội nếu còn sống,
   * không thì chia theo id cho đồng đội còn sống. null nếu đội hết người.
   */
  private watchedBy(c: Character): Character | null {
    const alive = this.chars.filter((o) => o.alive && o.team === c.team);
    if (!alive.length) return null;
    const human = alive.find((o) => o.isPlayer);
    return human ?? alive[c.id % alive.length];
  }

  /**
   * Bot chết ping địch như người đang xem: chỉ khi đồng đội nó đang xem thật sự NHÌN THẤY địch
   * (trong tầm nhìn, không vướng tường, không khói) thì ping đúng vị trí địch lúc đó; không thấy thì im.
   * Mỗi bot chết tối đa 1 ping / 4 giây, một địch không bị ping lại trong 5 giây.
   */
  private deadBotPings(t: number) {
    if (this.deathmatch || this.match.phase !== 'live' || t - this.deadSpotAt < 0.4) return;
    this.deadSpotAt = t;
    for (const d of this.chars) {
      if (d.alive || d.human || t - d.deathTime < 2 || t - (this.deadPingAt.get(d.id) ?? -1e9) < 4) continue;
      const w = this.watchedBy(d);
      if (!w) continue;
      w.eye(_eye);
      dirFromAngles(w.yaw, w.pitch, _dir);
      let best: Character | null = null, bestD = Infinity;
      for (const e of this.chars) {
        if (!e.alive || e.team === d.team || t - (this.deadPingEnemyAt.get(e.id) ?? -1e9) < 5) continue;
        _w.set(e.pos.x, e.pos.y + 1.3, e.pos.z);
        _v.copy(_w).sub(_eye);
        const dist = _v.length();
        if (dist > 80 || _v.dot(_dir) / dist < HUMAN_SIGHT_COS) continue;
        if (!lineOfSight(this.boxes, _eye, _w) || this.grenades.smokeBlocks(_eye, _w, this.time)) continue;
        if (dist < bestD) { bestD = dist; best = e; }
      }
      if (!best) continue;
      this.deadPingAt.set(d.id, t);
      this.deadPingEnemyAt.set(best.id, t);
      const label = `${d.name} (đã chết): Địch`;
      this.addPing(d, new THREE.Vector3(best.pos.x, 1.2, best.pos.z), 'enemy', label);
      this.pingBeep(d, true);
      if (bestD > 6) this.deadSay(d, `Enemy ${this.brains[d.team].placeName(best.pos.x, best.pos.z)}!`,
        `Địch ở ${placeVi(this.brains[d.team].placeName(best.pos.x, best.pos.z))}!`, 3);
      this.spotted[d.team].set(best.id, Math.max(t, this.spotted[d.team].get(best.id) ?? 0));
    }
  }

  /** Một bot đã chết của đội `team` (người chết lâu nhất trước), hoặc null. */
  private deadBotOf(team: Team): Character | null {
    return this.chars.filter((c) => !c.alive && !c.human && c.team === team).sort((a, b) => a.deathTime - b.deathTime)[0] ?? null;
  }

  /**
   * Bot đã chết gõ chat đội (khung chat chữ, không phải bộ đàm — người dùng 2026-12-22). `_en` giữ để đối chiếu nghĩa.
   * Cả đội cách nhau tối thiểu `gap` giây.
   */
  private deadSay(c: Character, _en: string, vi: string, gap = 4) {
    if (this.deathmatch || this.match.practice || this.time - this.deadChatAt[c.team] < gap) return;
    this.deadChatAt[c.team] = this.time;
    this.showChat(c, vi, 'team');
  }

  /** Bot chết cổ vũ khi đồng đội còn sống hạ địch: hạ liên tiếp, clutch, hạ trúng đầu. */
  private deadCheer(att: Character, head: boolean) {
    const d = this.deadBotOf(att.team);
    if (!d || this.match.phase !== 'live') return;
    const aliveMates = this.chars.filter((c) => c.alive && c.team === att.team).length;
    const enemiesLeft = this.chars.filter((c) => c.alive && c.team !== att.team).length;
    const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    let line: [string, string];
    if (att.roundKills >= 3) line = pick<[string, string]>([[`${att.name}, you're on fire!`, `${att.name} đang cháy quá!`], ['What a spray, keep going!', 'Đỉnh quá, tiếp đi!']]);
    else if (aliveMates === 1 && enemiesLeft > 0) line = pick<[string, string]>([[`You got this, ${att.name}! ${enemiesLeft} left!`, `Cố lên ${att.name}! Còn ${enemiesLeft} tên!`], ['Clutch it! I believe in you!', 'Clutch đi! Tin bạn đấy!']]);
    else if (head) line = pick<[string, string]>([['Nice headshot!', 'Headshot đẹp!'], ['Clean one!', 'Gọn ghê!']]);
    else if (Math.random() < 0.45) line = pick<[string, string]>([['Nice one!', 'Ngon!'], ['Good kill!', 'Hạ đẹp!'], ['Let\'s go!', 'Đi thôi!']]);
    else return;
    this.deadSay(d, line[0], line[1], 3);
  }

  private isSpectating(c: Character) {
    return this.running && this.spectateTarget() === c && !c.isPlayer;
  }

  private hints(p: Character) {
    if (this.vuc) { this.hud.hint(''); return; }
    if (!p.alive || this.buyMenu.open) { this.hud.hint(''); return; }
    if (p.action) { this.hud.hint(''); return; }
    const it = p.current === 'primary' || p.current === 'secondary' ? this.pickupCandidate(p) : null;
    if (it) { this.hud.hint(`G: đổi lấy ${it.w.def.name}`); return; }
    if (p.side === 'defend' && this.canDefuse(p)) { this.hud.hint(`Giữ E để gỡ lõi${p.kit ? ' (có bộ gỡ lõi: 5 giây)' : ' (10 giây)'}`); return; }
    if (p.hasBomb && this.canPlant(p)) { this.hud.hint('Giữ E để đặt lõi'); return; }
    this.hud.hint('');
  }

  private render(alpha: number, dt: number) {
    if (this.running && this.chars.length) {
      const view = this.spectateTarget();
      const p = this.player;
      if (this.vuc) this.updateYard(this.vuc);
      this.vucStage?.frame(dt, view, alpha);
      const film = !!this.vucStage?.scene;
      this.postfx.glow = film ? 0.45 : 1;
      // Camera
      const eyeH = view.eyeHeight();
      this.camera.position.lerpVectors(view.prevPos, view.pos, alpha);
      const scoped = view.alive && view.scope > 0 && !!view.weapon.def.scope;
      // Ngắm qua thước ngắm (súng máy): chỉ phóng nhẹ, vẫn thấy súng và tâm, không che ống kính
      const lens = scoped && view.weapon.def.scope!.sight !== 'iron';
      // Kính điểm đỏ: không che đen màn hình như ống ngắm, chỉ khung kính mỏng + chấm đỏ
      const dot = lens && view.weapon.def.scope!.sight === 'dot';
      const fov = scoped ? view.weapon.def.scope!.fov[view.scope - 1] : this.settings.fov;
      if (this.camera.fov !== fov && !film) { this.camera.fov = fov; fitView(this.camera); this.shadows.updateFrustums(); }
      if (!view.alive) {
        this.updateDeathCam(view, dt);
      } else {
        this.deathCam.id = -1;
        // Quỳ khi đặt / gỡ bom: chỉ hạ camera (viewmodel.kneelDrop), không đổi va chạm hay luật
        this.camera.position.y += eyeH - this.viewmodel.kneelDrop;
        const [ry, rp] = patternAt(view.weapon.def, view.recoil);
        // Camera theo nửa độ giật (như CS: đạn đi xa hơn tâm khi xả)
        let yaw = view.yaw - ry * DEG * 0.5, pitch = view.pitch + rp * DEG * 0.5;
        // Bom nổ khi mình đang xem đồng đội: quay êm về quả bom để thấy vụ nổ; bấm chuột đổi người thì theo mắt người đó
        const sinceBoom = this.time - this.boom.at;
        if (!p.alive && this.match.phase === 'end' && sinceBoom < 8 && this.specPickAt < this.boom.at) {
          _v.copy(this.boom.pos).sub(this.camera.position);
          const k = Math.min(1, sinceBoom / 0.8), e = k * k * (3 - 2 * k);
          yaw += wrapAngle(Math.atan2(-_v.x, -_v.z) - yaw) * e;
          pitch += (Math.atan2(_v.y + 1, Math.hypot(_v.x, _v.z)) - pitch) * e;
        }
        // Đặt bom: camera cúi dần nhìn xuống bom trên đất (chỉ hình, không đổi hướng ngắm của nhân vật)
        const look = this.viewmodel.plantLook;
        if (look > 0) {
          // Quay nhìn vào bom dưới đất (bom thấp hơn tâm PLANT_LOOK_BELOW), trộn êm theo look
          const w = look * look * (3 - 2 * look);
          _v.copy(this.viewmodel.lookAt).sub(this.camera.position);
          // Quỳ sát bom (gỡ bom khi đứng xa hơn chỗ đặt): mắt nhích ngang tới cách bom PLANT_BOMB_FORWARD — chỉ là hình
          const hd = Math.hypot(_v.x, _v.z);
          // Đặt sát tường: bom và người lùi khỏi tường (plantBack) nên mắt cũng lùi theo
          this.eyeBack += ((view.action?.kind === 'plant' && hd > 0.05 ? Math.max(0, PLANT_BOMB_FORWARD - hd) : 0) - this.eyeBack) * Math.min(1, dt * 10);
          if (hd > PLANT_BOMB_FORWARD || (this.eyeBack > 0.005 && hd > 0.05)) {
            const k = (hd > PLANT_BOMB_FORWARD ? 1 - PLANT_BOMB_FORWARD / hd : -this.eyeBack / hd) * w;
            this.camera.position.x += _v.x * k; this.camera.position.z += _v.z * k;
            _v.x *= 1 - k; _v.z *= 1 - k;
          }
          const ty = Math.atan2(-_v.x, -_v.z), tp = Math.atan2(_v.y, Math.hypot(_v.x, _v.z)) + PLANT_LOOK_BELOW;
          yaw += wrapAngle(ty - yaw) * w;
          pitch += (tp - pitch) * w;
        }
        this.camera.rotation.set(pitch, yaw, 0, 'YXZ');
        // Chiến Giáp chém, quái vật cào: máy quay nảy theo cú vung (tắt khi chọn giảm hiệu ứng)
        const blow = this.inf && !this.infHud?.reduced ? this.inf.look(view) : null;
        if (blow?.swing && !blow.bomb) { const [x, y, z] = isHeroForm(blow.form) ? heroKick(blow.form, blow.swing) : beastKick(blow.form, blow.swing); this.camera.rotation.x += x; this.camera.rotation.y += y; this.camera.rotation.z += z; }
      }
      if (this.shake > 0) {
        this.camera.rotation.x += (Math.random() - 0.5) * this.shake * 0.05;
        this.camera.rotation.y += (Math.random() - 0.5) * this.shake * 0.05;
        this.shake = Math.max(0, this.shake - dt * 1.5);
      }
      if (film) this.vucStage!.camera();
      this.camera.updateMatrixWorld();
      this.vmCamera.quaternion.identity();

      // Nhân vật (địch đang dưới tâm ngắm có viền đỏ mảnh)
      const aimed = view.alive && !this.mapOpen ? this.aimTarget(view) : null;
      setOutlineScale(this.camera.fov, this.renderer.domElement.clientHeight || window.innerHeight);
      this.selfModel = null;
      bodyWorld.boxes = this.boxes; bodyWorld.surfaces = this.effects.surfaces;
      for (const c of this.chars) {
        const m = this.models.get(c.id)!;
        if ('light' in m) { m.light = lightOf(this.vuc, c) ?? flashOf(this.vuc, c); m.bandageEnd = this.vuc?.slots.get(c.id)?.heal?.until ?? -1; }
        if (this.inf && 'creature' in m) { m.creature = this.inf.look(c); m.creatureFar = this.camera.position.distanceTo(c.pos) > CREATURE_FAR[this.settings.quality === 'low' ? 'low' : 'normal'] - (m.creatureFar ? 1 : 0); }
        // Mình (góc thứ nhất): mô hình chỉ nằm ở lớp SELF_LAYER — camera chính / AO không thấy, camera đổ bóng thấy →
        // có bóng của mình trên đất (người dùng 2026-12-14)
        const self = c === view && c.alive && !film;
        setModelLayer(m.root, self ? SELF_LAYER : 0);
        if (self) {
          this.selfModel = { c, m };
          if ('setOutline' in m) m.setOutline(false);
          m.update(c, alpha, dt, this.time);
          continue;
        }
        if ((c.isPlayer && c.alive && !film) || this.aim?.parked(c) || (film && this.vucStage!.hides(c))) { m.root.visible = false; continue; }
        if ('setOutline' in m) m.setOutline(c === aimed);
        if (film) this.vucStage!.pose(c, () => m.update(c, alpha, dt, this.time)); else m.update(c, alpha, dt, this.time);
      }
      this.updateShieldRings(alpha, view);
      // Tay súng
      const beast = this.inf && view.alive ? this.inf.look(view) : null;
      if (this.vmCreature) this.vmCreature.calm = !!this.infHud?.reduced;
      this.vmCreature?.update(beast, view, dt, this.time, view === p ? this.frameMouse.x : 0, view === p ? this.frameMouse.y : 0);
      if (this.inf) this.meleeCues.tick(this.time);
      if (this.inf) this.infVisuals?.update(this.inf, this.time, view, view === p, !!this.infHud?.reduced, alpha);
      // Người đang biến đổi: khói xanh bốc lên từng đợt
      if (this.inf && !this.infHud?.reduced) for (const c of this.chars) if (c.alive && this.inf.turning(c) && c !== this.player && Math.random() < dt * 9)
        this.effects.burst(_v.set(c.pos.x, c.pos.y + 0.3 + Math.random() * 1.3, c.pos.z), _n.set(0, 1, 0), 0x7dff5a, 4, 1.4, 0.05);
      const showVm = view.alive && !lens && !beast && !film;
      this.viewmodel.root.visible = showVm;
      if (this.veilWarm) this.drawVeilWarm();
      if (!showVm || this.shellView !== view.id) { if (this.shellView !== -1) this.viewmodel.clearShells(); this.shellView = showVm ? view.id : -1; }
      this.viewmodel.light = lightOf(this.vuc, view) ?? flashOf(this.vuc, view);
      this.viewmodel.bandageEnd = this.vuc?.slots.get(view.id)?.heal?.until ?? -1;
      if (showVm) this.viewmodel.update(view, dt, this.time, view === p ? this.frameMouse.x : 0, view === p ? this.frameMouse.y : 0);
      // Mình đang gỡ (góc nhìn thứ nhất): tay gỡ đã vẽ quả bom → ẩn bom thật để không thấy hai quả; thôi gỡ thì hiện lại
      const vmDefusing = showVm && view.action?.kind === 'defuse';
      if (vmDefusing && this.bombMesh.visible) { this.bombMesh.visible = false; this.bombHiddenForVm = true; }
      else if (!vmDefusing && this.bombHiddenForVm) { this.bombHiddenForVm = false; if (this.bomb.state === 'planted') this.bombMesh.visible = true; }
      let vmFov = VM_FOV_BY[this.viewmodel.shownWeapon ?? ''] ?? VM_FOV;
      // Bom đặt xuống đất: FOV tay súng về FOV camera chính để bom của tay nằm đúng chỗ bom thật trên màn hình
      if (this.viewmodel.plantGround > 0) vmFov += (this.camera.fov - vmFov) * this.viewmodel.plantGround;
      if (this.vmCamera.fov !== vmFov) { this.vmCamera.fov = vmFov; this.vmCamera.updateProjectionMatrix(); }
      this.effects.gas.begin(this.camera.position, this.time);
      this.grenades.animate(this.time);
      this.updateBombVisual(dt);

      // HUD
      const sideLabel = this.vuc ? '' : this.inf ? this.infHud!.roleLabel(this.inf, p) : this.gunGame ? 'Vua súng' : this.teamDm ? `Đấu đội · ${SIDE_NAME[this.match.sideOf[p.team]]}` : this.deathmatch ? 'Tử chiến tự do' : this.match.sideOf[p.team] === 'attack' ? SIDE_NAME.attack : SIDE_NAME.defend;
      this.hud.updateTop(this.match, this.chars, p.team, view);
      const tab = !this.aim && this.input.isDown('Tab');
      this.hud.calm = this.settings.reducedFx === 'on';
      this.hud.tab(tab);
      this.hud.updateVitals(view, this.time, { label: view === p ? sideLabel : `Đang xem: ${view.name}`, hpMax: this.inf?.maxHp(view) ?? this.vuc?.hpMax(view) ?? 100, shield: this.vuc?.gifts.shieldOf(this.vuc.slot(view)) ?? 0, infinite: this.ffa && !this.gunGame, free: this.ffa, form: this.inf?.look(view)?.form ?? null });
      const k = view.weapon.def.kind;
      // Súng ngắm cũng có tâm khi chưa bật ống (khoảng hở của tâm cho thấy độ tản); dao cũng có tâm
      this.hud.setCrosshair(view.inaccuracy(), this.camera.fov, view.alive && !lens && k !== 'bomb' && !this.shopOpen && !film);
      this.hud.scope(lens && !film, dot && !film);
      this.hud.setSpectate(this.vuc ? '' : this.inf ? this.infHud!.spectateText(this.inf, p, view)
        : p.alive && p.isSpawnProtected(this.time) ? 'Đang được bảo vệ sau hồi sinh'
        : !p.alive && this.ggDuel ? `Đang xem đấu dao: ${view.name} · ${SPECTATE_HINT}`
        : !p.alive && this.deathmatch ? `Hồi sinh sau ${Math.max(0, Math.ceil(this.respawnDelay(p) - (this.time - p.deathTime)))} giây`
        : !p.alive && this.teamLost() ? 'Đội bạn đã bị hạ hết'
        : !p.alive && view !== p ? `Đang xem ${view.name} · ${SPECTATE_HINT}`
          : '');
      this.hud.setViewers(this.match.phase === 'over' ? 0 : this.viewerCount(view));
      if (this.gunGame) {
        this.ggHud?.markers(this.ggMarkers(view));
        const ev = this.ggEventNow;
        const evLeft = ev ? GUN_GAME_EVENTS.startAtSeconds[this.ggEventPlan.indexOf(ev)] + GUN_GAME_EVENTS.durationSeconds - (GUN_GAME.matchSeconds - this.match.timeLeft) : 0;
        this.ggHud?.setEvent(ev ? `${GUN_GAME_EVENTS.names[ev]} · ${Math.max(0, Math.ceil(evLeft))} giây` : '');
      }
      const picker = this.ggPicker ? { ...this.ggPicker, left: this.ggPicker.until - this.time, pick: p.ggPick[this.ggPicker.level], now: p.alive } : null;
      if (this.gunGame) this.ggHud?.update(this.chars, view, this.match.timeLeft, picker);
      else if (this.teamDm) this.ggHud?.pickerOnly(picker);
      const z = zoneAt(this.map, view.pos.x, view.pos.z);
      this.hud.setZone(z ? z.name : '');
      const diff = ({ easy: 'Dễ', normal: 'Thường', hard: 'Khó', nightmare: 'Ác mộng' })[this.botDifficulty] ?? '';
      if (this.vuc) {
        this.vucHud!.reduced = this.settings.reducedFx === 'on';
        this.vucHud!.update(this.vuc, p, view, this.camera, tab, dt, this.vucStage!.scene);
        this.vucCountdown(this.vuc);
      }
      const bots = this.online ? 'chơi online' : `bot ${diff}`;
      const mode = this.gunGame ? `Vua súng, ${bots}` : this.teamDm ? `Đấu đội, ${bots}` : this.deathmatch ? `Tử chiến, ${bots}` : `Đặt lõi, ${bots}`;
      if (this.inf) this.infHud!.reduced = this.settings.reducedFx === 'on';
      if (this.inf) this.infectionCountdown(this.inf);
      if (this.inf) this.infHud!.update(this.inf, p, view, this.camera, tab, `Đại Dịch, ${this.map.name}`, dt, alpha);
      if (this.aim) {
        this.aimHud!.update(this.aim.view());
        this.aimDot!.visible = !!this.aim.guide;
        if (this.aim.guide) placeDot(this.aimDot!, this.camera, this.aim.guide);
      }
      this.hud.scoreboard(tab && !this.inf && !this.vuc, this.chars, this.match, p.team, { mode, map: this.map.name, gunGame: this.gunGame });
      // Bom trên radar: phe Tấn công thấy bom rơi / đã đặt; phe Phòng thủ thấy bom đã đặt, còn bom rơi thì chỉ khi mình
      // hoặc đồng đội đang nhìn thấy quả bom (người dùng 2026-12-14); không thấy người đang cầm bom
      const b = this.bomb, attackView = this.match.sideOf[p.team] === 'attack';
      const dropSeen = b.state === 'dropped' && (attackView || this.chars.some((c) => c.team === p.team && this.seesBomb(c, b.pos)));
      const bombRadar = b.state === 'planted' || dropSeen ? { x: b.pos.x, z: b.pos.z, planted: b.state === 'planted' } : null;
      const radarChars = this.ffa ? [p] : this.chars;
      const spotted = (c: Character) => this.time - (this.spotted[p.team].get(c.id) ?? -10) < 2;
      this.hud.stage = this.vuc ? stageMap(this.vuc.stage, view.pos) : null;
      const crates = this.vuc ? this.vucHud!.crates(this.vuc, view) : this.inf?.cratesFor(view), foes = this.vuc ? this.vucHud!.foes(this.vuc) : [];
      this.hud.drawRadar(view, view.yaw, radarChars, spotted, bombRadar, this.pings.list, this.decoyBlips(p.team), crates, foes);
      this.pings.update(this.camera, this.camera.position);
      // Bản đồ lớn (giữ M): mở ra thì con trỏ bắt đầu ở chỗ mình đứng
      const open = this.mapOpen;
      if (open !== this.mapShown) {
        this.mapShown = open;
        this.hud.showBigMap(open);
        if (open) this.mapCursor.open(view.pos);
      }
      if (open) {
        // Xem người khác (đã chết) thì hướng nhìn của họ đổi liên tục → bản đồ xoay theo
        this.mapYaw = view.yaw;
        this.mapCursor.follow(view.pos);
      }
      if (!open) this.wheel = null;
      const wheel = this.wheel ? { dx: this.wheel.dx, dy: this.wheel.dy, side: this.match.sideOf[p.team] } : null;
      // Đã chết thì người đang xem là "mình" trên bản đồ, như minimap
      if (open) this.hud.drawBigMap(!this.ffa && view.team === p.team ? view : p, this.mapYaw, radarChars, spotted, bombRadar, this.pings.list, this.mapCursor, wheel, this.decoyBlips(p.team), crates, foes);
      // Thanh tiến trình đặt / gỡ bom
      const a = view.action;
      if (a) this.hud.progress(a.kind === 'plant' ? 'Đang đặt lõi…' : `Đang gỡ lõi…${view.kit ? ' (bộ gỡ lõi)' : ''}`, (this.time - a.start) / (a.end - a.start));
      else this.hud.progress(null);
      this.hints(p);
      const buyLeft = this.match.phase === 'freeze' ? this.match.timeLeft + RULES.buyTime : RULES.buyTime - this.match.roundElapsed;
      const kb = keybinds, B = kb.label('buy');
      const buyHint = this.match.practice ? `${B}: đổi súng · ${kb.label('aimRestart')}: làm lại · Esc: đổi bài` : this.deathmatch ? `${B}: mua súng (miễn phí)` : `${B}: mua đồ · còn ${Math.ceil(buyLeft)} giây`;
      // Tử chiến: đếm ngược trước khi bắt đầu
      if (!this.mayCount) { /* màn hình tải còn che: chưa đếm */ } else if (this.deathmatch && !this.inf && this.match.phase === 'freeze') {
        const n = Math.ceil(this.match.timeLeft);
        if (n !== this.countdownShown && n > 0) { this.countdownShown = n; this.hud.message(`${n}<small>${this.gunGame ? "Vua súng" : this.teamDm ? "Đấu đội" : "Tử chiến"} bắt đầu sau ${n} giây · ${B}: đổi súng</small>`, 1.05); this.countVoice(`num_${n}`); }
      } else if (this.deathmatch && this.countdownShown > 0) {
        this.countdownShown = 0;
        if (this.settings.voice === 'on') this.countVoice('go');
        this.hud.message(this.teamDm ? `Bắt đầu!<small>${LEVELS[p.gg.level].name} · mỗi 2 phút đổi nhóm súng</small>` : this.gunGame ? `Bắt đầu!<small>Hạ ${GUN_GAME.killsPerLevel} địch để lên cấp súng</small>` : `Bắt đầu!<small>Ai hạ nhiều nhất thắng · ${B}: mua súng mọi lúc</small>`, 1.5);
      }
      if (this.teamDm) {
        const changed = this.tdmHud?.update(p, this.match.phase === 'freeze' ? 0 : this.match.roundElapsed);
        if (changed && this.match.phase === 'live') {
          this.hud.message(`${changed}<small>Đổi nhóm súng · chết rồi bấm ${B} để chọn khẩu</small>`, 3);
          this.audio.beep(880, 0.2, 0.15);
        }
      }
      this.hud.buyHint(this.canPlayerBuy() && !this.buyMenu.open ? buyHint : '');
      if (this.buyMenu.open) {
        const cur = p.slots[p.current]?.def;
        this.buyMenu.held = cur && cur.damage > 0 && cur.kind !== 'knife' && cur.kind !== 'grenade' && cur.kind !== 'bomb' ? cur.id : (p.slots.primary ?? p.slots.secondary)?.def.id ?? null;
      }
      if (this.buyMenu.open) this.refreshBuyMenu(p, this.match.practice || this.deathmatch ? null : buyLeft);
      // Lóa mắt
      this.hud.flash(view.blindness(this.time));
      this.hud.update(dt, view, view.yaw);

      // Âm thanh: tai người nghe ở camera
      dirFromAngles(view.yaw, 0, _dir);
      this.audio.setListener(this.camera.position, _dir.x, _dir.y, _dir.z);
      this.audio.holdGun(view.alive && !view.isReloading(this.time) ? view.weapon.def.id : null);
      this.effects.setViewport(this.renderer.domElement.height, this.camera.fov);
      this.effects.gas.calm = this.settings.reducedFx === 'on';
      this.effects.gas.aoMask = this.postfx.aoOn;
      this.effects.update(dt);
    }
    if (this.running) { if (this.lobby.length) this.clearLobbyCrew(); }
    else for (const l of this.lobby) {
      const g = l.glide;
      if (g) {
        // Trượt êm (vào chậm – ra chậm) tới chỗ mới
        g.t = Math.min(1, g.t + dt / Game.LOBBY_GLIDE);
        const e = g.t < 0.5 ? 4 * g.t ** 3 : 1 - (-2 * g.t + 2) ** 3 / 2;
        const x = g.fx + (g.tx - g.fx) * e, z = g.fz + (g.tz - g.fz) * e;
        l.c.pos.set(x, g.fy + (g.ty - g.fy) * e, z);   // mặt đất dò sẵn ở hai đầu (không dò va chạm mỗi khung)
        l.c.prevPos.copy(l.c.pos);
        // Bóng: nhịp sảnh ~30 Hz lo trong lúc trượt; khung cuối vẽ lại cho khớp chỗ đứng
        if (g.t >= 1) { l.glide = undefined; this.renderer.shadowMap.needsUpdate = true; }
      }
      l.m.update(l.c, 1, dt, 0);
    }
    this.renderer.info.autoReset = false;
    this.renderer.info.reset();
    this.shadowFrame++;
    const renderTime = performance.now() / 1000;
    this.frameAvg += (Math.min(dt, 0.1) - this.frameAvg) * 0.05;
    const shadowMap = this.renderer.shadowMap;
    // Giữ nhịp tối đa khoảng 30 Hz trong trận, kể cả trên màn hình 144/240 Hz.
    // Vẫn chỉ vẽ tối đa cách một khung khi FPS thấp và xử lý ngay yêu cầu vẽ lại từ cài đặt.
    // Có nhân vật (không phải mình) đang di chuyển: bóng cũ của khung trước nằm lệch so với người → bóng của chính
    // người đó phủ lên thân ở khung không vẽ lại, nhân vật sáng tối xen kẽ từng khung (nhấp nháy khi đi, người dùng 2026-12-20).
    // Khi đó vẽ lại bóng mọi khung.
    // Phim, boss và quái con Vượt ải không nằm trong `chars` nên hỏi riêng.
    const moving = this.running && (!!this.vucStage?.lively || this.chars.some((c) => c.alive && c !== this.selfModel?.c && (c.vel.x * c.vel.x + c.vel.z * c.vel.z) > 0.01));
    const shadowDue = moving || (this.shadowFrame % 2 === 0 && renderTime + 0.001 >= this.nextShadowAt);
    // Sảnh: chỉ người đứng nhún nhẹ, cờ bay → vẽ lại bóng ~30 Hz (trước: mọi khung, 240 lần/giây ở màn 240 Hz)
    const hubDue = !this.running && renderTime + 0.001 >= this.nextShadowAt;
    if (shadowMap.enabled && (shadowMap.needsUpdate || hubDue || shadowDue)) {
      shadowMap.needsUpdate = true;
      this.nextShadowAt = moving ? renderTime : this.running && shadowDue
        ?Math.max(renderTime + 1 / 60, this.nextShadowAt + 1 / 30)
        : renderTime + 1 / 30;
      // Bóng nhiều tầng bám theo camera: chỉ dời các tầng ở khung vẽ lại bóng, để ảnh bóng và vị trí tầng khớp nhau
      this.shadows.update(this.running && !this.vucStage?.scene && this.frameAvg < SHADE_FAST);   // trong phim boss bay rất nhanh: tầng nào cũng vẽ đủ mọi khung
    }
    // Giữ cùng pha cờ khi dùng lại bản đồ bóng của khung trước.
    if (!shadowMap.enabled || shadowMap.needsUpdate) setFlagWaveTime(renderTime);
    this.sky?.position.copy(this.camera.position);
    if (this.skyMat) this.skyMat.uniforms.time.value = renderTime;
    this.mapMixer?.update(dt);
    // Vị trí mọi vật tính một lần cho cả khung; các lượt vẽ sau (bóng, mặt nước, AO, cảnh chính) dùng lại, không tính lại
    sweep(this.scene);
    this.shadeNow();
    const bodies = this.mergeBodies(shadowMap.enabled);
    this.scene.matrixWorldAutoUpdate = false;
    posesBegin();
    try {
      // Vật mới xuất hiện (nhân vật, súng rơi, lựu, lưới gộp…) phải gắn bóng nhiều tầng trước khi vẽ
      this.shadows.track(this.scene, true);
      this.renderWater(alpha, dt);
      this.postfx.render(this.running, renderTime);
    } finally { this.scene.matrixWorldAutoUpdate = true; posesEnd(); for (const b of bodies) b.unflatten(); }
    this.renderSettingsPreview();
    this.blackWatch();
  }

  private mapNow: MapScene | null = null;
  /** Thời gian trung bình một khung hình (giây). */
  private frameAvg = 1 / 60;
  private bodyShades = new WeakMap<object, BodyShade>();
  /** Gộp lưới đổ bóng của bản đồ (~50 ms, một lần). Khe Vọng đã có lưới bóng riêng, và các sân của nó ẩn hiện theo ải. */
  private shadeMap() {
    const s = this.mapNow;
    if (s && s.shade === undefined && this.renderer.shadowMap.enabled) s.shade = s.root.getObjectByName('khe-vong') ? null : StillShade.of(s.root);
  }
  /** Mỗi khung: vật nào của bản đồ vừa động hay vừa ẩn thì tách khỏi lưới gộp (lưới này còn vẽ trước độ sâu nên phải luôn khớp). */
  private shadeNow() {
    const at = this.mapNow;
    // Dựng cuối lượt chạy nháp (shadeMap); trận vào thẳng không qua chạy nháp thì dựng ở đây
    if (at && at.shade === undefined && this.running && !this.rehearsing) this.shadeMap();
    at?.shade?.sync();
  }
  /** Gộp lưới từng nhân vật trước khi vẽ (shadeMerge.ts), rồi chỉ đưa cho bộ vẽ những vật cần vẽ của họ. */
  private mergeBodies(shade: boolean): BodyShade[] {
    const budget = { left: 1 }, want = { shade, look: this.mergeLooks }, out: BodyShade[] = [];
    for (const m of this.models.values()) {
      let s = this.bodyShades.get(m);
      if (!s) this.bodyShades.set(m, s = new BodyShade(m.root));
      s.sync(budget, want);
      if (this.mergeLooks) { s.flatten(); out.push(s); }
    }
    return out;
  }
  /** Gộp cả lưới nhìn thấy của nhân vật (tắt được để so hình và tốc độ: scripts/body-merge-check.mjs). */
  private mergeLooks = true;

  /**
   * Khung xem trước ở Cài đặt (sảnh): canvas 2D trong khung, sảnh gán vào. Ảnh nhân vật được vẽ MỘT lần mỗi khi
   * khung / nhân vật / cửa sổ đổi (gán lại thuộc tính này), không vẽ mỗi khung hình. Vẽ vào render target tuyến tính
   * giống hậu kỳ nên dùng lại shader đã biên dịch (không đổi tone mapping / màu đầu ra → không sinh chương trình mới).
   */
  set settingsPreviewCanvas(cv: HTMLCanvasElement | null) {
    this.previewCanvas = cv;
    // Ảnh tĩnh: vẽ đúng một lần, chờ ~0,25 s cho mô hình nhân vật dựng xong (vẽ nhiều lần thì thấy nhân vật cử động)
    this.previewDirty = cv ? 1 : 0;
    this.previewNext = performance.now() + 250;
  }
  get settingsPreviewCanvas() { return this.previewCanvas; }
  /** Màn Bộ sưu tập (ui/gunGallery.ts) mượn bộ vẽ của game: gọi mỗi khung ở sảnh, trước khi vẽ cảnh. */
  lobbyPaint: (() => void) | null = null;
  /** Hậu kỳ đang bật: tay súng được vẽ vào bộ đệm tuyến tính, không vẽ thẳng ra màn hình. */
  get hdrOn() { return this.postfx.enabled; }
  /** Xong khi card đã dịch hết shader vừa giao (không chặn khung hình). */
  settleShaders() { return this.postfx.settle(); }
  /** Màn hình chờ: dịch shader và vẽ thử một lần khung xem trước ở Cài đặt, để mở Tâm ngắm là hiện ngay. */
  async warmPreview(crew: LobbyPerson[]) {
    this.setLobbyCrew(crew, 'right');
    this.shadows.track(this.scene);
    this.postfx.precompileScene();
    await this.postfx.settle();
    if (this.running) return;
    this.render(1, 0);
    this.setLobbyCrew(null, 'right');
  }
  private previewCanvas: HTMLCanvasElement | null = null;
  private previewDirty = 0;
  private previewNext = 0;
  private previewCam = new THREE.PerspectiveCamera(30, 1, 0.05, 200);
  private previewRT: THREE.WebGLRenderTarget | null = null;
  private previewBuf: Uint8Array | null = null;

  /** Vẽ nhân vật sảnh đầu tiên vào khung xem trước: camera trước mặt, cả người chiếm ~2/3 chiều cao khung, sáng hơn. */
  private renderSettingsPreview() {
    const cv = this.previewCanvas, l = this.lobby[0];
    if (!cv || this.running || !l || this.previewDirty <= 0) return;
    const now = performance.now();
    if (now < this.previewNext) return;
    this.previewNext = now + 150;
    const r = cv.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    const w = Math.max(8, Math.round(r.width * dpr)), h = Math.max(8, Math.round(r.height * dpr));
    if (!this.previewRT || this.previewRT.width !== w || this.previewRT.height !== h) {
      this.previewRT?.dispose();
      this.previewRT = new THREE.WebGLRenderTarget(w, h, { type: THREE.UnsignedByteType, samples: 4 });
      this.previewBuf = new Uint8Array(w * h * 4);
    }
    this.previewDirty--;
    const c = l.c, cam = this.previewCam, P = LOBBY_FRAMING.preview;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
    cam.aspect = w / h;
    cam.fov = P.fov;
    cam.position.set(c.pos.x + fx * P.dist, c.pos.y + P.camH, c.pos.z + fz * P.dist);
    cam.lookAt(c.pos.x, c.pos.y + P.lookH, c.pos.z);
    cam.updateProjectionMatrix();
    cam.updateMatrixWorld();
    const hemi = this.hemi.intensity, env = this.scene.environmentIntensity;
    this.scene.environmentIntensity = LIGHTING.environmentIntensity;   // khung xem trước sáng như nhau dù sảnh đang để map nào
    this.hemi.intensity = LIGHTING.skyIntensity * P.skyBoost;   // chỉ đổi cường độ (uniform), không sinh shader mới
    const prev = this.renderer.getRenderTarget();
    this.renderer.setRenderTarget(this.previewRT);
    this.renderer.clear();
    this.renderer.render(this.scene, cam);
    const buf = this.previewBuf!;
    this.renderer.readRenderTargetPixels(this.previewRT, 0, 0, w, h, buf);
    this.renderer.setRenderTarget(prev);
    this.hemi.intensity = hemi; this.scene.environmentIntensity = env;
    // Tone mapping ACES + sRGB trên CPU (giống đầu ra màn hình), lật dọc (WebGL gốc dưới trái)
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    const ctx = cv.getContext('2d')!, img = ctx.createImageData(w, h), out = img.data;
    const k = LIGHTING.exposure * P.exposure, lut = PREVIEW_LUT(k);
    for (let y = 0; y < h; y++) {
      const src = (h - 1 - y) * w * 4, dst = y * w * 4;
      for (let x = 0; x < w * 4; x += 4) {
        out[dst + x] = lut[buf[src + x]]; out[dst + x + 1] = lut[buf[src + x + 1]]; out[dst + x + 2] = lut[buf[src + x + 2]]; out[dst + x + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  /** Báo cho giao diện khi game tự đổi cài đặt (để lưu lại và cập nhật nút). */
  onSettingsChanged: () => void = () => {};
  private blackNext = Infinity;
  private blackCount = 0;

  private restartBlackWatch() {
    this.postfx?.resetBlackProbe();
    this.blackCount = 0;
    this.blackNext = this.settings.quality === 'low' ? Infinity : 0;
  }

  /**
   * Dò màn hình đen sau khi cấu hình vẽ thay đổi. Dừng đọc GPU khi đã thấy hình.
   * Nếu đen 3 lần liên tiếp, giảm một bậc hiệu ứng rồi kiểm tra lại.
   */
  private blackWatch() {
    const now = performance.now();
    if (now < this.blackNext) return;
    const black = this.postfx.isBlack();
    if (black === undefined) return;
    this.blackNext = black === false ? Infinity : now + 1500;
    if (black !== true) { this.blackCount = 0; return; }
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

/** Bảng tra 256 mức: giá trị tuyến tính (0..1) × độ phơi → ACES (xấp xỉ Narkowicz) → sRGB 0..255. */
const _previewLuts = new Map<number, Uint8Array>();
function PREVIEW_LUT(exposure: number): Uint8Array {
  const key = Math.round(exposure * 1000);
  let t = _previewLuts.get(key);
  if (t) return t;
  t = new Uint8Array(256);
  for (let i = 0; i < 256; i++) {
    const v = (i / 255) * exposure * 0.6;
    const a = Math.min(1, Math.max(0, (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14)));
    const srgb = a <= 0.0031308 ? a * 12.92 : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
    t[i] = Math.round(srgb * 255);
  }
  _previewLuts.set(key, t);
  return t;
}
