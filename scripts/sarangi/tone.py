"""What a note sounds like: its overtones, what rings under it, and the sarangi's body.

The body is the instrument's own resonance: it makes the same frequencies louder
whatever note is played. A note that is moved in pitch must leave it where it is,
or it sounds sped up.
"""
import functools

import numpy as np
from scipy.ndimage import gaussian_filter1d

from recordings import RATE, RECORDINGS, SA, cleaned, hz, notes, track

PARTIALS = 12
KNOTS = np.arange(np.log2(230), np.log2(9000), 0.2)  # body curve: frequencies, in octaves
BRIGHT = ('Teentaal_Desh', 'Teentaal_Jog')  # the recordings whose tone the owner liked


def db(power):
    return 10 * np.log10(power + 1e-10)


def profile(y, n):
    """Level of each overtone of swara `n` in `y`, in dB, the strongest at 0 (at least -32)"""
    size = 8192
    total = np.zeros(size * 2 + 1)
    starts = range(0, max(1, len(y) - size), 1920)
    for i in starts:
        s = y[i : i + size]
        total += np.abs(np.fft.rfft(np.pad(s, (0, size - len(s))) * np.blackman(size), size * 4)) ** 2
    f = np.fft.rfftfreq(size * 4, 1 / RATE)
    p = np.array([total[(f > k * hz(n) * 0.97) & (f < k * hz(n) * 1.03)].max() for k in range(1, PARTIALS + 1)])
    ring = np.zeros(12)
    for s in range(-5, 18):
        # Only where no overtone of the note itself is near
        if min(abs(12 * np.log2(hz(s) / (k * hz(n)))) for k in range(1, PARTIALS)) >= 0.8:
            ring[s % 12] += total[(f > hz(s) * 0.985) & (f < hz(s) * 1.015)].max()
    return np.clip(db(p / p.max()), -32, 0), db(ring / p.sum())


def flutter(level):
    """Quick variation in loudness (dB), leaving out slow swells; `level` is in dB every 5 ms"""
    if len(level) < 30:
        return 0.9
    return float(np.std(level - np.convolve(np.pad(level, 15, 'edge'), np.ones(31) / 31, 'valid')))


@functools.cache
def held(rec):
    """notes() of a recording with their tone, for notes long enough to judge"""
    out = []
    t, _, rms = track(rec)
    for q in notes(rec):
        if q['end'] - q['start'] < 0.14:
            continue
        y = cleaned(rec)[int((q['start'] + 0.02) * RATE) : int((q['end'] - 0.02) * RATE)]
        overtones, ring = profile(y, q['n'] + q['cents'] / 100)
        i, j = np.searchsorted(t, [q['start'] + 0.04, q['end'] - 0.04])
        out.append({**q, 'overtones': overtones, 'ring': ring, 'flutter': flutter(20 * np.log10(rms[i:j] + 1e-6))})
    return out


def tone_at(rec, t):
    return next((q for q in held(rec) if q['start'] - 0.02 <= t <= q['end'] + 0.02), None)


@functools.cache
def body():
    """Fit, over every held note: level of overtone k = the note + the bowed string (k) + the body (frequency)"""
    size = PARTIALS + len(KNOTS)
    A, b, count = np.zeros((size, size)), np.zeros(size), 0
    k = np.arange(PARTIALS)
    for rec in RECORDINGS:
        for q in held(rec):
            ok = q['overtones'] > -31
            if q['end'] - q['start'] < 0.18 or ok.sum() < 4:
                continue
            X = np.zeros((PARTIALS, size))
            X[k, k] = 1
            at = np.clip((np.log2(hz(q['n']) * (k + 1)) - KNOTS[0]) / 0.2, 0, len(KNOTS) - 1.001)
            i = at.astype(int)
            X[k, PARTIALS + i] = 1 - (at - i)
            X[k, PARTIALS + i + 1] = at - i
            X, z = X[ok], q['overtones'][ok]
            X, z = X - X.mean(0), z - z.mean()
            A += X.T @ X
            b += X.T @ z
            count += 1
    bend = np.diff(np.eye(len(KNOTS)), 2, axis=0)
    A[PARTIALS:, PARTIALS:] += count * (0.02 * bend.T @ bend + 0.004 * np.eye(len(KNOTS)))
    A[:PARTIALS, :PARTIALS] += count * 1e-3 * np.eye(PARTIALS)
    return np.linalg.solve(A, b)[PARTIALS:]


def body_db(f):
    return np.interp(np.log2(np.maximum(f, 1.0)), KNOTS, body())


def keep_body(n, source, count=PARTIALS):
    """dB to add to each overtone of a note moved from `source` to `n`, so that the body stays put"""
    k = np.arange(1, count + 1)
    return np.clip(body_db(k * hz(n)) - body_db(k * hz(source)), -9, 9)


@functools.cache
def home(n):
    """The tone every `n` is drawn towards: its median in the bright recordings, or the nearest swara's, moved"""
    # Low Ni and komal Ni are too rare to have a tone of their own; they take middle Sa's.
    for d in (0, -1, 1, -2, 2, -3, 3, -4) if n >= 0 else (-n,):
        for recs in (BRIGHT, RECORDINGS):
            found = [q['overtones'] for r in recs for q in held(r) if q['n'] == n + d and q['end'] - q['start'] > 0.2]
            if len(found) >= 3:
                return np.median(found, 0) + keep_body(n, n + d)
    raise ValueError(f'no recorded note near {n}')


def equalise(y, n, gains):
    """Apply a gain (dB) to each overtone of swara `n`, blending smoothly between them"""
    pad = 9600
    f = np.fft.rfftfreq(len(y) + pad, 1 / RATE)
    k = np.arange(1, len(gains) + 1)
    g = np.interp(f, np.r_[0, k * hz(n), (len(gains) + 5) * hz(n)], np.r_[gains[0], gains, 0])
    g = gaussian_filter1d(g, 60 * (len(y) + pad) / RATE)
    return np.fft.irfft(np.fft.rfft(y, len(y) + pad) * 10 ** (g / 20), len(y) + pad)[: len(y)]


def towards_home(n, source, overtones, amount):
    """Gains that keep the body in place and draw the tone part of the way home, without changing loudness"""
    moved = keep_body(n, source)
    gains = moved + np.clip(amount * (home(n) - overtones - moved), -7, 7)
    return gains - np.average(gains, weights=10 ** (overtones / 10))
