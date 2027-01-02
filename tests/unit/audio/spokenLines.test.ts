import { describe, expect, it } from 'vitest';
import { radioVi } from '../../../src/ai/radioVi';
import { PLACE_EN, partsOf, REFEREE, spokenParts, type Pack } from '../../../src/audio/spokenLines';
import { openPack } from '../../../src/audio/voicePack';
import { buildMapData, type MapId } from '../../../src/world/mapData';

// tên mô-đun qua biến: dự án không khai báo kiểu của Node cho tsc
const nodeFs = 'node:fs';
interface Entry { name: string; isDirectory(): boolean }
const { readdirSync, readFileSync } = (await import(/* @vite-ignore */ nodeFs)) as { readdirSync(p: URL, o: { withFileTypes: true }): Entry[]; readFileSync: { (p: URL, e: 'utf8'): string; (p: URL): Uint8Array<ArrayBuffer> } };

const ROOT = new URL('../../../', import.meta.url);
const source = (dir: string): string[] => readdirSync(new URL(dir, ROOT), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? source(`${dir}${f.name}/`) : f.name.endsWith('.ts') ? [readFileSync(new URL(dir + f.name, ROOT), 'utf8')] : []));

/** Mọi câu tiếng Anh viết thẳng trong mã của bot: ô `${…}` thay bằng giá trị mẫu hợp nghĩa. */
function linesInCode(): string[] {
  const out = new Set<string>();
  for (const text of source('src/ai/')) {
    for (const m of text.matchAll(/(?:\.say\(|throwAt\(|startSave\(|queueLineup\()[^\n]*/g)) {
      for (const q of m[0].matchAll(/`([^`]*)`|'((?:[^'\\]|\\.)*)'|"([^"]*)"/g)) {
        const raw = q[1] ?? q[2] ?? q[3];
        if (!/^[A-Z$][^<>]*[!.]$/.test(raw) || /[À-ỹ]/.test(raw) || !/[a-z]{2}/.test(raw)) continue;
        const line = raw.replace(/\$\{([^{}]*(?:\{[^{}]*\})?[^{}]*)\}/g, (_, e: string) => (/NADE_SAY/.test(e) ? (/toLowerCase/.test(e) ? 'smoke' : 'Smoke') : /\.name\b/.test(e) ? 'Nam' : /^what$/.test(e) ? 'Sniper' : /^name$/.test(e) ? 'A — rush' : /length|advantage|Alive|^n$|100|^my$|^foe$/.test(e) ? '3' : /placeName|place/.test(e) ? 'A site' : 'A'));
        out.add(line);
      }
    }
  }
  return [...out];
}

describe('câu bộ đàm thu sẵn', () => {
  const parts = new Set((['doi', 'dich', 'boss', 'trong_tai'] as Pack[]).flatMap(partsOf));

  it('câu nào bot nói cũng có tiếng thu sẵn và có chữ tiếng Việt', () => {
    const lines = linesInCode();
    expect(lines.length).toBeGreaterThan(50);
    const silent = lines.filter((l) => { const p = spokenParts(l); return !p || p.some((x) => !parts.has(x)); });
    expect(silent).toEqual([]);
    expect(lines.filter((l) => radioVi(l) === l)).toEqual([]);
  });

  it('tên khu nào trên bản đồ cũng có tên tiếng Anh để đọc', () => {
    const maps: MapId[] = ['hue', 'ha_noi', 'sai_gon', 'da_nang', 'sa_pa', 'co_lang', 'khe_vong'];
    for (const id of maps) { const m = buildMapData(id); expect([...m.callouts.map((c) => c.name), m.midName].filter((n) => !PLACE_EN[n]), id).toEqual([]); }
    expect(Object.values(PLACE_EN).filter((n) => /[À-ỹ]/.test(n))).toEqual([]);
  }, 60_000);

  it('đọc đúng ý câu, không đọc tên người', () => {
    expect(spokenParts('Nam down, Chợ! Trade!')).toEqual(['Man down!', 'The Market!', 'Trade him!']);
    expect(spokenParts("They're hitting B! Everyone rotate B!")).toEqual(["They're hitting B!", 'Everyone rotate B!']);
    expect(spokenParts('Leaving A, rotating B!')).toEqual(['Leaving A!', 'Rotating B!']);
    expect(spokenParts('Two Chợ Mái!')).toEqual(['Two at', 'Covered Market!']);
    expect(spokenParts('Nam usually hits A, stacking A!')).toEqual(['They usually hit A!', 'Stacking A!']);
    expect(spokenParts('xyz')).toBeNull();
  });

  it('câu dẫn trận nào cũng có chữ tiếng Việt', () => {
    for (const [en, vi] of Object.entries(REFEREE)) expect(vi, en).toMatch(/[À-ỹ]/);
  });

  it('gói tiếng trong game đủ mọi mẩu, mẩu nào cũng là tệp Ogg', () => {
    const open = (n: string) => { const b = readFileSync(new URL(`public/assets/audio/voice/${n}.bin`, ROOT)); return openPack(b.buffer.slice(b.byteOffset, b.byteOffset + b.length) as ArrayBuffer); };
    for (const pack of ['doi', 'dich', 'boss', 'trong_tai'] as Pack[]) for (const v of pack === 'trong_tai' ? [''] : ['_m1', '_m2', '_m3', '_m4', '_m5', '_m6']) {
      const p = open(pack + v);
      expect(partsOf(pack).filter((t) => !p.at[t]), pack + v).toEqual([]);
      for (const [t, [at, n]] of Object.entries(p.at)) expect(n > 300 && String.fromCharCode(...new Uint8Array(p.bytes, p.base + at, 4)) === 'OggS', `${pack}${v}: ${t}`).toBe(true);
    }
  });
});
