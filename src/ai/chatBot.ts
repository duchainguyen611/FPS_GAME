import type { Side } from '../game/character';
import type { SiteId } from './types';

/**
 * Bot đọc và trả lời khung chat của người chơi (chữ tiếng Việt, kiểu game thủ FPS).
 * - Chat đội: hiểu vài lệnh đơn giản ("rush B", "đánh A", "giữ B", "cứu", "theo tôi") rồi làm theo; còn lại đáp ngắn.
 * - Chat 2 đội: bot đối thủ thỉnh thoảng đáp lại (gg, ez, chào…).
 */

export type ChatScope = 'team' | 'all';
export type ChatCommand = { kind: 'site'; site: SiteId } | { kind: 'help' };

type Rnd = () => number;
const pick = <T>(a: T[], rnd: Rnd) => a[Math.floor(rnd() * a.length) % a.length];

/** Chữ thường, bỏ dấu tiếng Việt, gộp khoảng trắng (để so khớp "đánh B" = "danh b"). */
export function normalizeChat(t: string): string {
  return t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/\s+/g, ' ').trim();
}

/** Lệnh trong chat đội (null: không phải lệnh). */
export function parseCommand(text: string): ChatCommand | null {
  const t = normalizeChat(text);
  const site = /(?:^|\s)(?:rush|go|danh|vao|di|push|hit|len|ve|qua|giu|stack|hold|xuong|chay)\s+(?:site\s+|khu\s+)?([abc])(?=[\s!.?]|$)/.exec(t)
    ?? /^(?:site\s+|khu\s+)?([abc])\s*!*$/.exec(t);
  if (site) return { kind: 'site', site: site[1].toUpperCase() as SiteId };
  if (/(?:^|\s)(?:cuu|help|ho tro|support|theo (?:toi|tao|minh|em|anh)|follow|di cung|lai day|qua day|toi day)(?=[\s!.?]|$)/.test(t)) return { kind: 'help' };
  return null;
}

/** Đồng đội đáp lại tin nhắn chat đội. `cmd` đã được thực hiện (null nếu không có lệnh). */
export function teamReply(text: string, cmd: ChatCommand | null, side: Side, rnd: Rnd = Math.random): string | null {
  if (cmd?.kind === 'site') {
    const s = cmd.site;
    return side === 'attack' ? pick([`Ok, cả đội đánh ${s}!`, `Rõ, vào ${s}!`, `Go ${s}!`], rnd) : pick([`Ok, qua ${s} giữ cùng.`, `Rõ, tôi về ${s}.`], rnd);
  }
  if (cmd?.kind === 'help') return pick(['Đang tới!', 'Ok, theo bạn.', 'Tới liền!'], rnd);
  const t = normalizeChat(text);
  if (/(?:^|\s)(?:nt|nice try)(?=[\s!.?]|$)/.test(t)) return pick(['ty', 'round sau gỡ lại', 'cảm ơn bro'], rnd);
  if (/(?:^|\s)(?:ns|nice|ngon|hay|dinh|qua dinh)(?=[\s!.?]|$)/.test(t)) return pick(['ty 😎', 'chuyện nhỏ', 'ez'], rnd);
  if (/(?:^|\s)gg(?=[\s!.?]|$)/.test(t)) return 'gg';
  if (/(?:^|\s)(?:eco|save|tiet kiem)(?=[\s!.?]|$)/.test(t)) return pick(['Ok save.', 'Rõ, eco round này.'], rnd);
  if (/(?:^|\s)(?:drop|cho xin|xin sung|nem sung)(?=[\s!.?]|$)/.test(t)) return pick(['Hết tiền rồi bro 😅', 'Round sau nhé.'], rnd);
  return rnd() < 0.5 ? pick(['ok', 'rõ', '👍', 'ok bro', 'nhận'], rnd) : null;
}

/** Bot đối thủ đáp lại tin nhắn chat 2 đội (null: lờ đi). */
export function enemyReply(text: string, rnd: Rnd = Math.random): string | null {
  const t = normalizeChat(text);
  if (/(?:^|\s)gg(?=[\s!.?]|$)/.test(t)) return pick(['gg', 'gg wp'], rnd);
  if (/(?:^|\s)(?:ez|de|easy)(?=[\s!.?]|$)/.test(t)) return pick(['ez cái gì 😤', 'may thôi', 'đợi đấy'], rnd);
  if (/(?:^|\s)(?:chao|hello|hi|xin chao|alo)(?=[\s!.?]|$)/.test(t)) return pick(['chào', 'hi 👋', 'chào bro'], rnd);
  if (/(?:^|\s)(?:noob|ga|non|kem|gà)(?=[\s!.?]|$)/.test(t)) return pick(['ai gà nhỉ 😏', 'nói ít thôi', 'xem bảng điểm đi'], rnd);
  if (/(?:^|\s)(?:wp|ns|nice)(?=[\s!.?]|$)/.test(t)) return pick(['ty', '😎'], rnd);
  return rnd() < 0.35 ? pick(['?', 'lol', '😂', 'tập trung đánh đi', 'haha'], rnd) : null;
}

/** Đồng đội tự chat đội cuối vòng (thỉnh thoảng). */
export function roundEndChat(won: boolean, rnd: Rnd = Math.random): string | null {
  if (rnd() > 0.3) return null;
  return won ? pick(['nice', 'ez round', 'ngon'], rnd) : pick(['nt', 'round sau lấy lại', 'bình tĩnh nào'], rnd);
}
