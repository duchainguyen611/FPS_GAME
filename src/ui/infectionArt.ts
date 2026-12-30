/**
 * Hình vẽ của HUD Đại Dịch: biển tên trên đầu, icon vũ khí Chiến Giáp, vệt chém, vết cào, tia sáng biến hình
 * (theo bộ DaiDich_NangCap_HuyHieu.zip người dùng gửi 2026-12-26, vẽ lại cho gọn và đọc được ở cỡ nhỏ).
 * Mỗi hình là một ảnh SVG đóng gói sẵn: chữ có dấu đã thành nét vẽ nên máy nào cũng giống nhau, màu chuyển không đụng nhau giữa các hình.
 */
import type { HeroId } from '../game/infection/config';

type Ramp = readonly [light: string, hot: string, dark: string];
const GOLD: Ramp = ['#fff0a3', '#ffb732', '#a84a06'], JADE: Ramp = ['#b3ffff', '#36efcf', '#04707f'], AMBER: Ramp = ['#ffe094', '#ff8612', '#a62600'], BLOOD: Ramp = ['#ffb291', '#ff4a28', '#970521'], STEEL: Ramp = ['#c9efff', '#4ab6ff', '#0d4a94'];
const INK = '#090d16';
const f = (n: number) => +n.toFixed(2);

