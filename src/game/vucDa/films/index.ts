import type { BossKind } from '../zodiac';
import type { BossFilm } from './film';
import { film as dan } from './dan';
import { film as dau } from './dau';
import { film as hac_long_dia_tam } from './hac_long_dia_tam';
import { film as mao } from './mao';
import { film as mui } from './mui';
import { film as ngo } from './ngo';
import { film as suu } from './suu';
import { film as than } from './than';
import { film as thiet_giac } from './thiet_giac';
import { film as ti_snake } from './ti_snake';
import { film as tuat } from './tuat';
import { film as ty_rat } from './ty_rat';

/** Phim ra mắt của 12 boss. */
export const FILMS: Record<BossKind, BossFilm> = { ty_rat, suu, dan, mao, hac_long_dia_tam, ti_snake, ngo, mui, than, dau, tuat, thiet_giac };
