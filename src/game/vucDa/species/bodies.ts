import type { MobBody } from '../zodiac';
import { BODIES as TyRat } from './ty_rat.body';
import { BODIES as Suu } from './suu.body';
import { BODIES as Dan } from './dan.body';
import { BODIES as Mao } from './mao.body';
import { BODIES as HacLongDiaTam } from './hac_long_dia_tam.body';
import { BODIES as TiSnake } from './ti_snake.body';
import { BODIES as Ngo } from './ngo.body';
import { BODIES as Mui } from './mui.body';
import { BODIES as Than } from './than.body';
import { BODIES as Dau } from './dau.body';
import { BODIES as Tuat } from './tuat.body';
import { BODIES as ThietGiac } from './thiet_giac.body';

/** Vùng trúng đạn của 60 loài quái, theo mã loài (`<boss>_<vai>`). Tách khỏi index.ts để luật không kéo theo phần hình. */
export const BODIES: Record<string, MobBody> = { ...TyRat, ...Suu, ...Dan, ...Mao, ...HacLongDiaTam, ...TiSnake, ...Ngo, ...Mui, ...Than, ...Dau, ...Tuat, ...ThietGiac };
