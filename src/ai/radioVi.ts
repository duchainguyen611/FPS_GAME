/**
 * Chữ bộ đàm tiếng Việt cho thanh thông báo. Giọng đọc vẫn dùng câu tiếng Anh gốc (bot và người chơi nói tiếng Anh),
 * còn chữ hiện trên màn hình dịch sang tiếng Việt theo bảng mẫu câu dưới đây. Câu lạ (chưa có mẫu) giữ nguyên,
 * chỉ dịch tên nơi bên trong.
 */

const PLACE: Record<string, string> = {
  'A site': 'khu A', 'B site': 'khu B', 'Park': 'Công viên', 'Defender Spawn': 'nhà phe Thủ', 'Attacker Spawn': 'nhà phe Công',
  'Market Gate': 'Cổng chợ', 'Long Street': 'Đường lớn', 'Alley': 'Hẻm nhỏ', 'A Connector': 'Nối A', 'B Connector': 'Nối B',
  'the site': 'khu bom', 'A Connector corner': 'góc Nối A', 'back of A': 'cuối khu A', 'deep A': 'sâu trong khu A',
  'defender path to B': 'đường phe Thủ vào B', 'behind the truck': 'sau xe tải', 'kiosk corner': 'góc ki-ốt', 'deep B': 'sâu trong khu B',
  'A': 'khu A', 'B': 'khu B', 'mid': 'giữa bản đồ',
};
const NADE: Record<string, string> = { Smoke: 'Khói', Flash: 'Chớp', Nade: 'Lựu', Molly: 'Lửa', smoke: 'khói', flash: 'chớp', nade: 'lựu', molly: 'lửa' };
const PLAY: Record<string, string> = {
  'default': 'mặc định', 'fake the other site': 'nghi binh khu kia', 'rush': 'ập nhanh', 'slow with a lurker': 'chậm, có người đánh lẻ',
  'split, hit together': 'chia hai ngả, ập cùng lúc', '2-1-2 standard': '2-1-2 tiêu chuẩn', 'stack A': 'dồn giữ A', 'stack B': 'dồn giữ B',
  'aggressive early picks': 'ra sớm bắt góc', 'play safe, fall back early': 'chơi an toàn, lùi sớm',
};
const NUM: Record<string, string> = { One: 'Một', Two: 'Hai', Three: 'Ba', Four: 'Bốn', Five: 'Năm' };

/** Tên nơi tiếng Anh → tiếng Việt (không có trong bảng thì giữ nguyên). */
export const placeVi = (p: string) => PLACE[p.trim()] ?? p.trim();
const nade = (n: string) => NADE[n] ?? n;
const play = (name: string) => {
  const m = /^(A|B) — (.+)$/.exec(name);
  return m ? `${m[1]} — ${PLAY[m[2]] ?? m[2]}` : PLAY[name] ?? name;
};

const EXACT: Record<string, string> = {
  'Got the last one!': 'Hạ đứa cuối rồi!',
  'Full buy: rifles, armor, nades!': 'Mua đủ: súng trường, giáp, lựu!',
  'Too many losses, force buy!': 'Thua nhiều quá, mua liều!',
  'Eco round, play your saved guns.': 'Vòng tiết kiệm, ai còn súng thì dùng.',
  'Eco round, save for next!': 'Vòng tiết kiệm, để dành tiền!',
  'I have the bomb!': 'Tôi cầm bom!',
  "Round's lost, saving!": 'Thua vòng rồi, giữ súng!',
  'Flashing!': 'Ném chớp!',
  'Flashing the bomb!': 'Ném chớp vào chỗ bom!',
  "Smoking the bomb, I'll defuse!": 'Khói che bom, tôi gỡ!',
  'Molly out!': 'Ném lửa!',
  'Fire in the hole!': 'Ném lựu!',
  'Molly on the bomb!': 'Lửa vào chỗ bom!',
  'Nade on the bomb!': 'Lựu vào chỗ bom!',
  'Fake defuse, peek now!': 'Giả gỡ bom, ló ra bắn ngay!',
  'Defusing, cover me!': 'Đang gỡ bom, yểm trợ tôi!',
  'Planting, cover me!': 'Đang đặt bom, yểm trợ tôi!',
  "I'm spotted, switching angles!": 'Bị lộ rồi, đổi góc!',
  'Got contact, falling back to site!': 'Gặp địch, lùi về khu!',
  'Nothing here, heading back to site.': 'Không có ai, quay về khu.',
  'Bomb is under fire, backing off!': 'Người cầm bom bị bắn, lùi lại!',
  "I'm low, falling back!": 'Tôi yếu máu, lùi lại!',
  "Help's here, pushing back!": 'Có người tới giúp, đẩy lên lại!',
  'Copy, I see them!': 'Rõ, thấy chúng rồi!',
  'On my way!': 'Đang tới!',
  'Copy that!': 'Rõ!',
  "I'll watch it!": 'Để tôi canh!',
  'Got you a gun!': 'Mua súng cho ông rồi!',
};

