"""Choosing from the recordings: steady stretches for held notes, and real slides for every step."""
import functools

import numpy as np

from recordings import RATE, RECORDINGS, cleaned, clicks, hz, notes, rumble_at, track
from tone import db, held, home, keep_body, tone_at

NOISY = ('Bahar', 'Bageshree', 'Jai-Taal')  # a drone or room noise runs through these


def _quiet(rec):
    return not any(n in rec for n in NOISY)


@functools.cache
def _frames(n):
    """Every held `n`, every 10 ms: level, overtones 1-8, pitch"""
    out = []
    f = np.fft.rfftfreq(16384, 1 / RATE)
    bins = [(f > k * hz(n) * 0.97) & (f < k * hz(n) * 1.03) for k in range(1, 9)]
    for rec in filter(_quiet, RECORDINGS):
        y = cleaned(rec)
        t, p, _ = track(rec)
        for q in held(rec):
            if q['n'] != n or q['end'] - q['start'] < 0.25:
                continue
            at = np.arange(q['start'] + 0.04, q['end'] - 0.03, 0.01)
            level, tones = [], []
            for u in at:
                i = int(u * RATE)
                s = y[max(0, i - 1800) : i + 1800]
                s = np.pad(s, (0, 3600 - len(s)))
                mag = np.abs(np.fft.rfft(s * np.hanning(3600), 16384))
                v = np.array([20 * np.log10(mag[b].max() + 1e-6) for b in bins])
                tones.append(np.clip(v - v.max(), -32, 0))
                level.append(db(np.mean(s[1224:2376] ** 2)))
            out.append((rec, at, np.array(level), np.array(tones), np.interp(at, t, p), q['ring']))
    return out


