"""Overtones in step: makes clips that can be joined anywhere.

Two recordings of the same note sound alike but their overtones start at different
points of their swing, so where one fades into the other some of them cancel. Here
every clip is given the same fixed pattern of overtone phases relative to the
fundamental. Lining up the fundamental then lines up everything.
"""
import numpy as np
from scipy.ndimage import gaussian_filter1d

from recordings import RATE, hz


def read(x, positions):
    """x at fractional positions (cubic)"""
    i = np.clip(positions.astype(int), 1, len(x) - 3)
    u = np.clip(positions - i, 0, 1)
    a, b, c, d = x[i - 1], x[i], x[i + 1], x[i + 2]
    return b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))


def overtones(y, f0, count):
    """Each overtone of a steady note as a complex signal"""
    pad = 4800
    x = np.pad(y, pad, mode='reflect' if len(y) > pad else 'constant')
    X, r = np.fft.fft(x), np.fft.fftfreq(len(x), 1 / RATE) / f0
    X[r < 0] = 0
    X[r > 0] *= 2
    out = []
    for k in range(1, count + 1):
        band = np.sin(np.clip((1 - np.abs(r - k) - 0.35) / 0.3, 0, 1) * np.pi / 2) ** 2
        if k == 1:
            band = np.where((r > 0) & (r < 1), 1, band)
        out.append(np.fft.ifft(X * band)[pad : pad + len(y)])
    return np.array(out)


def _count(f0):
    return int(min(30, 10000 / f0))


def _pattern(Y, f0, hop=48):
    """Phase (less its steady turning) and level of each overtone, every ms"""
    Y = Y[:, ::hop]
    k = np.arange(1, len(Y) + 1)[:, None]
    still = Y * np.exp(-2j * np.pi * k * f0 * np.arange(Y.shape[1]) * hop / RATE)
    return np.angle(still), np.abs(Y)


def goal_from(y, f0):
    """The phase pattern of one good steady note, to give to all the others"""
    ph, level = _pattern(overtones(y, f0, _count(f0)), f0)
    k = np.arange(1, len(ph) + 1)[:, None]
    rel = np.angle((level * np.exp(1j * (ph - k * ph[0]))).mean(1))
    return np.pad(rel, (0, 40 - len(rel)))


def _follow(fit, reach=2):
    """The best path through `fit` (time x phase) that never jumps: the pitch is already level, so the phase only drifts"""
    fit = gaussian_filter1d(fit, 8, axis=0, mode='nearest')
    fit /= np.abs(fit).max() + 1e-9
    total, back = fit[0].copy(), np.zeros(fit.shape, np.int8)
    steps = np.arange(-reach, reach + 1)
    ids = np.arange(fit.shape[1])
    for i in range(1, len(fit)):
        options = np.stack([np.roll(total, d) - 0.06 * abs(d) for d in steps])
        best = options.argmax(0)
        back[i] = steps[best]
        total = options[best, ids] + fit[i]
    path = np.zeros(len(fit), int)
    path[-1] = total.argmax()
    for i in range(len(fit) - 1, 0, -1):
        path[i - 1] = (path[i] - back[i, path[i]]) % fit.shape[1]
    return path


def _straight(y, pitch):
    """`y` with its pitch made level, for working on: the sound, its f0, and where each sample went"""
    centre = float(np.median(pitch))
    warped = np.r_[0, np.cumsum(2 ** ((pitch - centre) / 12))[:-1]]
    size = int(warped[-1]) + 1
    flat = read(y, np.interp(np.arange(size), warped, np.arange(len(y))))
    return flat, hz(centre), warped, _count(hz(max(pitch.max(), centre)))


def _fundamental(ph, level, goal):
    """The fundamental's phase that best explains all the overtones, every ms"""
    count = len(ph)
    k = np.arange(1, count + 1)[:, None]
    grid = np.arange(256) * 2 * np.pi / 256
    level = np.minimum(level, np.median(level, 1, keepdims=True) * 3 + 1e-9)
    fit = np.real(np.einsum('kt,kg->tg', level * np.exp(1j * (ph - goal[:count, None])), np.exp(-1j * k * grid)))
    return grid[_follow(fit)]


