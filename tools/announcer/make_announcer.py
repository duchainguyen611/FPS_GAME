"""Tạo giọng xướng chuỗi hạ gục cho Tử chiến: đọc dứt khoát, nhanh, không kéo dài.

Người dùng 2026-12-20: bỏ kiểu đọc kéo dài ("Rampaaage"), đọc phát luôn.
Cách làm: giọng máy Windows (SAPI, Microsoft David) đọc SSML nhanh, hơi trầm;
sau đó numpy thêm: hạ cao độ nhẹ, nén + bão hòa nhẹ, vang ngắn. Không dùng âm thanh của game khác.

Chạy: python -I tools/announcer/make_announcer.py [--missing]   (--missing: chỉ tạo file chưa có, không ghi đè)
Ghi ra public/assets/audio/announcer_v2/<tên>.wav (bản cũ ở announcer/ giữ nguyên).
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'public', 'assets', 'audio', 'announcer_v2')
SR = 22050

# tên file → câu đọc.
LINES = {
    'double_kill': 'Double kill!', 'multi_kill': 'Multi kill!', 'ultra_kill': 'Ultra kill!', 'monster_kill': 'Monster kill!',
    'killing_spree': 'Killing spree!', 'rampage': 'Rampage!', 'dominating': 'Dominating!', 'unstoppable': 'Unstoppable!',
    'godlike': 'Godlike!', 'wicked_sick': 'Wicked sick!', 'first_blood': 'First blood!', 'headshot': 'Headshot!',
    'humiliation': 'Humiliation!',
}
# Đếm lùi 20 giây đầu vòng Đại Dịch (người dùng 2026-12-25): num_20 … num_1.
NUMBERS = ('One Two Three Four Five Six Seven Eight Nine Ten Eleven Twelve Thirteen Fourteen Fifteen Sixteen Seventeen Eighteen Nineteen Twenty').split()
LINES.update({f'num_{i + 1}': f'{w}!' for i, w in enumerate(NUMBERS)})
LINES['go'] = 'Go!'   # hết đếm lùi ở Tử chiến, Vua súng, Đấu đội
# Đại Dịch: bùng dịch và hết vòng (người dùng 2026-12-29).
LINES.update({'infection_start': 'Infection has started!', 'warriors_win': 'Warriors win!', 'monsters_win': 'Monsters win!', 'round_draw': 'Round draw!'})


def ssml(text: str) -> str:
    """Đọc dứt khoát, nhanh, không kéo dài (người dùng 2026-12-20: "đọc phát luôn thôi")."""
    return (
        '<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="en-US">'
        f'<prosody rate="+15%" pitch="-2st" volume="x-loud">{text}</prosody>'
        '</speak>'
    )


def speak(path: str) -> None:
    """Đọc file SSML <path>.ssml bằng SAPI, ghi WAV ra <path>."""
    ps = (
        "Add-Type -AssemblyName System.Speech;"
        "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer;"
        "$s.SelectVoice('Microsoft David Desktop');"
        f"$f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo({SR}, 'Sixteen', 'Mono');"
        f"$s.SetOutputToWaveFile('{path}', $f);"
        f"$s.SpeakSsml([IO.File]::ReadAllText('{path}.ssml'));"
        "$s.Dispose()"
    )
    subprocess.run(['powershell', '-NoProfile', '-Command', ps], check=True)


def read(path: str) -> np.ndarray:
    with wave.open(path) as w:
        return np.frombuffer(w.readframes(w.getnframes()), np.int16).astype(np.float32) / 32768


def write(path: str, x: np.ndarray) -> None:
    with wave.open(path, 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


def trim(x: np.ndarray) -> np.ndarray:
    idx = np.where(np.abs(x) > 0.01)[0]
    return x[max(0, idx[0] - 200): idx[-1] + 2000] if len(idx) else x


def pitch_down(x: np.ndarray, factor: float) -> np.ndarray:
    """Hạ cao độ bằng đọc chậm lại (giọng trầm, dày hơn); độ dài tăng theo factor."""
    n = int(len(x) * factor)
    return np.interp(np.linspace(0, len(x) - 1, n), np.arange(len(x)), x)


def reverb(x: np.ndarray) -> np.ndarray:
    """Vang ngắn, tắt nhanh để câu xướng gọn."""
    out = np.concatenate([x, np.zeros(int(SR * 0.25))])
    for delay, gain in ((0.03, 0.25), (0.06, 0.16), (0.1, 0.08)):
        d = int(SR * delay)
        out[d:d + len(x)] += x * gain
    return out


def process(x: np.ndarray) -> np.ndarray:
    x = trim(x)
    x = pitch_down(x, 1.06)
    x = np.tanh(x * 2.4) / np.tanh(2.4)  # nén + bão hòa nhẹ cho giọng dày, chắc
    x = reverb(x)
    return x / (np.max(np.abs(x)) + 1e-9) * 0.92


def main() -> None:
    os.makedirs(OUT, exist_ok=True)
    tmp = tempfile.mkdtemp()
    for name, text in LINES.items():
        if '--missing' in sys.argv and os.path.exists(os.path.join(OUT, name + '.wav')):
            continue
        raw = os.path.join(tmp, name + '.wav')
        with open(raw + '.ssml', 'w', encoding='utf8') as f:
            f.write(ssml(text))
        speak(raw)
        write(os.path.join(OUT, name + '.wav'), process(read(raw)))
        print('ok', name)


if __name__ == '__main__':
    sys.exit(main())
