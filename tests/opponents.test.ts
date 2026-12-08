import { describe, expect, it } from 'vitest';
import { OPPONENTS } from '../src/ai/config';
import { OpponentBook, type OpponentRef } from '../src/ai/opponents';
import type { KV } from '../src/ai/store';

const HUMAN: OpponentRef = { id: 0, name: 'Bạn', human: true };
const BOT: OpponentRef = { id: 7, name: 'Phong', human: false };

function memKV(): KV {
  const data = new Map<string, string>();
  return { get: (k) => data.get(k) ?? null, set: (k, v) => { data.set(k, v); }, remove: (k) => { data.delete(k); } };
}

describe('hồ sơ đối thủ', () => {
  it('hạ người nhiều lần ở cùng một chỗ thì thành chỗ quen', () => {
    const book = new OpponentBook('pho_cho');
    book.noteKill(HUMAN, 'defend', { x: 10, z: 10 });
    book.noteKill(HUMAN, 'defend', { x: 11, z: 10.5 });
    book.noteKill(HUMAN, 'defend', { x: -30, z: 5 });
    const h = book.habits([HUMAN], 'defend');
    expect(h).toHaveLength(1);
    expect(h[0].count).toBe(2);
    expect(h[0].at.x).toBeCloseTo(10.5);
  });

  it('chỗ quen tính riêng theo phe đối thủ đang chơi', () => {
    const book = new OpponentBook('pho_cho');
    book.noteKill(HUMAN, 'defend', { x: 10, z: 10 });
    book.noteKill(HUMAN, 'defend', { x: 10, z: 10 });
    expect(book.habits([HUMAN], 'attack')).toHaveLength(0);
  });

  it('hay đánh một khu thì ra thói quen kèm tên người đánh', () => {
    const book = new OpponentBook('pho_cho');
    for (let i = 0; i < OPPONENTS.minLeanRounds; i++) book.noteAttack(HUMAN, 'B');
    book.noteAttack(HUMAN, 'A');
    const lean = book.siteLean([HUMAN]);
    expect(lean?.site).toBe('B');
    expect(lean?.name).toBe('Bạn');
  });

  it('chưa đủ số vòng hoặc đánh đều hai khu thì chưa coi là thói quen', () => {
    const book = new OpponentBook('pho_cho');
    book.noteAttack(HUMAN, 'A');
    expect(book.siteLean([HUMAN])).toBeNull();
    book.noteAttack(HUMAN, 'B');
    book.noteAttack(HUMAN, 'A');
    book.noteAttack(HUMAN, 'B');
    expect(book.siteLean([HUMAN])).toBeNull();
  });

  it('người chơi thật được nhớ qua trận sau, bot đối thủ thì không', async () => {
    const kv = memKV();
    const book = new OpponentBook('ha_noi', kv);
    for (const o of [HUMAN, BOT]) { book.noteKill(o, 'attack', { x: 3, z: 3 }); book.noteKill(o, 'attack', { x: 3, z: 3 }); }
    await new Promise((res) => setTimeout(res, 600));
    const next = new OpponentBook('ha_noi', kv);
    expect(next.habits([HUMAN], 'attack')).toHaveLength(1);
    expect(next.habits([BOT], 'attack')).toHaveLength(0);
  });

  it('hồ sơ riêng từng bản đồ', async () => {
    const kv = memKV();
    const book = new OpponentBook('ha_noi', kv);
    book.noteKill(HUMAN, 'attack', { x: 3, z: 3 }); book.noteKill(HUMAN, 'attack', { x: 3, z: 3 });
    await new Promise((res) => setTimeout(res, 600));
    expect(new OpponentBook('sai_gon', kv).habits([HUMAN], 'attack')).toHaveLength(0);
  });
});
