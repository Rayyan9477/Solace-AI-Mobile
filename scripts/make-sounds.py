#!/usr/bin/env python3
"""Generates the ambient loops in assets/sounds. Needs numpy.

Made here instead of recorded, so there is no licence to track. Every loop is
seamless: noise is shaped in the frequency domain, which makes it periodic, and
slow changes complete a whole number of cycles.

    python3 scripts/make-sounds.py
"""
import wave
from pathlib import Path

import numpy as np

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / "assets" / "sounds"
rng = np.random.default_rng(7)


def noise(seconds, shape):
    """Periodic noise whose spectrum is `shape(frequency in Hz)`."""
    n = int(RATE * seconds)
    hz = np.fft.rfftfreq(n, 1 / RATE)
    spectrum = shape(np.maximum(hz, 1)) * np.exp(2j * np.pi * rng.random(hz.size))
    spectrum[0] = 0
    signal = np.fft.irfft(spectrum, n)
    return signal / np.std(signal)


def band(low, high):
    return lambda hz: 1 / (1 + (low / hz) ** 4) / (1 + (hz / high) ** 4)


def swell(seconds, cycles, phase=0.0):
    t = np.arange(int(RATE * seconds)) / (RATE * seconds)
    return 0.5 - 0.5 * np.cos(2 * np.pi * (cycles * t + phase))


def scatter(seconds, count, make):
    """Short sounds at random moments, wrapping past the end to the start."""
    n = int(RATE * seconds)
    out = np.zeros(n)
    for _ in range(count):
        sound = make()
        at = rng.integers(n)
        np.add.at(out, (at + np.arange(sound.size)) % n, sound)
    return out


def blip(hz, length, decay):
    t = np.arange(int(RATE * length)) / RATE
    return np.sin(2 * np.pi * hz * t) * np.exp(-t * decay)


def rain():
    drops = scatter(16, 900, lambda: rng.uniform(0.2, 1) * blip(rng.uniform(1500, 5000), 0.02, 300))
    return noise(16, lambda hz: band(300, 6000)(hz) / hz**0.35) * 0.8 + drops * 0.5


def ocean():
    wash = noise(20, lambda hz: band(60, 2500)(hz) / hz**0.6)
    return wash * (0.25 + swell(20, 2) ** 2) + noise(20, lambda hz: band(30, 200)(hz) / hz) * 0.3


def white():
    return noise(12, lambda hz: band(80, 9000)(hz) / hz**0.25)


def fire():
    def snap():
        size = rng.integers(40, 260)
        return rng.uniform(0.3, 3) * rng.normal(size=size) * np.linspace(1, 0, size)

    crackle = scatter(16, 240, snap)
    return noise(16, lambda hz: band(40, 500)(hz) / hz**0.8) * (0.7 + 0.2 * swell(16, 5)) + crackle * 0.5


def forest():
    def chirp():
        pitch = rng.uniform(3800, 4600)
        pulse = blip(pitch, 0.03, 60)
        gap = np.zeros(int(RATE * 0.03))
        return np.concatenate([pulse, gap] * 4) * rng.uniform(0.2, 0.7)

    wind = noise(20, lambda hz: band(80, 900)(hz) / hz**0.7) * (0.4 + 0.4 * swell(20, 3))
    return wind + scatter(20, 46, chirp) * 1.2


def bowl():
    n = int(RATE * 24)
    out = np.zeros(n)
    t = np.arange(n) / RATE
    for start in (0, 12):
        ring = sum(
            level * np.sin(2 * np.pi * hz * t) * np.exp(-t * decay)
            for hz, level, decay in ((196, 1, 0.28), (197.1, 0.6, 0.28), (528, 0.4, 0.5), (1010, 0.15, 0.9))
        )
        ring *= np.minimum(1, t / 0.02)
        # What still rings at the end carries over to the start.
        np.add.at(out, (start * RATE + np.arange(n)) % n, ring)
    return out


OUT.mkdir(parents=True, exist_ok=True)
for name, make in {
    "rain": rain, "ocean": ocean, "white-noise": white,
    "fire": fire, "forest": forest, "bowl": bowl,
}.items():
    sound = make()
    sound = np.tanh(sound / np.percentile(np.abs(sound), 99.5) * 0.8) * 0.6
    with wave.open(str(OUT / f"{name}.wav"), "wb") as file:
        file.setnchannels(1)
        file.setsampwidth(2)
        file.setframerate(RATE)
        file.writeframes((sound * 32767).astype("<i2").tobytes())
    print(name, f"{sound.size / RATE:.0f}s", f"seam {abs(sound[0] - sound[-1]):.3f}")
