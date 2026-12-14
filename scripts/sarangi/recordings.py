"""The source recordings: decoding, cleaning, pitch tracking, and finding the notes in them.

Each recording plays one lehra cycle at a list of tempos, one after the other, with
Sa at D sharp. Swaras are written as semitones from Sa (Pa = 7, upper Sa = 12).
"""
import functools
import pathlib
import subprocess

import numpy as np
import soundfile as sf
from scipy.ndimage import gaussian_filter, median_filter, uniform_filter1d
from scipy.signal import butter, istft, sosfiltfilt, stft

ROOT = pathlib.Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'local-files/local-audio/sarangi'
WORK = SOURCE / 'work'
RATE = 48000
SA = 311.127
HOP = 240  # pitch track: every 5 ms
NAMES = ['S', 'r', 'R', 'g', 'G', 'm', 'M', 'P', 'd', 'D', 'n', 'N']
# taal -> matras, and the tempos of the cycles in each recording
TEMPOS = {
    'Teentaal': (16, [40, 50, 60, 75, 90, 120, 150, 180, 240, 320]),
    'Jhaptaal': (10, [40, 50, 60, 75, 90, 120, 150]),
    'Jai-Taal': (13, [50, 60, 75, 90, 120, 150]),
}
AAC_DELAY = 0.0372  # silence the AAC encoder put in front
RECORDINGS = sorted(p.stem for p in SOURCE.glob('*.aac'))


