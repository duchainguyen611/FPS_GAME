/**
 * Câu bộ đàm thu sẵn, không cần mạng (người dùng 2027-01-02: "không cần bật mạng cũng có voice").
 * Mỗi câu tiếng Anh được cắt thành vài mẩu: phần cố định và phần thay đổi (tên khu). Mẩu nào cũng có tiếng thu sẵn trong
 * public/assets/audio/voice/, đọc bằng tools/radio-voice/doc_bo_dam.mjs. Thêm hay sửa câu ở đây thì chạy lại công cụ đó.
 *
 * Mẫu: {p} tên khu, {s} khu A / B / C, {k} số đếm, {n} tên người, {g} lựu đạn, {u} loại súng, {h} tên Hero.
 * Giọng không đọc tên người (tên do người chơi đặt, không thu trước được); chữ trên thanh radio vẫn có tên.
 */
import callsJson from '../game/vucDa/data/dong_doi.json';
import { HORDE, RADIO } from '../game/infection/talk';
import { TDM_GROUP_CALL } from '../game/teamDeathmatch';

/** Tên khu trên bản đồ → tên tiếng Anh để giọng đọc. Chữ trên màn hình vẫn là tên tiếng Việt. */
export const PLACE_EN: Readonly<Record<string, string>> = {
  // Cung Đình
  'Bến sông': 'River Dock', 'Phố cổ': 'Old Town', 'Hầm trên': 'Upper Tunnel', 'Ngã ba hầm': 'Tunnel Junction', 'Hầm dưới': 'Lower Tunnel', 'Cửa hầm': 'Tunnel Door',
  'Chợ Mái': 'Covered Market', 'Sạp cao': 'High Stalls', 'Cửa chợ': 'Market Door', 'Sân Rồng': 'Dragon Yard', 'Cổng Rồng': 'Dragon Gate', 'Đường giữa': 'Middle Road',
  'Lư hương': 'The Big Urn', 'Sân Hồ sen': 'Lotus Court', 'Cầu đá': 'Stone Bridge', 'Sân bình phong': 'Screen Yard', 'Hiên cao': 'High Porch', 'Đường hào': 'Moat Road',
  'Cổng gỗ': 'Wooden Gate', 'Đường dài': 'Long Road', 'Hố hào': 'The Pit', 'Sân Điện': 'Palace Yard', 'Chính điện': 'Main Hall', 'Bậc đá': 'Stone Steps',
  'Góc hào': 'Moat Corner', 'Thềm': 'The Terrace', 'Nội Thành': 'Inner City',
  // Thủ Đô
  'Chợ Phố Cổ': 'Old Town Market', 'Dốc phố': 'Street Ramp', 'Cầu thang chợ': 'Market Stairs', 'Cầu thang ban công': 'Balcony Stairs', 'Ban công': 'The Balcony',
  'Ngõ sân thượng': 'Rooftop Alley', 'Ngõ canh': 'Watch Alley', 'Gờ cao': 'High Ledge', 'Nhà xuyên': 'The Walkthrough', 'Ngõ quanh co': 'Winding Alley', 'Hầm kho': 'The Cellar',
  'Ngõ hẹp': 'Narrow Alley', 'Ngõ cửa nam': 'South Gate Alley', 'Cây đa': 'The Big Tree', 'Cửa B': 'B Door', 'Ngõ zíc zắc': 'Zigzag Alley', 'Sân thượng hồ Sen': 'Lake Platform',
  'Ven hồ Sen': 'Lakeside', 'Cầu đỏ': 'Red Bridge', 'Đảo giữa hồ': 'The Island', 'Phố ray cũ': 'Old Railway', 'Ngõ tàu': 'Train Alley',
  // Thành Phố
  'Góc đại lộ': 'Boulevard Corner', 'Đại lộ': 'The Boulevard', 'Khúc gãy': 'The Bend', 'Dốc lên A': 'A Ramp', 'Bến cảng': 'The Harbor', 'Sông': 'The River', 'Cầu tàu': 'The Pier',
  'Quảng trường giữa': 'Middle Square', 'Phố giữa': 'Middle Street', 'Ngã tư kênh': 'Canal Crossing', 'Cầu thang bờ kè': 'Riverbank Stairs', 'Bờ kè': 'The Riverbank', 'Kênh': 'The Canal',
  'Cầu kênh': 'Canal Bridge', 'Bến kênh': 'Canal Dock', 'Kho hàng': 'The Warehouse', 'Hẻm C': 'C Alley', 'Sân sau': 'The Backyard', 'Cửa đôi': 'Double Doors', 'Lối B-C': 'B to C Connector',
  'Hẻm lên B': 'The Alley to B', 'Hẻm cá': 'Fish Alley', 'Chợ': 'The Market', 'Tháp đồng hồ': 'Clock Tower', 'Ngõ thủ B': 'B Back Alley', 'Cửa sau B': 'B Back Door',
  // Phố Biển
  'Chợ Sông': 'River Market', 'Tháp Gạch': 'Brick Tower', 'Sân thượng A': 'A Platform', 'Ngã Sáu': 'Six Corners', 'Cầu Kỳ Lân': 'Unicorn Bridge', 'Cầu Đá': 'Stone Bridge', 'Cầu Gỗ': 'Wooden Bridge',
  'Kênh Đá': 'Stone Canal', 'Cầu Mái': 'Roofed Bridge', 'Mái nhà': 'The Rooftop', 'Chợ Cá': 'Fish Market', 'Phố Đèn Lồng': 'Lantern Street', 'Phố Bến Thuyền': 'Boat Street',
  'Hẻm 42': 'Alley Forty-Two', 'Hẻm 17': 'Alley Seventeen', 'Hẻm B': 'B Alley', 'Hẻm A': 'A Alley', 'Sân Chợ': 'Market Yard', 'Bến Ghe': 'Boat Dock', 'Bến A': 'A Dock',
  // Bản Mây
  'Nhà gỗ': 'Wood House', 'Nhà đá': 'Stone House', 'Sân chợ': 'Market Yard', 'Phố gỗ': 'Wood Street', 'Phố đá': 'Stone Street', 'Ngõ củi': 'Firewood Alley', 'Ngõ đá': 'Stone Alley',
  'Xưởng mộc': 'The Workshop', 'Lò rèn': 'The Forge', 'Kho củi': 'The Woodshed', 'Kho thóc': 'The Barn', 'Đầu chợ': 'Market Front', 'Cuối chợ': 'Market End', 'Bản Mây': 'Cloud Village',
  'Trạm kiểm lâm': 'Ranger Station',
  // Di Tích Cổ
  'Cổng Ba Vòm': 'Triple Gate', 'Sân chầu': 'The Courtyard', 'Tường thành': 'The Walls', 'Gác Canh': 'The Watchtower', 'Sảnh Trung Tâm': 'Central Hall', 'Hành lang tây': 'West Corridor',
  'Cầu nối': 'Link Bridge', 'Hồ Bích Liên': 'Lotus Lake', 'Đài Quan Sát': 'The Lookout', 'Hầm Đá': 'Stone Vault', 'Lối phụ': 'Side Path', 'Cũi sắt': 'The Iron Cage',
  'Trạm Tây Bắc': 'Northwest Post', 'Kho Đông Nam': 'Southeast Storage', 'Đài cao': 'High Platform', 'Đảo sen': 'Lotus Island', 'Gờ tường đông': 'East Ledge',
  // Khe Vọng
  'Trạm cân': 'Weigh Station', 'Bãi lật toa': 'Wagon Yard', 'Nhà bơm số 6': 'Pump House Six', 'Giếng Thiên Đồng': 'Sky Well', 'Hầm Mộ Đá': 'Stone Crypt', 'Lò Trên Mây': 'Cloud Furnace',
  'Rừng Trúc Đỏ': 'Red Bamboo', 'Hồ Trăng': 'Moon Lake', 'Trường Đua Lửa': 'Fire Track', 'Mỏ Băng': 'Ice Mine', 'Trạm Sét': 'Thunder Station', 'Đường Ray Mặt Trời': 'Sun Railway',
  // Tên chung
  'A site': 'A site', 'B site': 'B site', 'C site': 'C site', A: 'A site', B: 'B site', C: 'C site', 'A hold': 'A entrance', 'B hold': 'B entrance', 'C hold': 'C entrance',
  'deep A': 'deep A', 'deep B': 'deep B', 'deep C': 'deep C', mid: 'Middle', 'the site': 'the site',
  'Defender Spawn': 'Defender Spawn', 'Attacker Spawn': 'Attacker Spawn',
};

