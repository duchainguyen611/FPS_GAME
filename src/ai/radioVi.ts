/**
 * Chữ bộ đàm tiếng Việt cho thanh thông báo. Giọng đọc vẫn dùng câu tiếng Anh gốc (bot và người chơi nói tiếng Anh),
 * còn chữ hiện trên màn hình dịch sang tiếng Việt theo đúng cách game thủ FPS Việt hay gọi: giữ các từ quen thuộc
 * trong game (site, rotate, trade, retake, eco, force, save, push, cover, drop, smoke, flash, molly, nade…),
 * câu ngắn, gọn như gọi bộ đàm thật. Câu lạ (chưa có mẫu) giữ nguyên, chỉ dịch tên nơi bên trong.
 */

const PLACE: Record<string, string> = {
  'A site': 'site A', 'B site': 'site B', 'C site': 'site C', 'Park': 'Công viên', 'Defender Spawn': 'spawn Thủ', 'Attacker Spawn': 'spawn Công',
  'Market Gate': 'Cổng chợ', 'Long Street': 'Đường lớn', 'Alley': 'Hẻm', 'A Connector': 'Connector A', 'B Connector': 'Connector B',
  'the site': 'site', 'A Connector corner': 'góc Connector A', 'back of A': 'góc sau A', 'deep A': 'sâu trong A',
  'defender path to B': 'đường Thủ vào B', 'behind the truck': 'sau xe tải', 'kiosk corner': 'góc ki-ốt', 'deep B': 'sâu trong B',
  'A': 'A', 'B': 'B', 'C': 'C', 'mid': 'mid', 'A hold': 'lối vào A', 'B hold': 'lối vào B', 'C hold': 'lối vào C',
};
const NADE: Record<string, string> = { Smoke: 'Smoke', Flash: 'Flash', Nade: 'Nade', Molly: 'Molly', smoke: 'smoke', flash: 'flash', nade: 'nade', molly: 'molly' };
/** Lối chơi đội chọn đầu vòng, nói bằng tiếng Việt hẳn (người dùng 2027-01-02: câu đầu vòng phải dịch ở radio). */
const PLAY: Record<string, string> = {
  'default': 'đánh bình thường', 'fake the other site': 'giả vờ đánh khu kia trước', 'rush': 'tràn vào thật nhanh', 'slow with a lurker': 'đánh chậm, một người đi vòng',
  'split, hit together': 'chia hai hướng, vào cùng lúc', '2-1-2 standard': 'chia đều người giữ các khu', 'stack A': 'dồn người giữ khu A', 'stack B': 'dồn người giữ khu B', 'stack C': 'dồn người giữ khu C',
  'aggressive early picks': 'đẩy lên sớm để bắn lẻ', 'play safe, fall back early': 'giữ chắc, lùi sớm',
};
const NUM: Record<string, string> = { One: '1', Two: '2', Three: '3', Four: '4', Five: '5' };

/** Tên nơi tiếng Anh → tiếng Việt (không có trong bảng thì giữ nguyên). */
export const placeVi = (p: string) => PLACE[p.trim()] ?? p.trim();
const nade = (n: string) => NADE[n] ?? n;
/** Góc chết: "Sniper X" → "AWP ở X", "They hold X" → "Tụi nó giữ góc X". */
const threatVi = (who: string, at: string) => (who === 'Sniper' ? `AWP ở ${placeVi(at)}` : `Tụi nó giữ góc ${placeVi(at)}`);
const play = (name: string) => {
  const m = /^(A|B|C) — (.+)$/.exec(name);
  return m ? `đánh khu ${m[1]}, ${PLAY[m[2]] ?? m[2]}` : PLAY[name] ?? name;
};