def name(n):
    return '.' * max(0, -(n // 12)) + NAMES[n % 12] + "'" * max(0, n // 12)


def hz(semitones):
    return SA * 2 ** (semitones / 12)


def takes(rec):
    """(tempo, start, end) of each cycle in a recording"""
    matras, tempos = TEMPOS[rec.split('_')[0]]
    t, out = AAC_DELAY, []
    for bpm in tempos:
        out.append((bpm, t, t + matras * 60 / bpm))
        t = out[-1][2]
    return out


@functools.cache
def original(rec):
    WORK.mkdir(exist_ok=True)
    path = WORK / f'{rec}.wav'
    if not path.exists():
        subprocess.run(['ffmpeg', '-v', 'error', '-i', SOURCE / f'{rec}.aac', '-ac', '1', '-ar', str(RATE), path], check=True)
    return sf.read(path)[0]


@functools.cache
def rumble(rec):
    """Loudness below the lowest note (a low drone or handling noise) in each take, in dB relative to the take"""
    x = original(rec)
    low = sosfiltfilt(butter(6, [25, 220], 'band', fs=RATE, output='sos'), x)
    out = []
    for bpm, a, b in takes(rec):
        s = slice(int(a * RATE), int(b * RATE))
        out.append((a, b, 10 * np.log10(np.mean(low[s] ** 2) / np.mean(x[s] ** 2) + 1e-9)))
    return out


def rumble_at(rec, t):
    return next((level for a, b, level in rumble(rec) if a - 0.05 <= t < b), -30.0)


@functools.cache
def cleaned(rec):
    """Rumble and hiss cut, and each take's steady background turned down by up to 14 dB"""
    path = WORK / f'{rec}-clean.wav'
    if path.exists():
        return sf.read(path)[0]
    x = original(rec)
    y = sosfiltfilt(butter(8, 240, 'high', fs=RATE, output='sos'), x)
    y = sosfiltfilt(butter(3, 10500, 'low', fs=RATE, output='sos'), y)
    n, hop, pad = 4096, 1024, 2400
    out, weight = np.zeros(len(y)), np.zeros(len(y))
    for _, a, b in takes(rec):
        i, j = max(0, int(a * RATE) - pad), min(len(y), int(b * RATE) + pad)
        s = y[i:j]
        if len(s) < RATE:
            continue
        _, _, Z = stft(s, RATE, nperseg=n, noverlap=n - hop)
        P = np.abs(Z) ** 2
        # The background is what each frequency falls to in its quietest moments. Smoothed, so a held note is not taken for it.
        floor = np.percentile(uniform_filter1d(P, 5, axis=1), 6, axis=1)
        floor = np.minimum(floor, median_filter(floor, 61) * 2.5)
        gain = np.maximum(1 - 2.2 * floor[:, None] / (uniform_filter1d(P, 3, axis=1) + 1e-14), 0) ** 0.5
        gain = np.maximum(gaussian_filter(gain, [0.7, 1.0]), 10 ** (-14 / 20))
        _, c = istft(Z * gain, RATE, nperseg=n, noverlap=n - hop)
        c = np.pad(c[: len(s)], (0, max(0, len(s) - len(c))))
        w = np.ones(len(s))
        w[: 2 * pad] = np.linspace(0.001, 1, 2 * pad)
        w[-2 * pad :] = np.linspace(1, 0.001, 2 * pad)
        out[i:j] += c * w
        weight[i:j] += w
    out = np.where(weight > 0, out / np.maximum(weight, 1e-3), y)
    sf.write(path, out.astype(np.float32), RATE, subtype='FLOAT')
    return out


@functools.cache
def track(rec):
    """time, pitch (semitones from Sa) and level (RMS) every 5 ms.

    Each candidate pitch scores by how far its overtones stand out from the gaps
    between them; the Viterbi path through the scores is the melody.
    """
    path = WORK / f'{rec}-track.npz'
    if path.exists():
        z = np.load(path)
        return z['t'], z['p'], z['rms']
    x = original(rec)
    step, win, nfft, partials = 0.1, 2400, 32768, 12
    cand = np.arange(-6, 17.51, step)
    k = np.arange(1, partials + 1)
    weight = 0.86 ** (k - 1)
    weight /= weight.sum()
    on = np.round(np.outer(hz(cand), k) * nfft / RATE).astype(int)
    off = np.round(np.outer(hz(cand), k - 0.5) * nfft / RATE).astype(int)
    centres = np.arange(win // 2, len(x) - win // 2, HOP)
    score = np.zeros((len(centres), len(cand)), np.float32)
    rms = np.zeros(len(centres))
    for a in range(0, len(centres), 256):
        block = centres[a : a + 256]
        frames = np.stack([x[i - win // 2 : i + win // 2] for i in block]) * np.hanning(win)
        mag = np.sqrt(np.abs(np.fft.rfft(frames, nfft, axis=1))[:, : int(11000 * nfft / RATE)])
        mag /= uniform_filter1d(mag, 900, axis=1) + 1e-3 * mag.max() + 1e-9
        score[a : a + 256] = (mag[:, on] * weight).sum(2) - 0.8 * (mag[:, off] * weight).sum(2)
        rms[a : a + 256] = [np.sqrt(np.mean(x[i - 480 : i + 480] ** 2)) for i in block]
    ids = np.arange(len(cand))
    jump = -np.minimum(np.abs(np.subtract.outer(ids, ids)) * 0.035, 1.6).astype(np.float32)
    total, back = score[0], np.zeros(score.shape, np.int16)
    for i in range(1, len(score)):
        m = total[:, None] + jump
        back[i] = m.argmax(0)
        total = m[back[i], ids] + score[i]
    j, pitch = int(total.argmax()), np.zeros(len(score))
    for i in range(len(score) - 1, -1, -1):
        fine = 0.0
        if 0 < j < len(cand) - 1:
            l, c, r = score[i, j - 1 : j + 2]
            if l - 2 * c + r < 0:
                fine = step * 0.5 * (l - r) / (l - 2 * c + r)
        pitch[i] = cand[j] + fine
        j = int(back[i, j])
    t = centres / RATE
    np.savez(path, t=t, p=pitch, rms=rms)
    return t, pitch, rms


@functools.cache
def notes(rec, shortest=0.05):
    """Held notes as dicts: start, end, swara n, cents off it, level in dB"""
    t, p, rms = track(rec)
    n = np.round(p).astype(int)
    slope = np.gradient(np.convolve(np.pad(p, 2, 'edge'), np.ones(5) / 5, 'valid'), 0.005)
    held = (np.abs(p - n) < 0.4) & (np.abs(slope) < 6)
    out, i = [], 0
    while i < len(t):
        if not held[i]:
            i += 1
            continue
        j = i
        while j + 1 < len(t) and held[j + 1] and n[j + 1] == n[i]:
            j += 1
        if t[j] - t[i] >= shortest:
            note = dict(start=t[i], end=t[j], n=int(n[i]), cents=100 * np.median(p[i : j + 1] - n[i]), level=20 * np.log10(np.median(rms[i : j + 1]) + 1e-6))
            if out and out[-1]['n'] == note['n'] and note['start'] - out[-1]['end'] < 0.03:
                out[-1]['end'] = note['end']
            else:
                out.append(note)
        i = j + 1
    return out


@functools.cache
def clicks(rec):
    """Times of clicks in the recording itself"""
    d = np.abs(np.diff(cleaned(rec), 2))
    n = len(d) // 2400
    d = d[: n * 2400].reshape(n, -1)
    usual = median_filter(np.median(d, 1), 13)
    return (np.where((d.max(1) > 25 * usual + 0.02) & (d.max(1) > 0.1))[0] + 0.5) * 2400 / RATE
