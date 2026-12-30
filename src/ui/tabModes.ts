import { SIDE_NAME, type Character, type Team } from '../game/character';
import { GUN_GAME, gunGameStandings, LEVELS } from '../game/gunGame';
import { deathmatchStandings, RULES, type Match, type RoundEnd } from '../game/match';
import { TDM, tdmGroupAt } from '../game/teamDeathmatch';
import { colorIconUrl, GEAR_SVG, weaponIconUrl } from '../game/weaponIcons';
import { WEAPONS, type WeaponId } from '../game/weapons';
import { armorIcon } from './gearIcons';
import { aliveBars, clock, column, damageCell, faceCell, headRow, int, most, nameCell, num, rank, row, scoreBar, side, steps, title, twoColumns, type BoardView, type Tone } from './tabBoard';

/** Bảng Tab của bốn chế độ bắn người. Đại Dịch và Vượt ải có bảng riêng ở infectionHud.ts, vucDaHud.ts, cùng khung. */
const svg = (body: string, open = 'viewBox="0 0 24 24"') => `<svg ${open}>${body}</svg>`;
const line = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"';
const WHY: Record<RoundEnd['reason'], [icon: string, text: string]> = {
  elimination: [svg('<path fill="currentColor" fill-rule="evenodd" d="M12 2C6.6 2 3 5.7 3 10.3c0 2.8 1.3 4.8 3.3 6V21h2.9v-2.2h1.5V21h2.6v-2.2h1.5V21h2.9v-4.7c2-1.2 3.3-3.2 3.3-6C21 5.7 17.4 2 12 2zM8.4 9a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6zm7.2 0a2.3 2.3 0 1 1 0 4.6 2.3 2.3 0 0 1 0-4.6z"/>'), 'Hạ hết đối thủ'],
  bomb: [svg('<path fill="currentColor" d="M12 1l2.5 5.7L20 3.8l-2 5.9 5.5 2.3-5.5 2.3 2 5.9-5.5-2.9L12 23l-2.5-5.7L4 20.2l2-5.9L.5 12 6 9.7 4 3.8l5.5 2.9z"/>'), 'Lõi nổ'],
  defuse: [svg('<path d="M20 3L8.5 15M4 3l11.5 12"/><circle cx="6.3" cy="18" r="3"/><circle cx="17.7" cy="18" r="3"/>', line), 'Gỡ lõi'],
  time: [svg('<circle cx="12" cy="13" r="8.5"/><path d="M12 8.5V13l3 2M9.5 2h5"/>', line), 'Hết giờ'],
};
const BOMB = svg('<rect x="1" y="1" width="28" height="19" fill="#c8c09c"/><path fill="#6f6a55" d="M4 1h3.5v19H4zM22.5 1H26v19h-3.5z"/><path fill="#111" d="M8.8 4h12.4v13H8.8z"/><path fill="#3fd8b4" d="M10.3 6h9.4v5h-9.4z"/>', 'class="bomb" viewBox="0 0 30 21"');
const picture = (id: WeaponId, cls: string) => `<img class="${cls}" src="${colorIconUrl(id) ?? weaponIconUrl(id) ?? ''}" title="${WEAPONS[id].name}" alt="${WEAPONS[id].name}">`;

export interface BoardInfo { mode: string; map: string; gunGame?: boolean }

/** Chọn bảng theo chế độ đang chơi. */
export function boardOf(chars: Character[], match: Match, myTeam: Team, info: BoardInfo): BoardView {
  return match.teams ? teamBoard(chars, match, myTeam, info) : info.gunGame ? gunGameBoard(chars, match, info) : match.deathmatch ? soloBoard(chars, match, info) : bombBoard(chars, match, myTeam, info);
}

const standings = (list: Character[], match: Match) => deathmatchStandings(list, match.tieSeed).map((r) => r.player);
const toneOf = (match: Match, t: Team): Tone => (match.sideOf[t] === 'attack' ? 'atk' : 'def');
const other = (t: Team): Team => (t === 'blue' ? 'orange' : 'blue');

/**
 * Đặt bom: đội mình trước, lịch sử vòng ở giữa, đội địch sau. Đội mình thấy tiền hiện tại, súng, giáp và lựu của nhau; đội địch chỉ
 * thấy tiền lúc vào vòng.
 */
