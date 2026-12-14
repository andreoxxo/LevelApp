"""Genera los pitidos de la ejecución (assets/sounds/*.wav). Uso: python3 tools/gen_sounds.py"""
import math, struct, wave
from pathlib import Path

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / 'assets' / 'sounds'


def tone(freq, ms, vol=0.8):
    n = int(RATE * ms / 1000)
    fade = int(RATE * 0.008)
    out = []
    for i in range(n):
        env = min(1, i / fade, (n - i) / fade)
        out.append(vol * env * math.sin(2 * math.pi * freq * i / RATE))
    return out


def silence(ms):
    return [0.0] * int(RATE * ms / 1000)


def write(name, samples):
    with wave.open(str(OUT / name), 'wb') as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(b''.join(struct.pack('<h', int(s * 32767)) for s in samples))


OUT.mkdir(parents=True, exist_ok=True)
write('tick.wav', tone(1000, 150))  # 3-2-1
write('go.wav', tone(1500, 650))  # empieza trabajo
write('change.wav', tone(1000, 120) + silence(90) + tone(1000, 120))  # cambio de paso o bloque
write('finish.wav', tone(1200, 150) + silence(90) + tone(1200, 150) + silence(90) + tone(1600, 400))  # fin