def steady(n, length, count=3):
    """The steadiest, cleanest stretches of swara `n`: (cost, recording, centre, swara played, cents off it).

    Low notes are rare and often have other strings ringing under them, so a clean
    neighbour moved by up to three semitones may stand in. Upper Ga does not occur.
    """
    if n == 14:
        moves = (0,)
    elif n > 14:
        moves = (n - 14,)
    elif n in (7, 12):
        moves = (0,)
    else:
        moves = (0, 1, -1, -2, -3) if n < 0 else (0, 1, -1, 2, -2)
    size, found = int(length / 0.01), []
    for move in moves:
        shift = keep_body(n, n - move, 8) if move else 0
        for rec, at, level, tones, pitch, ring in _frames(n - move):
            if len(at) < size + 1:
                continue
            under = sum(0.13 * max(0, g + 26) if n < 2 else 0.07 * max(0, g + 20) for g in ring)
            for i in range(0, len(at) - size, 2):
                l, v, p = level[i : i + size], tones[i : i + size], pitch[i : i + size]
                end = max(1, size // 4)
                slow = np.convolve(np.pad(l, 10, 'edge'), np.ones(21) / 21, 'valid')
                cost = 0.8 * np.std(l - slow) + 0.35 * np.std(l) + 4 * np.std(p) + 0.03 * max(0, -24 - l.mean())
                cost += 0.10 * np.sqrt(np.mean((v[-end:].mean(0) - v[:end].mean(0)) ** 2))
                cost += 0.12 * np.abs(np.diff(v[::3], axis=0)).mean(1).max()
                cost += 0.06 * np.sqrt(np.mean((v.mean(0) + shift - home(n)[:8]) ** 2)) + under + 0.3 * abs(move)
                source = n - move
                found.append((cost, rec, at[i] + length / 2, source, 100 * float(np.median(p) - source)))
    found.sort(key=lambda c: c[0])
    out = []
    for c in found:
        if all(c[1] != o[1] or abs(c[2] - o[2]) > 0.8 * length for o in out):
            out.append(c)
        if len(out) == count:
            break
    return out


@functools.cache
def moves():
    """Every real move from one held note to the next, and every change of bow within one"""
    out = []
    for rec in RECORDINGS:
        t, p, rms = track(rec)
        level = 20 * np.log10(rms + 1e-6)
        N = notes(rec)
        for a, b in zip(N, N[1:]):
            gap = b['start'] - a['end']
            if gap > 0.3 or min(a['end'] - a['start'], b['end'] - b['start']) < 0.06:
                continue
            i, j = np.searchsorted(t, [a['end'] - 0.02, b['start'] + 0.02])
            q, lv = p[i : j + 1], level[i : j + 1]
            m = dict(rec=rec, a=a, b=b, gap=gap, dip=min(a['level'], b['level']) - lv.min(), past=0.0, back=0.0)
            if a['n'] != b['n']:
                half = np.where((q - a['n']) / (b['n'] - a['n']) >= 0.5)[0]
                m['mid'] = t[i + (half[0] if len(half) else len(q) // 2)]
                lo, hi = sorted((a['n'], b['n']))
                m['past'] = max(0.0, lo - q.min(), q.max() - hi)  # strays past either note
                i, j = np.searchsorted(t, [a['end'] - 0.07, b['start'] + 0.09])
                z = p[i:j] * np.sign(b['n'] - a['n'])
                m['back'] = float(np.max(np.maximum.accumulate(z) - z)) if len(z) > 2 else 0.0  # turns back on itself
            else:
                m['mid'] = t[i + int(lv.argmin())]
            out.append(m)
        for q in N:  # changes of bow hidden inside one long note
            i0, i1 = np.searchsorted(t, [q['start'] + 0.1, q['end'] - 0.1])
            x = level[i0:i1]
            for k in range(8, len(x) - 8):
                if x[k] != x[max(0, k - 12) : k + 13].min():
                    continue
                dip = min(x[max(0, k - 24) : k].max(), x[k : k + 25].max()) - x[k]
                if dip > 5:
                    m = t[i0 + k]
                    out.append(dict(rec=rec, a={**q, 'end': m - 0.03}, b={**q, 'start': m + 0.03}, gap=0.06, dip=dip, past=0.0, back=0.0, mid=m))
    return [m for m in out if not len(clicks(m['rec'])) or np.abs(clicks(m['rec']) - m['mid']).min() > 0.4]


def _rests_elsewhere(m):
    """Seconds spent on a swara that is neither of the two"""
    t, p, _ = track(m['rec'])
    i, j = np.searchsorted(t, [m['mid'] - 0.25, m['mid'] + 0.3])
    q = p[i:j]
    n = np.round(q)
    still = (np.abs(q - n) < 0.35) & (np.abs(np.gradient(q)) < 0.05)
    near = (t[i:j] > m['a']['start']) & (t[i:j] < m['b']['end'])
    return float((still & near & (n != m['a']['n']) & (n != m['b']['n'])).sum() * 0.005)


def slide_cost(m, frm, to, raga):
    """How well a real move serves as `frm` to `to`; None if it cannot"""
    sa, sb = frm - m['a']['n'], to - m['b']['n']
    step = m['b']['n'] - m['a']['n']
    if abs(sa - sb) > 1 or max(abs(sa), abs(sb)) > (6 if abs(to - frm) >= 6 else 5) or step * (to - frm) < 0 or (step == 0) != (frm == to):
        return None
    before, after = m['mid'] - m['a']['start'], m['b']['end'] - m['mid']
    held_a, held_b = m['a']['end'] - m['a']['start'], m['b']['end'] - m['b']['start']
    if held_a < 0.1 or held_b < 0.14:
        return None
    x, z = tone_at(m['rec'], (m['a']['start'] + m['a']['end']) / 2), tone_at(m['rec'], (m['b']['start'] + m['b']['end']) / 2)
    cost = 0.4 * (abs(sa) + abs(sb)) / 2 + (0.2 if sa or sb else 0) + 1.0 * abs(sa - sb)
    cost += 0.07 * max(0, rumble_at(m['rec'], m['mid']) + 54) * 0.5 + (0 if _quiet(m['rec']) else 1.5)
    cost += 0.01 * (abs(m['a']['cents']) + abs(m['b']['cents'])) + 0.12 * max(0, -23 - (m['a']['level'] + m['b']['level']) / 2)
    cost += 6 * max(0, 0.22 - before) + 5 * max(0, 0.35 - after)
    if frm == to:
        cost += 0.35 * max(0, 5 - m['dip']) + 0.12 * max(0, m['dip'] - 12)
    else:
        cost += 1.8 * max(0, m['past'] - 0.7) + 2.2 * max(0, m['back'] - 0.4) + 0.1 * max(0, m['dip'] - 6) + 16 * max(0, _rests_elsewhere(m) - 0.035)
    for q, n, s in ((x, frm, sa), (z, to, sb)):
        if q is None:
            cost += 0.7
            continue
        cost += 0.05 * np.sqrt(np.mean((q['overtones'][:8] + keep_body(n, n - s, 8) - home(n)[:8]) ** 2)) + 0.5 * max(0, q['flutter'] - 0.85)
        cost += sum(0.05 * max(0, g + 17) * (0.25 if (k + s) % 12 in raga else 1) for k, g in enumerate(q['ring']))
    return cost


def slides(frm, to, raga, shortest, avoid=()):
    """The best real slides for a step, slow enough to be heard and, where the lehra is quick, one that is fast"""
    scored = [(c, m) for m in moves() if not any(m is o for o in avoid) and (c := slide_cost(m, frm, to, raga)) is not None]
    if not scored:
        return []
    size = abs(to - frm)
    picked = []

    def add(count, prefer):
        pool = sorted(((c + prefer(m), i) for i, (c, m) in enumerate(scored)), key=lambda q: q[0])
        for c, i in pool:
            m = scored[i][1]
            if count and all(m['rec'] != o['rec'] or abs(m['mid'] - o['mid']) > 0.5 for _, o in picked) and (not picked or c < picked[0][0] + 1.2):
                picked.append((c, m))
                count -= 1

    if size == 0:
        add(2, lambda m: 0)
    else:
        usual = {1: 0.06, 2: 0.10, 3: 0.12}.get(size, 0.14)
        add(2, lambda m: 5 * max(0, usual - 0.03 - m['gap']) + 6 * max(0, m['gap'] - usual - 0.07))
        if min(m['gap'] for _, m in picked) > 0.075:
            quick = sorted(((c + 8 * max(0, m['gap'] - 0.06), i) for i, (c, m) in enumerate(scored) if m['gap'] < 0.085), key=lambda q: q[0])
            if quick and all(scored[quick[0][1]][1] is not m for _, m in picked):
                picked.append((quick[0][0], scored[quick[0][1]][1]))
    return picked


def quick_slides(frm, to, raga, avoid, count=4):
    """The best quick slides for a step, however they compare with its slower ones"""
    scored = [(c, m) for m in moves() if m['gap'] < 0.11 and not any(m is o for o in avoid) and (c := slide_cost(m, frm, to, raga)) is not None]
    return sorted(scored, key=lambda q: q[0])[:count]
