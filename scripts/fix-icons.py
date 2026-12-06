# 修复 game-icons 仓库版 SVG：剥离黑底方块路径 + 白色填充转黑（成为标准透明底图标）
import re, glob

for f in glob.glob('public/assets/icons/*.svg'):
    s = open(f, encoding='utf-8').read()
    orig = s
    # 黑底方块（各种属性顺序变体）
    s = re.sub(r'<path[^>]*d="M0 0h512v512H0z"[^>]*/>', '', s)
    # 白色填充去掉（默认黑）
    s = s.replace(' fill="#fff"', '').replace(" fill='#fff'", '').replace(' fill="#FFFFFF"', '')
    if s != orig:
        open(f, 'w', encoding='utf-8').write(s)
        print('修复:', f)
    else:
        print('未变:', f, '| 残留检查:', '512v512' in s, '| fill白:', '#fff' in s)
