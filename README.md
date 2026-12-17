# Lehra Baithak · लहरा बैठक

A browser lehra (nagma) player for tabla and kathak riyaz: a looping melody in
the chosen taal, a tanpura drone, a tabla playing the theka, a metronome that
marks sam, tali and khali, and a large matra display.

The lehra can be played on harmonium, sarangi, sitar or piano, all from
recordings, with a harmonium voice synthesized in the browser as the fallback.
The tanpura is made of recorded single plucks, strung
together in the browser. The metronome is synthesized. Any Sa and tempo work.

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

## Offline use

The built app keeps itself on the device (about 8.5 MB: the page, fonts and every
sample), through a service worker. After one visit with a connection it opens and
plays without one.

A new deploy is fetched in the background during a visit and shows from the next
load. Only the files that changed are downloaded again. The dev server has no service worker; to try it, build and preview.

## On a phone

The app can be installed to a phone's home screen, where it opens full screen and
works offline. On a phone it offers this itself: an Install button in Android
Chrome and similar browsers, and instructions on iPhone and in Firefox. After
"Not now" it waits two weeks; an Install button stays at the top.

Phones also get their own layout: play and tempo stay at the bottom, above four
tabs (Taal, Laya & Sa, Sound, Riyaz). Tablets and computers are unchanged.

The installed app already fills the screen, so it has no Full screen button.
Left untouched for 20 seconds while playing, it shows the practice view by
itself, without controls; a tap anywhere goes back.

The icons are built from `public/favicon.svg` by `npm run images:build`.

## Recorded harmonium

