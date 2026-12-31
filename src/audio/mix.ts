/**
 * Bộ trộn êm tai của Vượt ải: súng mình, súng đồng đội, tiếng chiêu, giọng boss không tranh nhau (người dùng 2026-12-31: "rối tai quá").
 * Thứ tự ưu tiên: giọng boss, tiếng báo chiêu, tiếng đánh, súng mình, rồi mới tới súng đồng đội. Chế độ khác không dùng.
 */
export type Bus = 'own' | 'squad' | 'world' | 'skill' | 'voice';
export type Duck = 'voice' | 'radio' | 'warn' | 'strike';
export const BUSES: readonly Bus[] = ['own', 'squad', 'world', 'skill', 'voice'];
type Levels = Record<Bus, number>;

export const CALM = {
  /** Độ to thường ngày của từng nhóm (1: như các chế độ khác). */
  base: { own: 0.6, squad: 0.3, world: 0.6, skill: 0.85, voice: 1 } as Levels,
  /** Lúc có tiếng này thì các nhóm nhỏ xuống còn bấy nhiêu phần; nhiều tiếng cùng lúc thì lấy mức nhỏ nhất, không nhân dồn. */
  duck: {
    voice: { own: 0.45, squad: 0.3, world: 0.45, skill: 0.45, voice: 1 },
    radio: { own: 0.7, squad: 0.5, world: 0.7, skill: 0.8, voice: 1 },
    warn: { own: 0.55, squad: 0.4, world: 0.65, skill: 1, voice: 1 },
    strike: { own: 0.7, squad: 0.4, world: 0.65, skill: 1, voice: 1 },
  } as Record<Duck, Levels>,
  /** Hằng số thời gian (giây) lúc nhỏ xuống và lúc to trở lại. */
  down: 0.03, up: 0.22,
  /** Tiếng đánh dài thì chỉ nhường chừng này giây đầu, để súng của mình không bị chìm lâu. */
  strikeMax: 1,
  /** Cả đội bắn cùng lúc: hai phát của đồng đội cách nhau ít nhất chừng này giây mới kêu. Súng đồng đội bớt âm cao (Hz) cho khác súng mình. */
  squadGap: 0.085, squadCut: 2800,
  /** Tiếng báo chiêu vốn khẽ hơn tiếng đánh nhiều: nâng lên để giữa lúc bắn vẫn nghe mà né. */
  warnUp: 1.6,
  /** Quái con: mỗi lúc nhiều nhất chừng này tiếng chiêu, con gần hơn được giành chỗ của con xa. */
  mobMax: 2,
  /** Tiếng chiêu trước tắt trong chừng này giây khi tiếng chiêu sau vang lên. */
  handOff: 0.12,
  /** Chặn đỉnh trước khi ra loa. `trim` trừ phần trình duyệt tự nâng của bộ nén. */
  limit: { threshold: -9, knee: 6, ratio: 14, attack: 0.002, release: 0.16 }, trim: 0.8,
};

/** Độ to của mọi nhóm lúc `t`; `ducks`: tiếng nào còn vang tới lúc nào. */
export function levelsAt(ducks: ReadonlyMap<Duck, number>, t: number): Levels {
  const on = [...ducks].filter(([, until]) => until > t).map(([k]) => CALM.duck[k]);
  return Object.fromEntries(BUSES.map((b) => [b, CALM.base[b] * Math.min(1, ...on.map((d) => d[b]))])) as Levels;
}
/** Các mốc đổi độ to từ `now` trở đi, hẹn một lần trên đồng hồ Web Audio nên khung hình giật cũng không trễ. */
export function mixPlan(ducks: ReadonlyMap<Duck, number>, now: number): { t: number; levels: Levels }[] {
  return [now, ...[...ducks.values()].filter((u) => u > now).sort((a, b) => a - b)].map((t) => ({ t, levels: levelsAt(ducks, t) }));
}
