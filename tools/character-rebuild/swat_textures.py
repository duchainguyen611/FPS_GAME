# Sinh texture cho cảnh sát đặc nhiệm: rằn ri kỹ thuật số lặp (camo) + atlas miếng dán (VIETNAM POLICE, phù hiệu, cầu vai).
# python tools/character-rebuild/swat_textures.py <thư_mục_ra>
# Phù hiệu tay áo chép từ public/assets/textures/canh_sat_dac_nhiem.webp (ảnh người dùng cung cấp), không sửa ảnh gốc.
import os, sys, random
from PIL import Image, ImageDraw, ImageFont

out = sys.argv[1]
os.makedirs(out, exist_ok=True)
ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

# ── Rằn ri kỹ thuật số xanh-xám-đen (ô 4 px trên lưới 64, phóng 4 lần kiểu điểm ảnh → 256 px, lặp liền mép) ──
rnd = random.Random(7)
N = 64
base = (112, 132, 156)
cols = [(76, 92, 114), (160, 174, 188), (40, 46, 56), (196, 204, 212)]
g = [[base] * N for _ in range(N)]
for col, count, size in ((cols[0], 70, 6), (cols[1], 60, 5), (cols[2], 45, 4), (cols[3], 30, 3)):
    for _ in range(count):
        x0, y0 = rnd.randrange(N), rnd.randrange(N)
        w, h = rnd.randint(1, size), rnd.randint(1, max(1, size // 2))
        for k in range(rnd.randint(1, 3)):
            ox, oy = rnd.randint(-2, 2), rnd.randint(-2, 2)
            for y in range(h):
                for x in range(w):
                    g[(y0 + y + oy * k) % N][(x0 + x + ox * k) % N] = col
camo = Image.new('RGB', (N, N))
camo.putdata([c for row in g for c in row])
camo = camo.resize((256, 256), Image.NEAREST)
camo.save(os.path.join(out, 'swat_camo.png'), optimize=True)

# ── Atlas miếng dán 512×512 ──
A = Image.new('RGBA', (512, 512), (20, 20, 22, 255))
d = ImageDraw.Draw(A)
font = ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf', 50)

def star(cx, cy, r, fill):
    import math
    pts = []
    for i in range(10):
        a = -math.pi / 2 + i * math.pi / 5
        rr = r if i % 2 == 0 else r * 0.4
        pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a)))
    d.polygon(pts, fill=fill)

# Miếng ngực (0,0)-(512,320): viền vàng, nền đen, chữ trắng, cờ đỏ sao vàng
d.rectangle((0, 0, 511, 319), fill=(14, 14, 16))
d.rectangle((6, 6, 505, 313), outline=(214, 180, 60), width=8)
def text_c(y, s):
    w = d.textlength(s, font=font)
    sp = 10
    total = w + sp * (len(s) - 1)
    x = 256 - total / 2
    for ch in s:
        d.text((x, y), ch, font=font, fill=(240, 240, 240))
        x += d.textlength(ch, font=font) + sp
text_c(18, 'VIETNAM')
d.rectangle((40, 84, 471, 244), fill=(218, 37, 29))
star(256, 166, 62, (255, 221, 0))
text_c(252, 'POLICE')