def hold(y, pitch, wanted, goal):
    """Bring the pitch of `y` to exactly `wanted` (semitones at every sample). The tracked `pitch` is only
    good to a few cents; the drift of the fundamental's phase shows what is left."""
    for _ in range(2):
        flat, f0, warped, count = _straight(y, pitch)
        ph, level = _pattern(overtones(flat, f0, count), f0)
        psi = np.unwrap(_fundamental(ph, level, goal))
        psi = gaussian_filter1d(psi, 12, mode='nearest')
        drift = np.gradient(psi, 0.001) / (2 * np.pi * f0)  # as a fraction of the pitch
        true = pitch + 12 * np.log2(1 + np.interp(warped, np.arange(len(drift)) * 48, drift))
        speed = 2 ** ((wanted - true) / 12)  # how fast to read `y` at each of its samples
        when = np.r_[0, np.cumsum(1 / speed)[:-1]]
        at = np.interp(np.arange(int(when[-1]) + 1), when, np.arange(len(y)))
        y = read(y, at)
        wanted = np.interp(at, np.arange(len(wanted)), wanted)
        pitch = wanted
    return y, wanted


def lock(y, pitch, goal, gains=None, tones=None):
    """Give `y` the phase pattern `goal`. `pitch` is its pitch in semitones at every
    sample; it is straightened out for the work and put back after. `gains` (overtones
    x ms of `y`, dB) also sets overtone levels over time. `tones` is a pair: overtone levels
    to bring the sound to (overtones x ms, dB) and how fully to do so (0 to 1, every ms)."""
    flat, f0, warped, count = _straight(y, pitch)
    Y = overtones(flat, f0, count)
    rest = flat - Y.real.sum(0)
    ph, level = _pattern(Y, f0)
    k = np.arange(1, count + 1)[:, None]
    turn = np.exp(1j * (k * _fundamental(ph, level, goal) + goal[:count, None] - ph))
    turn = gaussian_filter1d(turn.real, 18, axis=1, mode='nearest') + 1j * gaussian_filter1d(turn.imag, 18, axis=1, mode='nearest')
    ms, t = np.arange(ph.shape[1]) * 48, np.arange(len(flat))
    # Where in `y` each of these moments is: not the same, once a slide is straightened out
    when = np.interp(ms, warped, np.arange(len(y))) / 48
    over = lambda curve: np.interp(when, np.arange(len(curve)), curve)
    boost = np.zeros((count, len(ms)))
    for j in range(count):
        if gains is not None and j < len(gains):
            boost[j] = over(gains[j])
    if tones is not None:
        target, weight = tones
        n = min(count, len(target))
        power = gaussian_filter1d(level[:n] ** 2, 25, axis=1, mode='nearest') + 1e-12
        wanted = 10 ** (np.stack([over(row) for row in target[:n]]) / 10)
        change = 10 * np.log10(wanted / wanted.sum(0) * power.sum(0) / power)
        w = over(weight)
        boost[:n] = boost[:n] * (1 - w) + np.clip(change, -18, 12) * w
    out = rest
    for j in range(count):
        # Interpolate the angle itself, so that level is untouched
        a = np.interp(t, ms, np.unwrap(np.angle(turn[j])))
        g = 10 ** (np.interp(t, ms, boost[j]) / 20)
        out = out + g * (Y[j] * np.exp(1j * a)).real
    return read(out, warped)


def align(ref, y, f0):
    """How many samples to skip at the start of `y` so that it carries on from `ref` in step, and the match (-1 to 1)"""
    m, best = len(ref), (-2, 0)
    for d in range(int(RATE / f0) + 2):
        z = y[d : d + m]
        c = float(np.dot(ref, z) / np.sqrt(np.dot(ref, ref) * np.dot(z, z) + 1e-12))
        if c > best[0]:
            best = (c, d)
    return best[1], best[0]
