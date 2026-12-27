import type { BossBody, BossKind } from '../zodiac';
import { BODY as TyRat } from './ty_rat.body';
import { BODY as Suu } from './suu.body';
import { BODY as Dan } from './dan.body';
import { BODY as Mao } from './mao.body';
import { BODY as HacLongDiaTam } from './hac_long_dia_tam.body';
import { BODY as TiSnake } from './ti_snake.body';
import { BODY as Ngo } from './ngo.body';
import { BODY as Mui } from './mui.body';
import { BODY as Than } from './than.body';
import { BODY as Dau } from './dau.body';
import { BODY as Tuat } from './tuat.body';
import { BODY as ThietGiac } from './thiet_giac.body';

/** Vùng trúng đạn của 12 boss. Tách khỏi index.ts để luật không kéo theo phần hình. */
export const BOSS_BODY: Record<BossKind, BossBody> = { ty_rat: TyRat, suu: Suu, dan: Dan, mao: Mao, hac_long_dia_tam: HacLongDiaTam, ti_snake: TiSnake, ngo: Ngo, mui: Mui, than: Than, dau: Dau, tuat: Tuat, thiet_giac: ThietGiac };
