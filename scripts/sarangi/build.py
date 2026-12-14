"""Builds the sarangi in public/samples/sarangi/ and its manifest from 14 recordings.

For every swara: a long steady note that loops. For every step between two swaras
that a lehra plays: one to three real slides, each with a little of both notes
attached. The app joins them as it plays (src/audio/instruments/sarangi.ts).

Usage: npm run sarangi:build    (needs Python with requirements.txt, and ffmpeg)
See reports/Sarangi lehra playbook.md for how and why.
"""
import json
import pathlib
import subprocess

import numpy as np
from scipy.ndimage import gaussian_filter1d

from choose import quick_slides, slides, steady
from phase import align, goal_from, hold, lock, read
from recordings import RATE, ROOT, cleaned, hz, name, track
from tone import KNOTS, PARTIALS, body, db, profile, towards_home

OUT = ROOT / 'public/samples/sarangi'
MANIFEST = ROOT / 'src/audio/samples/sarangi.json'
LEVEL = 0.1  # RMS of every held note
LEAD, TAIL = 0.17, 0.5  # most of the old and the new note kept around a slide, in seconds
SPARE = 0.025
JOIN = 0.12  # crossfade between stretches of a steady note
LOOP_WANTED = 2.4
MARGIN = 0.15  # audio repeated past the loop's end, so that MP3 decoder offsets do not matter
BITRATE = '80k'


def level_out(y, amount):
    """Turn down slow swells in loudness"""
    e = db(gaussian_filter1d(y[::48] ** 2, 30, mode='nearest'))
    g = np.clip(-amount * (e - np.median(e)), -8, 8)
    return y * 10 ** (np.interp(np.arange(len(y)) / 48, np.arange(len(e)), g) / 20)


def extract(rec, start, end, correct):
    """A stretch of a recording moved in pitch by `correct(pitch, time)` semitones: the sound, its
    new pitch, and where each output sample comes from"""
    t, p, _ = track(rec)
    fine = np.arange(start, end, 0.001)
    smooth = np.interp(fine, t, np.convolve(np.pad(p, 2, 'edge'), np.ones(5) / 5, 'valid'))
    shift = correct(smooth, fine)
    out_time = np.r_[0, np.cumsum(0.001 / 2 ** (shift[:-1] / 12))]
    n = np.arange(int(out_time[-1] * RATE))
    source = np.interp(n / RATE, out_time, fine)
    pitch = np.interp(n / RATE, out_time, smooth + shift)
    return read(cleaned(rec), source * RATE), pitch, source


def widen(gains, count=30):
    """Overtone gains, fading to none above those measured"""
    return np.r_[gains, gains[-1] * np.linspace(0.8, 0, 5), np.zeros(count - len(gains) - 5)]


# ---- steady notes ----

def stretches(n):
    best, total = [], 0.0
    for length in (0.9, 0.7, 0.55, 0.45, 0.36, 0.3):
        for cost, rec, centre, source, cents in steady(n, length, 4):
            clear = all(rec != o[1] or abs(centre - o[2]) > (length + o[5]) / 2 - 0.05 for o in best)
            if clear and (not best or cost < min(b[0] for b in best) + 1.0) and len(best) < 5 and total < LOOP_WANTED:
                best.append((cost, rec, centre, source, cents, length))
                total += length - JOIN
    return best


