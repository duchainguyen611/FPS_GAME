import { describe, expect, it } from 'vitest';
import { tdmChat, tdmTeamReply, type TdmChatEvent } from '../src/ai/chatBot';
import { radioVi } from '../src/ai/radioVi';
import { mateDownText, respawnKillText } from '../src/ai/team/callouts';
import { LEVELS } from '../src/game/gunGame';
import { TDM, TDM_GROUP_CALL } from '../src/game/teamDeathmatch';

describe('bot nói ở Đấu đội', () => {
  it('câu bộ đàm mới có chữ tiếng Việt', () => {
    expect(radioVi(respawnKillText('mid'))).toBe('Hạ 1 địch ở mid!');
    expect(radioVi(mateDownText('Minh', 'mid'))).toBe('Minh chết ở mid!');
    expect(radioVi('Minh down, mid! Trade!')).toBe('Minh chết ở mid! Trade đi!');
  });

  it('mỗi lần đổi nhóm súng (trừ nhóm mở đầu) có một câu nhắc', () => {
    for (const g of TDM.gunGroups.slice(1)) {
      expect(LEVELS.some((l) => l.id === g)).toBe(true);
      expect(TDM_GROUP_CALL[g]?.every((s) => s.length > 0)).toBe(true);
    }
    expect(TDM_GROUP_CALL[TDM.gunGroups[0]]).toBeUndefined();
  });

  it('câu chat không nhắc vòng đấu, tiền hay bom', () => {
    const events: TdmChatEvent[] = ['start', 'death', 'streak', 'lead', 'behind', 'lastLead', 'lastBehind', 'lastDraw', 'end'];
    for (const e of events) for (let i = 0; i < 10; i++) expect(tdmChat(e, () => i / 10)).not.toMatch(/round|vòng|tiền|bom|lõi|eco/i);
    for (const t of ['nt', 'drop đi', 'eco', 'rush B', 'nice']) for (let i = 0; i < 10; i++) expect(tdmTeamReply(t, false, () => i / 10) ?? '').not.toMatch(/round|vòng|tiền|bom|lõi|eco/i);
  });

  it('gọi hỗ trợ: chỉ nói "đang tới" khi thật sự có người đi', () => {
    expect(tdmTeamReply('cứu tôi', true, () => 0)).toMatch(/tới/);
    expect(tdmTeamReply('cứu tôi', false)).toBe('Chưa thể tới hỗ trợ lúc này.');
  });
});
