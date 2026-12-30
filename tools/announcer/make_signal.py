"""Tiếng báo hiệu mở màn Đại Dịch: vang một lần lúc hết giờ đếm ngược (người dùng 2026-12-29: "thay nó là tiếng khác kiểu tiếng báo hiệu").

Tổng hợp hoàn toàn bằng numpy, không dùng bản thu nào.
Chạy: python -I tools/announcer/make_signal.py [thư mục nghe thử]
Không có thư mục: ghi bản đang dùng ra public/assets/audio/announcer_v2/bao_hieu.wav. Có thư mục: ghi cả ba bản vào đó để chọn.
"""
import os
import sys
import wave

import numpy as np

SR = 44100
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'audio', 'announcer_v2')
rng = np.random.default_rng(5)


def curve(secs, points):
    return np.interp(np.arange(int(secs * SR)) / SR, [p[0] for p in points], [p[1] for p in points])


def horn(secs, hz, dark=1.0, glide=0.12):
    """Tù và: hơi vào thì cao độ trượt lên, càng thổi mạnh càng sáng, cuối hơi rung nhẹ."""
    t = np.arange(int(secs * SR)) / SR
    push = curve(secs, [(0, 0), (0.07, 0.75), (0.3, 1), (secs * 0.7, 0.92), (secs, 0)])
    f = hz * (1 - 0.13 * np.exp(-t / glide)) * (1 + 0.005 * np.sin(2 * np.pi * 5.2 * t) * np.clip((t - 0.4) / 0.4, 0, 1))
    phase, out = 2 * np.pi * np.cumsum(f) / SR, 0
    for n in range(1, 26):
        body = 0.35 + np.exp(-((n * hz - 520) / 330) ** 2) + 0.45 * np.exp(-((n * hz - 1350) / 500) ** 2)   # khoang sừng vang ở hai quãng này
        out = out + body * push ** (1 + 0.16 * n * dark) / n ** 0.7 * np.sin(n * phase + n * n * 0.4)
    return out * push / np.abs(out).max()


def drum(secs, hz):
    """Trống cái: da trống trầm rơi cao độ nhanh, thêm tiếng dùi chạm da."""
    t = np.arange(int(secs * SR)) / SR
    skin = np.sin(2 * np.pi * np.cumsum(hz * (1 + 0.9 * np.exp(-t * 26))) / SR) * np.exp(-t * 4.2)
    ring = 0.35 * np.sin(2 * np.pi * hz * 1.59 * t) * np.exp(-t * 7) + 0.2 * np.sin(2 * np.pi * hz * 2.14 * t) * np.exp(-t * 9)
    stick = np.convolve(rng.normal(0, 1, len(t)), np.hanning(24) / 12, 'same') * np.exp(-t * 90)
    return skin + ring + 0.35 * stick


def bell(secs, hz):
    """Chuông báo: các âm riêng lệch nhau của chuông thật."""
    t = np.arange(int(secs * SR)) / SR
    return sum(a * np.sin(2 * np.pi * hz * k * t) * np.exp(-t * d) for k, a, d in ((0.5, 0.5, 1.4), (1, 1, 1.9), (1.19, 0.5, 2.4), (1.5, 0.35, 3), (2, 0.6, 3.2), (2.74, 0.3, 4.6), (3.76, 0.15, 7)))


def mix(secs, *parts):
    out = np.zeros(int(secs * SR))
    for at, gain, x in parts:
        i = int(at * SR); k = min(len(x), len(out) - i); out[i:i + k] += gain * x[:k]
    return out


def finish(x):
    """Vang ngoài trời, đỉnh 0.92, không bão hòa nên không rè."""
    n = int(1.3 * SR); tail = rng.normal(0, 1, n) * np.exp(-np.arange(n) / SR * 4.5); tail = np.convolve(tail, np.hanning(20) / 10, 'same')
    size = 1 << int(np.ceil(np.log2(len(x) + n))); wet = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(tail, size))[:len(x)]
    y = x + 0.3 * wet * np.sqrt((x ** 2).mean() / (wet ** 2).mean())
    y[-int(0.35 * SR):] *= np.linspace(1, 0, int(0.35 * SR)) ** 1.5
    return y / np.abs(y).max() * 0.92


def horn_and_drum():
    """Bản 1, đang dùng: một dùi trống cái rồi hai tù và cùng thổi một hơi dài, cách nhau quãng năm."""
    return mix(2.7, (0, 1, drum(1.6, 62)), (0.05, 0.62, horn(1.85, 146.8)), (0.07, 0.42, horn(1.8, 220.2, 1.3)))


def horn_calls():
    """Bản 2: tù và thổi hai hơi, ngắn rồi dài, hơi sau cao hơn."""
    return mix(2.7, (0, 0.8, horn(0.42, 146.8, glide=0.05)), (0.5, 0.9, horn(1.5, 196)), (0.5, 0.45, horn(1.5, 98, 1.2)), (0, 0.5, drum(1, 70)), (0.5, 0.7, drum(1.4, 62)))


def alarm_bell():
    """Bản 3: ba tiếng chuông báo động dồn trên một dùi trống."""
    return mix(2.7, (0, 0.8, drum(1.5, 62)), *[(0.28 * i, g, bell(2, 587.3)) for i, g in enumerate((0.55, 0.55, 0.7))])


def write(path, x):
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype('<i2').tobytes())
    print(path, f'{len(x) / SR:.2f} giây')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    if len(sys.argv) > 1:
        os.makedirs(sys.argv[1], exist_ok=True)
        for name, make in (('1_tu_va_trong', horn_and_drum), ('2_tu_va_hai_hoi', horn_calls), ('3_chuong_bao_dong', alarm_bell)): write(os.path.join(sys.argv[1], name + '.wav'), finish(make()))
    else: write(os.path.join(OUT, 'bao_hieu.wav'), finish(horn_and_drum()))
