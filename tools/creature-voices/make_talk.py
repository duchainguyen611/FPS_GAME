"""Giọng quái vật chung và câu mở màn Đại Dịch, theo giọng mẫu người dùng đưa (monster_voice.mp3, "Demon voice: No mercy" của phatphrogstudio, Pixabay).

Chạy: python -I tools/creature-voices/make_talk.py <thư mục đã đổi giọng> <thư mục WAV gốc, có monster_voice.wav> [tên file…]
Thư mục đã đổi giọng do doi_giong.mjs ghi. Ghi ra public/assets/audio/creatures/noi/<tên>.wav và ../announcer_v2/hunt_begin.wav (mở màn Đại Dịch).
"""
import glob
import os
import sys

import numpy as np
from scipy.io import wavfile
from scipy.signal import fftconvolve, istft, resample_poly, stft

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import make_voices as m  # noqa: E402
from make_voices import OUT_SR, SR, band, cave, deep, fade, follow, save, unit  # noqa: E402

RAISE = 1.3   # doi_giong.mjs nâng mẫu lên chừng này rồi mới đổi giọng, vì mô hình quen giọng người thường
DEPTH = 0.74  # hạ lại bấy nhiêu thì về đúng độ trầm của mẫu (khoảng 68 Hz)
MOUTH = 1.2   # hạ trầm kéo khuôn miệng xuống theo làm mất chữ, nên kéo riêng khuôn miệng lên lại chừng này
BANDS = np.geomspace(50, 11000, 40)


