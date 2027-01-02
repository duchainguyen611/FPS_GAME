import type { BossLayer } from './bossSynth';

/** Tiếng nhận điểm cá nhân. Một tiếng bật ngắn rồi ngân sáng, không phụ thuộc cao độ của đòn đánh. */
export const POINT_SOUND: BossLayer[] = [
  { type: 'bandpass', at: 0, dur: 0.065, f0: 2900, f1: 5500, gain: 0.18, attack: 0.002 },
  { type: 'sine', at: 0, dur: 0.105, f0: 720, f1: 1310, gain: 0.19, attack: 0.008 },
  { type: 'sine', at: 0.065, dur: 0.39, f0: 1570, f1: 1540, gain: 0.18, attack: 0.006 },
  { type: 'sine', at: 0.065, dur: 0.22, f0: 3590, f1: 3530, gain: 0.055, attack: 0.003 },
];
