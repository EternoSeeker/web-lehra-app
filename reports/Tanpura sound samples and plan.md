# Fix the synth, then add recordings

> Research written on 2026-12-05, before any code changed. The pitch change (Phase 1) and a recorded tanpura loaded from ragajunglism.org have since been implemented, against this report's licence advice. See `CLAUDE.md` for the current state.

**Do not bundle the ragajunglism.org tanpuras: no licence covers them, and the site's author does not know who recorded the originals.** The search of other sites found real tanpura recordings under CC0 and CC BY 4.0, but no complete, clean, licensed acoustic set for all 12 keys from A2 (110 Hz) to G♯3 (207.65 Hz). The best route is staged: fix the pitch mapping, repair obvious faults in the current synthesizer, audition the licensed recordings, add the ones that pass as a "Recorded" sound, and commission an original recording if you want all 12 keys from real instruments. The pitch request is almost met already: on the working assumption that A2–G♯3 means the tanpura's two middle Sa strings, **only G♯ is outside the range today** (103.83 Hz instead of 207.65 Hz). The synthesizer has clear room to improve, starting with the fact that **both middle Sa strings play the same audio buffer**. Nothing in this research was judged by ear, so every statement about how something sounds needs your listening test. This is a plan only, and no project source file was changed.

## The current drone repeats one dry waveform per string

