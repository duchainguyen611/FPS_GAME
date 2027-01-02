"""Tiếng của phim mở màn Vượt ải: năm câu nói, tiếng trực thăng, cú đáp đất và hồi kèn trống cuối phim.

python -X utf8 -I tools/creature-voices/lam_mo_man.py <thư mục giọng trần> <tệp trực thăng .raw>
- giọng trần: doc_mo_man.mjs đọc ra (Kokoro-82M, mỗi người một giọng);
- .raw: bản thu CC0 "Chinook helicopter flying over Greenwich in London.ogg" (Wikimedia Commons) giải mã thành 16 bit, 44,1 kHz, một kênh.
Ghi public/assets/audio/mo_man/*.wav và độ dài từng câu ở src/game/vucDa/data/mo_man_dai.json (phim xếp giờ theo đó). Tiếng trống, tiếng kèn tính bằng công thức.
"""
import json, os, sys
import numpy as np
from scipy import signal
from scipy.io import wavfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT, DAI = os.path.join(ROOT, 'public', 'assets', 'audio', 'mo_man'), os.path.join(ROOT, 'src', 'game', 'vucDa', 'data', 'mo_man_dai.json')
SR = 24000
rng = np.random.default_rng(20270101)


def band(x, lo, hi, sr=SR, n=2):
    kind, f = ('band', [lo, hi]) if lo and hi else ('high', lo) if lo else ('low', hi)
    return signal.sosfilt(signal.butter(n, f, kind, fs=sr, output='sos'), x)


def limit(x, top=0.9):
    """Chặn đỉnh êm: kéo nhỏ quanh chỗ quá ngưỡng trước vài mili giây, không bẻ gãy sóng nên không rè."""
    w = int(SR * 0.006); need = np.minimum(1, top / np.maximum(1e-6, np.abs(x)))
    low = -signal.order_filter(-np.pad(need, w, constant_values=1), np.ones(2 * w + 1), 2 * w)[w:-w]
    k = np.hanning(2 * w + 3)[1:-1]; return x * np.minimum(need, np.convolve(np.pad(low, w, mode='edge'), k / k.sum(), 'valid'))


def press(x, ratio, knee=0.1):
    """Nén nhẹ: câu đều tiếng, chữ cuối không chìm."""
    e = np.sqrt(signal.lfilter([1 - np.exp(-1 / (SR * 0.03))], [1, -np.exp(-1 / (SR * 0.03))], x ** 2)) + 1e-5
    return x * np.where(e > knee, (e / knee) ** (1 / ratio - 1), 1)


def room(x, secs, wet, cut=3200):
    n = int(SR * secs); ir = rng.standard_normal(n) * np.exp(-np.arange(n) / n * 6.5); ir = band(ir, 180, cut); ir[:int(SR * 0.012)] = 0; ir /= np.sqrt((ir ** 2).sum())
    return np.concatenate([x, np.zeros(n)]) + wet * signal.fftconvolve(np.append(x, 0), ir)