def read(path):
    """Đọc WAV, bỏ khoảng lặng hai đầu; chừa chỗ cho phụ âm nhẹ ở đầu câu."""
    sr, x = wavfile.read(path); x = x.astype(np.float64); x = unit(x if x.ndim == 1 else x.mean(1))
    x = x if sr == SR else resample_poly(x, SR // 100, sr // 100)
    live = np.nonzero(follow(x, 20) > .02)[0]
    return unit(fade(x[max(0, live[0] - 1500):live[-1] + 2500], .005, .05))


def tone(x):
    """Độ to (dB) của từng dải tần, chỉ tính lúc có tiếng."""
    f, _, Z = stft(x, SR, nperseg=4096, noverlap=3072); P = np.abs(Z) ** 2; e = P.sum(0); P = P[:, e > .05 * e.max()].mean(1)
    return np.array([10 * np.log10(P[(f >= c / 1.33) & (f < c * 1.33)].mean() + 1e-14) for c in BANDS])


def mouth(x, k):
    """Kéo khuôn miệng (đường bao phổ, thứ tạo ra nguyên âm) lên k lần, giữ nguyên cao độ."""
    n = 2048; f, _, Z = stft(x, SR, nperseg=n, noverlap=n * 3 // 4); c = np.fft.irfft(np.log(np.abs(Z) + 1e-7), axis=0)
    q = SR // 260; w = np.zeros(n); w[:q] = 1; w[-q + 1:] = 1; w[q - 1] = w[-q + 1] = .5
    E = np.fft.rfft(c * w[:, None], axis=0).real; b = np.arange(len(f)); W = np.stack([np.interp(b / k, b, e) for e in E.T], 1)
    return unit(istft(Z * np.exp(np.clip(W - E, -3.5, 3.5)), SR, nperseg=n, noverlap=n * 3 // 4)[1][:len(x)])


def match(x, want, lim=14):
    """Chỉnh âm sắc của x theo giọng mẫu; trên 1500 Hz chỉ giảm ít cho còn phụ âm, trên 3000 Hz không tăng vì tăng là xì."""
    d = want - tone(x); d -= np.average(d, weights=BANDS < 4000)
    d = np.clip(np.convolve(np.pad(d, 2, 'edge'), np.ones(5) / 5, 'valid'), np.where(BANDS > 1500, -6, -lim), np.where(BANDS > 3000, 0, lim))
    n = 4096; f = np.fft.rfftfreq(n, 1 / SR); g = 10 ** (np.interp(np.log(np.maximum(f, 20)), np.log(BANDS), d) / 20)
    return unit(fftconvolve(x, np.roll(np.fft.irfft(g), n // 2) * np.hanning(n), 'same'))


def echo(x, gain, ms, r):
    """Bản sao lệch cao độ rất nhẹ và trễ một chút: dày như nhiều cổ họng cùng nói."""
    y = np.concatenate([np.zeros(int(ms * SR / 1000)), deep(x, r)])[:len(x)]
    return gain * np.pad(y, (0, len(x) - len(y)))


def level(y, wet=.12):
    """Vang hang và cân độ to. Không bão hòa, không rung gằn: người dùng 2026-12-29 chê bản có hai thứ đó là "rè quá"."""
    y = cave(band(y, 40), wet, 1.0, 2200) if wet else y
    y = y * .27 / follow(band(y, 200, 6000, 1), 350).max(); y *= min(1, .92 / np.abs(y).max())
    live = np.nonzero(follow(y, 20) > .004)[0]
    return fade(y[max(0, live[0] - 200):live[-1] + 1], .004, .18)


OPENING = 'hunt_begin'


def monster(x, want, r=DEPTH, wet=.12):
    a = match(mouth(deep(x, r), MOUTH), want)
    return level(a + echo(a, .27, 17, .99) + echo(a, .22, 29, 1.008), wet)


def hall(secs, dark, seed):
    n = int(secs * SR); h = band(np.random.default_rng(seed).normal(0, 1, n) * np.exp(-6 * np.arange(n) / n), 140, dark)
    return h / np.sqrt((h ** 2).sum())


def opening(v, wet=.42, low=.3, swell=.35, wide=.38):
    """Mở màn Đại Dịch, tiếng nổi hai tai: nguyên câu ở giữa, không kéo dài, không uốn cao độ. Chỉ thêm bụng tiếng (70-190 Hz của chính nó),
    hai bản sao lệch rất nhẹ ở hai tai, vang sảnh lớn, và tiếng hút ngược lấy từ chính chữ đầu ngay trước khi vào câu."""
    v = unit(v + low * unit(band(v, 70, 190))); lead = int(swell * SR); n = lead + len(v) + int(1.5 * SR); ears = []
    for ear, (late, k) in enumerate(((.013, .992), (.021, 1.007))):
        y = np.zeros(n); y[lead:lead + len(v)] = v; c = deep(v, k); i = lead + int(late * SR); y[i:i + len(c)] += wide * c[:n - i]
        w = fftconvolve(y, hall(1.7, 2600, ear + 1))[:n]; y += wet * w * np.sqrt((v ** 2).mean() / (w[lead:lead + len(v)] ** 2).mean())
        r = fftconvolve(v[:int(.35 * SR)][::-1], hall(.9, 2200, ear + 5))[::-1]; e = len(r) - int(.1 * SR); r = unit(r[e - lead:e]) * np.linspace(0, 1, lead) ** 2.2
        r[-200:] *= np.linspace(1, 0, 200); y[:lead] += .4 * r; ears.append(y)
    y = np.stack(ears, 1); y *= .3 / follow(band(y.mean(1), 200, 6000, 1), 350).max(); y *= min(1, .88 / np.abs(y).max()); k = int(.4 * SR); y[-k:] *= np.linspace(1, 0, k)[:, None]
    return y


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    talk, m.SRC, only = sys.argv[1], sys.argv[2], sys.argv[3:]
    root, sample = m.OUT, read(os.path.join(sys.argv[2], 'monster_voice.wav')); want = tone(sample)
    todo = {os.path.splitext(os.path.basename(p))[0]: p for p in sorted(glob.glob(os.path.join(talk, '*.wav')))}
    for name, path in todo.items():
        if only and name not in only: continue
        m.rng = np.random.default_rng(3)
        if name == OPENING:
            y = resample_poly(opening(monster(read(path), want, wet=0)), OUT_SR // 300, SR // 300, axis=0)
            wavfile.write(os.path.join(os.path.dirname(root), 'announcer_v2', name + '.wav'), OUT_SR, (np.clip(y, -1, 1) * 32767).astype(np.int16)); print(f'{name} {len(y) / OUT_SR:.2f} s  đỉnh {np.abs(y).max():.2f}')
        else: m.OUT = os.path.join(root, 'noi'); save(name, monster(read(path), want))
