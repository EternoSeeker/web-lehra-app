# Lehra

Browser lehra player (React, TypeScript, Vite, Web Audio). See `README.md` for
features, notation and how the audio code is laid out.

## Commands

```bash
npm run dev            # http://localhost:5173
npm test               # unit tests (Node, no Web Audio: keep logic pure)
npm run build          # type-check and build
npm run harmonium:build  # rebuild the harmonium samples (needs ffmpeg)
npm run instruments:build  # rebuild sitar and piano samples (needs ffmpeg)
npm run tabla:build      # rebuild the tabla strokes (needs ffmpeg)
npm run sarangi:build    # rebuild the sarangi (Python, ffmpeg, about 10 min); needed when a lehra changes
npx vite preview --base /web-lehra-app/   # try the production build; --base is needed
```

## Lehra notes

The lehra's notes are not shown anywhere, and there is no switch for them (the
owner, 2026-12-17). The lehras are still written in swaras in `src/data/lehras.ts`.

## Offline

The owner requires the site to work with no connection (2026-12-13). `npm run
build` writes `dist/sw.js` (`scripts/service-worker.js`), which keeps every built
file on the device, so anything the app needs must be served by the app itself,
not loaded from another site.

## Decisions

When the owner decides to drop, replace or change the default of something, note
it in `local-files/decisions.md`: what, why, and how to bring it back. That file
is git-ignored; never commit it.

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
- One sound: six single-string plucks in `public/samples/tanpura/`, committed
  (`tanpuraPlucks.ts`), played one by one. Round of 6 s by default, slider
  4.5–7.5 s. They come from swarlaya-music.vercel.app, which the owner says is
  their own project.
- The synth and the looped ragajunglism.org recordings were both removed
  (2026-12-13). `local-files/decisions.md` says how to restore the recordings;
  they have no confirmed licence.
- The owner had all credit lines removed from the app (2026-12-12), the
  tanpura's included. Credits stay in `README.md` and the `LICENSE.txt` files.
- Checked in headless Chrome only: the app itself has not been heard on a real
  device.
- Background: `reports/Tanpura sound samples and plan.md`, written before the
  implementation, so this section is newer where they differ.

## Harmonium samples (2026-12-05)

- Recorded sound only (the Synth button was removed, 2026-12-13; the synth voice
  is just the fallback). `public/samples/harmonium/` (about 2 MB) is built
  from a CC0 Freesound pack (see `README.md`) and committed to the repo. The app
  and its tests need these files.
- Built from the 128 kbps public previews. The original WAVs need a Freesound login.
- Checked offline only (ffmpeg and Python): not yet heard in any browser.
- Note flow (2026-12-17): legato, bellows swell and light phrasing
  (`src/audio/harmoniumPhrasing.ts`). The owner approved it from offline renders and
  asked for the harmonium only: similar changes tried on the sitar and piano were not
  taken, so leave those two as they are.

## Sitar and piano (2026-12-08)

- Built by `scripts/build-instruments.mjs` from CC0 sources (see `README.md`) and
  committed under `public/samples/`.
- The owner chose these by ear from offline renders. Santoor and others were
  rejected.
- The sitar's source is one contributor's set that its bank marks as untested.
- Piano: the owner picked the Steinway grand over a Yamaha upright. Accordion and
  clarinet were set aside for now.
- Violin and flute were removed (2026-12-13); `local-files/decisions.md` says how
  to restore them.

## Sarangi (2026-12-14)

- **Read `reports/Sarangi lehra playbook.md` before any sarangi work**: what the owner
  liked and rejected over six listening rounds, why, and how the build works.
- Cut from 14 recordings of the Swaralaya site, the owner's own project; the owner
  confirmed the rights on 2026-12-14. The first research report and `research_notes/`
  are kept uncommitted. The sources are only in
  `local-files/local-audio/sarangi/` (git-ignored).
- Steady notes and slides must come from real playing: drawn slides and plainly
  sped-up notes were rejected by ear.
- `public/samples/sarangi/` covers only the steps the current lehras play. A new or
  changed lehra may need a rebuild; `npm test` says so.
- The owner approved the sixth listening set ("mostly there"), which was a fixed
  render. The app's version joins the same kind of pieces live and is refined further:
  checked by measurement in headless Chrome. The owner had it published on 2026-12-14.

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
- Ektaal was added with it. Its drafted Yaman lehra has since been removed
  (2026-12-13); its lehra is now the owner's Kedar.
- Checked in headless Chrome only (timing, tuning, layout): the app itself has not
  been heard on a real device.

## Open items

- The chakra's timing against the sound (`src/audio/displayTime.ts`, 2026-12-17) was
  measured in headless Chrome only, from the browser's own report of audio output:
  not yet watched on a real phone, a 60 Hz screen, Safari, Firefox or Bluetooth.
- Playing with the screen off is not handled or tested. Read
  `reports/Screen-off playback.md` before working on it.
- The installed app (manifest, install card) and the phone layout (`.app.phone`,
  `src/styles/phone.css`) were checked in headless Chrome only (2026-12-17): not yet
  installed or used on a real phone, Android or iPhone. That includes the view an
  installed app shows after 20 s without a touch (`useAwayView`).
- `npm run images:build` writes the icons, then fails on the link preview card: it
  looks for a `body::before` pattern that `theme.css` no longer has.
- Offline use was checked in headless Chrome, on the deployed site too
  (2026-12-13): not on a real phone or Safari.
- Listen on a real phone, Safari and Firefox (only headless Chrome was tested).
- The riyaz tools (count-in, stop on sam, laya trainer) were checked in headless
  Chrome only: not yet heard.
- The full-screen practice view (F) was checked in headless Chrome at desktop, phone
  and landscape-phone sizes only: not yet on a real phone, Safari or Firefox, and the
  browser's own full screen (not just the overlay) was not exercised.
- The Android plan is on the local branch `docs/android-plan`, not pushed and
  behind `main`. It still says all sound is synthesized.
