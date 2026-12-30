"""Ảnh nền nhẹ của launcher (/app/): thu từ ảnh nền sảnh, mỗi ảnh khoảng 100 KB thay vì 350-560 KB. Launcher chỉ tải ảnh đang xem.
Vẽ lại ảnh sảnh (scripts/lobby-art.mjs) thì chạy lại: python scripts/launcher-art.py
Ra public/app/art/<tên>.webp (1600 x 900); nằm ngoài assets/ nên không tính vào bản game phải tải."""
from pathlib import Path
from PIL import Image

NAMES = ['hue', 'ha_noi', 'sai_gon', 'da_nang', 'deathmatch', 'gungame', 'teamdeathmatch', 'infection', 'vucda']

root = Path(__file__).resolve().parent.parent
out = root / 'public/app/art'
out.mkdir(parents=True, exist_ok=True)
for name in NAMES:
    im = Image.open(root / f'public/assets/lobby/{name}.webp').convert('RGB')
    im.resize((1600, 900), Image.LANCZOS).save(out / f'{name}.webp', quality=62, method=6)
    print(name, (out / f'{name}.webp').stat().st_size // 1024, 'KB')
