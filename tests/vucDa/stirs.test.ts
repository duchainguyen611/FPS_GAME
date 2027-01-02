import { describe, expect, it } from 'vitest';
import { stirs } from '../../src/game/vucDa/stirs';

// Tên mô-đun để trong biến: dự án không cài @types/node
const nodeFs = 'node:fs', { readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readFileSync: (p: string, e: string) => string };

describe('Vượt ải: bóng đổ vẽ lại mọi khung khi có thứ cử động', () => {
  const mob = (x: number) => ({ vel: { x, z: 0 } });
  it('phim, boss và quái con đang đi đều tính; sân vắng thì không', () => {
    expect(stirs(false, { boss: null, mobs: { list: [] } })).toBe(false);
    expect(stirs(false, { boss: null, mobs: { list: [mob(0)] } })).toBe(false);
    expect(stirs(true, { boss: null, mobs: { list: [] } })).toBe(true);
    expect(stirs(false, { boss: {}, mobs: { list: [] } })).toBe(true);
    expect(stirs(false, { boss: null, mobs: { list: [mob(0), mob(3)] } })).toBe(true);
  });
  it('vòng vẽ của game có hỏi tới nó, và trong phim không cho tầng bóng nào nghỉ khung', () => {
    const game = readFileSync('src/game/game.ts', 'utf8');
    expect(game).toMatch(/const moving = [^;]*vucStage\?\.lively/);
    expect(game).toMatch(/shadows\.update\([^;]*!this\.vucStage\?\.scene/);
  });
});