Each reed plays a recording of its own key, C2 to D5, from the
[Harmonium pack](https://freesound.org/people/cabled_mess/packs/29512/) by
cabled_mess, cut from a recording by
[donyaquick](https://freesound.org/people/donyaquick/sounds/330410/) at Yale's
Euterpea Studio. Both are CC0 (public domain), so the app serves its own copies:
39 files, about 2 MB, in `public/samples/harmonium/`. Only the keys the current
lehra, Sa and reeds need are loaded.

```bash
npm run harmonium:build   # rebuild the samples (needs ffmpeg)
```

The build downloads the public MP3 previews. For better quality, download the
pack while logged in to Freesound, unzip the WAV files into
`local-files/local-audio/harmonium/` and run the build again.

- The build corrects each key's tuning, shortens its start from 0.1–0.2 s to a
  few hundredths of a second so quick phrases stay in time, evens out bellows
  swells and cuts a loop of 2–3.5 s.
- Bass and female reeds play the keys an octave below and above.
- Notes above D5 (the upper end of the lehra on high Sa, and much of the female
  reed) are one steady top key played faster.
- The synth plays any note whose recordings have not arrived.
- It is played with a light legato (`src/audio/harmoniumPhrasing.ts`): each key
  goes down as the last comes up, a repeated swara is lifted and struck again,
  the bellows swell and ease about every four matras, and the loudness rises a
  little into sam, with notes off the matra lighter. No note is moved in time.

## Sarangi

The sarangi does not strike separate notes: it slides from one to the next. So the
app holds two kinds of recording, in `public/samples/sarangi/`: a steady, looping
note for every swara, and real slides for every step that a lehra plays, such as
Re to Ga. As it plays, the app joins them: steady note, slide, steady note.

They are cut from 14 recordings of the
[Swaralaya lehra player](https://swarlaya-music.vercel.app/lehra), a project of this
app's owner. No licence for reuse elsewhere is stated.

```bash
pip install -r scripts/sarangi/requirements.txt
npm run sarangi:build   # rebuild the recordings (needs Python, ffmpeg and the sources)
```

- The build reads the lehras, so **run it after adding or changing one**. `npm test`
  fails if a lehra uses a note or a step that has no recording. It needs the source
  recordings in `local-files/local-audio/sarangi/`, which are not in this repo.
- Each slide starts a little before its matra and reaches the middle on it. Where
  there are several takes, those short enough for the tempo take turns.
- For other Sa the recordings are played faster or slower, and a filter keeps the
  resonance of the instrument's body where it was, so they do not sound sped up.
- A faint ring of sympathetic strings, tuned to Sa, is added in the app.
- How it was arrived at, what did not work and what to try next:
  `reports/Sarangi lehra playbook.md`.

## Sitar and piano

Both are Creative Commons 0 (public domain), so the app serves its own copies in
`public/samples/sitar/` and `piano/`.

- Sitar: contributed by Dr. Narayan Bhagawan Raikar to the
  [Discord SFZ GM Bank](https://github.com/sfzinstruments/Discord-SFZ-GM-Bank).
- Piano: a Steinway B grand from the
  [Versilian Community Sample Library](https://github.com/sgossner/VCSL).

```bash
npm run instruments:build   # rebuild the samples (needs ffmpeg)
```

- A recording every few notes; the notes between are the nearest one played
  faster or slower.
- Each note plays once and dies away. Both play at the harmonium's pitch.
- The harmonium synth plays any note whose recording has not arrived.

## Tabla

Switched on, the tabla plays the taal's theka in time with the lehra. It is built
from single strokes recorded by
[mmiron](https://freesound.org/people/mmiron/packs/8162/) on Freesound (CC0):
10 files, about 120 kB, in `public/samples/tabla/`.

```bash
npm run tabla:build   # rebuild the strokes (needs ffmpeg)
```

- `src/music/bols.ts` says which strokes make each bol, and where in the matra
  they fall (DhaGe is two halves, TiRaKiTa four quarters).
- The dayan (right drum) is tuned to Sa by changing its playback speed; the bayan
  plays as recorded.
- Tabla Sa runs from E (164.8 Hz), the lowest, up through B and C to D♯
  (311.1 Hz), the highest. The drum was recorded near C♯, so the lowest keys are
  slowed the most and ring longer.
- The next stroke on a drum silences the one still ringing, as the hand would.
- Sam is struck harder in every taal, and the lehra leans into it too
  (`src/audio/accent.ts`), then eases back. A taal can list `lightMatras`,
  which are struck more softly: Teental's Dha on matras 4, 8 and 16.
- The pack linked above has no ringing bayan stroke, so `ghe` comes from the same
  user's other uploads.
- The picture in the tabla panel is a rendering of a
  [tabla and dagga](https://commons.wikimedia.org/wiki/File:Tabla_y_duggi4.JPG)
  from Wikimedia Commons (CC0), cut out from its background
  (`src/assets/tabla.webp`).

## Tanpura

The tanpura plays one recorded pluck per string, at a pace you can set (4.5 to
7.5 seconds a round, 6 by default).

There are two sets of three strings, with Sa near C♯ (used up to E) and near G♯
(from F): six files, about 2 MB, in `public/samples/tanpura/`. They come from the
[Swaralaya lehra player](https://swarlaya-music.vercel.app/lehra), a project of
this app's owner. No licence for reuse elsewhere is stated.

- The first string is always the Pa pluck, retuned to Pa, Ma or Ni.
- Retuning is by playback speed, so a string rings longer on a lower Sa. The pace
  stays as set.

The picture in the tanpura panel is a
[Tanjore tambura](https://commons.wikimedia.org/wiki/File:Tanjore_T%C4%81mb%C5%ABra_(male)_MET_DP165287.jpg)
from The Metropolitan Museum of Art's open access collection (CC0), cut out from
its backdrop, laid on its side and mirrored (`src/assets/tanpura.webp`).

## Icons and link preview

`public/favicon.svg` is the icon. `favicon.ico`, `apple-touch-icon.png` and the
1200×630 link preview card `og-image.jpg` are built from it, the tanpura picture
and the app's fonts, and committed.

```bash
npm run images:build   # rebuild them (needs Chrome and ffmpeg)
```

The preview tags in `index.html` hold the live site's full address; change them
if the app moves.

## Features

- **Taals:** Teental (16), with two lehras in Desh and one each in Alhaiya
  Bilawal, Bhoop, Janasamohini, Bhinna Shadj, Pilu and Charukeshi; Ektaal (12),
  with a Kedar lehra that changes to its drut form from 160 BPM; Jhaptaal (10),
  with a Tilang lehra that does the same; and Rupak (7), with one lehra.
- **Display:** taal chakra with the current matra, bol, sam, tali and khali
  marks; full-cycle theka with bols; avartan counter; practice timer. The lehra's
  notes are not shown.
- **Laya:** 30–300 BPM by slider, typed value, ±1 or ±5, tap tempo, or ½× / 2×.
  Changes apply while playing.
- **Sa:** any of the 12 keys (also labelled safed/kali) plus ±50 cents of fine
  tuning. Lehra and tanpura follow it together; the tanpura's middle Sa strings
  stay between A (110 Hz) and G♯ (207.65 Hz).
- **Tanpura:** on/off separately from the lehra; first string Pa, Ma or Ni;
  speed control.
- **Tabla:** the theka in recorded strokes, on/off separately from the lehra and
  the metronome, tuned to Sa.
- **Metronome:** different sounds for sam (bell), tali (click), khali (low tok)
  and other matras (soft tick).
- **Riyaz:**
  - *Count-in:* clicks as long as the taal's longest vibhag before the first sam.
  - *Stop on sam:* after a number of minutes or avartans, finish on the next sam
    and hold it.
  - *Laya trainer:* start from sam at one tempo and step towards another every few
    avartans, changing on sam. Changing the tempo by hand or the taal or lehra
    ends it.
  - *Share:* copy a link that opens the same taal, instrument, lehra, tempo, Sa
    and first string.
- **Full screen:** a practice view with the chakra, current matra and bol, tempo
  with its laya name, avartan count (of the limit, when stopping after avartans),
  practice time, Sa, tanpura, the full theka and
  the settings in use (laya trainer, stop on sam, count-in). Play, tempo nudges, tap
  and the tanpura, tabla, metronome and lehra switches stay within reach. While playing,
  the controls fade out after a few seconds and return on any movement, touch or
  key; **Esc** or Exit leaves. It is an overlay, so it also works where the browser
  has no Fullscreen API (iPhone Safari), and it keeps the screen awake.
- **Instrument:** harmonium, sarangi, sitar or piano for the lehra.
- **Harmonium:** choose the reed banks for the lehra (bass, male, female, any
  combination), as with the stops on a hand harmonium.
- **Mixer:** volume for lehra, tanpura, tabla, metronome and master; lehra on/off.
- **Other:** settings saved in the browser; keyboard shortcuts; the screen stays
  awake while playing; works on phones.

| Key | Action |
|---|---|
| Space | Play / stop |
| ↑ / ↓ | Tempo ±1 |
| ← / → | Tempo ±5 |
| T | Tap tempo |
| D | Tanpura on/off |
| B | Tabla on/off |
| M | Metronome on/off |
| L | Lehra on/off |
| F | Full screen on/off |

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

Every bol in the theka needs an entry in `src/music/bols.ts`, for the tabla.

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

A lehra can have a second form for fast tempos, also one string per matra. It
takes over from the first sam at or above `fromBpm`:

```ts
drut: { fromBpm: 160, beats: ['S', 'R', 'G', 'M', 'R', 'S'] },
```

`npm test` checks that every lehra has exactly one entry per matra of its taal,
uses only notes in `ragaNotes`, and does not start with a hold. The first lehra
listed for a taal is that taal's default. For the sarangi, also run
`npm run sarangi:build` (see [Sarangi](#sarangi)).

The Jhaptaal (Tilang) lehra was composed for this app and is not a
traditional composition.

## How it works

- `src/audio/scheduler.ts`: lookahead scheduler. A Web Worker
  (`ticker.worker.ts`) ticks every 25 ms; each tick schedules beats that fall
  within the next 120 ms on the audio clock, so timing never depends on timer
  accuracy and continues in background tabs. Lehra and metronome share this one
  clock.
- `src/audio/engine.ts`: owns the `AudioContext`, mixer and instruments; turns
  each beat into metronome clicks, tabla strokes and lehra notes (sound only).
- `src/audio/displayTime.ts`: which beat the chakra and cycle grid show. It
  follows the browser's report of what is leaving the device, allows for the
  limiter's delay and looks one screen frame ahead.
- `src/audio/instruments/`: harmonium (looped recordings, or a synthesized
  sawtooth-like reed through a band-pass body, after the virtual harmonium at
  playthenote.com, with valve air noise and bellows drift; both have selectable
  reed banks slightly out of tune with each other and a small room), the sampled
  sitar and piano, the bowed sarangi, the plucked tanpura, and metronome clicks. Voices
  that strike each note implement the `Instrument` interface (`load`, `noteOn`, `stop`),
  so another can be added. The sarangi is given each note with its neighbours instead
  (`play`), because it starts sliding before the beat.
- `src/components/FocusView.tsx`: the full-screen practice view (`useFocusMode`
  opens it and the browser's full screen; `useIdle` fades its controls).
- `src/music/`: notation parsing, swara frequencies, taal structure and tap
  tempo. These are pure functions with unit tests.
