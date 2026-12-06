# 白底转透明：人物.jpg -> char-study.png（近白像素按亮度渐变转 alpha，避免硬边）
from PIL import Image

SRC = 'assets-src/美术资源/人物.jpg'
DST = 'public/assets/img/char-study.png'

img = Image.open(SRC).convert('RGBA')
w, h = img.size
px = img.load()

for y in range(h):
    for x in range(w):
        r, g, b, a = px[x, y]
        # 白度：三通道最小值越大越接近纯白；>=245 全透明，<=225 全不透明，中间线性过渡
        m = min(r, g, b)
        if m >= 245:
            alpha = 0
        elif m >= 225:
            alpha = int(255 * (245 - m) / 20)
        else:
            alpha = 255
        px[x, y] = (r, g, b, alpha)

img.save(DST)
print(f'完成: {DST} ({w}x{h})')