const SITES = ['A', 'B', 'C'], NADES = ['Smoke', 'Flash', 'Nade', 'Molly', 'Decoy'], GUNS = ['rifle', 'SMG', 'shotgun', 'sniper', 'pistol', 'gun'], HEROES = ['Guardian', 'Blade', 'Thunder'];
const COUNT = ['One', 'Two', 'Three', 'Four', 'Five'], STYLES = ['default', 'fake the other site', 'rush', 'slow with a lurker', 'split, hit together'];
const DEFENDS = ['2-1-2 standard', 'stack A', 'stack B', 'stack C', 'aggressive early picks', 'play safe, fall back early'];

/** [câu trong game, câu để đọc nếu khác]. `|` chia mẩu. Câu đọc dùng lại ô theo thứ tự xuất hiện; không nhắc tới thì bỏ. */
type Row = readonly [line: string, spoken?: string];
const TEAM: readonly Row[] = [
  // Địch ở đâu
  ['{k} pushing {p}!', '{k} pushing|{p}'], ['Enemy spotted, {p}!', 'Enemy spotted!|{p}'], ['Taking fire, {p}!', 'Taking fire!|{p}'],
  ['Got the last one!'], ['Got one, last one is weak, {p}!', 'Got one! Last one is weak!|{p}'], ['Got one, {k} left! One weak, {p}', 'Got one, {k} left!|One weak,|{p}'], ['Got one, {k} left!'], ['Got him, {p}!', 'Got him!|{p}'],
  ['{n} down at {s}! Coming to help!', 'Man down at {s}! Coming to help!'], ['{n} down, {p}! Trade!', 'Man down!|{p}|Trade him!'], ['{n} down, {p}!', 'Man down!|{p}'],
  // Chào vòng: lối chơi, đường đi, mua súng
  ['Trying {s} — {a} this round.', "Let's go {s} this round, {a}."], ['Trying {d} this round.', "Let's try {d} this round."], ['Going {s} — {a} (won {k}% before).', 'Going {s}, {a}.'], ['Going {d} (won {k}% before).', 'Going with {d}.'],
  ['Going for an early pick at {p}.', 'Going for an early pick at|{p}'], ['Route: via {p}.', 'Our route:|{p}'],
  ['Careful at {p}, we keep dying there!', 'Careful at|{p}|we keep dying there!'], ['We keep dying at {p}, flashing it!', 'We keep dying at|{p}|Flashing it!'], ['Careful, {n} likes to sit {p}!', 'Careful, they like to sit at|{p}'],
  ['Lost twice at {s}, switching to {s}!'], ['Lost twice, switching it up!'], ['They keep hitting {s}, stacking {s}!', 'They keep hitting {s}!|Stacking {s}!'], ['{n} usually hits {s}, stacking {s}!', 'They usually hit {s}!|Stacking {s}!'],
  ['Full buy: rifles, armor, nades!'], ['Full buy! {k} saved guns, just topping up.', 'Full buy! We saved some guns, just topping up.'], ['Too many losses, force buy!'], ['Eco round, play your saved guns.'], ['Eco round, save for next!'], ['Eco now, full buy next round!'],
  ["Saved up, full buy now, let's turn it around!"], ['Last chance, force buy everything!'], ['Force buy, SMGs and armor!'], ['Dropped a gun for {n}!', 'Dropped a gun for you!'], ['Dropped you a {n}!', 'Dropped you a gun!'], ['Got you a gun!'],
  // Lõi
  ['I have the core!'], ["Core's heading {s}, everyone with it!"], ['Holding outside {s}, bring the core!'], ['Core to you, {n}!', 'Core to you!'], ["Core's down {s}! Group up for the retake!", "Core's planted at {s}!|Group up for the retake!"], ["Core's down {p}, I'm watching it!", "Core's down!|{p}|I'm watching it!"],
  ["Core's gonna blow, get out!"], ['Core is under fire, backing off!'], ['The core is here', "The core is here!"], ["Core's here, {p}!", 'The core is here!|{p}'], ['Copy, core spotted!'], ['They picked up the core', 'They picked up the core!'],
  ['Planting, cover me!'], ['Defusing, cover me!'], ['All clear, defusing!'], ['Fake defuse, peek now!'], ['Retake {s}! Together!'], ['Retake the site! Together!'], ['Split the retake, two sides!'],
  ['Spraying the smoke on the core!'], ['Tapping the smoke, they always smoke-defuse!'],
  // Di chuyển cả đội
  ['Go {s}! Go go go!'], ['Leaving {s}, rotating {s}!', 'Leaving {s}!|Rotating {s}!'], ['Shots at {s}, rotating!'], ["They're hitting {s}! Everyone rotate {s}!", "They're hitting {s}!|Everyone rotate {s}!"], ['{k} at {s}! Everyone rotate {s}!', '{k} at {s}!|Everyone rotate {s}!'],
  ["It was a fake! They're {s}!", "It was a fake!|They're at {s}!"], ["They're stacked {s}, switching to {s}!", "They're stacked at {s}!|Switching to {s}!"], ['Nothing at {s} for a while, they must be {s}! Rotating!', 'Nothing at {s} for a while!|They must be {s}!|Rotating!'],
  ["We're up {k}, hit {s} now!", "We have the numbers! Hit {s} now!"], ['Last one, going in {s}!', "I'm the last one, going in {s}!"], ['Fake! Fall back to your spots, watch for the lurker!'], ["Round's lost, saving!"], ['{k} versus {k}, no time, saving!', 'No time, saving our guns!'], ['{k} versus {k}, {k}% — saving guns!', 'Saving our guns!'],
  // Góc bị canh
  ['Sniper {p}! Smoke it, wait for it!', 'Sniper at|{p}|Smoke it, wait for it!'], ['Sniper {p}, no smoke! Switching to {s}!', 'Sniper at|{p}|No smoke!|Switching to {s}!'], ["Sniper {p}! Don't peek it, go around!", "Sniper at|{p}|Don't peek it, go around!"],
  ['They hold {p}! Smoke it, wait for it!', 'They are holding|{p}|Smoke it, wait for it!'], ['They hold {p}, no smoke! Switching to {s}!', 'They are holding|{p}|No smoke!|Switching to {s}!'], ["They hold {p}! Don't peek it, go around!", "They are holding|{p}|Don't peek it, go around!"],
  // Lựu đạn
  ['Fire in the hole!'], ['Flashing!'], ['Flashing the core!'], ["Smoking the core, I'll defuse!"], ['Smoking them off!'], ['Molly out!'], ['Molly on the core!'], ['Nade on the core!'], ['Molly on him!'], ['Nade out, finish him!'],
  ['{g} out, stalling {s}!', '{g} out!|Stalling {s}!'], ["They're stacked outside {s}! {g} out!", "They're stacked outside {s}!|{g} out!"], ['{g} on {s} entrance, hold for the rotate!', '{g} on {s} entrance!|Hold for the rotate!'],
  ['{g} on their spot, {p}!', '{g} on their spot!|{p}'], ['Someone always sits {p}, {g} it first!', 'Someone always sits at|{p}|{g} it first!'],
  // Giao tranh
  ["I'm taking this fight, trade me!"], ['Leave it to me, I got this!'], ["I'm spotted, switching angles!"], ["I'm low, falling back!"], ['Falling back, cover me!'], ['Falling back!'], ["Help's here, pushing back!"], ['Got contact, falling back to site!'], ['Nothing here, heading back to site.'],
  ['Too many ({k})! Smoking, falling back, need help!', 'Too many of them! Smoking, falling back, need help!'], ['Too many ({k})! falling back, need help!', 'Too many of them! Falling back, need help!'], ['Bad odds, smoking and falling back!'], ['Bad odds, falling back!'],
  ['Picking up the AWP!'], ['Knife time!'],
  // Người chơi gọi, đồng đội đáp
  ['Enemy {p}! Come with me!', 'Enemy at|{p}|Come with me!'], ['Enemy {p}! Go help!', 'Enemy at|{p}|Go help!'], ['Go {p}, with me!', 'With me!|{p}'], ['Need support, {p}!', 'Need support!|{p}'], ['On my way to {p}!', 'On my way to|{p}'], ['Fall back from {p}!', 'Fall back from|{p}'],
  ['Copy, all of us going {p}!', 'Copy, all of us going to|{p}'], ['Copy, coming to {p}!', 'Copy, coming to|{p}'], ['Copy, I see them!'], ['Copy that!'], ['On my way!'], ["I'll watch it!"],
  // Xin và mua súng hộ
  ["I'd like this {u}. Can someone buy it for me?", "I'd like this {u}.|Can someone buy it for me?"], ['Got you a {u}!'], ['Here, take this {u}!'], ['Buying you a {u}, catch!'], ['I got you. One {u}, coming up!'],
  ['Thanks!'], ['Thank you!'], ['Thanks, buddy!'], ['Appreciate it!'], ["You're the best!"],
  ...Object.values(TDM_GROUP_CALL).map((c): Row => [c[0]]),
  // Rộng nhất để sau cùng
  ['{p}, with me!', 'With me!|{p}'], ['Check {p}!', 'Check|{p}'], ['Watch {p}!', 'Watch|{p}'], ['Go {p}!', 'Go to|{p}'], ['{g} {p}!', '{g} at|{p}'], ['{k} {p}!', '{k} at|{p}'],
];

