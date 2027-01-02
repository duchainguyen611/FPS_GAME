import { span, type BossFilm } from './film';

export const film: BossFilm = {
  scene: {
    follow: true, title: 6.03, open: 3.5, slow: [[1, 1.48, 0.36]],
    beats: [{ at: -2.04, k: 'step' }, { at: -1.78, k: 'step' }, { at: -1.5, k: 'step' }, { at: -1.33, k: 'step' }, { at: -1, k: 'step' }, { at: -0.8, k: 'perch' }, { at: -0.3, k: 'eye' }, { at: 0.72, k: 'leap' }, { at: 1.95, k: 'fall' }, { at: 2.46, k: 'strike' }, { at: 2.72, k: 'chain' }, { at: 3.2, k: 'rise' }, { at: 5.79, k: 'chain' }, { at: 6.38, k: 'land' }],
    shots: [
      { at: -3.5, yard: true, from: [31, 5, 1.6], to: [27, 9.5, 2.3], look: [22, 25, 8], lookTo: [12, 25, 12.6], fov: [52, 46] },
      { at: -1.78, yard: true, track: true, from: [6, 14.5, 4.6], to: [13.5, 16.5, 3], look: [0, 0, 2.6], lookTo: [0, 0, 2.9], fov: [36, 34] },
      { at: -0.72, yard: true, track: true, from: [18.6, 16.4, 1.3], to: [17.8, 17.8, 1.5], look: [0, 0, 3.3], lookTo: [0, 0, 3.9], fov: [27, 21] },
      { at: 0.62, yard: true, track: true, from: [28.5, 33.5, 3.4], to: [27.6, 34.2, 2.2], look: [0, 0, 3.1], lookTo: [0, 0, 3.4], fov: [34, 42] },
      { at: 1.78, yard: true, from: [21.2, 21, 0.6], to: [22.6, 21.8, 1], look: [23.6, 29.5, 6.4], lookTo: [24, 29, 2.2], fov: [58, 48] },
      { at: 3.05, yard: true, from: [26.4, 21.6, 1.1], to: [24.9, 22, 2.9], look: [24, 28.6, 2.7], lookTo: [24, 28.6, 4.7], fov: [45, 40] },
      { at: 5.72, from: [4.83, 10.12, 2.59], to: [2.97, 10.68, 1.44], look: [1.82, 0.67, 3.41], lookTo: [1.86, 0.28, 2.63], fov: [49, 43] },
    ],
  },
  stood: 4.6, calm: [4.6, 5.7],
  cues: [[-2.04, 's', 1, 0.85], [-1.78, 's', 0.67, 1.05], [-1.5, 's', 0.76, 1.1], [-1.33, 's', 0.85, 1], [-1, 's', 0.94, 1.05], [-0.8, 'm'], [-0.25, 'k', 0.6], [0.7, 'v'], [2.43, 'd', 1.2], [2.72, 'k', 0.8], [3.2, 'r', 0.8]],
  hits: [0.7],
  gloom: (t) => 0.19 * (span(t, 2.8, 3.15) - span(t, 3.35, 3.95)),
};
