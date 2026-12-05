import { describe, expect, it } from 'vitest';
import { radioVi } from '../src/ai/radioVi';

/** Mỗi câu bộ đàm tiếng Anh mà bot / người chơi nói đều có chữ tiếng Việt tương ứng. */
const CASES: [string, string][] = [
  ['Two pushing A site!', 'Hai đứa đang ập khu A!'],
  ['One Alley!', 'Một đứa ở Hẻm nhỏ!'],
  ['Taking fire, Long Street!', 'Đang bị bắn, Đường lớn!'],
  ['Got one, 2 left!', 'Hạ một đứa, còn 2!'],
  ['Got one, last one is weak, Park!', 'Hạ một đứa, đứa cuối yếu máu ở Công viên!'],
  ['Smoke Market Gate!', 'Khói Cổng chợ!'],
  ['Molly out, stalling B Connector!', 'Lửa ra, cầm chân ở Nối B!'],
  ['Going A — rush (won 60% before).', 'Đánh lối A — ập nhanh (trước thắng 60%).'],
  ['Trying 2-1-2 standard this round.', 'Vòng này thử lối 2-1-2 tiêu chuẩn.'],
  ["They're hitting B site! Everyone rotate B site!", 'Chúng đánh khu B! Cả đội xoay sang khu B!'],
  ['Leaving A, rotating B!', 'Rời khu A, xoay sang khu B!'],
  ['Hải down, Alley! Trade!', 'Hải chết ở Hẻm nhỏ! Đổi mạng!'],
  ["Bomb's down A! Group up for the retake!", 'Bom đặt ở khu A rồi! Tập hợp chiếm lại!'],
  ['Too many (3)! Smoking, falling back, need help!', 'Đông quá (3)! Thả khói, lùi lại, cần giúp!'],
  ['Enemy spotted, Park!', 'Có địch, Công viên!'],
  ['Go B site, with me!', 'Đi khu B cùng tôi!'],
  ['Copy, coming to Park!', 'Rõ, đang tới Công viên!'],
  ['Planting, cover me!', 'Đang đặt bom, yểm trợ tôi!'],
  ['Someone always sits Park, smoke it first!', 'Luôn có đứa ngồi Công viên, ném khói trước!'],
];

describe('chữ bộ đàm tiếng Việt', () => {
  it('dịch các câu bộ đàm sang tiếng Việt', () => {
    for (const [en, vi] of CASES) expect(radioVi(en), en).toBe(vi);
  });
  it('câu lạ giữ nguyên', () => {
    expect(radioVi('xyz')).toBe('xyz');
  });
});
