import { describe, expect, it } from 'vitest';
import { partsOf } from '../../../src/audio/spokenLines';
import { TeamVoice, VOICE, type Speaker } from '../../../src/audio/voice';
import { VoicePack } from '../../../src/audio/voicePack';
import { HORDE_LINES } from '../../../src/game/infection/talk';

/** Gói giả: mỗi mẩu là hai byte số thứ tự, giải mã ra chính câu đó. */
function fakePack(names: string[]): ArrayBuffer {
  const head = new TextEncoder().encode(JSON.stringify(Object.fromEntries(names.map((n, i) => [n, [i * 2, 2]])))), out = new Uint8Array(4 + head.length + names.length * 2);
  new DataView(out.buffer).setUint32(0, head.length, true); out.set(head, 4); names.forEach((_, i) => { new DataView(out.buffer).setUint16(4 + head.length + i * 2, i, true); });
  return out.buffer;
}
/** Bộ tiếng giả: ghi lại câu đã phát; `end()` báo câu đang phát vừa xong. */
function rig(online = true) {
  const asked: string[] = [], said: string[][] = []; let done: (() => void) | null = null, stopped = 0;
  const lists = { doi: partsOf('doi'), trong_tai: partsOf('trong_tai') }, listOf = (n: string) => (n.startsWith('doi') ? lists.doi : n === 'trong_tai' ? lists.trong_tai : []);
  const state = { online }, bank = new VoicePack(async (n) => { asked.push(n); if (!state.online) throw new Error('mất mạng'); return fakePack(listOf(n)); });
  let list: string[] = [];
  const ctx = { decodeAudioData: async (b: ArrayBuffer) => ({ duration: 1, text: list[new DataView(b).getUint16(0, true)] }) } as unknown as AudioContext;
  const speaker: Speaker = { ctx, talk: (clips, _g, _r, end) => { said.push(clips.map((c) => (c.buf as unknown as { text: string }).text)); done = end; return { secs: clips.length, stop: () => { stopped++; } }; } };
  return { voice: new TeamVoice(speaker, bank), said, asked, state, use: (k: 'doi' | 'trong_tai') => { list = lists[k]; }, end: () => { const d = done; done = null; d?.(); }, stopped: () => stopped };
}
const settle = () => new Promise((r) => setTimeout(r, 0));

describe('giọng bộ đàm không cần mạng', () => {
  it('vào trận tải giọng dẫn trận và đủ sáu giọng đồng đội; Đại Dịch tải thêm gói riêng', async () => {
    const r = rig();
    await r.voice.prepare();
    expect(r.asked).toEqual(['trong_tai', 'doi_m1', 'doi_m2', 'doi_m3', 'doi_m4', 'doi_m5', 'doi_m6']);
    await r.voice.prepare('dich');
    expect(r.asked.slice(7)).toEqual(['dich_m1', 'dich_m2', 'dich_m3', 'dich_m4', 'dich_m5', 'dich_m6']);
  });

  it('máy không có giọng đọc nào vẫn nói, các mẩu nối đúng thứ tự', async () => {
    const r = rig(); await r.voice.prepare(); r.use('doi');
    r.voice.say('Nam down, Chợ! Trade!', 2); await settle();
    expect(r.said).toEqual([['Man down!', 'The Market!', 'Trade him!']]);
  });

  it('một câu đang nói, một câu chờ, câu thứ ba bỏ', async () => {
    const r = rig(); await r.voice.prepare(); r.use('doi');
    for (const t of ['Molly out!', 'Flashing!', 'Copy that!']) r.voice.say(t, 1);
    await settle(); expect(r.said).toEqual([['Molly out!']]);
    r.end(); await settle(); r.end(); await settle();
    expect(r.said).toEqual([['Molly out!'], ['Flashing!']]);
  });

  it('quái vật giữ giọng quái riêng, không bao giờ mượn giọng đồng đội', async () => {
    const r = rig(); await r.voice.prepare('dich'); r.use('doi');
    for (const t of ['Molly out!', ...HORDE_LINES]) { r.voice.say(t, 1, true, true); await settle(); }
    expect(r.said).toEqual([]);
    for (const t of HORDE_LINES) expect(partsOf('dich')).not.toContain(t);
  });

  it('dẫn trận cắt ngang bộ đàm và xoá câu chờ', async () => {
    const r = rig(); await r.voice.prepare(); r.use('doi');
    r.voice.say('Molly out!', 1); r.voice.say('Flashing!', 1); await settle();
    r.use('trong_tai'); expect(r.voice.announce('Attackers win!')).toBe(true); await settle();
    r.end(); await settle();
    expect(r.stopped()).toBe(1); expect(r.said).toEqual([['Molly out!'], ['Attackers win!']]);
  });

  it('lần đầu tải hỏng thì lần nói sau tự tải lại', async () => {
    const r = rig(false); await r.voice.prepare(); r.use('doi');
    r.voice.say('Molly out!', 0); expect(r.said).toEqual([]);
    r.state.online = true; r.voice.say('Molly out!', 0); await settle(); await settle(); await settle();
    r.voice.say('Flashing!', 0); await settle();
    expect(r.said).toEqual([['Flashing!']]);
  });

  it('tắt giọng thì im và không tải gì', async () => {
    const r = rig(); r.voice.on = false; await r.voice.prepare(); r.voice.say('Molly out!', 0); await settle();
    expect(r.asked).toEqual([]); expect(r.said).toEqual([]); expect(VOICE.mates).toBeGreaterThanOrEqual(5);
  });
});