/** Câu đọc khác câu viết ở Đại Dịch: bỏ tên người. Câu nào không có tên thì đọc y nguyên. */
const PLAGUE_SPOKEN: Readonly<Record<string, string>> = {
  '{n} got infected, back off!': 'A teammate got infected, back off!', 'We lost {n}! Watch your back!': 'We lost one! Watch your back!', '{n} has a parasite, shoot it off!': 'Parasite on a teammate, shoot it off!',
  'Thanks, {n}!': 'Thanks!', "Go {n}, I've got you!": "Go, I've got you!", "I'm covering you, {n}!": "I'm covering you!", 'We have a hero, push with {n}!': 'We have a hero, push with them!',
  'Only {n} of us left, stick together!': 'Only {k} of us left, stick together!', 'Only {n} humans left, finish them!': 'Only {k} humans left, finish them!',
};
/** Quái vật có giọng thu riêng (audio/monster.ts), không nằm trong gói giọng đồng đội. */
const PLAGUE: readonly Row[] = Object.entries(RADIO).filter(([k]) => !(HORDE as readonly string[]).includes(k)).flatMap(([, l]) => (l as readonly (readonly [string, string])[]).map(([en]): Row => {
  const say = PLAGUE_SPOKEN[en];
  return say?.includes('{k}') ? [say] : [en, say];
}));

