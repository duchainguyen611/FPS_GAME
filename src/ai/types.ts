import type { Vector3 } from 'three';
import type { Character, Team } from '../game/character';
import type { GroundItem } from '../game/items';
import type { GrenadeId, ShotSound, Slot } from '../game/weapons';
import type { AABB } from '../world/collision';
import type { MapData, SiteId } from '../world/mapData';
import type { NavGrid } from '../world/nav';
import type { SoundKind } from './perception/hearing';

export type Difficulty = 'easy' | 'normal' | 'hard' | 'nightmare';

export interface SoundEvent { pos: Vector3; radius: number; team: Team; sourceId: number; time: number; kind: SoundKind; shotSound?: ShotSound }

export type { SiteId };

/** Những gì cả hai đội biết về quả bom. */
export interface BombView {
  state: 'none' | 'carried' | 'dropped' | 'planted';
  carrier: Character | null;
  pos: Vector3;
  site: SiteId | null;
  defuser: Character | null;
  /** Bom đã đặt: chỗ quả bom nằm thật (trước mũi chân người đặt); `pos` là chỗ người đặt đứng. */
  spot?: { x: number; z: number };
}

/** Ai cũng là địch của nhau trong trận này không. */
export const isFfa = (w: Pick<BotWorld, 'deathmatch' | 'ffa'>) => w.ffa ?? !!w.deathmatch;

export interface BotWorld {
  /** Chế độ hồi sinh, không có bom. */
  readonly deathmatch?: boolean;
  /** Ai cũng là địch. Bỏ trống: như `deathmatch` (Đấu đội: deathmatch = true, ffa = false). */
  readonly ffa?: boolean;
  /**
   * Luật chế độ điều khiển thay não bot trong nhịp này (Vua súng: cầm dao lao vào chém, cấp Lựu đạn đứng ném).
   * Trả true thì bot bỏ qua phần tự nghĩ / tự đi của nó.
   */
  modeControl?(c: import('../game/character').Character, dt: number): boolean;
  time: number;
  boxes: AABB[];
  nav: NavGrid;
  map: MapData;
  chars: Character[];
  sounds: SoundEvent[];
  phase: 'freeze' | 'live' | 'end';
  roundElapsed: number;
  /** Giây còn lại của vòng / của bom. */
  timeLeft: number;
  bombTimeLeft: number;
  bomb: BombView;
  items: GroundItem[];
  tryFire(c: Character, press: boolean): void;
  startReload(c: Character): void;
  switchWeapon(c: Character, slot: Slot): void;
  /** Bắt đầu đặt bom / gỡ bom (giữ yên tại chỗ). */
  startAction(c: Character, kind: 'plant' | 'defuse'): boolean;
  cancelAction(c: Character): void;
  pickupItem(c: Character, item: GroundItem): boolean;
  /** Ném quả lựu đang cầm theo hướng nhìn hiện tại, lực 0..1. */
  throwFor(c: Character, strength: number): void;
  /** Lựu chớp và lựu mồi (trông như chớp) đang bay: bot quay mặt đi khi đồng đội ném chớp, hoặc thấy địch ném. */
  flashesInAir(): { pos: Vector3; owner: Character; age: number; type: GrenadeId }[];
  smokeBlocks(a: Vector3, b: Vector3): boolean;
  /** Có lựu mồi đang bắn gần điểm này không (tiếng súng giả át tiếng bước chân, gỡ bom). Không bắt buộc: thế giới giả trong test có thể không có. */
  decoyNear?(x: number, z: number): boolean;
  inFire(x: number, y: number, z: number): boolean;
  inBombsite(x: number, z: number): SiteId | null;
  /** Ném bom về hướng yaw (không bắt buộc: thế giới giả trong test có thể không có). */
  dropBomb?(c: Character, yaw: number): boolean;
}

export interface DiffParams {
  react: [number, number];  // giây
  aimSpeed: number;         // hệ số bám mục tiêu (1/s)
  initialError: number;     // độ lệch ban đầu (độ)
  errorDecay: number;       // tốc độ chỉnh tâm (1/s)
  jitter: number;           // rung tay (độ)
  headChance: number;
  recoilComp: number;       // 0..1
  counterStrafe: number;    // xác suất dừng lại để bắn
  fireTolerance: number;    // độ dễ dãi khi bóp cò
  maxTurn: number;          // độ/giây
  vision: number;           // tầm nhìn (m)
  utility: number;          // mức dùng lựu đạn 0..1
  throwErr: number;         // sai số khi ném lựu (độ)
}

const HARD: DiffParams = { react: [0.2, 0.3], aimSpeed: 13, initialError: 4, errorDecay: 5.5, jitter: 0.25, headChance: 0.75, recoilComp: 0.9, counterStrafe: 0.95, fireTolerance: 1.3, maxTurn: 650, vision: 90, utility: 1, throwErr: 0.5 };

export const DIFFICULTY: Record<Difficulty, DiffParams> = {
  easy: { react: [0.6, 0.8], aimSpeed: 5, initialError: 10, errorDecay: 1.8, jitter: 1.3, headChance: 0.08, recoilComp: 0, counterStrafe: 0.35, fireTolerance: 2.6, maxTurn: 300, vision: 55, utility: 0.2, throwErr: 5 },
  normal: { react: [0.35, 0.5], aimSpeed: 8, initialError: 7, errorDecay: 3.2, jitter: 0.6, headChance: 0.35, recoilComp: 0.55, counterStrafe: 0.75, fireTolerance: 1.8, maxTurn: 450, vision: 75, utility: 0.6, throwErr: 2 },
  hard: HARD,
  nightmare: { ...HARD, react: [0, 0], initialError: 0, jitter: 0, headChance: 1, recoilComp: 1, counterStrafe: 1, throwErr: 0 },
};
