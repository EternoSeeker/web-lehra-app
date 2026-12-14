# Sarangi lehra playbook

Start here for any further work on the sarangi. It records what was tried, what the
owner's ear said, why, and how the version in the app is built (December 2026).

## The short version

1. **Use real playing for everything, slides included.** Nothing drawn or synthesized
   passed the listening test.
2. **Keep long notes steady.** Little movement is fine; wavering sounds "off".
3. **The source is 14 sarangi recordings from the Swaralaya lehra player**, the owner's
   own project. The owner confirmed the rights on 2026-12-14.
4. **A free recording from the internet was not good enough.** See
   `Natural sarangi lehra sound.md` (kept on the owner's computer) for that search: libraries, loops, AI tools,
   hiring a player.

## What was tried, and the verdict

| Round | What it was | The owner's verdict |
|---|---|---|
| 1 | Free recording (Freesound 177474, CC BY): notes joined with drawn slides, and a resynthesis | "Doesn't sound that great" |
| 2 | Real note-to-note movements cut from the Swaralaya recordings and chained by a search | "Our sounds are good", but background noise |
| 3 | Same, cleaned | Pa and Sa "still not that great" |
| 4 | One steady note as the body of every long Pa and Sa | Lower Sa needs work; Ni at matra 11 a little off; keep the steady notes |
| 5 | Steady body for every note; low Ni and Sa rebuilt from a cleaner Re | "The glide sounds artificial and the raised sounds are not that natural" |
| 6 | Only real slides; real upper Re; body resonance kept in place when a note is moved | "Mostly we are there", add it to the app |
| App | Round 6 as separate recordings that the app joins live, with better joins | The owner asked to publish it (2026-12-14) |

## What went wrong, and what fixed it

| Heard | Cause | Fix |
|---|---|---|
| Noise coming and going | Some recordings have a hum or room noise: Bahar, Bageshree and Jai Taal most | Cut below 240 Hz, reduce each recording's steady background, avoid those three |
| Pa and Sa dull or wavering | Takes with different tones mixed; strings of another raga ringing under the note; takes that pause on a wrong swara on the way | Choose takes by steadiness, what rings under them and tone; penalise pauses |
| Lower Sa unclear | Another string nearly as loud as the note (-1 dB) | Use a clean neighbour, lowered. Now -31 dB |
| Slides artificial | Drawn, all with the same 0.12 s curve. Real ones take 40 to 250 ms and differ | Real slides only. A missing step uses a real slide of nearly the same size |
| Raised notes unnatural | Playing faster also moves the body's resonance (strongest near 1 kHz) | A filter puts the body back: 7.4 down to 4.4 dB error over a major third |
| Two notes at once just after a slide (found by measurement) | The old note rings on under the new one, in some takes louder than it on some overtones | Filter the old note out after the slide; rank takes by what is left |
| Faint blur at joins | Overtones of two recordings out of step with each other | Give every recording the same overtone pattern, so lining up the note lines up everything. Match at joins: 0.5-0.6 of 1 in round 2, 0.75-0.8 in round 6, 0.88 now |

## How the app's version works

**Build** (`scripts/sarangi/`, run with `npm run sarangi:build`, about 10 minutes):

1. `steps.mjs` lists every step between two swaras that the app's lehras play.
2. `recordings.py` cleans the sources and finds their notes. All have Sa on D♯.
3. `tone.py` measures the tone of each note and the instrument's body.
4. `choose.py` picks the steadiest stretches for each swara and the best real slides
   for each step, including a quick one for fast tempos.
5. `phase.py` tunes each piece exactly and gives them all one overtone
   pattern.
6. `build.py` makes the files, drops slides that join badly, and writes
   `src/audio/samples/sarangi.json`.

**Playback:** `src/audio/samples/sarangiSamples.ts` (choice and timing, unit-tested) and
`src/audio/instruments/sarangi.ts` (sound). Steady note, slide, steady note, each joined
over 60 ms after lining up one cycle of the note. The slide's middle falls on the beat,
so it starts early. That is why the engine hands the sarangi each matra's first note one
matra ahead.

## If something needs changing

| Wish | Where |
|---|---|
| A new or changed lehra | Run `npm run sarangi:build`. `npm test` says which note or step is missing |
| One slide sounds wrong | The build prints the recording and second each one came from (last run: `build-log.txt` beside the source recordings). Raise its cost in `slide_cost` in `choose.py`, or add a rule there, and rebuild |
| One steady note sounds wrong | `steady` in `choose.py` |
| Brighter or darker | `BRIGHT` and `towards_home` in `tone.py` |
| More or less room or string ring | `ROOM` and `TARAB` in `sarangi.ts` |
| Louder or softer | `PEAK` in `sarangi.ts` |
| More glide, or less | `LEAD`, `SLIDE_SHARE` in `sarangiSamples.ts`; `usual` slide lengths in `choose.py` |

## Weak spots to listen for first

- **Upper Re and upper Ga:** few real takes. Their loops are short (about 1 s) and upper
  Ga is an upper Re raised two semitones.
- **Sa to tivra Ma (Kedar)** and **Sa to upper Ga:** not in the recordings at that size, so
  borrowed from similar slides.
- **Low komal Ni:** rare, and rebuilt from neighbours.
- **The highest and lowest Sa** (G and G♯) are furthest from the recordings' D♯.

## How it was checked, and traps

Nobody but the owner can judge the sound. These checks only catch faults. The app's real
engine was run in headless Chrome: all ten lehras, 30 to 300 BPM, the lowest and highest
Sa, tempo changes, the laya trainer, stop, stop on sam, switching lehra and instrument,
and playing with no connection. No wrong notes, clicks or gaps were found, and pitch was
within 2 cents for 90% of notes at 90 BPM. The tone was within 2 dB of round 6
from 500 Hz to 8 kHz. Not tried: a real phone, Safari, Firefox.

- **A pitch tracker can be fooled** by very short notes and by the old note's ring. Look
  at the spectrum before changing a slide.
- **Compare renders in the same Sa and at the same loudness.** The listening sets are in D♯;
  the app starts in C♯.
- **Tuning to a few cents is not enough** for seamless joins: at 5 cents off, high
  overtones drift out of step within a tenth of a second.
- **Keep the ring low.** The room belongs about 20 dB under the direct sound.

The test tools (`render.mjs` plays the app's engine to a WAV, `check.py` checks it) are in
`local-files/local-audio/sarangi-demo-7-app/work/`.

## What would improve it most

A short session with a sarangi player: each swara held for 5 seconds, then each step in
the list that `node scripts/sarangi/steps.mjs` prints, slow and quick, with Sa on D♯, dry
and close, without tanpura or tabla. The same build could use it directly.

## Where things are

- Source recordings (not in the repo): `local-files/local-audio/sarangi/`. Keep a backup:
  the samples cannot be rebuilt without them.
- Every listening set, with its scripts: `local-files/local-audio/sarangi-demo` to
  `sarangi-demo-6`. `sarangi-demo-7-app` is the app's own sound beside round 6.
- Detailed research notes (not in the repo): `research_notes/Natural sarangi lehra sound/`, where
  `listening_sample.md` logs each round.