/** Lời đồng đội trong trận boss Vượt ải: câu trọn vẹn, không có ô trống. */
const lines = (v: unknown): string[] => (Array.isArray(v) ? (v.length === 2 && v.every((x) => typeof x === 'string') ? [v[0] as string] : v.flatMap(lines)) : []);
const { shoot, ...CALLS } = callsJson as Record<string, unknown>;
const BOSS: readonly Row[] = [...new Set([...Object.values(CALLS).flatMap((v) => (Array.isArray(v) ? lines(v) : Object.values(v as object).flatMap(lines))), ...Object.values(shoot as Record<string, string>)])].map((l): Row => [l]);

/** Giọng dẫn trận: [câu đọc, chữ tiếng Việt hiện ở radio của chế độ Đặt lõi]. */
export const REFEREE: Readonly<Record<string, string>> = {
  'Last round of the first half.': 'Vòng cuối hiệp một, hết vòng này hai đội đổi phe.', 'Sides switch after this round.': 'Hết vòng này hai đội đổi phe.', 'Switching sides!': 'Hai đội đổi phe!',
  'The core has been planted!': 'Lõi đã được đặt!', 'Attackers win!': 'Phe tấn công thắng!', 'Defenders win!': 'Phe phòng thủ thắng!',
  'The core has exploded. Attackers win!': 'Lõi đã nổ. Phe tấn công thắng!', 'The core has been defused. Defenders win!': 'Lõi đã được gỡ. Phe phòng thủ thắng!',
  'Match drawn.': 'Trận đấu hòa.', 'Victory! Your team wins the match!': 'Chiến thắng! Đội bạn thắng trận!', 'Defeat. The enemy team wins the match.': 'Thua trận. Đội địch thắng.',
  'A hero has arisen!': 'Có người hoá Chiến Giáp!', 'Hero power available!': 'Hoá Chiến Giáp được rồi!', 'Knife level!': 'Cấp Dao!', 'Level up!': 'Lên cấp!', 'Special event!': 'Sự kiện đặc biệt!',
  'Match point!': 'Còn một mạng nữa là thắng!', 'Final kill incoming!': 'Có người sắp thắng!', 'You are the king of guns!': 'Bạn là Vua súng!', 'We have a winner!': 'Đã có người thắng!',
};

