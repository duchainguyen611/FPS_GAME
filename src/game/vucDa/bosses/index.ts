import type { Object3D, Quaternion, Vector3 } from 'three';
import type { BossKind, BossView } from '../zodiac';
import { muotBoss } from './muot';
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

type Rest = { o: Object3D; p: Vector3; q: Quaternion; s: Vector3; shown: boolean };
/** Dáng của từng khớp lúc vừa nặn xong. */
const rest = new WeakMap<BossView, Rest[]>();
/**
 * Trả boss về đúng như lúc mới nặn. `reset` của từng con chỉ xoá bộ nhớ chuyển động; khớp nào phim ra mắt không đụng tới
 * (tay phụ, xích, than, chuông) thì còn nguyên dáng của trận trước nếu không đặt lại ở đây.
 */
export function freshen(v: BossView) {
  for (const r of rest.get(v) ?? []) { r.o.position.copy(r.p); r.o.quaternion.copy(r.q); r.o.scale.copy(r.s); r.o.visible = r.shown; }
  v.reset();
}

/** Boss đã nặn, đang không ai dùng. Nặn đủ 12 con mất ~0,7 giây (máy yếu ~2 giây) nên rời trận thì cất, vào lại lấy ra dùng tiếp. */
const barn = new Map<BossKind, BossView>();
/** Lấy hình một boss ở dáng ban đầu: con đã cất, chưa có thì nặn. */
export function takeBoss(kind: BossKind): BossView {
  let v = barn.get(kind);
  if (v) { barn.delete(kind); freshen(v); return v; }
  v = BOSS_VIEW[kind](); muotBoss(v.root);
  const all: Rest[] = [];
  v.root.traverse((o) => all.push({ o, p: o.position.clone(), q: o.quaternion.clone(), s: o.scale.clone(), shown: o.visible }));
  rest.set(v, all);
  return v;
}
/** Trả boss về kho khi rời trận. Lưới trên card được phép bỏ trước đó: lần vẽ sau tự đưa lên lại. */
export function giveBoss(kind: BossKind, v: BossView) { v.root.removeFromParent(); barn.set(kind, v); }
