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
  it('Kar98k dùng tiếng tổng hợp; 3z dùng tiếng lửa bùng, không kéo chốt', () => {
    expect(GUN_CLIPS.kar98k).toBeUndefined();
    expect(GUN_CLIPS.barrett).toEqual({ shot: 'barrett_fire', shotGain: 1 });
  });
  it.each(Object.entries(GUN_CLIPS))('%s: đủ file, kéo chốt xong trước phát kế tiếp, có tiếng tổng hợp dự phòng', (id, c) => {
    expect(secs(c!.shot)).toBeGreaterThan(0.4);
    if (c!.bolt) expect(c!.bolt.at + secs(c!.bolt.file) * (1 + CLIP_DRIFT)).toBeLessThan(60 / WEAPONS[id as keyof typeof WEAPONS].rpm);
    expect(WEAPON_SHOTS[id]).toBeDefined();
  });
});
