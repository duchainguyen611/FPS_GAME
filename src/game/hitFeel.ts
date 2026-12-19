/**
 * Cảm giác bắn trúng (người dùng 2026-12-19: "để game không dễ chán" — mục 11). Số liệu chỉnh ở đây.
 */
export const HIT_FEEL = {
  /** Dấu trúng phóng to theo sát thương: tỉ lệ = min + (max − min) × min(1, sát thương / dmgFull). */
  markerMin: 0.8,
  markerMax: 1.5,
  dmgFull: 60,
  /** Thời gian (giây) hiện dấu trúng: thường / hạ gục. */
  markerTime: 0.15,
  killMarkerTime: 0.5,
  /** Chiếu chậm khi người chơi hạ địch cuối cùng của vòng (chỉ chơi đơn): tốc độ và thời gian thật (ms). */
  slowmoScale: 0.3,
  slowmoMs: 1100,
};

/** Tỉ lệ dấu trúng theo sát thương. */
export function markerScale(dmg: number): number {
  const k = Math.max(0, Math.min(1, dmg / HIT_FEEL.dmgFull));
  return HIT_FEEL.markerMin + (HIT_FEEL.markerMax - HIT_FEEL.markerMin) * k;
}

/** Có chiếu chậm không: chơi đơn, trận thường, người chơi hạ, và đội kia không còn ai sống. */
export function wantsSlowmo(o: { online: boolean; practice: boolean; deathmatch: boolean; byPlayer: boolean; enemiesAlive: number }): boolean {
  return !o.online && !o.practice && !o.deathmatch && o.byPlayer && o.enemiesAlive === 0;
}