type Rule = [RegExp, (m: RegExpExecArray) => string];
const RULES: Rule[] = [
  [/^Taking fire, (.+)!$/, (m) => `Đang bị bắn, ${placeVi(m[1])}!`],
  [/^Got one, last one is weak, (.+)!$/, (m) => `Hạ một đứa, đứa cuối yếu máu ở ${placeVi(m[1])}!`],
  [/^Got one, (\d+) left! One weak, (.+)$/, (m) => `Hạ một đứa, còn ${m[1]}! Một đứa yếu máu ở ${placeVi(m[2])}`],
  [/^Got one, (\d+) left!$/, (m) => `Hạ một đứa, còn ${m[1]}!`],
  [/^They keep hitting (.+), stacking \1!$/, (m) => `Chúng toàn đánh ${placeVi(m[1])}, dồn người giữ ${placeVi(m[1])}!`],
  [/^Going for an early pick at (.+)\.$/, (m) => `Ra sớm bắt góc ở ${placeVi(m[1])}.`],
  [/^Trying (.+) this round\.$/, (m) => `Vòng này thử lối ${play(m[1])}.`],
  [/^Going (.+) \(won (\d+)% before\)\.$/, (m) => `Đánh lối ${play(m[1])} (trước thắng ${m[2]}%).`],
  [/^Dropped a gun for (.+)!$/, (m) => `Mua súng cho ${m[1]}!`],
  [/^Dropped you a (.+)!$/, (m) => `Mua cho ông khẩu ${m[1]}!`],
  [/^Full buy! (\d+) saved guns, just topping up\.$/, (m) => `Mua đủ! ${m[1]} người còn súng, chỉ mua thêm.`],
  [/^We're up (\d+), hit (.+) now!$/, (m) => `Mình hơn ${m[1]} người, đánh ${placeVi(m[2])} ngay!`],
  [/^Shots at (.+), rotating!$/, (m) => `Có tiếng súng ở ${placeVi(m[1])}, xoay sang!`],
  [/^It was a fake! They're (.+)!$/, (m) => `Nghi binh thôi! Chúng ở ${placeVi(m[1])}!`],
  [/^They're hitting (.+)! Everyone rotate (.+)!$/, (m) => `Chúng đánh ${placeVi(m[1])}! Cả đội xoay sang ${placeVi(m[2])}!`],
  [/^Leaving (.+), rotating (.+)!$/, (m) => `Rời ${placeVi(m[1])}, xoay sang ${placeVi(m[2])}!`],
  [/^Retake (.+)! Together!$/, (m) => `Chiếm lại ${placeVi(m[1])}! Đi cùng nhau!`],
  [/^Go (.+)! Go go go!$/, (m) => `Vào ${placeVi(m[1])}! Đi đi đi!`],
  [/^(.+) down, (.+)! Trade!$/, (m) => `${m[1]} chết ở ${placeVi(m[2])}! Đổi mạng!`],
  [/^Bomb's down (.+)! Group up for the retake!$/, (m) => `Bom đặt ở ${placeVi(m[1])} rồi! Tập hợp chiếm lại!`],
  [/^(\d+) versus (\d+), no time, saving!$/, (m) => `${m[1]} đấu ${m[2]}, hết giờ, giữ súng!`],
  [/^Too many \((\d+)\)! (Smoking, )?falling back, need help!$/, (m) => `Đông quá (${m[1]})! ${m[2] ? 'Thả khói, ' : ''}lùi lại, cần giúp!`],
  [/^Bad odds, (smoking and )?falling back!$/, (m) => `Bất lợi, ${m[1] ? 'thả khói và ' : ''}lùi lại!`],
  [/^(Smoke|Flash|Nade|Molly) out, stalling (.+)!$/, (m) => `${nade(m[1])} ra, cầm chân ở ${placeVi(m[2])}!`],
  [/^They're stacked outside (.+)! (Smoke|Flash|Nade|Molly) out!$/, (m) => `Chúng dồn ngoài ${placeVi(m[1])}! ${nade(m[2])} ra!`],
  [/^(Smoke|Flash|Nade|Molly) on (.+) entrance, hold for the rotate!$/, (m) => `${nade(m[1])} lối vào ${placeVi(m[2])}, giữ chờ đồng đội xoay về!`],
  [/^(Smoke|Flash|Nade|Molly) on their spot, (.+)!$/, (m) => `${nade(m[1])} vào chỗ chúng hay đứng, ${placeVi(m[2])}!`],
  [/^Someone always sits (.+), (smoke|flash|nade|molly) it first!$/, (m) => `Luôn có đứa ngồi ${placeVi(m[1])}, ném ${nade(m[2])} trước!`],
  [/^(Smoke|Flash|Nade|Molly) (.+)!$/, (m) => `${nade(m[1])} ${placeVi(m[2])}!`],
  [/^Enemy spotted, (.+)!$/, (m) => `Có địch, ${placeVi(m[1])}!`],
  [/^Watch (.+)!$/, (m) => `Canh ${placeVi(m[1])}!`],
  [/^Enemy (.+)! Come with me!$/, (m) => `Địch ở ${placeVi(m[1])}! Đi cùng tôi!`],
  [/^Go (.+), with me!$/, (m) => `Đi ${placeVi(m[1])} cùng tôi!`],
  [/^Copy, all of us going (.+)!$/, (m) => `Rõ, cả đội tới ${placeVi(m[1])}!`],
  [/^Copy, coming to (.+)!$/, (m) => `Rõ, đang tới ${placeVi(m[1])}!`],
  [/^On my way to (.+)!$/, (m) => `Đang tới ${placeVi(m[1])}!`],
  [/^(One|Two|Three|Four|Five|\d+) pushing (.+)!$/, (m) => `${NUM[m[1]] ?? m[1]} đứa đang ập ${placeVi(m[2])}!`],
  [/^(One|Two|Three|Four|Five|\d+) (.+)!$/, (m) => `${NUM[m[1]] ?? m[1]} đứa ở ${placeVi(m[2])}!`],
];

/** Câu bộ đàm tiếng Anh → chữ tiếng Việt để hiện trên thanh thông báo. */
export function radioVi(en: string): string {
  const t = en.trim();
  const e = EXACT[t];
  if (e) return e;
  for (const [re, f] of RULES) {
    const m = re.exec(t);
    if (m) return f(m);
  }
  return t;
}