const EXACT: Record<string, string> = {
  'Got the last one!': 'Hạ địch cuối cùng rồi!',
  "I'm taking this fight, trade me!": 'Để tao peek, trade tao!',
  'Leave it to me, I got this!': 'Để tao clutch!',
  'Full buy: rifles, armor, nades!': 'Đủ tiền, mua hết: súng trường, giáp, lựu đạn!',
  'Too many losses, force buy!': 'Thua nhiều quá, dồn tiền mua liều!',
  'Eco round, play your saved guns.': 'Vòng này nhịn mua, ai còn súng thì dùng.',
  'Eco round, save for next!': 'Vòng này nhịn mua, để tiền vòng sau!',
  'Eco now, full buy next round!': 'Vòng này nhịn mua, vòng sau mua đủ đồ!',
  "Saved up, full buy now, let's turn it around!": 'Đủ tiền rồi, mua hết đồ, lật ngược thế trận!',
  'Last chance, force buy everything!': 'Vòng quyết định, còn bao nhiêu tiền mua hết!',
  'Force buy, SMGs and armor!': 'Mua liều: tiểu liên và giáp!',
  'Spraying the smoke on the core!': 'Xả vào smoke chỗ lõi!',
  'Tapping the smoke, they always smoke-defuse!': 'Bắn thăm smoke, tụi nó hay smoke gỡ lõi!',
  'I have the core!': 'Lõi ở tôi!',
  "Round's lost, saving!": 'Mất round rồi, save súng!',
  'Lost twice, switching it up!': 'Thua hai vòng liền rồi, đổi cách đánh!',
  'Flashing!': 'Flash!',
  'Flashing the core!': 'Flash chỗ lõi!',
  "Smoking the core, I'll defuse!": 'Smoke lõi, tôi gỡ!',
  'Molly out!': 'Molly!',
  'Fire in the hole!': 'Nade!',
  'Molly on the core!': 'Molly chỗ lõi!',
  'Nade on the core!': 'Nade chỗ lõi!',
  'Fake defuse, peek now!': 'Fake gỡ lõi, peek đi!',
  'Defusing, cover me!': 'Đang gỡ lõi, cover tôi!',
  'Planting, cover me!': 'Đang cắm lõi, cover tôi!',
  "I'm spotted, switching angles!": 'Lộ rồi, đổi góc!',
  'Got contact, falling back to site!': 'Chạm địch, lùi về site!',
  'Nothing here, heading back to site.': 'Trống, quay về site.',
  'Core is under fire, backing off!': 'Cầm lõi bị bắn, lùi lại!',
  "I'm low, falling back!": 'Tôi ít máu, lùi lại!',
  'Falling back, cover me!': 'Tôi đang lùi, yểm trợ tôi!',
  "Help's here, pushing back!": 'Có hỗ trợ rồi, push lại!',
  'Copy, I see them!': 'Rõ, thấy rồi!',
  'On my way!': 'Đang tới!',
  'Copy that!': 'Rõ!',
  "I'll watch it!": 'Để tôi canh!',
  'All clear, defusing!': 'Sạch địch rồi, vào gỡ lõi!',
  'Picking up the AWP!': 'Để tôi nhặt AWP của đồng đội!',
  'Got you a gun!': 'Mua súng cho rồi đó!',
  "Core's gonna blow, get out!": 'Lõi sắp nổ, chạy ra xa!',
  'Smoking them off!': 'Smoke chặn tụi nó!',
  'Nade out, finish him!': 'Nade, kết liễu nó!',
  'Molly on him!': 'Molly vào nó!',
  'Knife time!': 'Cầm dao chạy thôi!',
  'Fake! Fall back to your spots, watch for the lurker!': 'Fake đấy! Về lại chỗ cũ, coi chừng lurk!',
  'Falling back!': 'Đang lùi!',
  'Copy, core spotted!': 'Rõ, thấy lõi rồi!',
};