// ───── Khớp câu ─────
const SLOT = /\{([pskngudah])\}/g, esc = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), alt = (l: readonly string[]) => `(${l.map(esc).join('|')})`;
const SHAPE: Record<string, string> = { p: '(.+?)', n: '(.+?)', k: '(\\w+)', s: '([ABC])', g: '([A-Za-z]+)', u: alt(GUNS), h: alt(HEROES), a: alt(STYLES), d: alt(DEFENDS) };
interface Pattern { re: RegExp; slots: string[]; say: string[] }
const compile = ([line, spoken]: Row): Pattern => {
  const slots = [...line.matchAll(SLOT)].map((m) => m[1]), re = new RegExp(`^${line.split(/(\{[pskngudah]\})/).map((t) => (/^\{.\}$/.test(t) ? SHAPE[t[1]] : esc(t))).join('')}$`);
  return { re, slots, say: (spoken ?? line).split('|') };
};
const number = (v: string) => COUNT[Number(v) - 1] ?? v, cap = (v: string) => v[0].toUpperCase() + v.slice(1).toLowerCase();
/** Lối chơi đọc cho thành câu nói tự nhiên. */
const PLAY_SAY: Readonly<Record<string, string>> = {
  default: 'nice and steady', 'fake the other site': 'fake the other site first', 'slow with a lurker': 'slow, with one lurker', '2-1-2 standard': 'an even setup',
  'stack A': 'a stack on A', 'stack B': 'a stack on B', 'stack C': 'a stack on C', 'aggressive early picks': 'early picks', 'play safe, fall back early': 'a safe setup',
};
/** Giá trị một ô lúc đọc; null: không có tiếng thu sẵn. */
const value = (slot: string, v: string): string | null => (slot === 'p' ? (PLACE_EN[v] ? `${PLACE_EN[v]}!` : null) : slot === 'k' ? number(v) : slot === 'g' ? cap(v) : PLAY_SAY[v] ?? v);
/** Ô trong một mẩu thuộc loại nào thì mẩu đó có chừng này bản. */
const RANGE: Record<string, readonly string[]> = { s: SITES, k: COUNT, g: NADES, u: GUNS, h: HEROES, a: STYLES, d: DEFENDS, n: [] };