def make_steady(n, goal):
    parts, target = [], None
    for _, rec, centre, source, cents, length in stretches(n):
        half = length / 2 + SPARE  # a little extra, since the ends are the least well matched
        y, pitch, _ = extract(rec, centre - half, centre + half, lambda p, _: n - source - 0.7 * (p - source))
        tone, _ = profile(y, n)
        if target is None:
            target = tone + towards_home(n, n, tone, 0.65) if source == n else tone + towards_home(n, source, tone, 0.65)
            target -= target.max()
        gains = np.clip(target - tone, -12, 12)
        gains -= np.average(gains, weights=10 ** (tone / 10))
        if goal is None:
            goal = goal_from(y, hz(n))
        y, pitch = hold(y, pitch, np.full(len(y), float(n)), goal)
        # The ends, where stretches are joined, get the same tone exactly; the middle keeps most of its own life
        ms = np.arange(len(y) // 48 + 2) / 1000
        edge = np.minimum(ms, ms[-1] - ms) - SPARE
        joined = 0.25 + 0.75 * np.clip(1 - (edge - JOIN) / 0.1, 0, 1)
        y = lock(y, pitch, goal, np.repeat(widen(gains)[:, None], len(ms), 1), (np.repeat(target[:, None], len(ms), 1), joined))
        spare = int(SPARE * RATE)
        y = level_out(y, 0.7)[spare:-spare]
        parts.append(y * LEVEL / np.sqrt(np.mean(y**2)))
    fade = int(JOIN * RATE)
    w = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    out, matches, loop = parts[0], [], [fade]
    for part in parts[1:] + [parts[0]]:
        skip, match = align(out[-fade:], part, hz(n))
        part = part[skip:]
        out = np.r_[out[:-fade], out[-fade:] * (1 - w) + part[:fade] * w, part[fade:]]
        matches.append(match)
    # The last part is the first again: the same point in both is the loop
    start, end = len(parts[0]) - fade - int(MARGIN * RATE), None
    end = len(out) - fade - int(MARGIN * RATE)
    return out, start / RATE, end / RATE, target, goal, matches


# ---- slides ----

def _lingering(frm, to, count=14):
    """Overtones of the old note that do not fall on one of the new note's: (frequency, distance to the nearest)"""
    for k in range(1, count + 1):
        f = k * hz(frm)
        gap = min(abs(f - j * hz(to)) for j in range(1, 2 * count + 1))
        if gap > 0.02 * f:
            yield f, gap


def damp(y, frm, to, weight):
    """Take out the old note that rings on under the new one, as strongly as `weight` says (0 to 1, every sample)"""
    t = np.arange(len(y)) / RATE
    out = y.copy()
    for f, gap in _lingering(frm, to):
        spin = np.exp(-2j * np.pi * f * t)
        narrow = RATE / (2 * np.pi * min(14.0, gap / 3))
        part = gaussian_filter1d(y * spin.real, narrow) + 1j * gaussian_filter1d(y * spin.imag, narrow)
        out -= 0.9 * weight * 2 * (part * spin.conj()).real
    return out


def blur(y, frm, to):
    """How loud the old note still is under the new one in `y`, in dB"""
    size = 65536
    p = np.abs(np.fft.rfft(y * np.hanning(len(y)), size)) ** 2
    f = np.fft.rfftfreq(size, 1 / RATE)
    old = sum(p[np.abs(f - g) < min(12.0, gap / 3)].sum() for g, gap in _lingering(frm, to, 8))
    return float(db(old / p.sum()))


def make_slide(m, frm, to, goal, tones):
    rec, a, b = m['rec'], m['a'], m['b']
    sa, sb = frm - a['n'], to - b['n']
    early = m['mid'] - a['end'] if frm != to else 0.03
    late = b['start'] - m['mid'] if frm != to else 0.03
    start = max(a['start'] + 0.02, m['mid'] - early - LEAD * 2 ** (sa / 12))
    end = min(b['end'] - 0.02, m['mid'] + late + TAIL * 2 ** (sb / 12))
    width = max(0.04, m['gap'])

    def across(t):
        k = np.clip((t - m['mid']) / width + 0.5, 0, 1)
        return k * k * (3 - 2 * k)

    def correct(p, t):
        off_a = np.where(t < a['end'], 0.6 * np.clip(p - a['n'], -0.5, 0.5) + 0.4 * a['cents'] / 100, a['cents'] / 100)
        off_b = np.where(t > b['start'], 0.6 * np.clip(p - b['n'], -0.5, 0.5) + 0.4 * b['cents'] / 100, b['cents'] / 100)
        k = across(t)
        shift = (sa - off_a) * (1 - k) + (sb - off_b) * k
        return gaussian_filter1d(shift, 6, mode='nearest')

    y, pitch, source = extract(rec, start - SPARE, end + SPARE, correct)
    # Exactly in tune on both notes; the slide itself stays as it was played
    in_a = np.clip((a['end'] - source) / 0.03, 0, 1) if frm != to else np.clip((m['mid'] - source) / 0.001, 0, 1)
    in_b = np.clip((source - b['start']) / 0.03, 0, 1) if frm != to else 1 - in_a
    wanted = pitch + in_a * (frm - pitch) + in_b * (to - pitch)
    if frm != to:
        # Where the pitch leaves the old note, and where it has reached the new one
        away, there = np.where(np.abs(pitch - frm) > 0.3)[0], np.where(np.abs(pitch - to) > 0.3)[0]
        middle = int(np.searchsorted(source, m['mid']))
        away, there = away[away < middle], there[(there > middle) & (there < middle + 0.25 * RATE)]
        leaves = min(a['end'], source[away[0]]) if len(away) and source[away[0]] > m['mid'] - 0.25 else a['end']
        arrives = max(b['start'], source[there[-1]]) if len(there) else b['start']
        y = damp(y, frm + (a['cents'] - b['cents']) / 100, to, np.clip((source - b['start']) / 0.04, 0, 1))
    before_hold = len(y)
    y, pitch = hold(y, pitch, wanted, goal)
    source = np.interp(np.arange(len(y)), np.linspace(0, len(y) - 1, before_hold), source)
    i0, i1 = int(np.searchsorted(source, a['end'])), int(np.searchsorted(source, b['start']))
    ms = np.arange(len(y) // 48 + 2) * 48
    spare = int(SPARE * RATE)
    gains, target, joined = np.zeros((30, len(ms))), np.zeros((PARTIALS, len(ms))), np.zeros(len(ms))
    for part, n, src, side in ((y[: max(i0, 2400)], frm, a['n'], 0), (y[min(i1, len(y) - 4800) :], to, b['n'], 1)):
        tone, _ = profile(part, n)
        weight = np.interp(ms, np.arange(len(y)), across(source))
        weight = weight if side else 1 - weight
        gains += weight * widen(towards_home(n, src, tone, 0.5))[:, None]
        target += weight * tones[n][:, None]
        # Its own tone near the slide, exactly the steady note's where the two are joined
        if side == 0:
            joined += np.clip((i0 - ms) / max(1, i0 - spare - 0.07 * RATE), 0, 1)
        else:
            joined += np.clip((ms - i1) / (0.09 * RATE), 0, 1)
    y = lock(y, pitch, goal, gains, (target, np.clip(joined, 0, 1)))[spare:-spare]
    y = level_out(y, 0.3 if frm == to else 0.6)
    at, i0, i1 = (max(0, int(np.searchsorted(source, moment)) - spare) for moment in (m['mid'], leaves if frm != to else a['end'], arrives if frm != to else b['start']))
    # The level of both notes where they are joined
    la = np.sqrt(np.mean(y[: int(0.07 * RATE)] ** 2))
    tail = y[min(len(y) - 4800, i1 + int(0.06 * RATE)) :]
    lb = np.sqrt(np.mean(tail**2))
    g = np.interp(np.arange(len(y)), [0, i0, max(i1, i0 + 1), len(y)], [LEVEL / la, np.sqrt(LEVEL / la * LEVEL / lb) if i1 - i0 < 480 else LEVEL / la, LEVEL / lb, LEVEL / lb])
    y = y * np.clip(g, 0, 6)
    return y, at / RATE, max(0, at - i0) / RATE, max(0, i1 - at) / RATE


def encode(y, path):
    y = np.r_[y, np.zeros(int(0.02 * RATE))].astype(np.float32)
    command = ['ffmpeg', '-v', 'error', '-y', '-f', 'f32le', '-ac', '1', '-ar', str(RATE), '-i', '-', '-c:a', 'libmp3lame', '-b:a', BITRATE, path]
    subprocess.run(command, input=y.tobytes(), check=True)
    return len(y) / RATE


def main():
    steps = json.loads(subprocess.run(['node', pathlib.Path(__file__).with_name('steps.mjs')], capture_output=True, text=True, check=True).stdout)
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob('*.mp3'):
        old.unlink()
    swaras = sorted({s[k] for s in steps for k in ('from', 'to')})
    goal, notes, tones, sounds = None, [], {}, {}
    for n in sorted(swaras, key=lambda n: n != 12):  # upper Sa first: it sets the overtone pattern
        y, start, end, tones[n], goal, matches = make_steady(n, goal)
        sounds[n] = (y, start, end)
        file = f'note{n}.mp3'.replace('-', 'l')
        seconds = encode(y, OUT / file)
        notes.append(dict(n=n, file=file, seconds=round(seconds, 4), loopStart=round(start, 4), loopEnd=round(end, 4)))
        print(f'{name(n):4s} loop {end - start:.2f} s, joins match {min(matches):.2f}')
    glides, joins = [], []
    w = int(0.06 * RATE)

    def match(frm, to, y, at, after):
        """How well a slide carries on from the steady old note, and the steady new one from it"""
        held_a, held_b = (sounds[n][0][int(sounds[n][1] * RATE) :] for n in (frm, to))
        out_at = min(len(y) - w, int((at + after + 0.1) * RATE))
        return align(held_a[:w], y, hz(frm))[1], align(y[out_at : out_at + w], held_b, hz(to))[1]

    for s in steps:
        frm, to = s['from'], s['to']
        made, tried, ringing = [], [], {}

        def make(found):
            for cost, m in found:
                tried.append(m)
                y, at, before, after = make_slide(m, frm, to, goal, tones)
                fit = match(frm, to, y, at, after)
                if frm != to:
                    i = int((at + after + 0.06) * RATE)
                    ringing[id(m)] = blur(y[i : i + int(0.2 * RATE)], frm, to)
                    cost += 0.12 * max(0, ringing[id(m)] + 20)
                made.append((cost + 4 * max(0, 0.75 - min(fit)), m, y, at, before, after, fit))

        raga = set(s['raga'])
        for _ in range(3):
            make(slides(frm, to, raga, s['shortest'], tried))
            if sum(min(g[-1]) > 0.65 for g in made) >= 2:
                break
        is_quick = lambda g: g[4] + g[5] < 0.12 and min(g[6]) > 0.55
        if frm != to and s['shortest'] <= 0.5 and not any(map(is_quick, made)):
            make(quick_slides(frm, to, raga, tried))
        if not made:
            raise SystemExit(f'no slide for {name(frm)} to {name(to)}')
        made.sort(key=lambda g: g[0])
        kept = [g for g in made[:2] if g[0] < made[0][0] + 1.2]
        # A quick take too, for short notes and fast tempos
        quick = [g for g in made if is_quick(g) and (s['shortest'] <= 0.5 or g[0] < made[0][0] + 2)]
        if frm != to and quick and not any(map(is_quick, kept)):
            kept.append(quick[0])
        for i, (cost, m, y, at, before, after, fit) in enumerate(kept):
            file = f'step{frm}_{to}{"abc"[i]}.mp3'.replace('-', 'l')
            seconds = encode(y, OUT / file)
            glides.append({'from': frm, 'to': to, 'file': file, 'seconds': round(seconds, 4), 'at': round(at, 4), 'before': round(before, 4), 'after': round(after, 4)})
            joins.append(fit)
            print(f'{name(frm)}>{name(to)} {m["rec"]} {m["mid"]:.1f}s {1000 * (before + after):.0f} ms, kept {at - before:.2f}/{len(y) / RATE - at - after:.2f} s, joins {fit[0]:.2f} {fit[1]:.2f}, old note {ringing.get(id(m), -99):.0f} dB, cost {cost:.1f}', flush=True)
    curve = {'hz': [round(float(f)) for f in 2**KNOTS], 'db': [round(float(v), 1) for v in body()]}
    line = lambda items: ',\n    '.join(json.dumps(i) for i in items)
    MANIFEST.write_text('{\n  "dir": "samples/sarangi",\n  "body": ' + json.dumps(curve) + ',\n  "notes": [\n    ' + line(sorted(notes, key=lambda n: n['n'])) + '\n  ],\n  "glides": [\n    ' + line(glides) + '\n  ]\n}\n', newline='\n')
    size = sum(p.stat().st_size for p in OUT.glob('*.mp3'))
    both = np.array(joins)
    print(f'{len(notes)} notes, {len(glides)} slides, {size / 1e6:.2f} MB; joins match: median {np.median(both):.2f}, worst {both.min():.2f}')


if __name__ == '__main__':
    main()
