# Lehra

Browser lehra player (React, TypeScript, Vite, Web Audio). See `README.md` for
features, notation and how the audio code is laid out.

## Commands

```bash
npm run dev            # http://localhost:5173
npm test               # unit tests (Node, no Web Audio: keep logic pure)
npm run build          # type-check and build
npm run tanpura:fetch  # local copies of the recordings for the dev server (~1 GB)
npx vite preview --base /web-lehra-app/   # try the production build; --base is needed
```

## Git

- Commit and push only when asked. No `Co-Authored-By` trailer.
- The repo is public, and every push to `main` deploys to GitHub Pages.
- Never commit audio (`local-audio/` is ignored) or files containing local paths
  or personal details.

## Tanpura: where things stand (2026-12-05)

- The middle (jodi) Sa strings run from A = 110 Hz to G♯ = 207.65 Hz
  (`tanpuraSaFrequency`). The lehra Sa is separate; on G♯ the two are in unison.
- All visitors get recorded sound by default, loaded by their browser from
  ragajunglism.org (`src/audio/samples/`, `tanpuraRecorded.ts`). The synth is the
  alternative, the offline fallback and the only sound for a Ni first string.
- No licence has been confirmed. The owner has emailed the site's author, George
  Howlett, and is waiting for a reply. The author did not record the originals.
  If permission is refused, remove the recorded sound. Keep it out of any Google
  Play build until permission is in writing.
- Background and plan: `reports/Tanpura sound samples and plan.md`. It was written
  before the implementation, so this section is newer where they differ.

## Open items

- Listen on a real phone, Safari and Firefox (only headless Chrome was tested),
  especially G♯ with Ma (E recording raised 4 semitones) and the loop join.
- Recordings take several seconds to load, in silence. Idea: play the synth until
  the recording is ready.
- Synth improvements (report, Phase 2) are not done.
- The Android plan is on the local branch `docs/android-plan`, not pushed and
  behind `main`. It still says all sound is synthesized.
