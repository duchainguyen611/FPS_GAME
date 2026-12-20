"""Tìm UV màu nền (màu xuất hiện nhiều nhất) của áo trong vùng UV bắp tay, cho nắp vòm vai một màu trơn.
Chạy: python tools/character-rebuild/dome_uv.py <file.glb> u0 v0 u1 v1  → in "u,v"."""
import json, struct, sys, io
from collections import Counter
from PIL import Image
f, u0, v0, u1, v1 = sys.argv[1], *map(float, sys.argv[2:6])
b = open(f, 'rb').read(); jl = struct.unpack_from('<I', b, 12)[0]; j = json.loads(b[20:20 + jl]); binc = b[28 + jl:]
mat = None
im = j['images'][0]; bv = j['bufferViews'][im['bufferView']]
img = Image.open(io.BytesIO(binc[bv.get('byteOffset', 0):bv.get('byteOffset', 0) + bv['byteLength']])).convert('RGB')
W, H = img.size
x0, x1 = sorted((int(u0 * W), int(u1 * W))); y0, y1 = sorted((int(v0 * H), int(v1 * H)))
px = {}
cnt = Counter()
for y in range(y0, max(y0 + 1, y1)):
    for x in range(x0, max(x0 + 1, x1)):
        c = tuple(v // 8 for v in img.getpixel((min(x, W - 1), min(y, H - 1))))
        cnt[c] += 1; px.setdefault(c, (x, y))
c, n = cnt.most_common(1)[0]; x, y = px[c]
q = lambda X, Y: tuple(v // 8 for v in img.getpixel((min(max(X, 0), W - 1), min(max(Y, 0), H - 1))))
# chọn điểm có cả vùng 9×9 cùng màu (lọc mipmap không lẫn màu hoa)
for yy in range(y0 + 4, y1 - 4):
    hit = next((xx for xx in range(x0 + 4, x1 - 4) if all(q(xx + dx, yy + dy) == c for dx in range(-4, 5) for dy in range(-4, 5))), None)
    if hit is not None: x, y = hit, yy; break
print(f'{(x + 0.5) / W},{(y + 0.5) / H}')
