# 合成 3 枚 UI 音效（自有作品，无版权负担）：click / ding / coin
import numpy as np
import wave

SR = 44100

def tone(freq, dur, vol=0.5, attack=0.005, decay=None):
    t = np.arange(int(SR * dur)) / SR
    sig = np.sin(2 * np.pi * freq * t)
    if decay:
        env = np.exp(-t / decay)
    else:
        env = np.ones_like(t)
    a = int(SR * attack)
    if a > 0:
        env[:a] *= np.linspace(0, 1, a)
    return sig * env * vol

def write(name, sig):
    sig = np.clip(sig, -1, 1)
    pcm = (sig * 32767).astype('<i2')
    with wave.open(f'public/assets/sfx/{name}.wav', 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    print('✓', name)

import os
os.makedirs('public/assets/sfx', exist_ok=True)

# click：30ms 柔和短促
click = tone(1250, 0.035, vol=0.28, attack=0.002, decay=0.01)
write('click', click)

def mix(*sigs):
    n = max(len(s) for s in sigs)
    out = np.zeros(n)
    for s in sigs:
        out[:len(s)] += s
    return out

# ding：番茄完成（C6+E6 双音泛音，600ms 衰减）
ding = mix(
    tone(1046.5, 0.7, vol=0.34, decay=0.22),
    tone(1318.5, 0.7, vol=0.22, decay=0.16),
    tone(2093, 0.4, vol=0.08, decay=0.1),
)
write('ding', ding)

# coin：灵感结算（两个上升短音）
c1 = tone(987.8, 0.09, vol=0.3, decay=0.03)
c2 = tone(1318.5, 0.16, vol=0.3, decay=0.05)
coin = np.concatenate([c1, c2])
write('coin', coin)