def spoken(x):
    w = int(SR * 0.01); e = np.sqrt((x[:len(x) // w * w].reshape(-1, w) ** 2).mean(1)); on = np.where(e > 0.018)[0]; return on[0] * w, (on[-1] + 1) * w


def save(name, x):
    x = np.asarray(x); f = int(SR * 0.004); x[:f] *= np.linspace(0, 1, f); x[-f:] *= np.linspace(1, 0, f); wavfile.write(os.path.join(OUT, name + '.wav'), SR, (np.clip(x, -1, 1) * 32767).astype('<i2'))
    print(f'{name:12s} {len(x) / SR:5.2f} s  đỉnh {np.abs(x).max():.2f}  rms {np.sqrt((x ** 2).mean()):.3f}')


def voice(path, radio):
    sr, x = wavfile.read(path); x = x.astype(float); x = x / 32768 if np.abs(x).max() > 2 else x; assert sr == SR
    a, b = spoken(x); x = x[max(0, a - int(SR * 0.05)):b + int(SR * 0.14)]; x = band(x, 75, None)
    if radio: x = press(band(x, 330, 3400, n=3), 3.2, 0.06)
    else: x = press(x + 0.45 * band(x, None, 190) + 0.3 * band(x, 2200, 5200), 2)
    a, b = spoken(x / np.abs(x).max() * 0.9); x = x * 0.17 / np.sqrt((x[a:b] ** 2).mean()); said = len(x) / SR
    if radio:
        # Tiếng bật, tắt máy bộ đàm ở hai đầu và nền rì rất khẽ
        hiss = lambda s: band(rng.standard_normal(int(SR * s)), 900, 3600); on, off = hiss(0.07) * np.linspace(0.4, 1, int(SR * 0.07)) * 0.09, hiss(0.11) * np.linspace(1, 0, int(SR * 0.11)) * 0.12
        x = np.concatenate([on, x + hiss(len(x) / SR)[:len(x)] * 0.006, off]); said = len(x) / SR
    else: x = room(x, 0.45, 0.16)
    return limit(x), said


def chopper(path):
    """Cánh quạt thật: đoạn máy bay qua sát đầu, kéo cho nhịp chém đều, khép thành vòng lặp; thêm phần hơi gió tách từ chính nhịp đó để loa nhỏ vẫn nghe."""
    sr0, a, b = 44100, 38, 60; raw = np.fromfile(path, '<i2').astype(float)[a * sr0:b * sr0] / 32768; x = signal.resample_poly(raw, SR, sr0); x = band(x, 45, None)
    env = lambda s, r=200: signal.resample_poly(band(np.abs(signal.hilbert(band(s, 60, 900))), None, 40), r, SR)
    # Nhịp chém theo thời gian (máy bay lại gần thì dồn, ra xa thì giãn), rồi kéo về một nhịp
    e = env(x); rate, at, last = [], [], 12.5
    for i in range(0, len(e) - 400, 50):
        s = e[i:i + 400] - e[i:i + 400].mean(); ac = signal.correlate(s, s)[len(s) - 1:]; lags = np.arange(int(200 / (last * 1.18)), int(200 / (last * 0.85)) + 2); k = lags[ac[lags].argmax()]
        y0, y1, y2 = ac[k - 1:k + 2]; k = k + 0.5 * (y0 - y2) / (y0 - 2 * y1 + y2 + 1e-9); last = 200 / k; rate.append(last); at.append((i + 200) / 200)
    rate = signal.savgol_filter(rate, 15, 2); t = np.arange(len(x)) / SR; r = np.interp(t, at, rate); beats = np.cumsum(r) / SR; BEAT = 11.0
    print('nhịp chém gốc', np.round(rate[::12], 1)); want = np.arange(0, beats[-1] * SR / BEAT - 1) / SR * BEAT; x = np.interp(np.interp(want, beats, t) * SR, np.arange(len(x)), x)
    lev = np.sqrt(band(x ** 2, None, 0.6) .clip(1e-6)); x = x / np.maximum(lev, lev.max() * 0.15)   # độ to đều cả đoạn
    # Vòng lặp: số nhịp chẵn, chọn chỗ hai đầu giống nhau nhất
    per = SR / BEAT; n = int(round(per * 64)); fade = int(per * 3); best = (-9, 0)
    for s in range(int(SR * 1.5), len(x) - n - fade - SR, int(per / 6)): p, q = x[s:s + fade], x[s + n:s + n + fade]; c = (p * q).sum() / np.sqrt((p ** 2).sum() * (q ** 2).sum()); best = max(best, (c, s))
    c, s = best; k = np.linspace(0, 1, fade); y = x[s:s + n].copy(); y[:fade] = y[:fade] * np.sqrt(k) + x[s + n:s + n + fade] * np.sqrt(1 - k) if c < 0.5 else y[:fade] * k + x[s + n:s + n + fade] * (1 - k)
    print(f'vòng lặp {n / SR:.2f} s, hai đầu giống {c:.2f}')
    wrap = lambda f: f(np.tile(y, 3))[n:2 * n]; slap = wrap(lambda z: band(np.abs(signal.hilbert(band(z, 60, 700))), None, 60)); slap = np.maximum(0, slap - np.percentile(slap, 25)); slap /= np.percentile(slap, 99)
    noise = rng.standard_normal(n); hiss = np.tile(noise, 3); wind = band(hiss, 500, 2600)[n:2 * n] * slap ** 1.3
    y = y / y.std() * 0.15 + wind / wind.std() * 0.05 + band(hiss, 250, 900)[n:2 * n] * 0.02
    y = np.tile(y, 3); y = limit(y, 0.85)[n:2 * n]; return y


def drum(f0, secs=1.5, hit=1.0):
    n = int(SR * secs); t = np.arange(n) / SR; x = np.zeros(n)
    for m, g, d in ((1, 1, 3.6), (1.59, 0.55, 6), (2.14, 0.35, 8.5), (2.65, 0.2, 11)): f = f0 * m * (1 + 0.5 * np.exp(-t * 34)); x += g * np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * d)
    return x + hit * band(rng.standard_normal(n), 500, 2600) * np.exp(-t * 70) * 0.9


def place(parts, secs):
    y = np.zeros(int(SR * secs))
    for at, x in parts: i = int(SR * at); m = min(len(x), len(y) - i); y[i:i + m] += x[:m]
    return y


def finale():
    """Ba tiếng trống dồn rồi kèn trầm dâng cả dàn (Rê, La, Rê, Fa)."""
    secs, t0 = 3.4, 0.5; n = int(SR * secs); t = np.arange(n) / SR; b = np.zeros(n)
    for f, g in ((36.7, 0.2), (73.4, 0.75), (110, 0.9), (146.8, 1), (174.6, 0.6), (220, 0.5)):
        for cents in (-7, 0, 6):
            ph = rng.random() * 6.28; vib = 1 + 0.0025 * np.sin(2 * np.pi * 5 * t + ph); phase = 2 * np.pi * np.cumsum(f * 2 ** (cents / 1200) * vib) / SR + ph
            bright = 2.6 + 12 * np.minimum(1, t / 0.28) * np.exp(-t * 0.9)
            for h in range(1, 26): 
                if f * h < 5000: b += g / 3 / h * np.exp(-((h - 1) / bright) ** 1.4) * np.sin(h * phase)
    b *= np.minimum(1, t / 0.07) * np.exp(-np.maximum(0, t - 0.7) * 1.5)
    x = place([(0, drum(104) * 0.5), (0.17, drum(104) * 0.6), (0.34, drum(92) * 0.75), (t0, drum(74, 2, 1.5) * 0.9), (t0, b / np.abs(b).max() * 1.1)], secs + t0); x = room(x, 1.5, 0.45, 2600); return limit(x / np.abs(x).max() * 1.2, 0.9)


def landing():
    """Tiếng "bụp" của đôi giày dậm xuống đất: khô, gọn, đứng trước; trống trầm và dư âm chỉ đỡ phía sau."""
    t = np.arange(int(SR * 0.6)) / SR
    thump = np.sin(2 * np.pi * np.cumsum(88 + 230 * np.exp(-t * 36)) / SR) * np.exp(-t * 15) * np.minimum(1, t / 0.0015)
    boots = band(rng.standard_normal(len(t)), 220, 1500) * np.exp(-t * 48); boots += np.roll(boots, int(SR * 0.021)) * 0.6 * (t > 0.021)   # hai chân chạm lệch nhau một chút
    grit = band(rng.standard_normal(len(t)), 1400, 5200) * np.exp(-t * 20) * 0.12
    dry = place([(0, thump * 1.3 + boots / np.abs(boots).max() * 1.5 + grit * 2)], 1.1); tail = room(place([(0.01, drum(66, 1, 0.2) * 0.3)], 1.1), 0.6, 0.4, 1600)
    x = tail; x[:len(dry)] += dry; return limit(x / np.abs(x).max() * 1.25, 0.95)


if __name__ == '__main__':
    src, heli = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True); long = {}
    for f in ('ready', 'go', 'mate', 'lead', 'solo'): x, long[f] = voice(os.path.join(src, f + '.wav'), f in ('ready', 'go')); save(f, x)
    save('dap', landing()); save('ket', finale()); y = chopper(heli); wavfile.write(os.path.join(OUT, 'truc_thang.wav'), SR, (y * 32767).astype('<i2')); print(f'truc_thang   {len(y) / SR:5.2f} s  đỉnh {np.abs(y).max():.2f}  rms {y.std():.3f}')
    json.dump({k: round(v, 2) for k, v in long.items()}, open(DAI, 'w', encoding='utf-8', newline='\n'), indent=2); open(DAI, 'a').write('\n')