function bombBoard(chars: Character[], match: Match, myTeam: Team, info: BoardInfo): BoardView {
  const foe = other(myTeam), mine = chars.filter((c) => c.team === myTeam), max = most(chars), kits = mine.some((c) => c.alive && c.kit);
  const cols = `36px minmax(150px,1fr) ${kits ? 286 : 250}px 74px 74px 46px 46px 58px 58px 106px`, gap = '<i class="sp"></i>';
  const gear = (c: Character) => {
    const gun = (c.slots.primary ?? c.slots.secondary)?.def.id;
    return `<span class="gr">${gun ? picture(gun, 'g') : ''}<i class="ar">${c.armor > 0 ? armorIcon(!!c.helmet) : ''}</i>${c.kit ? GEAR_SVG.kit : kits ? gap : ''}${c.grenades.map((g) => picture(g, 'n')).join('')}</span>`;
  };
  const team = (t: Team, own: boolean) => column((own ? headRow(cols, '<span></span><span class="nm">Người chơi</span><span class="eq">Trang bị</span><span>Máu</span><span>Tiền</span><span>Hạ</span><span>Chết</span><span>Hỗ trợ</span><span>% đầu</span><span class="dh">Sát thương</span>') : '')
    + standings(chars.filter((c) => c.team === t), match).map((c) => row(cols, c, toneOf(match, t),
      faceCell(c) + nameCell(c, [own ? c.roleName : '', c.persona].filter(Boolean).join(', '), own && c.hasBomb ? BOMB : '') + (own && c.alive ? gear(c) : '<span></span>')
      + `<span class="hp"><u style="transform:scaleX(${c.alive ? Math.min(1, c.health / 100).toFixed(2) : 0})"></u><b>${c.alive ? Math.ceil(c.health) : 'Đã gục'}</b></span>`
      + num(`$${int(own ? c.money : c.roundStartMoney)}`, 'mo') + num(c.kills, 'k') + num(c.deaths) + num(c.assists) + num(c.kills ? Math.round((c.headshots / c.kills) * 100) : 0) + damageCell(c.damageDealt, max))).join(''));
  const half = match.overtime ? 'Hiệp phụ' : match.round > RULES.halfRounds ? 'Hiệp 2' : 'Hiệp 1', phase = match.phase === 'freeze' ? 'Mua đồ' : match.phase === 'end' ? 'Hết vòng' : match.bombPlanted ? 'Lõi đã đặt' : half;
  const head = (t: Team, at: 'l' | 'r') => side(toneOf(match, t), at, SIDE_NAME[match.sideOf[t]], t === myTeam ? 'Đội bạn' : 'Đối thủ', match.score[t], aliveBars(chars.filter((c) => c.team === t)));
  return {
    html: title(info.mode, info.map, `Vòng ${match.round}`) + scoreBar(head(myTeam, 'l'), head(foe, 'r'), match.practice ? '∞' : match.bombPlanted ? BOMB : clock(match.timeLeft), phase)
      + team(myTeam, true) + `<div class="bh">${roundStrip(match, myTeam)}${lossSteps(match.lossStreak[myTeam])}</div>` + team(foe, false),
    rows: chars.length, rest: 300,
  };
}

/** Lịch sử vòng: ô trên là vòng đội mình thắng, ô dưới là vòng thua, màu theo phe thắng; hở một khoảng ở chỗ đổi phe. */
function roundStrip(match: Match, top: Team) {
  const H = RULES.halfRounds, list = match.history, now = match.matchWinner ? -1 : list.length, count = Math.max(H * 2, list.length + (match.matchWinner ? 0 : 1));
  let h = '';
  for (let i = 0; i < count; i++) {
    const r = list[i], cut = i === H || (i >= H * 2 && (i - H * 2) % RULES.otHalfRounds === 0 && i > 0);
    h += `<i class="${cut ? 'half ' : ''}${i === now ? 'cur' : ''}">${r ? `<span class="${r.winner === top ? 'up' : 'dn'} ${r.winnerSide === 'attack' ? 'atk' : 'def'}" title="Vòng ${i + 1}: ${SIDE_NAME[r.winnerSide]}, ${WHY[r.reason][1]}">${WHY[r.reason][0]}</span>` : ''}</i>`;
  }
  return `<div class="rs">${h}</div>`;
}
const lossSteps = (n: number) => `<div class="ls">Bậc tiền thua ${n}/5<u>${[0, 1, 2, 3, 4].map((i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</u></div>`;

/** Đấu đội: hai đội hai cột, dải nhóm súng cả phòng đang dùng. */
function teamBoard(chars: Character[], match: Match, myTeam: Team, info: BoardInfo): BoardView {
  const foe = other(myTeam), max = most(chars), cols = '30px 36px minmax(80px,1fr) 44px 48px 56px 98px', of = (t: Team) => chars.filter((c) => c.team === t);
  const team = (t: Team) => headRow(cols, '<span></span><span></span><span class="nm">Người chơi</span><span>Hạ</span><span>Chết</span><span>Hỗ trợ</span><span class="dh">Sát thương</span>')
    + standings(of(t), match).map((c, i) => row(cols, c, toneOf(match, t), rank(i + 1) + faceCell(c) + nameCell(c) + num(c.kills, 'k') + num(c.deaths) + num(c.assists) + damageCell(c.damageDealt, max))).join('');
  const head = (t: Team, at: 'l' | 'r') => side(toneOf(match, t), at, SIDE_NAME[match.sideOf[t]], t === myTeam ? 'Đội bạn' : 'Đối thủ', match.score[t], aliveBars(of(t)));
  const groups = TDM.gunGroups.map((g) => LEVELS.find((l) => l.id === g)!.name);
  return {
    html: title(info.mode, info.map, 'Hết giờ, đội nhiều mạng hơn thắng') + scoreBar(head(myTeam, 'l'), head(foe, 'r'), clock(match.timeLeft), match.phase === 'freeze' ? 'chuẩn bị' : 'còn lại')
      + steps(groups, tdmGroupAt(match.phase === 'freeze' ? 0 : match.roundElapsed)) + twoColumns(team(myTeam), team(foe)),
    rows: Math.max(of(myTeam).length, of(foe).length), rest: 310,
  };
}

