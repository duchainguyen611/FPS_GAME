import type { BossKind, BossView } from '../zodiac';
import { view as TyRat } from './ty_rat';
import { view as Suu } from './suu';
import { view as Dan } from './dan';
import { view as Mao } from './mao';
import { view as HacLongDiaTam } from './hac_long_dia_tam';
import { view as TiSnake } from './ti_snake';
import { view as Ngo } from './ngo';
import { view as Mui } from './mui';
import { view as Than } from './than';
import { view as Dau } from './dau';
import { view as Tuat } from './tuat';
import { view as ThietGiac } from './thiet_giac';

/** Hình của 12 boss. */
export { BOSS_BODY } from './bodies';
export const BOSS_VIEW: Record<BossKind, () => BossView> = { ty_rat: TyRat, suu: Suu, dan: Dan, mao: Mao, hac_long_dia_tam: HacLongDiaTam, ti_snake: TiSnake, ngo: Ngo, mui: Mui, than: Than, dau: Dau, tuat: Tuat, thiet_giac: ThietGiac };
