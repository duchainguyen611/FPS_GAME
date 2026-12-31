import type { BossKind, Skill } from '../game/vucDa/zodiac';

/** Chất tiếng theo đúng mã chiêu của Beast. X, Y là hai đòn dự phòng chung. */
const SOUNDS = {
  ty_rat:           { A: 'drill', B: 'rock', C: 'chain', D: 'drill', E: 'slam', F: 'spirit' },
  suu:              { A: 'rush', B: 'quake', C: 'flame', D: 'rock', E: 'slam', F: 'quake' },
  dan:              { A: 'slam', B: 'claw', C: 'rush', D: 'claw', E: 'claw', F: 'blade' },
  mao:              { A: 'blade', B: 'spirit', C: 'claw', D: 'bell', E: 'beam', F: 'spirit' },
  hac_long_dia_tam: { A: 'slam', B: 'breath', C: 'gong', D: 'metal', E: 'chain', F: 'beam' },
  ti_snake:         { A: 'venom', B: 'coil', C: 'splash', D: 'venom', E: 'coil', F: 'venom' },
  ngo:              { A: 'gallop', B: 'flame', C: 'gallop', D: 'flame', E: 'flame', F: 'flame' },
  mui:              { A: 'ice', B: 'ice', C: 'blizzard', D: 'ice', E: 'blade', F: 'blizzard' },
  than:             { A: 'chain', B: 'rock', C: 'drum', D: 'chain', E: 'metal', F: 'slam' },
  dau:              { A: 'blade', B: 'metal', C: 'gong', D: 'metal', E: 'blade', F: 'flame' },
  tuat:             { A: 'bolt', B: 'bolt', C: 'thunder', D: 'thunder', E: 'bolt', F: 'bolt' },
  thiet_giac:       { A: 'rush', B: 'metal', C: 'steam', D: 'metal', E: 'steam', F: 'flame' },
} as const satisfies Record<BossKind, Record<Exclude<Skill, 'X' | 'Y'>, string>>;

export function bossSound(kind: BossKind, skill: Skill, beat = 0) {
  if (skill === 'X') return 'claw';
  if (skill === 'Y') return 'rock';
  // Một chiêu có thể đổi động tác giữa chừng.
  if (kind === 'thiet_giac' && skill === 'C' && beat >= 2) return 'rush';
  if (kind === 'dan' && skill === 'F' && beat === 1) return 'slam';
  if (kind === 'tuat' && skill === 'E' && beat === 0) return 'thunder';
  return SOUNDS[kind]?.[skill];
}

export type BossSound = ReturnType<typeof bossSound> | 'embers';
/** Mốc tính bằng giây từ lúc phát. Nhiễu quét dải lọc, âm trầm và tiếng ngân trượt cao độ.
 * flutter: lửa bập bùng, crackle: nhiều tiếng nổ lách tách dùng chung một nguồn. */
export interface BossLayer {
  type: 'sine' | 'triangle' | 'lowpass' | 'bandpass';
  at: number; dur: number; f0: number; f1: number; gain: number; attack: number;
  texture?: 'flutter' | 'crackle';
}