/** Khoảng cách tới người ngay trên mình ở Tử chiến. */
export const soloGap = (place: number, me: { kills: number }, up?: { name: string; kills: number }) =>
  !up ? 'Bạn đang dẫn đầu' : up.kills > me.kills ? `Kém ${up.name} (hạng ${place - 1}) ${up.kills - me.kills} mạng` : `Bằng mạng với ${up.name} (hạng ${place - 1})`;

function soloBoard(chars: Character[], match: Match, info: BoardInfo): BoardView {
  const list = standings(chars, match), me = list.find((c) => c.isPlayer) ?? list[0], at = list.indexOf(me), lead = list[0], max = most(chars), cols = '34px 36px minmax(80px,1fr) 48px 54px 104px';
  const cell = (c: Character, i: number) => row(cols, c, 'am', rank(i + 1) + faceCell(c) + nameCell(c) + num(c.kills, 'k') + num(c.deaths) + damageCell(c.damageDealt, max));
  return {
    html: title(info.mode, info.map, 'Nhiều mạng nhất khi hết giờ là thắng')
      + scoreBar(side('am', 'l', `Hạng ${at + 1}/${list.length}`, soloGap(at + 1, me, list[at - 1]), me.kills), side('un', 'r', lead === me ? 'Bạn' : lead.name, 'Dẫn đầu', lead.kills), clock(match.timeLeft), match.phase === 'freeze' ? 'chuẩn bị' : 'còn lại')
      + inHalves(list, headRow(cols, '<span></span><span></span><span class="nm">Người chơi</span><span>Hạ</span><span>Chết</span><span class="dh">Sát thương</span>'), cell),
    rows: Math.ceil(list.length / 2), rest: 250,
  };
}

/** Thứ hạng Vua súng: cấp, mạng ở cấp đó, rồi như Tử chiến. Dải tiến độ trên màn hình cũng dùng để hai nơi ra cùng hạng. */
export const gunGameOrder = (chars: readonly Character[]) => gunGameStandings(deathmatchStandings(chars).map(({ player: c }) => ({ c, level: c.gg.level, kills: c.gg.kills })));

function gunGameBoard(chars: Character[], match: Match, info: BoardInfo): BoardView {
  const list = gunGameOrder(chars).map((r) => r.c), me = list.find((c) => c.isPlayer) ?? list[0], at = list.indexOf(me), lead = list[0], up = list[at - 1];
  const cols = '34px 36px minmax(80px,1fr) 176px 44px 48px', last = LEVELS.length, need = GUN_GAME.killsPerLevel;
  const cell = (c: Character, i: number) => row(cols, c, 'am', rank(i + 1) + faceCell(c) + nameCell(c) + `<span class="lv">${picture(LEVELS[c.gg.level].weapons[0], '')}<s>${Array.from({ length: need }, (_, j) => `<i class="${j < c.gg.kills ? 'on' : ''}"></i>`).join('')}</s></span>` + num(c.kills, 'k') + num(c.deaths));
  return {
    html: title(info.mode, info.map, `Đủ ${last} cấp trước là thắng`)
      + scoreBar(side('am', 'l', `Hạng ${at + 1}/${list.length}`, up ? `Hạng ${at}: ${up.name}, cấp ${up.gg.level + 1}` : 'Bạn đang dẫn đầu', `${me.gg.level + 1}/${last}`), side('un', 'r', lead === me ? 'Bạn' : lead.name, 'Dẫn đầu', `${lead.gg.level + 1}/${last}`), clock(match.timeLeft), match.phase === 'freeze' ? 'chuẩn bị' : 'còn lại')
      + steps(LEVELS.map((l) => picture(l.weapons[0], '') + l.name), me.gg.level)
      + inHalves(list, headRow(cols, '<span></span><span></span><span class="nm">Người chơi</span><span>Cấp súng</span><span>Hạ</span><span>Chết</span>'), cell),
    rows: Math.ceil(list.length / 2), rest: 310,
  };
}

/** Bảng xếp hạng một mình: nửa trên bên trái, nửa dưới bên phải. */
function inHalves(list: Character[], head: string, cell: (c: Character, i: number) => string) {
  const half = Math.ceil(list.length / 2), all = list.map(cell);
  return twoColumns(head + all.slice(0, half).join(''), head + all.slice(half).join(''));
}
