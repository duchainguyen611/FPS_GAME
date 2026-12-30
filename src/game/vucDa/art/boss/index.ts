import type { BossKind } from '../../zodiac';
import type { Kit, Tone } from '../acts';
import * as dan from './dan';
import * as dau from './dau';
import * as hac_long_dia_tam from './hac_long_dia_tam';
import * as mao from './mao';
import * as mui from './mui';
import * as ngo from './ngo';
import * as suu from './suu';
import * as than from './than';
import * as thiet_giac from './thiet_giac';
import * as ti_snake from './ti_snake';
import * as tuat from './tuat';
import * as ty_rat from './ty_rat';

/** Bảng chiêu và chất của 12 boss; mỗi con một bộ hình riêng, không dùng chung. */
export const BOSS_ART: Record<BossKind, { tone: Tone; kit: Kit }> = { ty_rat, suu, dan, mao, hac_long_dia_tam, ti_snake, ngo, mui, than, dau, tuat, thiet_giac };
