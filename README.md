# Lehra · लहरा

A browser lehra (nagma) player for tabla and kathak riyaz: a looping melody in
the chosen taal, a tanpura drone, a metronome that marks sam, tali and khali,
and a large matra display.

The harmonium and metronome are synthesized in the browser with the Web Audio
API, and any Sa and tempo work. The tanpura plays recordings by default, with a
synthesized tanpura as the alternative and offline fallback.

**Live app:** https://eternoseeker.github.io/web-lehra-app/

Every push to `main` runs the tests, builds the app and publishes it to GitHub
Pages (`.github/workflows/deploy.yml`).

## Run

```bash
npm install
npm run dev      # http://localhost:5173
npm test         # unit tests
npm run build    # type-check and build to dist/ (static, host anywhere)
```

## Recorded tanpura

The default tanpura sound is a recording from
[Raga Junglism](https://ragajunglism.org/ragas/tanpuras/) (George Howlett),
credited in the tanpura panel. The visitor's browser loads about 6 MB per
recording directly from ragajunglism.org; this project hosts no copy.

**No licence was found for these recordings, and crediting the source does not
grant one.** Do not commit or re-host the audio; ask for permission before
relying on it.

The dev server plays local copies instead:

```bash
npm run tanpura:fetch   # 17 files, about 1 GB, into local-audio/ (git-ignored)
npm run dev
```

`npm run build` never includes the audio files.

- Only the first 6 MB of a file is read; a loop of 60–90 s is cut from it.
- Sa–Pa has recordings for A to F; F♯, G and G♯ are the F recording raised 1–3
  semitones. Sa–Ma has A to E; F to G♯ are E raised 1–4 semitones.
- There is no Ni recording, so Ni uses the synth.
- Raising a recording, or fine tuning it, also changes its speed. The speed
  slider only affects the synth, and the strings do not animate for recordings.

## Features

- **Taals:** Teental (16), Jhaptaal (10) and Rupak (7), with one lehra each.
- **Display:** taal chakra with the current matra, bol, sam, tali and khali
  marks; full-cycle notation with theka bols and sargam; avartan counter;
  practice timer.
- **Laya:** 30–300 BPM by slider, typed value, ±1 or ±5, tap tempo, or ½× / 2×.
  Changes apply while playing.
- **Sa:** any of the 12 keys (also labelled safed/kali) plus ±50 cents of fine
  tuning. Lehra and tanpura follow it together; the tanpura's middle Sa strings
  stay between A (110 Hz) and G♯ (207.65 Hz).
- **Tanpura:** on/off separately from the lehra; first string Pa, Ma or Ni;
  recorded or synthesized sound; speed control for the synth.
- **Metronome:** different sounds for sam (bell), tali (click), khali (low tok)
  and other matras (soft tick).
- **Harmonium:** choose the reed banks for the lehra (bass, male, female, any
  combination), as with the stops on a hand harmonium.
- **Mixer:** volume for lehra, tanpura, metronome and master; lehra on/off.
- **Other:** settings saved in the browser; keyboard shortcuts; the screen stays
  awake while playing; works on phones.

| Key | Action |
|---|---|
| Space | Play / stop |
| ↑ / ↓ | Tempo ±1 |
| ← / → | Tempo ±5 |
| T | Tap tempo |
| D | Tanpura on/off |
| M | Metronome on/off |
| L | Lehra on/off |

## Adding a taal

Add an entry to `src/data/taals.ts`:

```ts
{
  id: 'dadra',
  name: 'Dadra',
  nameDevanagari: 'दादरा',
  matras: 6,
  vibhags: [3, 3],            // must add up to matras
  marks: ['X', '0'],          // one per vibhag: 'X' sam, '0' khali, numbers for tali
  theka: ['Dha', 'Dhi', 'Na', 'Dha', 'Ti', 'Na'],
}
```

The first vibhag must be marked `X`, even for a taal like Rupak whose sam
falls on khali; the metronome plays the sam sound on beat 1.

## Adding a lehra

Add an entry to `src/data/lehras.ts` with one string per matra:

```ts
{
  id: 'dadra-yaman',
  taalId: 'dadra',
  name: 'Yaman lehra',
  raga: 'Yaman',
  ragaNotes: ['S', 'R', 'G', 'M', 'P', 'D', 'N'],
  beats: ['N', 'R', 'G', 'M', 'R', 'S'],
}
```

Notation:

| Write | Meaning |
|---|---|
| `S R G m P D N` | shuddha swaras (`m` is shuddha Ma) |
| `r g d n` | komal Re, Ga, Dha, Ni |
| `M` | tivra Ma |
| `S'` / `.N` | upper / lower octave (repeat the mark for two octaves) |
| `-` | hold the previous note |
| `"g m"` | two or more notes sharing one matra equally |

The same swara written twice in a row (`S S`, `"R R"`) is struck twice, with a
short break between; use `-` to sustain instead.

`npm test` checks that every lehra has exactly one entry per matra of its taal,
uses only notes in `ragaNotes`, and does not start with a hold. The first lehra
listed for a taal is that taal's default.

The Teental lehra is in raga Desh and the Rupak lehra in Khamaj. The Jhaptaal (Kirwani) lehra
is a simple draft written for this app, not a traditional composition.

## How it works

- `src/audio/scheduler.ts`: lookahead scheduler. A Web Worker
  (`ticker.worker.ts`) ticks every 25 ms; each tick schedules beats that fall
  within the next 120 ms on the audio clock, so timing never depends on timer
  accuracy and continues in background tabs. Lehra and metronome share this one
  clock.
- `src/audio/engine.ts`: owns the `AudioContext`, mixer and instruments; turns
  each beat into metronome clicks and lehra notes.
- `src/audio/instruments/`: harmonium voice (sawtooth-like reed through a
  band-pass body, after the virtual harmonium at playthenote.com, with
  selectable reed banks slightly out of tune with each other, valve air noise,
  bellows drift and a small room), additive-synthesis
  tanpura strings with a sweeping "jawari" band, and metronome clicks. Lehra
  and tanpura implement the `Instrument` interface (`load`, `noteOn`, `stop`),
  so a recorded-sample instrument can replace either one later.
- `src/music/`: notation parsing, swara frequencies, taal structure and tap
  tempo. These are pure functions with unit tests.
