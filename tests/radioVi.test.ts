import { describe, expect, it } from 'vitest';
import { radioVi } from '../src/ai/radioVi';

/** Mỗi câu bộ đàm tiếng Anh mà bot / người chơi nói đều có chữ tiếng Việt tương ứng, theo cách gọi của game thủ FPS. */
const CASES: [string, string][] = [
  ['Two pushing A site!', 'Có 2 địch đang push site A!'],
  ['One Alley!', 'Có 1 địch ở Hẻm!'],
  ['Taking fire, Long Street!', 'Dính đạn, Đường lớn!'],
  ['Got one, 2 left!', 'Hạ 1 địch, còn 2!'],
  ['Got one, last one is weak, Park!', 'Hạ 1 địch, địch cuối ít máu ở Công viên!'],
  ['Smoke Market Gate!', 'Smoke Cổng chợ!'],
  ['Molly out, stalling B Connector!', 'Molly, câu giờ ở Connector B!'],
  ['Going A — rush (won 60% before).', 'Đánh A — rush (trước thắng 60%).'],
  ['Trying 2-1-2 standard this round.', 'Round này thử đứng 2-1-2.'],
  ["They're hitting B site! Everyone rotate B site!", 'Tụi nó vào site B! Cả team rotate site B!'],
  ['Leaving A, rotating B!', 'Bỏ A, rotate B!'],
  ['Hải down, Alley! Trade!', 'Hải chết ở Hẻm! Trade đi!'],
  ["Bomb's down A! Group up for the retake!", 'Bom cắm ở A rồi! Gom lại retake!'],
  ['Split the retake, two sides!', 'Chia hai hướng retake!'],
  ['Too many (3)! Smoking, falling back, need help!', 'Đông quá (3 địch)! Smoke, lùi lại, cần hỗ trợ!'],
  ['Enemy spotted, Park!', 'Địch ở Công viên!'],
  ['Go B site, with me!', 'Đi site B, theo tôi!'],
  ['Copy, coming to Park!', 'Rõ, đang tới Công viên!'],
  ['Planting, cover me!', 'Đang cắm bom, cover tôi!'],
  ['Someone always sits Park, smoke it first!', 'Công viên hay có người núp, smoke trước!'],
  ['Too many losses, force buy!', 'Thua nhiều quá, force buy!'],
  ['Fire in the hole!', 'Nade!'],
  ["Bomb's gonna blow, get out!", 'Bom sắp nổ, chạy ra xa!'],
];

describe('chữ bộ đàm tiếng Việt', () => {
  it('dịch các câu bộ đàm sang tiếng Việt', () => {
    for (const [en, vi] of CASES) expect(radioVi(en), en).toBe(vi);
  });
  it('câu lạ giữ nguyên', () => {
    expect(radioVi('xyz')).toBe('xyz');
  });
});
