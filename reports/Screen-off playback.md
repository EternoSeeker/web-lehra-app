# Playing with the screen off (2026-12-17)

**Status: not tested, not built.** The owner asked whether the app plays with the
screen off. Nothing in it handles that case. This note keeps what was found, for
when the work is picked up.

## When it matters

While playing, the app holds a screen wake lock (`src/hooks/useWakeLock.ts`), so
the screen does not sleep by itself. What is at stake is the power button and
switching to another app.

## What the code does now

- Beats are scheduled only 0.12 s ahead (`lookahead`, `src/audio/scheduler.ts`),
  from a 25 ms timer in a worker (`src/audio/ticker.ts`). If the phone holds the
  timer back, expect gaps, then beats bunched together as the scheduler catches up.
- The `AudioContext` is created with `latencyHint: 'interactive'`
  (`src/audio/engine.ts`).
- No Media Session: no play/stop on the lock screen.
- No `navigator.audioSession`, and all sound goes through Web Audio, with no
  `<audio>` element.

## What others report

From developers' bug reports and release notes, seen as search summaries. No Apple,
Chrome or Android documentation was found, and nothing was tried on a device.

**iPhone:** expect it to stop on lock.

- iOS suspends a Web Audio context when the screen locks, in home-screen apps too
  ([feishin #2769](https://github.com/jeffvli/feishin/issues/2769)).
- Some ask for `navigator.audioSession.type = 'playback'` (WebKit only) to keep it
  going. To be confirmed on a real iPhone.
- From general knowledge, not from that search: Web Audio is also muted by the
  silent switch unless the audio session is set to playback.

**Android:** uncertain.

- With `latencyHint: 'interactive'`, one project saw audio stop 10 to 15 s after the
  screen went off on battery, and fixed it with `'playback'`
  ([LocalJam v2026.10.145](https://github.com/aawc/LocalJam/releases/tag/v2026.10.145)).
  One developer's diagnosis.
- Another saw Android mute Chrome in the background; Web Audio alone also gave no
  lock-screen controls
  ([bookorbit #2124](https://github.com/bookorbit/bookorbit/issues/2124)).

## To test as it is

On a real phone, on battery: press Play with the tanpura and tabla on, lock the
screen, and listen for several minutes. Repeat after switching to another app, and
on iPhone with the silent switch on. Try the browser and the installed app.

## What to try, in order

1. Schedule further ahead while the page is hidden (a second or two), and go back to
   the short lookahead when it shows again. Check tempo changes, stop, and the laya
   trainer, which all act on beats not yet scheduled.
2. `navigator.audioSession.type = 'playback'`, where it exists.
3. A `'playback'` latency hint. Check that taps and the display stay in time.
4. Media Session metadata and play/stop handlers.
5. If iPhone still stops: send the mix through an `<audio>` element
   (`MediaStreamAudioDestinationNode`). No report confirming this was found.

None of this is sure to work on iPhone. Each step needs a check on a real device.