/** Đóng một hình thành ảnh: `#g` là màu kim loại của phe, `#t` như vậy cho chữ (hệ chữ lật dọc), `#s` là thép. */
const pack = (box: string, [light, hot, dark]: Ramp, body: string) => `data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${box.split(' ')[2]}" height="${box.split(' ')[3]}"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="#fff"/><stop offset=".34" stop-color="${light}"/><stop offset=".55" stop-color="${hot}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`
  + `<linearGradient id="s" x2="1" y2=".25"><stop stop-color="#7d90a3"/><stop offset=".49" stop-color="#eef4fa"/><stop offset=".5" stop-color="#fff"/><stop offset="1" stop-color="#b4c8dc"/></linearGradient>`
  + `<linearGradient id="t" x2="0" y1="1" y2="0"><stop stop-color="#fff"/><stop offset=".3" stop-color="${light}"/><stop offset=".58" stop-color="${hot}"/><stop offset="1" stop-color="${dark}"/></linearGradient></defs>${body}</svg>`)}`;
const p = (d: string, fill = 'url(#g)', w = 0, line = INK) => `<path d="${d}" fill="${fill}"${w ? ` stroke="${line}" stroke-width="${w}" stroke-linejoin="round"` : ''}/>`;
/** Vẽ hai bên trái phải đối xứng qua x = 0. */
const twin = (s: string) => `${s}<g transform="scale(-1 1)">${s}</g>`;
const img = (cls: string, src: string, alt: string) => `<img class="${cls}" src="${src}" alt="${alt}">`;

// ───────── Vết cào của quái vật ─────────

const TEAR = 'M14 216L24 154 35 149 32 139 65 64 101 22 85 91 74 93 76 105 48 174Z', CORE = 'M27 179L70 69 88 46 69 100Z';
const tears = (fill: string, w: number, core: string) => [0, 1, 2, 3].map((i) => `<g transform="translate(${i * 45} ${Math.abs(i - 1.5) * 12})">${p(TEAR, fill, w)}${core ? p(CORE, core) : ''}</g>`).join('');
/** Vết cào cho bảng hạ gục và thông báo: bốn rãnh nhọn, lõi trắng. Ép dẹt để rộng hơn cao. */
export const CLAW = img('inf-claw', pack('2 13 247 174', BLOOD, `<g transform="scale(1 .75)">${tears('url(#g)', 13, '#fff')}</g>`), 'Cào');
/** Vết cào phủ màn hình lúc trúng vuốt: bốn đường rách mảnh, nhọn hai đầu, dài ngắn khác nhau; đỏ sẫm, không trắng cho khỏi chói. */
const GASH = p('M118-4C101 48 64 118 4 204 56 152 118 92 118-4Z', '#4d0407') + p('M115 8C99 56 66 118 14 192 58 142 111 88 115 8Z', '#b3161a') + p('M112 26C98 68 72 116 34 168 70 124 106 82 112 26Z', '#ff6a48');
export const SCRATCH = img('inf-claw', pack('0 -6 312 226', BLOOD, [[0, 26, 0.84], [62, 0, 1], [126, 8, 0.95], [192, 34, 0.76]].map(([x, y, k]) => `<g transform="translate(${x} ${y}) scale(${k})">${GASH}</g>`).join('')), '');

// ───────── Vũ khí và vệt chém của Chiến Giáp ─────────

/** Chuôi quấn dây, đốc, chắn tay và viên ngọc: chung cho hai loại kiếm. */
const hilt = (w: number) => p('M-10 60H10L9 104H-9Z', '#4a3326', w) + p('M-9 76L9 71V78L-9 83ZM-9 91L9 86V93L-9 98Z') + p('M0 96L15 111 0 127-15 111Z', 'url(#g)', w);
const GUARD = 'M-55 28L-20 43 0 35 20 43 55 28 43 62 0 73-43 62Z', GEM = p('M0 38L11 53 0 68-11 53Z', '#fff', 5);
/** Đại kiếm: bản rộng, rãnh vàng giữa lưỡi. */
const GREATSWORD = p('M0-122L25-84 20 46H-20L-25-84Z', 'url(#s)', 10) + p('M0-98L10-76 8 44H-8L-10-76Z') + hilt(9) + p(GUARD, 'url(#g)', 10) + GEM;
/** Song đao: lưỡi vát một bên, sống ngọc. */
const SABER = p('M10-122L22-76 17 46H-17L-21-62Z', 'url(#s)', 10) + p('M10-104L2-60 2 44H-12L-15-58Z') + hilt(9) + p('M-46 30L0 38 46 24 34 60 0 70-36 60Z', 'url(#g)', 10) + GEM;
/** Rìu sét: lưỡi trăng khuyết quay ra ngoài, gai sau, cán sẫm có đai. */
const AXE = p('M-8-92L0-106 8-92V106L0 118-8 106Z', '#4a3326', 9) + p('M-8 34L8 29V37L-8 42ZM-8 56L8 51V59L-8 64ZM-8 78L8 73V81L-8 86Z')
  + p('M-4-66L-46-46-4-26Z', 'url(#g)', 10) + p('M4-72L54-112Q98-46 54 24L4-18Z', 'url(#g)', 10) + p('M54-108Q92-46 54 20L45 8Q68-46 45-94Z', '#fff8e2') + p('M0-62L12-45 0-28-12-45Z', '#fff', 5);
const BOLT = 'M12-112L-22-52H-3L-16 4 24-68H4Z';
const cross = (d: string, a: number, y: number) => twin(`<g transform="translate(0 ${y}) rotate(${a})">${d}</g>`);
const WEAPON: Record<HeroId, string> = {
  guardian: img('inf-sword guardian', pack('-112 -92 224 186', GOLD, `<g transform="rotate(52)">${GREATSWORD}</g>`), 'Đại kiếm'),
  blade: img('inf-sword blade', pack('-116 -98 232 200', JADE, cross(SABER, 50, 0)), 'Song đao'),
  thunder: img('inf-sword thunder', pack('-124 -122 248 214', AMBER, cross(AXE, 48, 0) + `<g transform="translate(0 -26) scale(.82)">${p(BOLT, '#fff6c2', 9)}</g>`), 'Song rìu'),
};
/** Dao găm: mũi vát, sống răng cưa, rãnh máu, chuôi ba nấc; chuôi và chắn tay xanh của phe Chiến Binh. */
const DAGGER = p('M-17 34V22L-25 15-17 9V-3L-25-10-17-16V-62L14-124Q24-84 20 34Z', 'url(#s)', 10) + p('M3 26V-60L10-82Q13-62 11 26Z', '#6d8093')
  + p('M-15 48H15L18 110 8 122H-8L-18 110Z', '#1f3148', 10) + p('M-14 62H14V70H-14ZM-14 79H14V87H-14ZM-14 96H14V104H-14Z') + p('M-40 32H38L46 46 34 56H-34L-46 46Z', 'url(#g)', 10);
/** Chiến Binh dùng dao hạ quái vật: icon cho bảng hạ gục (người dùng 2026-12-28). */
export const KNIFE = img('inf-sword knife', pack('-114 -94 224 192', STEEL, `<g transform="rotate(52)">${DAGGER}</g>`), 'Dao');
/** Icon vũ khí của Chiến Giáp cho bảng hạ gục. */
export const heroIcon = (hero: HeroId) => WEAPON[hero];

const SWEEP = 'M-115 74Q29 64 110-99 89 47-40 79L-25 69Z', EDGE = 'M-46 64Q59 33 98-58 60 43-46 64Z', STAR = 'M59-63L64-45 84-40 65-34 59-13 53-34 33-40 54-45Z';
const sweep = p(SWEEP, 'url(#g)', 7) + p(EDGE, '#fff');
/** Vệt chém ở tâm ngắm khi chém trúng: đại kiếm một vệt, song đao hai vệt chéo, song rìu hai vệt kèm tia sét. */
const CUTS: Record<HeroId, string> = {
  guardian: pack('-120 -104 240 190', GOLD, sweep + p(STAR, '#fff', 3)),
  blade: pack('-120 -104 240 190', JADE, twin(sweep) + p(STAR, '#fff', 3)),
  thunder: pack('-120 -116 240 212', AMBER, twin(sweep) + `<g transform="translate(0 44) scale(1.35)">${p(BOLT, '#fff', 7)}</g>`),
};
export const heroCut = (hero: HeroId) => img(`inf-sword ${hero}`, CUTS[hero], 'Chém trúng');

// ───────── Biển tên trên đầu ─────────

const QUAI_TRUM: [number, string][] = [
  [0, 'M427 503V197Q427 127 394 76Q362 25 305 4Q301 3 301 -1V-86Q301 -91 298 -94Q294 -98 289 -98H172Q167 -98 164 -94Q160 -91 160 -86V-1Q160 3 156 4Q99 25 66 76Q34 127 34 197V503Q34 564 58 610Q83 657 128 682Q172 708 230 708Q319 708 373 652Q427 595 427 503ZM175 182Q175 151 190 132Q205 113 230 113Q255 113 270 132Q286 151 286 182V518Q286 549 270 568Q255 587 230 587Q205 587 190 568Q175 549 175 518Z'],
  [491, 'M41 199V688Q41 693 44 696Q48 700 53 700H170Q175 700 178 696Q182 693 182 688V185Q182 153 198 133Q214 113 240 113Q266 113 282 133Q297 153 297 185V688Q297 693 300 696Q304 700 309 700H426Q431 700 434 696Q438 693 438 688V199Q438 105 384 48Q329 -8 240 -8Q150 -8 96 48Q41 105 41 199Z'],
  [1000, 'M325 11 309 107Q309 112 303 112H176Q170 112 170 107L154 11Q153 0 141 0H24Q11 0 14 13L161 689Q163 700 174 700H309Q320 700 322 689L468 13L469 9Q469 0 458 0H338Q326 0 325 11ZM194 221H284Q289 221 288 226L241 499Q240 502 238 502Q236 502 235 499L190 226Q190 221 194 221ZM178 776 237 878Q241 886 252 886H345Q355 886 355 879Q355 876 352 871L275 769Q269 762 261 762H187Q180 762 177 766Q174 770 178 776Z'],
  [1512, 'M44 12V688Q44 693 48 696Q51 700 56 700H173Q178 700 182 696Q185 693 185 688V12Q185 7 182 4Q178 0 173 0H56Q51 0 48 4Q44 7 44 12Z'],
  [2002, 'M444 688V591Q444 586 440 582Q437 579 432 579H307Q302 579 302 574V12Q302 7 298 4Q295 0 290 0H173Q168 0 164 4Q161 7 161 12V574Q161 579 156 579H36Q31 579 28 582Q24 586 24 591V688Q24 693 28 696Q31 700 36 700H432Q437 700 440 696Q444 693 444 688Z'],
  [2500, 'M306 10 229 286Q227 290 224 290H190Q185 290 185 285V12Q185 7 182 4Q178 0 173 0H56Q51 0 48 4Q44 7 44 12V688Q44 693 48 696Q51 700 56 700H258Q313 700 356 674Q399 647 422 599Q446 551 446 489Q446 430 424 385Q401 340 361 315Q359 314 358 312Q357 311 358 309L450 14L451 10Q451 0 440 0H320Q309 0 306 10ZM185 574V403Q185 398 190 398H235Q266 398 286 422Q305 447 305 488Q305 530 286 554Q266 579 235 579H190Q185 579 185 574Z'],
  [3001, 'M41 199V688Q41 693 44 696Q48 700 53 700H170Q175 700 178 696Q182 693 182 688V185Q182 153 198 133Q214 113 240 113Q266 113 282 133Q297 153 297 185V688Q297 693 300 696Q304 700 309 700H426Q431 700 434 696Q438 693 438 688V199Q438 105 384 48Q329 -8 240 -8Q150 -8 96 48Q41 105 41 199ZM285 770Q285 762 274 762H199Q191 762 185 769L109 871Q106 876 106 879Q106 886 116 886H209Q219 886 223 878L283 776Z'],
  [3510, 'M379 700H495Q500 700 504 696Q507 693 507 688V12Q507 7 504 4Q500 0 495 0H378Q373 0 370 4Q366 7 366 12V461Q366 465 364 465Q362 465 360 462L282 324Q277 316 274 316Q271 316 266 324L188 462Q186 465 184 465Q182 465 182 461V12Q182 7 178 4Q175 0 170 0H53Q48 0 44 4Q41 7 41 12V688Q41 693 44 696Q48 700 53 700H168Q178 700 183 692L272 533Q275 529 278 533L364 692Q368 700 379 700Z'],
];
const CHIEN_GIAP: [number, string][] = [
  [0, 'M34 189V513Q34 602 88 655Q143 708 233 708Q324 708 378 655Q433 602 433 513V502Q433 497 430 494Q426 490 421 490L304 485Q292 485 292 496V522Q292 551 276 569Q260 587 233 587Q207 587 191 569Q175 551 175 522V177Q175 148 191 130Q207 113 233 113Q260 113 276 130Q292 148 292 177V204Q292 209 296 212Q299 216 304 216L421 211Q426 211 430 208Q433 204 433 199V189Q433 99 378 46Q323 -8 233 -8Q143 -8 88 46Q34 99 34 189Z'],
  [494, 'M307 700H424Q429 700 432 696Q436 693 436 688V12Q436 7 432 4Q429 0 424 0H307Q302 0 298 4Q295 7 295 12V285Q295 290 290 290H190Q185 290 185 285V12Q185 7 182 4Q178 0 173 0H56Q51 0 48 4Q44 7 44 12V688Q44 693 48 696Q51 700 56 700H173Q178 700 182 696Q185 693 185 688V416Q185 411 190 411H290Q295 411 295 416V688Q295 693 298 696Q302 700 307 700Z'],
  [1004, 'M44 12V688Q44 693 48 696Q51 700 56 700H173Q178 700 182 696Q185 693 185 688V12Q185 7 182 4Q178 0 173 0H56Q51 0 48 4Q44 7 44 12Z'],
  [1264, 'M399 579H190Q185 579 185 574V416Q185 411 190 411H310Q315 411 318 408Q322 404 322 399V302Q322 297 318 294Q315 290 310 290H190Q185 290 185 285V126Q185 121 190 121H399Q404 121 408 118Q411 114 411 109V12Q411 7 408 4Q404 0 399 0H56Q51 0 48 4Q44 7 44 12V688Q44 693 48 696Q51 700 56 700H399Q404 700 408 696Q411 693 411 688V591Q411 586 408 582Q404 579 399 579ZM84 774 147 878Q151 886 161 886H290Q299 886 304 878L370 774Q372 768 372 767Q372 760 362 760H274Q264 760 260 769L230 825Q227 830 224 825L194 769Q189 760 179 760H92Q85 760 82 764Q80 767 84 774ZM364 857 423 959Q427 967 438 967H531Q541 967 541 960Q541 957 538 952L461 850Q455 843 447 843H373Q366 843 363 847Q360 851 364 857Z'],
  [1732, 'M342 700H458Q463 700 466 696Q470 693 470 688V12Q470 7 466 4Q463 0 458 0H326Q316 0 313 10L189 397Q188 400 186 400Q183 399 183 396L184 12Q184 7 180 4Q177 0 172 0H56Q51 0 48 4Q44 7 44 12V688Q44 693 48 696Q51 700 56 700H187Q197 700 200 690L325 303Q326 300 328 300Q331 301 331 304L330 688Q330 693 334 696Q337 700 342 700Z'],
  [2506, 'M34 181V519Q34 605 88 656Q143 708 233 708Q323 708 378 656Q433 604 433 518V480Q433 475 430 472Q426 468 421 468H304Q299 468 296 472Q292 475 292 480V520Q292 550 276 568Q260 587 233 587Q207 587 191 568Q175 550 175 520V180Q175 150 191 132Q207 113 233 113Q260 113 276 132Q292 150 292 180V260Q292 265 287 265H243Q238 265 234 268Q231 272 231 277V366Q231 371 234 374Q238 378 243 378H421Q426 378 430 374Q433 371 433 366V181Q433 95 378 44Q323 -8 233 -8Q143 -8 88 44Q34 95 34 181Z'],
  [3003, 'M44 12V688Q44 693 48 696Q51 700 56 700H173Q178 700 182 696Q185 693 185 688V12Q185 7 182 4Q178 0 173 0H56Q51 0 48 4Q44 7 44 12Z'],
  [3263, 'M325 11 309 107Q309 112 303 112H176Q170 112 170 107L154 11Q153 0 141 0H24Q11 0 14 13L161 689Q163 700 174 700H309Q320 700 322 689L468 13L469 9Q469 0 458 0H338Q326 0 325 11ZM194 221H284Q289 221 288 226L241 499Q240 502 238 502Q236 502 235 499L190 226Q190 221 194 221ZM178 776 237 878Q241 886 252 886H345Q355 886 355 879Q355 876 352 871L275 769Q269 762 261 762H187Q180 762 177 766Q174 770 178 776Z'],
  [3775, 'M445 488Q445 395 395 339Q345 283 264 283H189Q184 283 184 278V12Q184 7 180 4Q177 0 172 0H55Q50 0 46 4Q43 7 43 12V689Q43 694 46 698Q50 701 55 701H257Q312 701 355 674Q398 647 422 598Q445 550 445 488ZM304 485Q304 529 284 554Q265 579 233 579H189Q184 579 184 574V398Q184 393 189 393H233Q265 393 284 418Q304 442 304 485Z'],
];
/** Chữ căn giữa, cao `h`, rộng `w`, chân chữ ở `y`; viền tối dày rồi mới tới mặt chữ. */
const label = (word: [number, string][], end: number, w: number, h: number, y: number) => {
  const d = word.map(([x, g]) => `<path transform="translate(${x})" d="${g}"/>`).join(''), at = `transform="translate(${f(200 - w / 2)} ${y}) scale(${(w / end).toFixed(4)} ${(-h / 700).toFixed(4)})"`;
  return `<g ${at} fill="${INK}" stroke="${INK}" stroke-width="150" stroke-linejoin="round">${d}</g><g ${at} fill="url(#t)">${d}</g>`;
};
/** Bệ chữ: dải tối vát hai đầu, viền màu phe, ba cánh kim loại mỗi bên. */
const base = (hot: string) => p('M34 63H366L340 127H60Z', '#060911', 9, '#05070c') + p('M38 65H362L338 125H62Z', '#0b1220', 3, hot)
  + `<g transform="translate(200)">${twin(p('M-198 72H-156L-144 92H-176Z', 'url(#g)', 5) + p('M-171 99H-140L-130 113H-158Z', 'url(#g)', 4))}${p('M-92 133H92L80 139H-80Z', 'url(#g)', 3)}</g>`;
/** Mặt quỷ sừng cong, mắt rực: Quái Trùm. */
const DEMON = twin(p('M-12-14C-34-14-52-34-46-64-38-44-26-36-8-34Z', 'url(#g)', 5)) + p('M0-38L18-29 25-6 16 10 13 25 6 15 0 26-6 15-13 25-16 10-25-6-18-29Z', 'url(#g)', 5)
  + twin(p('M-3 0L-21-13-17 1-6 6Z', INK) + p('M-6 1L-18-8-14 1Z', '#fff3a0') + p('M-1 9L-9 13-6 18Z', INK)) + p('M0-48L-7-31 0-16 7-31Z', '#fff', 3);
/** Mũ giáp có cánh, mào nhọn, khe mắt sáng: Chiến Giáp. */
const HELM = twin(p('M-18-6L-54-38-46-15-60-20-40 3-18 12Z', 'url(#g)', 5)) + p('M0-38L19-28 23-2 13 17 0 27-13 17-23-2-19-28Z', 'url(#g)', 5)
  + twin(p('M-2 0L-19-9-16 2-4 9Z', INK) + p('M-5 1L-16-5-13 1-6 5Z', '#8ff0ff')) + p('M0 6L-4 22 0 26 4 22Z', INK) + p('M0-64L-10-40 0-22 10-40Z', '#fff7da', 4);
const plate = (cls: string, ramp: Ramp, emblem: string, word: [number, string][], end: number, alt: string) =>
  img(`inf-boss ${cls}`, pack('0 -22 400 166', ramp, `${base(ramp[1])}<g transform="translate(200 33) scale(.84)">${emblem}</g>${label(word, end, 288, 42, 116)}`), alt);
/** Biển tên trên đầu, ai cũng thấy, xuyên tường (người dùng 2026-12-25, 2026-12-26). */
export const BOSS = plate('', BLOOD, DEMON, QUAI_TRUM, 4058, 'Quái Trùm');
export const ARMOR = plate('armor', GOLD, HELM, CHIEN_GIAP, 4220, 'Chiến Giáp');

// ───────── Tia sáng lúc tự biến hình ─────────

const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
/** Gai sáng mảnh từ mép màn hình (cách tâm 70) chĩa vào giữa, chừa trống phần giữa để vẫn nhìn được; cứ 5 tia một tia trắng. */
const spikes = (n: number, k: number, near: number) => Array.from({ length: n }, (_, i) => {
  const a = ((i + 0.7 * rnd(i, k)) / n) * 360, r = near + 16 * rnd(i, k + 1), w = 0.4 + 0.8 * rnd(i, k + 2);
  return `<path transform="rotate(${f(a)})"${i % 5 ? '' : ' fill="#fff"'} opacity="${f(0.35 + 0.65 * rnd(i, k + 3))}" d="M${f(r)} 0L${f(r + 26)} ${f(-w * 0.55)} 132 ${f(-w)}V${f(w)}L${f(r + 26)} ${f(w * 0.55)}Z"/>`;
}).join('');
/** Mắt lưới lục giác của Khiên sét ở mép màn hình; mỗi ô một độ sáng, càng gần giữa càng thưa. */
export const CELLS = `<svg viewBox="-160 -90 320 180" preserveAspectRatio="xMidYMid slice" fill="none" stroke="currentColor" stroke-width="1.1" aria-hidden="true">${Array.from({ length: 15 * 12 }, (_, i) => {
  const c = i % 15, r = Math.floor(i / 15), x = (c - 7) * 24, y = (r - 5.5) * 27.7 * 0.62 + (c % 2 ? 8.6 : 0), out = Math.hypot(x / 160, y / 90);
  return out < 0.86 || rnd(i, 21) < 0.12 ? '' : `<path opacity="${f(Math.min(1, (out - 0.78) * 2.4) * (0.4 + 0.6 * rnd(i, 22)))}" d="M${f(x - 15)} ${f(y)}l7.5-8.2h15l7.5 8.2-7.5 8.2h-15z"/>`;
}).join('')}</svg>`;
/** Hai lớp tia phóng khác nhịp; `currentColor` là màu của hình mới. */
export const RAYS = [spikes(46, 1, 50), spikes(30, 11, 58)].map((d) => `<svg viewBox="-70 -70 140 140" preserveAspectRatio="none" fill="currentColor" aria-hidden="true">${d}</svg>`).join('');

/** Dải ruy băng quấn ngang tầm mắt: quầng rộng, thân dải và gờ sáng. */
const BAND = [[150, -250, 360], [450, 40, 640], [760, 330, 930]].map(([a, b, c], i) => `<g style="--d:${(i * 0.09).toFixed(2)}s">${[[96, 'currentColor', 0.2], [44, 'currentColor', 0.6], [9, '#fff', 0.95]].map(([w, k, o]) => `<path pathLength="1" d="M-120 ${a}C360 ${c + 190} 1180 ${c + 150} 1720 ${b + 60}" stroke="${k}" stroke-width="${w}" stroke-opacity="${o}"/>`).join('')}</g>`).join('');
/** Mảnh pha lê toả quanh tâm màn hình; góc và cỡ cố định theo thứ tự để lần nào cũng như nhau. */
const GEMS = Array.from({ length: 26 }, (_, i) => { const a = i * 2.39996, r = 0.62 + 0.38 * ((i * 7) % 11) / 10; return `<b style="--x:${(Math.cos(a) * r * 58).toFixed(1)}vw;--y:${(Math.sin(a) * r * 58).toFixed(1)}vh;--r:${Math.round(a * 57.3) % 360 + 90}deg;--s:${(0.7 + ((i * 5) % 8) / 5).toFixed(2)};--d:${(((i * 3) % 7) * 0.025).toFixed(3)}s"></b>`; }).join('');
/** Biến hình nhìn bằng mắt mình, cùng ngôn ngữ với hiệu ứng nhìn từ ngoài (morph.ts): khói hoặc hào quang, ruy băng xoáy, pha lê, một lần loé. */
export const MORPH_VIEW = `<svg class="band" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" fill="none" stroke-linecap="round" aria-hidden="true">${BAND}</svg><div class="gems">${GEMS}</div><u></u>`;