# Phù hiệu tay áo (0,320)-(224,512) (tỉ lệ khiên 0,87)
badge = Image.open(os.path.join(ROOT, 'public/assets/textures/canh_sat_dac_nhiem.webp')).convert('RGBA')
bw = 168; bh = int(badge.height * bw / badge.width)
badge = badge.resize((bw, bh), Image.LANCZOS)
bg = Image.new('RGBA', (224, 192), (112, 132, 156, 255))
bg.alpha_composite(badge.crop((0, 0, bw, min(bh, 192))) if bh > 192 else badge, ((224 - bw) // 2, max(0, (192 - bh) // 2)))
A.paste(bg, (0, 320))

# Cầu vai đỏ 2 sao vàng (224,320)-(384,416)
# Cấp hiệu cổ áo (224,320)-(384,416), trục dài nằm ngang: trái = đầu trên (huy hiệu tròn vàng), giữa 2 sao, vạch vàng dọc mép dưới
d.rectangle((224, 320, 383, 415), fill=(112, 132, 156))
d.polygon([(226, 413), (246, 322), (382, 322), (362, 413)], fill=(214, 24, 24), outline=(120, 10, 10))
d.ellipse((246, 340, 290, 384), fill=(232, 186, 40), outline=(150, 110, 10))
d.ellipse((254, 348, 282, 376), fill=(196, 30, 30))
star(268, 362, 9, (255, 214, 60))
star(312, 362, 15, (240, 196, 40)); star(346, 362, 15, (240, 196, 40))
d.polygon([(236, 400), (370, 400), (368, 406), (234, 406)], fill=(240, 196, 40))
# Kính tráng gương xanh (384,320)-(512,416): dải chuyển xanh-tím
for y in range(96):
    for x in range(128):
        t = x / 127
        A.putpixel((384 + x, 320 + y), (int(40 + 60 * t), int(90 + 80 * (1 - t) * (y / 95)), int(200 + 40 * (1 - t)), 255))
# Đen trơn (224,416)-(512,512) cho mặt sau miếng dán
A.convert('RGB').save(os.path.join(out, 'swat_decals.png'), optimize=True)
print('ok', out)

# ── Mặt low-poly 4 ô 128×128 (512×128): 0 trẻ, 1 trung niên, 2 ria mép, 3 khẩu trang đen che nửa dưới ──
F = Image.new('RGB', (512, 128), (240, 200, 166))
fd = ImageDraw.Draw(F)
SKIN = [(242, 204, 170), (236, 196, 160), (232, 190, 154), (240, 200, 166)]
for k in range(4):
    x0 = k * 128
    fd.rectangle((x0, 0, x0 + 127, 127), fill=SKIN[k])
    fd.rectangle((x0, 0, x0 + 10, 127), fill=tuple(int(c * 0.86) for c in SKIN[k]))
    fd.rectangle((x0 + 117, 0, x0 + 127, 127), fill=tuple(int(c * 0.86) for c in SKIN[k]))
    brow = (40, 30, 26)
    by = 40 if k != 1 else 38
    fd.polygon([(x0 + 22, by + 4), (x0 + 54, by), (x0 + 56, by + 6), (x0 + 24, by + 9)], fill=brow)
    fd.polygon([(x0 + 106, by + 4), (x0 + 74, by), (x0 + 72, by + 6), (x0 + 104, by + 9)], fill=brow)
    for ex in (39, 89):
        fd.ellipse((x0 + ex - 13, 54, x0 + ex + 13, 63), fill=(238, 232, 226))
        fd.ellipse((x0 + ex - 5, 54, x0 + ex + 5, 63), fill=(36, 26, 22))
        fd.line((x0 + ex - 14, 54, x0 + ex + 13, 53), fill=(50, 36, 30), width=2)
    fd.polygon([(x0 + 64, 62), (x0 + 58, 84), (x0 + 70, 84)], fill=tuple(int(c * 0.88) for c in SKIN[k]))
    fd.line((x0 + 56, 86, x0 + 72, 86), fill=tuple(int(c * 0.7) for c in SKIN[k]), width=2)
    fd.line((x0 + 50, 101, x0 + 78, 101), fill=(120, 66, 58), width=3)
    if k == 1:
        fd.line((x0 + 44, 80, x0 + 40, 100), fill=tuple(int(c * 0.78) for c in SKIN[k]), width=2)
        fd.line((x0 + 84, 80, x0 + 88, 100), fill=tuple(int(c * 0.78) for c in SKIN[k]), width=2)
    if k == 2:
        fd.polygon([(x0 + 46, 96), (x0 + 64, 92), (x0 + 82, 96), (x0 + 80, 99), (x0 + 64, 96), (x0 + 48, 99)], fill=(30, 22, 18))
    if k == 3:
        fd.rectangle((x0, 76, x0 + 127, 127), fill=(18, 18, 20))
F.save(os.path.join(out, 'swat_face.png'), optimize=True)