/** Một lần báo lúc khoá chiêu, một lần đánh cho từng nhịp thực sự nổ ra. */
export function bossLayers(sound: BossSound, warn: boolean, secs: number, random = Math.random): BossLayer[] {
  const layers: BossLayer[] = [];
  const pitch = 0.96 + random() * 0.08;
  const add = (type: BossLayer['type'], at: number, dur: number, f0: number, f1: number, gain: number, attack = 0.005, texture?: BossLayer['texture']) =>
    layers.push({ type, at, dur, f0: f0 * pitch, f1: f1 * pitch, gain, attack, texture });
  const hit = (at: number, gain: number) => {
    add('sine', at, 0.55, 132, 34, gain);
    add('lowpass', at, 0.7, 1100, 95, gain * 1.9);
  };
  const ring = (at: number, hz: number, gain: number, dur: number) => {
    add('sine', at, dur, hz * 1.03, hz, gain);
    add('sine', at, dur * 0.6, hz * 2.69, hz * 2.66, gain * 0.48);
  };
  const d = Math.max(0.25, Math.min(4, secs));
  if (warn) {
    // Hỏa tức: luồng hút lớn dần, ngắt một thoáng ngay trước khi phun.
    if (sound === 'breath') {
      add('lowpass', 0, d, 130, 740, 0.86, d * 0.85);
      add('bandpass', d * 0.18, d * 0.8, 340, 2150, 0.26, d * 0.65);
      add('triangle', 0, d, 46, 93, 0.065, d * 0.76);
    } else {
      const high = sound === 'ice' || sound === 'blizzard' || sound === 'bell' || sound === 'beam';
      const hiss = sound === 'venom' || sound === 'splash' || sound === 'coil' || sound === 'steam';
      const spark = sound === 'bolt' || sound === 'thunder' || sound === 'flame';
      add('bandpass', 0, 0.75, hiss ? 1200 : 220, hiss ? 4800 : high ? 3100 : 1300, hiss ? 0.21 : 0.38, 0.45);
      if (high) ring(0, 1250, 0.068, 1.1);
      else if (spark) add('bandpass', 0, 0.84, 1800, 4300, 0.39, 0.01, 'crackle');
      else if (sound === 'metal' || sound === 'chain' || sound === 'blade' || sound === 'drill') ring(0.08, 640, 0.085, 0.55);
      else if (!hiss) add('triangle', 0, 0.8, 55, 118, 0.115, 0.45);
    }
    return layers;
  }

  switch (sound) {
    case 'breath':
      // Cú phụt trầm lúc mở hàm, tiếp theo là luồng lửa cuộn suốt nhịp quét.
      add('sine', 0, 0.38, 117, 34, 0.31);
      add('lowpass', 0, d, 690, 185, 1.46, 0.04, 'flutter');
      add('bandpass', 0.01, d * 0.95, 1430, 390, 0.56, 0.055, 'flutter');
      add('bandpass', 0, 0.33, 3500, 930, 0.29, 0.025);
      break;
    case 'embers':
      // Lửa bắt vào sàn sau luồng phun, nguội dần theo vệt đỏ trong art/boss/hac_long_dia_tam.
      add('lowpass', 0.07, d + 1.1, 630, 155, 0.81, 0.16, 'flutter');
      add('bandpass', 0.1, d + 0.8, 2100, 620, 0.2, 0.14, 'flutter');
      add('bandpass', 0.1, d + 1.16, 3900, 1300, 0.58, 0.002, 'crackle');
      break;
    case 'flame': case 'gallop':
      hit(0, 0.32);
      add('lowpass', 0, d + 0.5, 950, 220, 0.93, 0.08, 'flutter');
      add('bandpass', 0.03, d + 0.58, 3300, 1400, 0.45, 0.002, 'crackle');
      if (sound === 'gallop') for (const at of [0.13, 0.38, 0.49, 0.78, 0.91]) if (at < d) hit(at, 0.22);
      break;
    case 'rock': case 'slam': case 'quake': case 'rush':
      hit(0, sound === 'rock' ? 0.35 : 0.46);
      add('bandpass', 0, 0.18, 2400, 510, 0.46);
      if (sound === 'rush' || sound === 'quake') add('lowpass', 0, d + 0.32, sound === 'rush' ? 820 : 310, 140, 1.18, 0.12, 'flutter');
      for (let i = 0; i < 5; i++) add('bandpass', 0.05 + i * 0.085, 0.16, 450 + random() * 1450, 190, 0.42 - 0.05 * i);
      break;
    case 'claw': case 'blade': case 'chain': case 'metal':
      add('bandpass', 0, Math.max(0.28, d), 3200, 240, 0.6, 0.07);
      add('lowpass', 0.045, 0.34, 1140, 115, 0.85, 0.06);
      if (sound === 'claw' || sound === 'blade') add('bandpass', 0.085, 0.22, 3600, 670, 0.38, 0.04);
      if (sound === 'metal') hit(0, 0.31);
      if (sound !== 'claw') ring(0.055, sound === 'blade' ? 1080 : 493, 0.12, 0.87);
      if (sound === 'chain') for (let i = 0; i < 5; i++) ring(0.12 + i * d * 0.16, 750 + random() * 620, 0.065, 0.26);
      break;
    case 'drum': case 'gong': case 'bell':
      hit(0, sound === 'bell' ? 0.16 : 0.39);
      ring(0, sound === 'drum' ? 84 : sound === 'gong' ? 165 : 680, 0.19, 1.8);
      if (sound !== 'drum') ring(0.01, sound === 'gong' ? 372 : 705, 0.105, 1.5);
      add('bandpass', 0, 0.23, 1400, 310, 0.37);
      break;
    case 'venom': case 'splash': case 'coil': case 'steam':
      add('bandpass', 0, d + 0.25, 4200, sound === 'steam' ? 2600 : 980, 0.31, 0.045, 'flutter');
      add('lowpass', 0, 0.48, 1280, 250, 0.93);
      if (sound === 'venom' || sound === 'splash') {
        for (let i = 0; i < 7; i++) add('sine', 0.06 + random() * d, 0.105, 155 + random() * 320, 850 + random() * 730, 0.085);
      } else if (sound === 'coil') add('bandpass', 0, d, 380, 110, 0.77, 0.17, 'flutter');
      break;
    case 'ice': case 'blizzard':
      hit(0, 0.23);
      add('bandpass', 0, sound === 'blizzard' ? 1.75 : 0.48, 3500, 730, 0.39, 0.04, 'flutter');
      for (let i = 0; i < 6; i++) ring(i * 0.052, 1250 + random() * 1560, 0.064, 0.47);
      break;
    case 'bolt': case 'thunder':
      add('bandpass', 0, 0.14, 5200, 710, 0.55);
      add('bandpass', 0, 0.54, 3400, 1500, 0.62, 0.001, 'crackle');
      add('triangle', 0, 0.17, 1250, 72, 0.13);
      hit(0.055, 0.37);
      if (sound === 'thunder') add('lowpass', 0.1, 1.85, 455, 85, 1.3, 0.14, 'flutter');
      break;
    case 'beam': case 'spirit': case 'drill':
      add('bandpass', 0, d + 0.34, 1700, 290, 0.53, 0.06, 'flutter');
      if (sound === 'beam') add('sine', 0, d, 1800, 145, 0.16);
      if (sound === 'spirit') add('bandpass', 0, d + 0.7, 280, 1520, 0.5, d * 0.6);
      if (sound === 'drill') {
        add('triangle', 0, d, 114, 360, 0.17, 0.045, 'flutter');
        add('bandpass', 0, d, 1700, 2950, 0.42, 0.004, 'crackle');
      }
      break;
  }
  return layers;
}

