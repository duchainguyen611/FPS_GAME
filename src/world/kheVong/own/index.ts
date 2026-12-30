import { own as s1 } from './san1';
import { own as s2 } from './san2';
import { own as s3 } from './san3';
import { own as s5 } from './san5';
import { own as s6 } from './san6';
import { own as s7 } from './san7';
import { own as s8 } from './san8';
import { own as s9 } from './san9';
import { own as s10 } from './san10';
import { own as s11 } from './san11';
import { own as s12 } from './san12';
import { own as s13 } from './san13';
import type { Own } from './types';

/** Hình riêng theo số sân. Chỉ rooms.ts được nhập file này (tránh vòng nhập). */
export const OWN: Record<number, Own> = { 1: s1, 2: s2, 3: s3, 5: s5, 6: s6, 7: s7, 8: s8, 9: s9, 10: s10, 11: s11, 12: s12, 13: s13 };