export type Pack = 'doi' | 'dich' | 'boss' | 'trong_tai';
const ROWS: Record<Exclude<Pack, 'trong_tai'>, readonly Row[]> = { doi: TEAM, dich: PLAGUE, boss: BOSS };
let compiled: Pattern[] | null = null;
const patterns = () => (compiled ??= [...TEAM.slice(0, -6), ...PLAGUE, ...BOSS, ...TEAM.slice(-6)].map(compile));

/** Câu bộ đàm → các mẩu cần phát nối nhau; null: câu lạ, không có tiếng thu sẵn. */
export function spokenParts(en: string): string[] | null {
  const t = en.trim();
  for (const { re, slots, say } of patterns()) {
    const m = re.exec(t);
    if (!m) continue;
    const left: Record<string, string[]> = {};
    slots.forEach((s, i) => (left[s] ??= []).push(m[i + 1]));
    const out: string[] = [];
    for (const piece of say) {
      let bad = false;
      const text = piece.replace(SLOT, (_, s: string) => { const l = left[s], v = l && value(s, l.length > 1 ? l.shift()! : l[0]); if (!v) bad = true; return v || ''; });
      if (bad) return null;
      out.push(text);
    }
    return out;
  }
  return null;
}

/** Mọi mẩu phải thu của một bộ tiếng (công cụ thu và bài kiểm tra dùng). */
export function partsOf(pack: Pack): string[] {
  if (pack === 'trong_tai') return Object.keys(REFEREE);
  const out = new Set<string>(pack === 'doi' ? Object.values(PLACE_EN).map((p) => `${p}!`) : []);
  for (const row of ROWS[pack]) for (const piece of compile(row).say) {
    let list = [''];
    for (const t of piece.split(/(\{[pskngudah]\})/)) {
      const s = /^\{(.)\}$/.exec(t)?.[1];
      list = s === 'p' ? [] : s ? list.flatMap((h) => RANGE[s].map((v) => h + (PLAY_SAY[v] ?? v))) : list.map((h) => h + t);
    }
    for (const x of list) out.add(x);
  }
  return [...out].filter((x) => pack === 'doi' || !doiParts().has(x));
}
let doi: Set<string> | null = null;
const doiParts = () => (doi ??= new Set(partsOf('doi')));