/** Hẹn toàn bộ trên đồng hồ Web Audio, kể cả tiếng than nổ. Mỗi lớp chỉ dùng một nguồn có giờ dừng. */
export function playBossLayer(ctx: AudioContext, noise: AudioBuffer, dest: AudioNode, t: number, l: BossLayer) {
  const start = t + l.at, end = start + l.dur, volume = ctx.createGain(), g = volume.gain;
  let source: AudioBufferSourceNode | OscillatorNode, freq: AudioParam;
  if (l.type === 'sine' || l.type === 'triangle') {
    const osc = ctx.createOscillator();
    osc.type = l.type; osc.connect(volume);
    source = osc; freq = osc.frequency;
  } else {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter();
    src.buffer = noise; src.loop = true; src.playbackRate.value = 0.79 + Math.random() * 0.42;
    filter.type = l.type; filter.Q.value = l.type === 'lowpass' ? 0 : 0.8;
    src.connect(filter).connect(volume);
    source = src; freq = filter.frequency;
  }
  freq.setValueAtTime(l.f0, start);
  freq.exponentialRampToValueAtTime(l.f1, end);
  g.setValueAtTime(0, start);
  if (l.texture === 'crackle') {
    for (let a = start; a < end - 0.04; a += 0.04 + Math.random() * 0.073) {
      const level = l.gain * (0.25 + Math.random() * 0.75) * Math.min(1, (end - a) / 0.54);
      g.setValueAtTime(0, a);
      g.linearRampToValueAtTime(level, a + l.attack);
      g.exponentialRampToValueAtTime(0.0001, a + 0.012 + Math.random() * 0.025);
    }
  } else {
    g.linearRampToValueAtTime(l.gain, start + l.attack);
    if (l.texture === 'flutter') {
      for (let a = start + l.attack + 0.04; a < end - 0.045; a += 0.032 + Math.random() * 0.058) {
        const fade = Math.min(1, (end - a) / (l.dur * 0.46));
        g.linearRampToValueAtTime(l.gain * (0.46 + Math.random() * 0.54) * fade, a);
      }
    } else g.exponentialRampToValueAtTime(0.0001, end - 0.003);
  }
  g.linearRampToValueAtTime(0, end);
  volume.connect(dest);
  if ('buffer' in source) source.start(start, Math.random() * noise.duration);
  else source.start(start);
  source.stop(end);
}
