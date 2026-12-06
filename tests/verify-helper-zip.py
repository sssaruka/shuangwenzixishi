import hashlib, os, zipfile, sys

p = os.path.join(os.environ['TEMP'], 'aiworks-helper', 'helper.zip')
data = open(p, 'rb').read()
print('大小:', len(data), '| 期望: 141653')
digest = hashlib.sha256(data).hexdigest()
print('SHA256:', digest)
ok = digest == '0d4c1c8220ec0b7ab4d8fa2d57e91541dbccf152070efbc47f4e50a581fa5634' and len(data) == 141653
print('校验:', '通过' if ok else '失败')

z = zipfile.ZipFile(p)
names = z.namelist()
bad = [n for n in names if n.startswith('/') or n.startswith('..') or (len(n) > 1 and n[1] == ':')]
print('条目数:', len(names), '| 危险路径:', bad or '无')
print('顶层目录:', sorted(set(n.split('/')[0] for n in names if n)))
dups = len(names) - len(set(names))
print('重复条目:', dups)
sys.exit(0 if ok and not bad and dups == 0 else 1)
