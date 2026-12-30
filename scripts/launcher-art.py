"""Ảnh nền của launcher (/app/): lấy từ ảnh nền sảnh, giữ đủ cỡ và làm nét nhẹ (người dùng 2026-12-30 chê bản 1600 x 900 bị mờ).
Launcher chỉ tải ảnh đang xem nên vẫn nhẹ mạng.
Vẽ lại ảnh sảnh (scripts/lobby-art.mjs) thì chạy lại: python scripts/launcher-art.py
Ra public/app/art/<tên>.webp (2560 x 1440); nằm ngoài assets/ nên không tính vào bản game phải tải."""
from pathlib import Path
from PIL import Image, ImageFilter

NAMES = ['hue', 'ha_noi', 'sai_gon', 'da_nang', 'deathmatch', 'gungame', 'teamdeathmatch', 'infection', 'vucda']

root = Path(__file__).resolve().parent.parent
out = root / 'public/app/art'
out.mkdir(parents=True, exist_ok=True)
for name in NAMES:
    im = Image.open(root / f'public/assets/lobby/{name}.webp').convert('RGB')
    im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=45, threshold=2)).save(out / f'{name}.webp', quality=82, method=6)
    print(name, (out / f'{name}.webp').stat().st_size // 1024, 'KB')
