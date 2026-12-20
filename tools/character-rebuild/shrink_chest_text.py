"""Thu nhỏ chữ CẢNH SÁT trong ô chữ của atlas áo (2 ô 256×64 ở hàng trên cùng), giữ nền, căn giữa.
Chạy: python shrink_chest_text.py <vào.png> <ra.png> [tỉ lệ=0.72]"""
import sys
from PIL import Image
src, dst = sys.argv[1], sys.argv[2]
k = float(sys.argv[3]) if len(sys.argv) > 3 else 0.72
im = Image.open(src).convert('RGBA')
W, H = im.size
cw, ch = W // 2, H // 8
for cx in (0, cw):
    box = (cx, 0, cx + cw, ch)
    cell = im.crop(box)
    bg = cell.getpixel((2, 2))
    small = cell.resize((int(cw * k), int(ch * k)), Image.LANCZOS)
    out = Image.new('RGBA', (cw, ch), bg)
    out.paste(small, ((cw - small.width) // 2, (ch - small.height) // 2))
    im.paste(out, box)
im.save(dst)
