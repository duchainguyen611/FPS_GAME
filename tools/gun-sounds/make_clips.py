"""Tự tạo tiếng súng và tiếng kéo chốt của 3z (Barrett) và Kar98k: nhiễu, xung và tiếng kim loại rung tính bằng công thức, không lấy mẫu
từ bản thu nào. Dáng chung (trầm, vang bao lâu, nhịp kéo chốt) dựng theo hai file người dùng đưa làm mẫu ngày 2026-12-30.
Dùng: python tools/gun-sounds/make_clips.py   → ghi public/assets/audio/guns/*.wav (chạy lại ra y hệt)."""
import os, wave
import numpy as np

SR = 44100
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'public', 'assets', 'audio', 'guns')
BANDS = [45, 90, 180, 350, 700, 1400, 2800, 5600, 11000]
# to: độ to trung bình 0,4 giây to nhất (dB). dai: giây. moc: các mốc giây; dai_tan: mức dB của từng dải tần (BANDS) ở mỗi mốc.
# no: tiếng nổ giòn đầu nòng (to, bề rộng xung giây). doi: tiếng dội (giây, độ to, cắt cao Hz). rung: độ lổn nhổn của tiếng vang.
SHOTS = {
    'barrett_shot': dict(seed=31, to=-15, dai=2.35, no=(1.1, .0011), rung=.35, doi=[(.09, .5, 2600), (.21, .4, 1700), (.43, .34, 1100), (.72, .26, 800)],
        moc=[0, .03, .12, .3, .6, 1, 1.5, 2, 2.35], dai_tan=[
            [-20, -18, -13, -16, -18, -19, -22, -30, -45], [-19, -14, -10, -12, -13, -16, -21, -31, -46], [-19, -15, -14, -16, -19, -24, -31, -39, -50],
            [-15, -15, -17, -16, -19, -25, -34, -41, -52], [-14, -12, -16, -18, -19, -26, -36, -44, -55], [-13, -11, -16, -18, -22, -28, -38, -47, -58],
            [-14, -11, -17, -20, -28, -32, -42, -53, -65], [-15, -13, -19, -23, -35, -45, -58, -68, -75], [-21, -22, -26, -31, -45, -58, -72, -78, -80]]),
    'kar98k_shot': dict(seed=57, to=-16, dai=.95, no=(2.6, .0006), rung=.25, doi=[(.075, .5, 3800), (.15, .34, 2600), (.27, .2, 1800)],
        moc=[0, .02, .05, .1, .16, .24, .34, .5, .7, .95], dai_tan=[
            [-22, -14, -9, -14, -13, -18, -24, -32, -38, -50], [-20, -10, -7, -12, -14, -16, -18, -26, -36, -50], [-14, -11, -17, -22, -22, -22, -24, -27, -38, -52],
            [-14, -14, -20, -24, -25, -30, -35, -37, -46, -58], [-16, -17, -20, -23, -24, -30, -34, -38, -48, -60], [-11, -12, -16, -17, -19, -25, -30, -34, -45, -60],
            [-10, -11, -14, -15, -18, -25, -30, -35, -47, -62], [-14, -16, -20, -19, -23, -30, -39, -46, -60, -72], [-19, -20, -23, -21, -27, -35, -48, -58, -70, -80]]),
}
# cach: tiếng va kim loại (giây, độ to, cao độ Hz, ngân giây); truot: tiếng khoá nòng trượt (từ giây, tới giây, độ to, tần số giữa Hz)
BOLTS = {
    'barrett_bolt': dict(seed=73, to=-15, dai=.54, cach=[(.004, .34, 1750, .011), (.158, .34, 1450, .010), (.338, 1, 1150, .012), (.418, .95, 980, .014)],
        truot=[(.01, .17, .10, 2900), (.17, .33, .16, 3300)]),
    'kar98k_bolt': dict(seed=91, to=-16.5, dai=.66, cach=[(.018, .85, 1500, .010), (.135, .7, 2250, .009), (.182, .95, 2700, .010), (.345, .95, 2950, .010), (.478, .8, 2400, .009), (.548, 1, 1900, .013)],
        truot=[(.09, .19, .2, 3900), (.285, .35, .2, 3400), (.50, .60, .14, 3000)]),
}
# Các bậc rung của một thanh thép ngắn so với bậc thấp nhất, và độ to
MODES = [(1, 1), (1.62, .8), (2.41, .85), (3.37, .6), (4.55, .5), (6.2, .35), (8.3, .22)]


