import type { SpeciesDef } from '../zodiac';
import { SPECIES as TyRat } from './ty_rat';
import { SPECIES as Suu } from './suu';
import { SPECIES as Dan } from './dan';
import { SPECIES as Mao } from './mao';
import { SPECIES as HacLongDiaTam } from './hac_long_dia_tam';
import { SPECIES as TiSnake } from './ti_snake';
import { SPECIES as Ngo } from './ngo';
import { SPECIES as Mui } from './mui';
import { SPECIES as Than } from './than';
import { SPECIES as Dau } from './dau';
import { SPECIES as Tuat } from './tuat';
import { SPECIES as ThietGiac } from './thiet_giac';

/** Hình của 60 loài quái, theo mã loài. */
export { BODIES } from './bodies';
export const SPECIES: Record<string, SpeciesDef> = { ...TyRat, ...Suu, ...Dan, ...Mao, ...HacLongDiaTam, ...TiSnake, ...Ngo, ...Mui, ...Than, ...Dau, ...Tuat, ...ThietGiac };
