# Hình khối M4A1-S: cùng khung AR-15 với M4A4 (m4a4_parts.py), khác: ray/ốp tay ngắn hơn (0.42), 4 răng ray bên,
# nòng ngắn + ống giảm thanh gỡ được (showSuppressor cắt mặt kim loại có z > bareMuzzle 0.500), thước ngắm sắt, băng ngắn 0.13.
CFG = dict(rail_end=0.420, hg_end=0.420, hg_bumps=(0.239, 0.284, 0.329, 0.374), front='m4a1s', optic='irons', mag_len=0.130)
exec(open(os.path.join(HERE, 'm4a4_parts.py'), encoding='utf-8').read())