def spec(n, rng):
    return np.fft.rfft(rng.standard_normal(n)), np.fft.rfftfreq(n, 1 / SR)


def band(n, lo, hi, rng):
    """Nhiễu trong một dải tần, hiệu dụng bằng 1, mép dải dốc thoải."""
    X, f = spec(n, rng); f = np.maximum(f, 1)
    y = np.fft.irfft(X / np.sqrt((1 + (lo / f) ** 8) * (1 + (f / hi) ** 8)), n)
    return y / np.sqrt((y ** 2).mean())


def low(x, hz):
    f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(np.fft.rfft(x) / np.sqrt(1 + (f / hz) ** 4), len(x))


def loud(x, secs):
    f = np.fft.rfftfreq(len(x) * 2, 1 / SR); y = np.fft.irfft(np.fft.rfft(x, len(x) * 2) * (f / np.sqrt(f ** 2 + 150 ** 2)), len(x) * 2)
    c = np.cumsum(y ** 2); w = int(secs * SR); return 10 * np.log10((c[w:] - c[:-w]).max() / w)


def shot(p):
    rng = np.random.default_rng(p['seed']); n = int(p['dai'] * SR); t = np.arange(n) / SR; x = np.zeros(n)
    for c, lv in zip(BANDS, p['dai_tan']):
        lump = low(rng.standard_normal(n), min(60, c / 4)); lump /= lump.std()
        x += band(n, c / 1.4, c * 1.4, rng) * 10 ** (np.interp(t, p['moc'], lv) / 20) * np.exp(p['rung'] * lump * np.minimum(1, t / .05))
    a, w = p['no']; u = t / w; crack = a * (1 - 2 * u) * np.exp(-u * 1.6) + a * .5 * np.exp(-t / .004) * band(n, 1200, 9000, rng) * .5   # xung nén rồi hút của đầu nòng
    dry = x + crack; y = dry.copy()
    for at, g, hz in p['doi']:
        i = int(at * SR); y[i:] += g * low(crack, hz)[:n - i]
    y = np.tanh(1.3 * y); y[:22] *= np.linspace(0, 1, 22); m = int(.3 * n); y[-m:] *= np.cos(np.linspace(0, np.pi / 2, m)) ** 2
    return y


def bolt(p):
    rng = np.random.default_rng(p['seed']); n = int(p['dai'] * SR); x = np.zeros(n)
    for at, g, hz, tau in p['cach']:
        i = int(at * SR); m = n - i; t = np.arange(m) / SR; hit = np.zeros(m)
        for k, a in MODES:
            f = hz * k * (1 + rng.uniform(-.04, .04))
            if f < 15000: hit += a * np.sin(2 * np.pi * f * t + rng.uniform(0, 6.28)) * np.exp(-t / (tau / k ** .4))
        hit += 1.5 * band(m, 900, 9000, rng) * np.exp(-t / (tau * .8)) + .3 * band(m, 250, 700, rng) * np.exp(-t / (tau * 1.4))
        x[i:] += g * hit * np.minimum(1, t / .0006)
    for a, b, g, hz in p['truot']:
        i, j = int(a * SR), int(b * SR); m = j - i; grain = np.abs(low(rng.standard_normal(m), 90)) ** 2; x[i:j] += g * 3 * band(m, hz / 1.7, hz * 1.9, rng) * np.sin(np.linspace(0, np.pi, m)) ** .7 * (.12 + grain / grain.max())
    x = np.tanh(x / np.abs(x).max() * 2.2); m = int(.05 * SR); x[-m:] *= np.linspace(1, 0, m); return x


def main():
    os.makedirs(OUT, exist_ok=True)
    for name, p, make, secs in [(k, v, shot, .4) for k, v in SHOTS.items()] + [(k, v, bolt, .05) for k, v in BOLTS.items()]:
        x = make(p); x *= 10 ** ((p['to'] - loud(x, secs)) / 20); top = np.abs(x).max()
        if top > .98: raise SystemExit(f'{name}: đỉnh {top:.2f}, phải nhỏ lại')
        with wave.open(os.path.join(OUT, f'{name}.wav'), 'wb') as w:
            w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype('<i2').tobytes())
        print(f'{name}: {len(x) / SR:.2f} giây, đỉnh {top:.2f}, độ to {p["to"]} dB')


if __name__ == '__main__':
    main()