Each tanpura string is a 7-second mono buffer of exactly harmonic sine partials, with simple decays, one boost band sweeping down the harmonics to imitate the jawari (the buzz from the curved bridge), and a 25 ms noise burst for the pluck ([synth code](../src/audio/instruments/tanpuraSynth.ts)). Every pluck replays that buffer with only a 0–10% level change and exact timing. The second Sa string is nominally 1.2 cents sharp, but the cache reuses any buffer within 60 cents, so **the "pair" is one rendered buffer played twice** ([playback code](../src/audio/instruments/tanpura.ts#L37-L61)). At the default C♯ the second copy arrives nearly out of phase on the fundamental, which partly cancels it. The output goes straight to the mixer with no body filter, stereo or reverb ([engine](../src/audio/engine.ts#L79-L81)), although the harmonium beside it has all three. A 48-partial cap also limits the low Sa string to about 3.3 kHz at C♯. These are likely causes of an artificial sound, inferred from code and computed spectra. The tanpura files have not changed since the first commit.

A real tanpura's identity comes from the strings repeatedly grazing the bridge, which keeps feeding a band of upper partials whose centre falls over several seconds ([van Walstijn and Chatziioannou](https://pureadmin.qub.ac.uk/ws/files/10528686/isma14a.pdf)). The radiated sound also appears to swell over about the first 500 ms, and the body radiates the fundamental weakly ([DAFx-16 paper](https://pureadmin.qub.ac.uk/ws/files/94023894/25_DAFx_16_paper_08_PN.pdf)). That points to the changes with the best expected payoff: **a soft swelling attack, a weaker fundamental, a richer moving formant, long overlapping tails, two independently rendered Sa strings, a few variants per string, slight timing jitter, body filtering, gentle panning and a small room**. The jitter, panning and reverb amounts proposed below are engineering starting points, not published tanpura values.

Better synthesis has a further route. The same DAFx-16 paper publishes a stable string model with bridge and thread contact, including parameters for a C3 steel string ([paper](https://pureadmin.qub.ac.uk/ws/files/94023894/25_DAFx_16_paper_08_PN.pdf)). Rendering it in a background Worker would give exact tuning for any key with no download and no sample licence. It is real development work: the authors' earlier model did not reproduce the full effect of moving the thread ([ISMA 2014](https://pureadmin.qub.ac.uk/ws/files/10528686/isma14a.pdf)), and no browser benchmark was found. Implement from the paper instead of copying the visible open-source tanpuras, since [Tambura](https://github.com/olilarkin/Tambura/blob/master/Tambura.dsp) declares GPL and [Swarana](https://github.com/yoursmusicallysanjay/Swarana) is AGPL.

## The ragajunglism.org files are off limits without the original owner

The [tanpura page](https://ragajunglism.org/ragas/tanpuras/) offers **26 MP3s of about 25 minutes each (13 Pa-Sa-Sa-Sa and 13 Ma-Sa-Sa-Sa), about 60 MB apiece and 1.56 GB in total**. They are not 26 recordings. The author, George Howlett, says he speed-shifted two source recordings to cover the keys and applied EQ. He received both through informal sharing among online learners, says they had long lost their metadata, and later noticed that the Ma source matches a file in Matt Rahaim's collection ([page](https://ragajunglism.org/ragas/tanpuras/)). Rahaim's own page offers "free mp3s" as practice substitutes but states no recordist and no licence ([Rahaim](https://www.matthewrahaim.com/tanpura_recordings)).

No licence or reuse terms for the audio were found on the pages checked. "Open-access", "ad-free" and "non-commercial" describe how the author runs his site ([about](https://ragajunglism.org/ragas/about/)) and grant no right to bundle, loop, pitch-shift or sell. Without a licence, others generally cannot copy, distribute or modify a work ([choosealicense.com](https://choosealicense.com/no-permission/), written about software), and Google Play bans infringing apps and can demand evidence of rights ([Play policy](https://support.google.com/googleplay/android-developer/answer/9888072)). Streaming the files from his server, or adding a credit line, does not fix this. You can practise with them and link users to the page. This is a factual audit, not legal advice.

| Question | Finding |
|---|---|
| Use in the web or Android app? | **No**, on the available evidence |
| Coverage of A2–G♯3, Pa set | 9 of 12; F♯3, G3 and G♯3 are missing ([page](https://ragajunglism.org/ragas/tanpuras/)) |
| Coverage of A2–G♯3, Ma set | 8 of 12; F3, F♯3, G3 and G♯3 are missing |
| Ni first string | Not among the 26 files |
| Measured quality (2 files only) | Sa about 1 and 3 cents sharp, and stable; fades at both ends; repeated material ([A, Pa](https://ragajunglism.org/wp-content/uploads/2020/03/a-tanpura-thick.mp3), [E, Ma](https://ragajunglism.org/wp-content/uploads/2021/02/E-Tanpura-B5-SaMa-2021.mp3)) |
| Possible defect | A prominent 134.9 Hz tone in the E Ma file that matches neither string; mains hum in the source is an unverified explanation |

The only way to change the verdict is written permission from whoever recorded each original. Howlett could at most license his own edits. Ask him through the [contact page](https://ragajunglism.org/home/contact/), and Rahaim through [his site](https://www.matthewrahaim.com/), who made the recordings, and request a worldwide, perpetual grant covering web and Android distribution, offline bundling, editing, pitch-shifting and commercial use. Nobody has been contacted.

## Licensed recordings exist, but real instruments thin out above D♯3

Freesound was the one source found with verifiably licensed acoustic tanpura audio. CC0 allows commercial use without permission ([CC0](https://creativecommons.org/publicdomain/zero/1.0/)). CC BY 4.0 does too, provided you credit the author, link the licence, state your changes and add no legal or technical restrictions on the licensed material ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)).

| Source | Licence | What it contains | Verdict |
|---|---|---|---|
| sankalp acoustic [4](https://freesound.org/people/sankalp/sounds/153263/), [5](https://freesound.org/people/sankalp/sounds/153265/), [8](https://freesound.org/people/sankalp/sounds/153253/), [9](https://freesound.org/people/sankalp/sounds/153264/) (part of a series of 12) | CC BY 4.0 | Large tanpura at about C♯3; nos. 4–9 cover Pa, Ma, Ni and Dha; 10–72 s | **Usable; first choice** |
| sankalp acoustic [10](https://freesound.org/people/sankalp/sounds/155272/), [11](https://freesound.org/people/sankalp/sounds/155273/), [12](https://freesound.org/people/sankalp/sounds/155274/) | CC BY 4.0 | Sa about 235.7 Hz (measured); Pa and Ma; 46–48 s; high-resolution originals | **Usable**, shifted down for upper keys |
| [sankalp "Tanpura 10"](https://freesound.org/people/sankalp/sounds/153262/) | CC0 | C♯3, Pa, 133 s; uneven level | Usable |
| [marvman](https://freesound.org/people/marvman/sounds/35394/) | CC0 | C3, 66 s; level varies widely, including starts and stops | Usable after editing |
| [psuess](https://freesound.org/people/psuess/sounds/194435/) | CC0 | Sa about 121 Hz (below B2), Pa, 82 s, 24/96; noticeable noise floor | Usable after cleanup |
| [sankalp electronic pack](https://freesound.org/people/sankalp/packs/9600/) | CC BY 4.0 | Raagini electronic box at A2, C3, D3, E3, F♯3; Pa, Ma, Ni (no Ma at F♯) | Fallback; not acoustic, and the maker's rights in the sound are unclear |
| [luckylittleraven](https://freesound.org/people/luckylittleraven/packs/23512/), [Kaczinski](https://freesound.org/people/Kaczinski/sounds/506312/) | CC0 | C♯ and E♭ material from a hybrid instrument and an 8-string tambura; the former is quiet and noisy | Secondary |
| [MieliTietty](https://freesound.org/people/MieliTietty/packs/30158/) | CC0 | Single plucks on natural notes, plus effected sounds | Raw material for a per-string experiment |
| [Internet Archive 12-pitch set](https://archive.org/details/tanpura-drone-12-pitches) | None stated | All 12 pitches, about 60 min each | **Do not use** |
| [swikar-napit/tanpura-web](https://github.com/swikar-napit/tanpura-web) | README claims MIT | 24 WAVs; the [file tags](https://raw.githubusercontent.com/swikar-napit/tanpura-web/HEAD/audio/a.wav) name another person and carry video-style titles | **Do not use** |
| [Saraga](https://github.com/MTG/saraga) | CC BY-NC | Concert audio | Do not use (non-commercial) |
| [Splice](https://splice.com/terms), [Evolution Series](https://www.evolutionseries.com/?p=80245) | Paid, restrictive | Terms bar passing on isolated samples or loops | Not without a custom licence |

By key, the picture is as follows. Shift distances are computed from stated or measured source pitches, in semitones. Two semitones is a reasonable working limit and three the outer one, based on general [multisampling advice](https://www.soundonsound.com/sound-advice/q-how-can-get-my-multisampled-synths-sound-more-even), not a tanpura listening test. Resampling also changes pluck speed and decay.

| Sa | Acoustic candidate for Pa tuning (shift) | Electronic pack, Pa (shift) |
|---|---|---|
| A2 | psuess (−1.65) | A (0) |
| A♯2 | psuess (−0.65) | A (+1) |
| B2 | psuess (+0.35) | C (−1) |
| C3 | marvman (0) | C (0) |
| C♯3 | sankalp C♯ (0) | C (+1) |
| D3 | sankalp C♯ (+1) | D (0) |
| D♯3 | sankalp C♯ (+2) | D (+1) |
| E3 | sankalp C♯ (+3); or a short, ambiguous [CC0 "E" file](https://freesound.org/people/iluppai/sounds/148850/) about 30 cents flat | E (0) |
| F3 | E♭ sources (+2), non-standard instruments | E (+1) |
| F♯3 | E♭ sources (+3) or sankalp 10–11 (−4.2) | F♯ (0) |
| G3 | sankalp 10–11 (−3.2) | F♯ (+1) |
| G♯3 | sankalp 10–11 (−2.2) | F♯ (+2) |

**Standard acoustic instruments cover A2–D♯3 within two semitones; E3–G♯3 are the weak zone.** The electronic pack is the only licensed material identified that reaches every key within two semitones for Pa and Ni; its Ma tuning needs +3 at G3 and +4 at G♯3. The acoustic candidates also mix instruments and rooms, and Ma and Ni coverage is thinner than the Pa table suggests: acoustic Ni exists only at C♯3. All analysis used lossy previews. Original downloads need a Freesound login, and noise, clipping, tuning drift and loop seams remain unchecked on the originals.

A commissioned recording solves coverage, consistency and rights together. Twelve keys in Pa, Ma and Ni make 36 takes, realistically on two instrument sizes. A rough estimate for India is **₹20,000–60,000**, not a quote: it rests on one non-tanpura-specific [studio listing](https://m.indiamart.com/swaranjali-studio-lucknow) (₹1,000 per hour) plus assumed player and editing fees. An engineer's account of [recording tanpura](https://www.soundonsound.com/people/sai-shravanam-recording-indian-music) stresses microphone distance, a wood-treated room and time for the instrument to settle. Get a signed licence from player and engineer covering app distribution, commercial use, editing and pitch-shifting.

## Only G♯ must move to meet A2–G♯3

**Assumption: "A2 to G♯3" refers to the tanpura's middle (jodi) Sa strings, and the change applies to the tanpura only, so the lehra does not move.** The low Sa (kharaj) sits one octave below the jodi and the first string between them, the layout used in the [DAFx-16 model](https://pureadmin.qub.ac.uk/ws/files/94023894/25_DAFx_16_paper_08_PN.pdf) and in [standard tuning](https://en.wikipedia.org/wiki/Tanpura). Today the app sets the jodi an octave below the lehra Sa ([code](../src/audio/instruments/tanpura.ts#L12-L16)), which already gives A2–G3 for 11 keys but G♯2 for G♯.

All values below are in Hz, computed with A4 = 440 as Sa = 110 × 2^(n/12). "ET" is equal temperament; "just" uses pure ratios to Sa (Pa 3/4, Ma 2/3, Ni 15/16 of the jodi). Pluck order is first string, Sa, Sa, kharaj. Ni here is shuddha Ni, as in the app.

| Sa (both jodi strings) | Kharaj | Pa ET | Pa just | Ma ET | Ma just | Ni ET | Ni just |
|---|---|---|---|---|---|---|---|
| A2 **110.00** | 55.00 | 82.41 | 82.50 | 73.42 | 73.33 | 103.83 | 103.13 |
| A♯2 **116.54** | 58.27 | 87.31 | 87.41 | 77.78 | 77.69 | 110.00 | 109.26 |
| B2 **123.47** | 61.74 | 92.50 | 92.60 | 82.41 | 82.31 | 116.54 | 115.75 |
| C3 **130.81** | 65.41 | 98.00 | 98.11 | 87.31 | 87.21 | 123.47 | 122.64 |
| C♯3 **138.59** | 69.30 | 103.83 | 103.94 | 92.50 | 92.39 | 130.81 | 129.93 |
| D3 **146.83** | 73.42 | 110.00 | 110.12 | 98.00 | 97.89 | 138.59 | 137.66 |
| D♯3 **155.56** | 77.78 | 116.54 | 116.67 | 103.83 | 103.71 | 146.83 | 145.84 |
| E3 **164.81** | 82.41 | 123.47 | 123.61 | 110.00 | 109.88 | 155.56 | 154.51 |
| F3 **174.61** | 87.31 | 130.81 | 130.96 | 116.54 | 116.41 | 164.81 | 163.70 |
| F♯3 **185.00** | 92.50 | 138.59 | 138.75 | 123.47 | 123.33 | 174.61 | 173.43 |
| G3 **196.00** | 98.00 | 146.83 | 147.00 | 130.81 | 130.67 | 185.00 | 183.75 |
| G♯3 **207.65** | 103.83 | 155.56 | 155.74 | 138.59 | 138.43 | 196.00 | 194.67 |

Keep equal temperament as the default. The lehra harmonium is equal-tempered ([code](../src/music/swara.ts#L78-L80)), and just Ni would sit about 12 cents below its Ni. Offer just intonation as an option: at C♯, equal-tempered Ni produces a roughly 14 Hz beat between upper partials of Ni and Sa, while Pa and Ma differ by only about 2 cents between the two systems. The second jodi string should stay slightly detuned (1.2 cents today, 110.08 Hz at A2).

The G♯ change has a musical side effect: for that key the tanpura's Sa will be in unison with the lehra Sa (207.65 Hz), not an octave below. The range also favours low voices. Female singers usually sit about a fifth above male singers ([tanpura reference](https://en.wikipedia.org/wiki/Tanpura)), and an informal [Sa survey](https://ragajunglism.org/ragas/instruments/sa-survey/) clusters female khayal at G♯, A and A♯. Reading those as G♯3–A♯3, which is an inference since the survey gives no octaves, this mapping puts A and A♯ an octave below such a singer. A later "high register" switch would fix that. In the lowest keys the kharaj (55–70 Hz) will be largely inaudible on phone speakers, so its upper partials matter.

If you instead meant **the app's main Sa** (lehra included) should run 110–207.65 Hz, the plan's first phase changes substantially. Only G♯ is in that range today. The lehra, saved settings, Sa selector and tests must change, and the harmonium needs retuning: on the lowest Desh note at A2 its bass reed falls to 51.9 Hz, below its [65 Hz high-pass](../src/audio/instruments/harmonium.ts#L121-L127), and it loses much of its brightness. The tanpura would then probably use the main Sa itself as the jodi, giving exactly the table above; keeping it an octave lower would put the kharaj at 27.5–51.9 Hz. Adding a register selector is safer than removing the current 220–392 Hz range.

## Ship tuning and synth fixes first, recordings second

The code is ready for this: the tanpura sits behind a small [`Instrument` interface](../src/audio/instruments/types.ts), and a static Vite build deployed to [GitHub Pages](../.github/workflows/deploy.yml) can serve audio files. Type-check and all 53 existing tests passed during the analysis. Every phase should end with `npm test` and `npm run build` passing.

### Phase 1: map the tanpura to A2–G♯3

The mapping must use the key index, not a frequency threshold, because fine tuning makes the range edges overlap by an octave (A −50 cents is 106.87 Hz; G♯ +50 cents is 213.74 Hz).

```ts
// jodi Sa: A = 110 Hz ... G# = 207.65 Hz (saIndex 0 = C, 9 = A)
export function tanpuraSaFrequency(saIndex: number, cents = 0): number {
  const n = (((Math.round(saIndex) - 9) % 12) + 12) % 12;
  return 110 * 2 ** ((n + cents / 100) / 12);
}
```

| File | Change |
|---|---|
| `src/music/swara.ts` | Add the function above; leave `saFrequency` alone |
| `src/audio/instruments/tanpura.ts` | `tanpuraStringFreqs` takes the jodi frequency and returns first, jodi, jodi, jodi/2; rename the player's `saHz` to `jodiHz` |
| `src/audio/engine.ts`, `src/App.tsx` | Add `tanpuraSaHz` to `EngineConfig`; use it for load and retune |
| `src/components/TanpuraPanel.tsx` | Show the tanpura Sa in Hz |
| `src/music/music.test.ts`, `src/audio/audio.test.ts`, `README.md` | Test all 12 keys and both fine-tune edges; update old tanpura expectations |

**Done when** A gives 110.00 Hz and G♯ gives 207.65 Hz, no key jumps an octave under fine tuning, lehra frequencies are unchanged, and a tuner app agrees on a real device. If you want just intonation, add it here as a setting in `settings.ts` with its own ratio tests.

### Phase 2: make the synthesizer sound less mechanical

| File | Change |
|---|---|
| `tanpura.ts` | Separate renders for the two Sa strings; 2–3 variants per string; about ±10–30 ms timing and ±1 dB level jitter with an injectable random source; 1–3 cents jodi detune; handle re-plucks of a ringing string; pick the nearest cached buffer |
| `tanpuraSynth.ts` | 0.3–0.5 s swell, weaker fundamental, richer moving formant, more partials on low strings, 10–12 s tails (longer than the 9 s maximum cycle) |
| New `src/audio/instruments/tanpuraFx.ts` | Gentle body high-pass and resonances, narrow per-string panning, reverb at about 10–25% wet; reuse `roomImpulse` from the harmonium |
| New `src/audio/instruments/tanpura.worker.ts` | Render off the main thread; debounce retuning while the fine-tune slider moves |

**Done when** tests show the two Sa buffers differ, jitter stays in bounds and output is finite without clipping; the first tap and key changes do not stall a mid-range phone; and you prefer the new sound in a level-matched comparison on phone speaker and headphones, including in mono. If it still falls short and recordings fail Phase 3, prototype the DAFx-16 model in the same Worker.

### Phase 3: audition the licensed recordings (decision gate)

Download the Freesound originals with your own login. Check each for noise, clipping, tuning and talk or bumps; cut a loop; and render shifted versions for the keys in the coverage table. Keep a provenance log with URL, author, licence and download date, since uploaders self-declare their licences. **Done when** every key and first string has a written verdict of "recorded", "synth" or "needs a new recording". No application code changes are needed. Skip Phase 4 if too little passes.

### Phase 4: add a "Recorded" sound using whole-cycle loops

The licensed acoustic drones are mainly continuous playing, so individual strings cannot be cleanly separated from the others' ringing. They need a loop player beside the existing per-pluck engine.

| File | Change |
|---|---|
| New `public/samples/tanpura/` and `CREDITS.md` | Approved loops only, with licence records; load through `import.meta.env.BASE_URL` |
| New `src/audio/samples/tanpuraManifest.ts` | File, root Hz, first string, loop start and end in seconds, pluck times, gain, author, URL, licence |
| New `src/audio/samples/pickSample.ts`, `loader.ts` | Nearest root with the right first string, maximum shift, lazy fetch and decode, small cache, errors |
| New `src/audio/instruments/tanpuraLoop.ts` | Looping player with 0.3–1 s crossfade on key changes; reports plucks for the string animation |
| `engine.ts` | Common tanpura interface (`start`, `stop`, `retune`, `tick`, `pluckAt`) for synth and loop players; handle loading and fall back to synth |
| `settings.ts`, `TanpuraPanel.tsx` | Synth or Recorded choice, loading state; disable the speed slider for loops and mark unavailable tunings |
| New `src/components/Credits.tsx` | Title, author, source, licence link and changes for each CC BY file |

Bake loops offline: cut whole pluck cycles, join them with a 0.5–2 s crossfade, match loudness near −20 to −18 LUFS and keep peaks below −1 dBTP (−3 dBTP for lossy files). Avoid MP3 for loops because of [encoder padding](https://en.wikipedia.org/wiki/Gapless_playback). Android supports [Opus and FLAC](https://developer.android.com/media/platform/supported-formats); test decoding and seams on each target browser, with an AAC or FLAC fallback where needed. The whole current build is about 1.46 MB, while 30–60 s loops at 128 kbps add roughly 0.5–1 MB each, so set a budget (10 MB is a sensible proposal). A 30 s mono loop occupies about 5.5 MiB once decoded, so load only what is selected.

**Done when** a manifest test confirms every file exists and every key and tuning resolves to an allowed sample or to synth; a failed load falls back silently to synth; no seam, bump or level jump is audible over 10 minutes; and credits are visible in the app.

### Phase 5: complete the set with an original recording (optional)

Commission both continuous cycles, which drop into Phase 4, and several isolated plucks of each string with long tails. The isolated plucks support a new `tanpuraSampler.ts` under the existing player, preserving the speed slider, first-string choice and animation. For shifts of one semitone or less, plan about 18 one-shot files; for two, about 13, before extra takes. **Done when** all 12 keys play from the new set in the agreed tunings, tuning has been checked per file, and the signed licence is on record.

### Phase 6: verify the Android release

The [Android plan](../ANDROID_PLAN.md#L15-L40) wraps the app in Capacitor, needs its own asset base path and expects offline use, so bundle the audio instead of streaming it. Update its statement and the README that all sound is synthesized. **Done when** both sounds work in airplane mode on a real phone and interruptions recover. If playback must continue with the screen off, treat that as separate work: a [Capacitor guide](https://capawesome.io/blog/how-to-play-audio-in-the-background-in-capacitor/) says reliable background audio needs native playback in a foreground service, and newer [Android rules](https://developer.android.com/about/versions/17/changes/bg-audio) need a full read before design.

### Decisions you need to make

| Decision | Recommendation |
|---|---|
| Does A2–G♯3 mean the tanpura's jodi Sa only? | Assumed yes; confirm before Phase 1 |
| Accept G♯ tanpura in unison with the lehra? | Accept, since your range requires it; check by ear |
| Add a high register (about A3–C4) for higher voices? | Later, if users need it |
| Default intonation | Equal temperament, with just as an option |
| Is an electronic-box recording acceptable? | Only as a labelled fallback, after asking about the maker's rights |
| Download size limit and future monetisation | About 10 MB of audio; use only CC0, CC BY or written commercial licences |
| Pay for an original recording? | Decide after the Phase 3 audition |
| Ask for rights to the ragajunglism sources? | Worth a message, but do not wait for it |
| Background playback in version 1? | No, as the Android plan already suggests |

## Conclusion

The limiting factors are different for each part of your request. Pitch is a small code change, provided the assumption holds. Realism has cheap, untried improvements in the existing synthesizer. Recordings are constrained by rights and coverage: a file being free to download says little about whether an app may ship it, and licensed tanpura audio was found as scattered instruments, not as a matched set.

That makes the synthesizer the permanent foundation, not a placeholder. It covers every key, tuning and speed offline, and recordings can replace it key by key as they pass your ear. The next two actions are to confirm what A2–G♯3 refers to and then audition the sankalp, marvman and psuess originals against the Phase 2 synth. That comparison, which no amount of file analysis can replace, should decide whether money goes into a commissioned recording or effort into a physical model.
