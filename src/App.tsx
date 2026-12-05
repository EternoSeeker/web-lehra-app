import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { getLehra } from './data/lehras';
import { getTaal } from './data/taals';
import type { EngineConfig } from './audio/engine';
import { pickRecording } from './audio/samples/tanpuraRecordings';
import { saFrequency, tanpuraSaFrequency } from './music/swara';
import { TapTempo } from './music/tapTempo';
import { loadSettings, reducer, saveSettings } from './state/settings';
import { useEngine } from './hooks/useEngine';
import { useFrame } from './hooks/useFrame';
import { SHORTCUTS, useShortcuts } from './hooks/useShortcuts';
import { useWakeLock } from './hooks/useWakeLock';
import { TaalSelector } from './components/TaalSelector';
import { BeatChakra } from './components/BeatChakra';
import { Transport } from './components/Transport';
import { CycleGrid } from './components/CycleGrid';
import { TempoControl } from './components/TempoControl';
import { PitchControl } from './components/PitchControl';
import { TanpuraPanel } from './components/TanpuraPanel';
import { MetronomePanel } from './components/MetronomePanel';
import { Mixer } from './components/Mixer';

export default function App() {
  const [settings, dispatch] = useReducer(reducer, undefined, () => loadSettings());
  const taal = getTaal(settings.taalId)!;
  const lehra = getLehra(settings.lehraId)!;

  useEffect(() => saveSettings(settings), [settings]);

  const config = useMemo<EngineConfig>(
    () => ({
      taal,
      lehra,
      bpm: settings.bpm,
      saHz: saFrequency(settings.saIndex, settings.fineCents),
      saIndex: settings.saIndex,
      fineCents: settings.fineCents,
      lehraOn: settings.lehraOn,
      metronomeOn: settings.metronomeOn,
      tanpuraOn: settings.tanpuraOn,
      tanpuraSound: settings.tanpuraSound,
      tanpuraFirst: settings.tanpuraFirst,
      tanpuraCycle: settings.tanpuraCycle,
      reeds: settings.reeds,
      harmoniumSound: settings.harmoniumSound,
      volumes: settings.volumes,
    }),
    [taal, lehra, settings],
  );

  const { engine, playing, toggle, unlock } = useEngine(config);
  const [resets, countReset] = useReducer((n: number) => n + 1, 0);
  const frame = useFrame(engine, playing || settings.tanpuraOn, resets);
  useWakeLock(playing || settings.tanpuraOn);

  const tapper = useRef(new TapTempo());
  const tap = useCallback(() => {
    const bpm = tapper.current.tap(performance.now());
    if (bpm !== null) dispatch({ type: 'setBpm', bpm });
  }, []);

  const setTanpura = useCallback(
    (on: boolean) => {
      if (on) unlock(); // must happen inside the click/key gesture
      dispatch({ type: 'patch', patch: { tanpuraOn: on } });
    },
    [unlock],
  );

  useShortcuts({
    togglePlay: toggle,
    nudgeBpm: (delta) => dispatch({ type: 'nudgeBpm', delta }),
    tap,
    toggleTanpura: () => setTanpura(!settings.tanpuraOn),
    toggleMetronome: () => dispatch({ type: 'patch', patch: { metronomeOn: !settings.metronomeOn } }),
    toggleLehra: () => dispatch({ type: 'patch', patch: { lehraOn: !settings.lehraOn } }),
  });

  return (
    <div className="app">
      <header className="masthead">
        <div className="ornament" aria-hidden="true" />
        <h1>
          Lehra <span className="deva" lang="hi">लहरा</span>
        </h1>
        <p className="tagline">Nagma with tanpura and taal for tabla &amp; kathak riyaz</p>
      </header>

      <main className="layout">
        <section className="stage panel" aria-label="Taal and lehra">
          <TaalSelector
            taal={taal}
            lehra={lehra}
            onTaal={(taalId) => dispatch({ type: 'setTaal', taalId })}
            onLehra={(lehraId) => dispatch({ type: 'patch', patch: { lehraId } })}
          />
          <BeatChakra taal={taal} beatIndex={frame.beatIndex} cycle={frame.cycle} />
          <Transport
            playing={playing}
            onToggle={toggle}
            practiceSeconds={frame.practiceSeconds}
            onResetPractice={() => {
              engine.resetPractice();
              countReset();
            }}
          />
          <CycleGrid
            taal={taal}
            lehra={lehra}
            beatIndex={frame.beatIndex}
            showNotes={settings.showNotes}
            onShowNotes={(showNotes) => dispatch({ type: 'patch', patch: { showNotes } })}
          />
        </section>

        <div className="controls">
          <TempoControl
            bpm={settings.bpm}
            onSet={(bpm) => dispatch({ type: 'setBpm', bpm })}
            onNudge={(delta) => dispatch({ type: 'nudgeBpm', delta })}
            onTap={tap}
          />
          <PitchControl
            saIndex={settings.saIndex}
            fineCents={settings.fineCents}
            onSa={(saIndex) => dispatch({ type: 'patch', patch: { saIndex } })}
            onFine={(fineCents) => dispatch({ type: 'patch', patch: { fineCents } })}
          />
          <TanpuraPanel
            on={settings.tanpuraOn}
            first={settings.tanpuraFirst}
            cycle={settings.tanpuraCycle}
            saHz={tanpuraSaFrequency(settings.saIndex, settings.fineCents)}
            sound={settings.tanpuraSound}
            source={frame.tanpuraSource}
            recording={pickRecording(settings.tanpuraFirst, settings.saIndex, settings.fineCents)}
            onSound={(tanpuraSound) => dispatch({ type: 'patch', patch: { tanpuraSound } })}
            onToggle={setTanpura}
            onFirst={(tanpuraFirst) => dispatch({ type: 'patch', patch: { tanpuraFirst } })}
            onCycle={(tanpuraCycle) => dispatch({ type: 'patch', patch: { tanpuraCycle } })}
          />
          <MetronomePanel
            on={settings.metronomeOn}
            onToggle={(metronomeOn) => dispatch({ type: 'patch', patch: { metronomeOn } })}
          />
          <Mixer
            volumes={settings.volumes}
            onVolume={(channel, value) => dispatch({ type: 'setVolume', channel, value })}
            lehraOn={settings.lehraOn}
            onLehra={(lehraOn) => dispatch({ type: 'patch', patch: { lehraOn } })}
            reeds={settings.reeds}
            onReeds={(reeds) => dispatch({ type: 'patch', patch: { reeds } })}
            sound={settings.harmoniumSound}
            source={playing ? frame.harmoniumSource : settings.harmoniumSound}
            onSound={(harmoniumSound) => dispatch({ type: 'patch', patch: { harmoniumSound } })}
          />
        </div>
      </main>

      <footer className="footer">
        <dl className="shortcuts" aria-label="Keyboard shortcuts">
          {SHORTCUTS.map(([key, action]) => (
            <div key={key}>
              <dt>
                <kbd>{key}</kbd>
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
      </footer>
    </div>
  );
}