type Rule = [RegExp, (m: RegExpExecArray) => string];
const RULES: Rule[] = [
  [/^Taking fire, (.+)!$/, (m) => `Dính đạn, ${placeVi(m[1])}!`],
  [/^Got one, last one is weak, (.+)!$/, (m) => `Hạ 1 địch, địch cuối ít máu ở ${placeVi(m[1])}!`],
  [/^Got one, (\d+) left! One weak, (.+)$/, (m) => `Hạ 1 địch, còn ${m[1]}! Có 1 địch ít máu ở ${placeVi(m[2])}`],
  [/^Got one, (\d+) left!$/, (m) => `Hạ 1 địch, còn ${m[1]}!`],
  [/^They keep hitting (.+), stacking \1!$/, (m) => `Tụi nó toàn đánh ${placeVi(m[1])}, dồn người về ${placeVi(m[1])}!`],
  [/^Going for an early pick at (.+)\.$/, (m) => `Tôi ra ${placeVi(m[1])} sớm để bắn lẻ.`],
  [/^Lost twice at (A|B|C), switching to (A|B|C)!$/, (m) => `Thua hai vòng ở khu ${m[1]} rồi, chuyển sang đánh khu ${m[2]}!`],
  [/^Trying (.+) this round\.$/, (m) => `Vòng này thử ${play(m[1])}.`],
  [/^Going (.+) \(won (\d+)% before\)\.$/, (m) => `Vòng này ${play(m[1])} (trước thắng ${m[2]}%).`],
  [/^Dropped a gun for (.+)!$/, (m) => `Mua súng cho ${m[1]} rồi!`],
  [/^Dropped you a (.+)!$/, (m) => `Drop cho ông khẩu ${m[1]}!`],
  [/^Full buy! (\d+) saved guns, just topping up\.$/, (m) => `Mua đủ đồ! ${m[1]} người còn súng, chỉ mua thêm.`],
  [/^We're up (\d+), hit (.+) now!$/, (m) => `Hơn ${m[1]} người, vào ${placeVi(m[2])} luôn!`],
  [/^Shots at (.+), rotating!$/, (m) => `Có tiếng súng ở ${placeVi(m[1])}, rotate!`],
  [/^It was a fake! They're (.+)!$/, (m) => `Fake đấy! Tụi nó ở ${placeVi(m[1])}!`],
  [/^(\d) at (.+)! Everyone rotate (.+)!$/, (m) => `${m[1]} đứa ở ${placeVi(m[2])}! Cả team rotate ${placeVi(m[3])}!`],
  [/^They're hitting (.+)! Everyone rotate (.+)!$/, (m) => `Tụi nó vào ${placeVi(m[1])}! Cả team rotate ${placeVi(m[2])}!`],
  [/^Leaving (.+), rotating (.+)!$/, (m) => `Bỏ ${placeVi(m[1])}, rotate ${placeVi(m[2])}!`],
  [/^Retake (.+)! Together!$/, (m) => `Retake ${placeVi(m[1])}! Vào cùng nhau!`],
  [/^We keep dying at (.+), flashing it!$/, (m) => `Hay chết ở ${placeVi(m[1])}, ném lựu chớp trước!`],
  [/^Careful at (.+), we keep dying there!$/, (m) => `Cẩn thận ở ${placeVi(m[1])}, chỗ đó hay chết!`],
  [/^Careful, (.+) likes to sit (.+)!$/, (m) => `Cẩn thận, ${m[1]} hay núp ở ${placeVi(m[2])}!`],
  [/^(.+) usually hits (A|B|C), stacking \2!$/, (m) => `${m[1]} hay đánh ${m[2]}, dồn người về ${m[2]}!`],
  [/^Core's down (.+), I'm watching it!$/, (m) => `Lõi rơi ở ${placeVi(m[1])}, tôi canh lõi!`],
  [/^Last one, going in (.+)!$/, (m) => `Còn mình tôi, vào ${placeVi(m[1])} đặt lõi!`],
  [/^Core to you, (.+)!$/, (m) => `Lõi cho ${m[1]} nè!`],
  [/^Route: via (.+)\.$/, (m) => `Đường đi: qua ${placeVi(m[1])}.`],
  [/^(.+) down at (A|B|C)! Coming to help!$/, (m) => `${m[1]} chết ở ${m[2]}! Đang tới hỗ trợ!`],
  [/^Nothing at (.+) for a while, they must be (.+)! Rotating!$/, (m) => `${placeVi(m[1])} im lâu rồi, chắc tụi nó ở ${placeVi(m[2])}! Rotate!`],
  [/^Enemy (.+)! Go help!$/, (m) => `Địch ở ${placeVi(m[1])}! Qua hỗ trợ!`],
  [/^Go (.+)! Go go go!$/, (m) => `Vào ${placeVi(m[1])}! Go go go!`],
  [/^(.+) down, (.+)! Trade!$/, (m) => `${m[1]} chết ở ${placeVi(m[2])}! Trade đi!`],
  [/^(.+) down, (.+)!$/, (m) => `${m[1]} chết ở ${placeVi(m[2])}!`],
  [/^Got him, (.+)!$/, (m) => `Hạ 1 địch ở ${placeVi(m[1])}!`],
  [/^(Sniper|They hold) (.+)! Smoke it, wait for it!$/, (m) => `${threatVi(m[1], m[2])}! Smoke đi, chờ khói rồi qua!`],
  [/^(Sniper|They hold) (.+), no smoke! Switching to (A|B|C)!$/, (m) => `${threatVi(m[1], m[2])}, hết khói! Đổi sang đánh ${m[3]}!`],
  [/^(Sniper|They hold) (.+)! Don't peek it, go around!$/, (m) => `${threatVi(m[1], m[2])}! Đừng peek, đi đường vòng!`],
  [/^Core's down (.+)! Group up for the retake!$/, (m) => `Lõi cắm ở ${placeVi(m[1])} rồi! Gom lại retake!`],
  [/^Split the retake, two sides!$/, () => 'Chia hai hướng retake!'],
  [/^(\d+) versus (\d+), no time, saving!$/, (m) => `${m[1]} vs ${m[2]}, hết giờ, save súng!`],
  [/^(\d+) versus (\d+), (\d+)% — saving guns!$/, (m) => `${m[1]} đấu ${m[2]}, khó thắng lắm, giữ súng lại!`],
  [/^Too many \((\d+)\)! (Smoking, )?falling back, need help!$/, (m) => `Đông quá (${m[1]} địch)! ${m[2] ? 'Smoke, ' : ''}lùi lại, cần hỗ trợ!`],
  [/^Bad odds, (smoking and )?falling back!$/, (m) => `Bất lợi, ${m[1] ? 'smoke rồi ' : ''}lùi lại!`],
  [/^(Smoke|Flash|Nade|Molly) out, stalling (.+)!$/, (m) => `${nade(m[1])}, câu giờ ở ${placeVi(m[2])}!`],
  [/^They're stacked outside (.+)! (Smoke|Flash|Nade|Molly) out!$/, (m) => `Tụi nó dồn ngoài ${placeVi(m[1])}! ${nade(m[2])}!`],
  [/^(Smoke|Flash|Nade|Molly) on (.+) entrance, hold for the rotate!$/, (m) => `${nade(m[1])} lối vào ${placeVi(m[2])}, giữ chờ rotate!`],
  [/^(Smoke|Flash|Nade|Molly) on their spot, (.+)!$/, (m) => `${nade(m[1])} chỗ tụi nó hay đứng, ${placeVi(m[2])}!`],
  [/^Someone always sits (.+), (smoke|flash|nade|molly) it first!$/, (m) => `${placeVi(m[1])} hay có người núp, ${nade(m[2])} trước!`],
  [/^(Smoke|Flash|Nade|Molly) (.+)!$/, (m) => `${nade(m[1])} ${placeVi(m[2])}!`],
  [/^Enemy spotted, (.+)!$/, (m) => `Địch ở ${placeVi(m[1])}!`],
  [/^Watch (.+)!$/, (m) => `Canh ${placeVi(m[1])}!`],
  [/^Enemy (.+)! Come with me!$/, (m) => `Địch ở ${placeVi(m[1])}! Theo tôi!`],
  [/^Go (.+), with me!$/, (m) => `Đi ${placeVi(m[1])}, theo tôi!`],
  [/^Copy, all of us going (.+)!$/, (m) => `Rõ, cả team đi ${placeVi(m[1])}!`],
  [/^They're stacked (.+), switching to (.+)!$/, (m) => `Tụi nó dồn ${placeVi(m[1])}, đổi sang ${placeVi(m[2])}!`],
  [/^Core's heading (A|B|C), everyone with it!$/, (m) => `Lõi đang qua ${m[1]}, cả team theo lõi!`],
  [/^Holding outside (A|B|C), bring the core!$/, (m) => `Đang giữ ngoài ${m[1]}, mang lõi tới đi!`],
  [/^Copy, coming to (.+)!$/, (m) => `Rõ, đang tới ${placeVi(m[1])}!`],
  [/^Go (.+)!$/, (m) => `Vào ${placeVi(m[1])}!`],
  [/^On my way to (.+)!$/, (m) => `Đang tới ${placeVi(m[1])}!`],
  [/^(One|Two|Three|Four|Five|\d+) pushing (.+)!$/, (m) => `Có ${NUM[m[1]] ?? m[1]} địch đang push ${placeVi(m[2])}!`],
  [/^(One|Two|Three|Four|Five|\d+) (.+)!$/, (m) => `Có ${NUM[m[1]] ?? m[1]} địch ở ${placeVi(m[2])}!`],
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
