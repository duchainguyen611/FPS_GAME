import { describe, expect, it } from 'vitest';
import { CLIP_DRIFT, GUN_CLIPS } from '../src/audio/gunClips';
import { WEAPON_SHOTS } from '../src/audio/gunSynth';
import { WEAPONS } from '../src/game/weapons';

const files = import.meta.glob('../public/assets/audio/guns/*.wav', { query: '?inline', import: 'default', eager: true }) as Record<string, string>;
/** Độ dài file WAV một kênh 16 bit (giây), đọc từ phần đầu file. */
const secs = (name: string) => {
  const raw = atob(files[`../public/assets/audio/guns/${name}.wav`].split(',')[1]), u32 = (i: number) => raw.charCodeAt(i) + raw.charCodeAt(i + 1) * 256 + raw.charCodeAt(i + 2) * 65536;
  return u32(40) / u32(28);
};

describe('súng bắn bằng file tiếng dựng sẵn', () => {
  it.each(Object.entries(GUN_CLIPS))('%s: đủ file, kéo chốt xong trước phát kế tiếp, có tiếng tổng hợp dự phòng', (id, c) => {
    expect(secs(c!.shot)).toBeGreaterThan(0.4);
    expect(c!.boltAt + secs(c!.bolt) * (1 + CLIP_DRIFT)).toBeLessThan(60 / WEAPONS[id as keyof typeof WEAPONS].rpm);
    expect(WEAPON_SHOTS[id]).toBeDefined();
  });
});
