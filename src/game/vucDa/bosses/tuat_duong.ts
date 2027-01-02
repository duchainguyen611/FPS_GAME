import { mix, span } from '../films/film';
import { Rock } from '../films/rock';
import { ROCKS } from '../films/rockData';
import { Way } from '../films/way';

/**
 * Đường vào sân của Tuất trong phim ra mắt (toạ độ sân 12): từ sau dãy núi bên trái phóng qua đỉnh yên ngựa, lao xuống sườn, chạy dọc gờ đá sau lưng sân tới mép khe cổng, hứng sét,
 * vọt qua khe, đạp đầu cột sứ bên phải cổng rồi bổ xuống chỗ đứng. Thân (tuat.ts) và phim (films/tuat.ts) đọc chung.
 */
/** Giờ phim: `go` bắt đầu chạy (còn khuất sau núi), `crest` qua đỉnh yên ngựa, `edge` khựng ở mép, `bolt` sét đánh vào miệng, `gulp` ngậm lại, `leap` rời mép, `post` chạm đầu cột, `kick` đạp đi, `land` đáp đất, `shake` rũ mình, `free` văng xích. */
export const T = { go: -3.5, crest: -2.34, edge: 0, bolt: 0.26, gulp: 0.6, leap: 1.12, post: 2.18, kick: 2.28, land: 2.9, shake: 3.6, free: 3.96 } as const;
export const WAY = new Way([
  { t: T.go, x: -34, y: 72 }, { t: -2.84, x: -29.8, y: 67.8 }, { t: T.crest, x: -22, y: 60.5 }, { t: -1.95, x: -17.2, y: 56.6 }, { t: -1.6, x: -12.8, y: 53 }, { t: -1.33, x: -8.8, y: 50.9 },
  { t: -1.06, x: -4.4, y: 51.4 }, { t: -0.84, x: -1, y: 52.9 }, { t: -0.5, x: 5.4, y: 53.2 }, { t: T.edge, x: 13, y: 53.3 },
  { t: T.leap, x: 13, y: 53.3, by: 'stay' }, { t: T.post, x: 32.2, y: 47.6, h: 9, by: 'leap', up: 5 }, { t: T.kick, x: 32.2, y: 47.6, h: 9, by: 'stay' },
  { t: T.land, x: 28, y: 42, h: 0, by: 'leap', up: 2.9 },
], new Rock(ROCKS.tuat));
/** Thân quay lệch khỏi hướng nhìn ra đội bao nhiêu (rad, dương: quay về bên phải sân); `along`: hướng của đường chạy. */
export function turned(i: number, along: number): number {
  if (i < T.edge - 0.1) return along;
  const edge = mix(1.54, 1.25, span(i, 1.1, 1.3));   // gờ đá chỉ rộng hai mét: còn đứng thì thân nằm dọc gờ, chỉ quay đầu
  return mix(mix(mix(edge, 0.25, span(i, 1.52, 2.2)), -0.3, span(i, 2.26, 2.5)), 0, span(i, 2.5, 2.86));
}
