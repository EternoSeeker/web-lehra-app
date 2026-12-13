# Lehra

Browser lehra player (React, TypeScript, Vite, Web Audio). See `README.md` for
features, notation and how the audio code is laid out.

## Commands

```bash
npm run dev            # http://localhost:5173
npm test               # unit tests (Node, no Web Audio: keep logic pure)
npm run build          # type-check and build
npm run tanpura:fetch  # local copies of the recordings for the dev server (~1 GB)
npm run harmonium:build  # rebuild the harmonium samples (needs ffmpeg)
npm run instruments:build  # rebuild violin, sitar, flute, piano samples (needs ffmpeg)
npm run tabla:build      # rebuild the tabla strokes (needs ffmpeg)
npx vite preview --base /web-lehra-app/   # try the production build; --base is needed
```

## Offline

The owner requires the site to work with no connection (2026-12-13). `npm run
build` writes `dist/sw.js` (`scripts/service-worker.js`), which keeps every built
file on the device, so anything the app needs must be served by the app itself,
not loaded from another site. Recorded tanpura is the one exception.

## Git

- Commit and push only when asked. No `Co-Authored-By` trailer.
- The repo is public, and every push to `main` deploys to GitHub Pages.
- Never commit unlicensed audio or local test recordings (`local-files/local-audio/` is
  ignored). CC0 audio that the app needs, such as `public/samples/harmonium/`,
  may be committed.
- Never commit files containing local paths or personal details.

## Tanpura: where things stand (2026-12-13)

- The middle (jodi) Sa strings run from A = 110 Hz to G♯ = 207.65 Hz
  (`tanpuraSaFrequency`). The lehra Sa is separate; on G♯ the two are in unison.
- Two sounds, **Recorded** (default) and **Plucked**. The owner had the synth
  removed altogether, after choosing the plucked sound by ear from offline renders.
- Recorded: loaded by the visitor's browser from ragajunglism.org
  (`src/audio/samples/`, `tanpuraRecorded.ts`). Plucked strings stand in for Ni and
  for a recording that fails to load. While one loads there is silence, unless
  plucked strings are already sounding in that tuning.
- Plucked: six single-string plucks in `public/samples/tanpura/`, committed
  (`tanpuraPlucks.ts`), played one by one. Round of 6 s by default, slider
  4.5–7.5 s (the owner asked for slightly slower, slightly adjustable). They come
  from swarlaya-music.vercel.app, which the owner says is their own project
  (2026-12-13), and asked for the files to be committed.
- The owner had all credit lines removed from the app (2026-12-12), the
  tanpura's included. Credits stay in `README.md` and the `LICENSE.txt` files.
- No licence has been confirmed for Recorded. The owner has emailed George
  Howlett (ragajunglism; he did not record the originals) and is waiting for a
  reply. If permission is refused, remove the recorded sound. Never commit its
  audio, and keep it out of any Google Play build until permission is in writing.
- The app's plucked sound was checked in headless Chrome only.
- Background and plan: `reports/Tanpura sound samples and plan.md`. It was written
  before the implementation, so this section is newer where they differ.

## Harmonium samples (2026-12-05)

- Recorded sound is the default; `public/samples/harmonium/` (about 2 MB) is built
  from a CC0 Freesound pack (see `README.md`) and committed to the repo. The app
  and its tests need these files.
- Built from the 128 kbps public previews. The original WAVs need a Freesound login.
- Checked offline only (ffmpeg and Python): not yet heard in any browser.

## Violin, sitar, flute, piano (2026-12-08)

- Built by `scripts/build-instruments.mjs` from CC0 sources (see `README.md`) and
  committed under `public/samples/`.
- The owner chose these by ear from offline renders, including the flute at the
  harmonium's pitch (not an octave up). Santoor and others were rejected.
- The sitar's source is one contributor's set that its bank marks as untested.
- Violin: the owner picked smooth bowing without slides, left microphone only and
  C5/C♯5 from the E5 recording, over slides and extra room.
- Piano: the owner picked the Steinway grand over a Yamaha upright. Accordion and
  clarinet were set aside for now.

## Tabla (2026-12-12)

- Plays the theka from CC0 single strokes by mmiron (`public/samples/tabla/`,
  committed). Off by default.
- The owner approved the sound from offline renders and left the choice of strokes
  to Claude. `tin` is the recordist's `tas_3`: no stroke is labelled "tin".
- Tabla Sa: E lowest (164.8 Hz), rising to D♯ highest (311.1 Hz), as the owner
  asked. This differs from the lehra and tanpura ranges.
- Sam is struck harder in every taal, and Teental's matras 4, 8 and 16 more
  lightly (`lightMatras`), as the owner described. The lehra is accented on sam
  too (`src/audio/accent.ts`). The owner asked for more after a first, subtler
  version.
- The panel picture is a CC0 rendering: the owner wants one that needs no
  attribution.
- Ektaal and its Yaman lehra were added with it. The lehra is a draft written for
  the app, not yet judged by ear.
- Checked in headless Chrome only (timing, tuning, layout): the app itself has not
  been heard on a real device.

## Open items

- Offline use was checked in headless Chrome with a preview build only: not on a
  real phone or Safari, and not on the deployed site.
- Listen on a real phone, Safari and Firefox (only headless Chrome was tested),
  especially G♯ with Ma (E recording raised 4 semitones) and the loop join.
- The riyaz tools (count-in, stop on sam, laya trainer) were checked in headless
  Chrome only: not yet heard.
- The full-screen practice view (F) was checked in headless Chrome at desktop, phone
  and landscape-phone sizes only: not yet on a real phone, Safari or Firefox, and the
  browser's own full screen (not just the overlay) was not exercised.
- The Android plan is on the local branch `docs/android-plan`, not pushed and
  behind `main`. It still says all sound is synthesized.
