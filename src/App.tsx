import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { getLehra } from './data/lehras';
import { getTaal } from './data/taals';
import type { EngineConfig } from './audio/engine';
import { SA_OPTIONS, saFrequency, tablaSaFrequency, tanpuraSaFrequency } from './music/swara';
import { clampBpm, TapTempo } from './music/tapTempo';
import { lehraBeats } from './music/sequence';
import { fromShareQuery, loadSettings, reducer, saveSettings, SHARE_KEYS, toShareQuery } from './state/settings';
import { useEngine } from './hooks/useEngine';
import { useFrame } from './hooks/useFrame';
import { SHORTCUTS, useShortcuts } from './hooks/useShortcuts';
import { useWakeLock } from './hooks/useWakeLock';
import { useFocusMode } from './hooks/useFocusMode';
import { TaalSelector } from './components/TaalSelector';
import { BeatChakra } from './components/BeatChakra';
import { Transport } from './components/Transport';
import { CycleGrid } from './components/CycleGrid';
import { TempoControl } from './components/TempoControl';
import { PitchControl } from './components/PitchControl';
import { TanpuraPanel } from './components/TanpuraPanel';
import { TablaPanel } from './components/TablaPanel';
import { MetronomePanel } from './components/MetronomePanel';
import { Mixer } from './components/Mixer';
import { RiyazPanel } from './components/RiyazPanel';
import { FocusView } from './components/FocusView';
import { useMediaQuery } from './hooks/useMediaQuery';
import { useInstall } from './hooks/useInstall';
import { InstallPrompt } from './components/InstallPrompt';
import { PhoneDock, type PhoneTab } from './components/PhoneDock';
import { Chips } from './components/controls';

/** A phone, upright or on its side. These get their own layout: `.app.phone`. */
const PHONE = '(max-width: 600px), (max-height: 500px) and (pointer: coarse)';

export default function App() {
  const [settings, dispatch] = useReducer(reducer, undefined, () =>
    fromShareQuery(location.search, loadSettings()),
  );
  const taal = getTaal(settings.taalId)!;
  const lehra = getLehra(settings.lehraId)!;

  useEffect(() => saveSettings(settings), [settings]);

  // A shared link applies once; a later reload keeps the listener's own changes.
  useEffect(() => {
    const url = new URL(location.href);
    if (!SHARE_KEYS.some((k) => url.searchParams.has(k))) return;
    for (const k of SHARE_KEYS) url.searchParams.delete(k);
    history.replaceState(null, '', url);
  }, []);

  const config = useMemo<EngineConfig>(
    () => ({
      taal,
      lehra,
      instrument: settings.instrument,
      bpm: settings.bpm,
      saHz: saFrequency(settings.saIndex, settings.fineCents),
      saIndex: settings.saIndex,
      fineCents: settings.fineCents,
      lehraOn: settings.lehraOn,
      metronomeOn: settings.metronomeOn,
      tablaOn: settings.tablaOn,
      tanpuraOn: settings.tanpuraOn,
      tanpuraFirst: settings.tanpuraFirst,
      tanpuraRound: settings.tanpuraRound,
      reeds: settings.reeds,
      countIn: settings.countIn,
      stopAfter: settings.stopAfter,
      volumes: settings.volumes,
    }),
    [taal, lehra, settings],
  );

  const { engine, playing, toggle, train, unlock } = useEngine(config);
  const [resets, countReset] = useReducer((n: number) => n + 1, 0);
  const frame = useFrame(engine, playing || settings.tanpuraOn, resets);
  const focus = useFocusMode();
  // The practice view is for reading at a distance, so it keeps the screen awake too.
  useWakeLock(playing || settings.tanpuraOn || focus.on);

  // The notes shown are those being heard, or those the set tempo would play.
  const shownLehra = { ...lehra, beats: lehraBeats(lehra, frame.samBpm ?? settings.bpm) };

  // While the laya trainer runs, the tempo shown follows what is being heard.
  useEffect(() => {
    if (frame.training && frame.bpm !== null) dispatch({ type: 'setBpm', bpm: frame.bpm });
  }, [frame.training, frame.bpm]);

  // Changing the tempo by hand takes it back from the trainer.
  const setBpm = (bpm: number) => {
    if (clampBpm(bpm) !== settings.bpm) engine.stopTrainer();
    dispatch({ type: 'setBpm', bpm });
  };
  const nudgeBpm = (delta: number) => {
    engine.stopTrainer();
    dispatch({ type: 'nudgeBpm', delta });
  };

  const tapper = useRef(new TapTempo());
  const tap = () => {
    const bpm = tapper.current.tap(performance.now());
    if (bpm !== null) setBpm(bpm);
  };

  const startTrainer = () => {
    dispatch({ type: 'setBpm', bpm: settings.trainer.start });
    train(settings.trainer);
  };

  const setTanpura = useCallback(
    (on: boolean) => {
      if (on) unlock(); // must happen inside the click/key gesture
      dispatch({ type: 'patch', patch: { tanpuraOn: on } });
    },
    [unlock],
  );

  const setTabla = useCallback(
    (on: boolean) => {
      if (on) unlock(); // ready to sound at the next matra
      dispatch({ type: 'patch', patch: { tablaOn: on } });
    },
    [unlock],
  );

  useShortcuts({
    togglePlay: toggle,
    nudgeBpm,
    tap,
    toggleTanpura: () => setTanpura(!settings.tanpuraOn),
    toggleTabla: () => setTabla(!settings.tablaOn),
    toggleMetronome: () => dispatch({ type: 'patch', patch: { metronomeOn: !settings.metronomeOn } }),
    toggleLehra: () => dispatch({ type: 'patch', patch: { lehraOn: !settings.lehraOn } }),
    toggleFullscreen: focus.toggle,
  });

  // On a phone one section shows at a time, with play and tempo always at hand.
  const phone = useMediaQuery(PHONE);
  const [tab, setTab] = useState<PhoneTab>('taal');
  const showTab = (next: PhoneTab) => {
    setTab(next);
    window.scrollTo(0, 0);
  };
  const install = useInstall();

  // With two columns the riyaz tools sit under the taal, so there is less to scroll.
  const wide = useMediaQuery('(min-width: 901px)');
  const twoColumns = wide && !phone;
  const riyaz = (
    <RiyazPanel
      countIn={settings.countIn}
      stopAfter={settings.stopAfter}
      trainer={settings.trainer}
      training={frame.training}
      shareUrl={`${location.origin}${location.pathname}?${toShareQuery(settings)}`}
      onCountIn={(countIn) => dispatch({ type: 'patch', patch: { countIn } })}
      onStopAfter={(stopAfter) => dispatch({ type: 'patch', patch: { stopAfter } })}
      onTrainer={(trainer) => {
        engine.stopTrainer(); // a changed plan applies from the next start
        dispatch({ type: 'patch', patch: { trainer } });
      }}
      onStartTrainer={startTrainer}
      onStopTrainer={() => engine.stopTrainer()}
    />
  );

  return (
    <>
      <div className={`app${phone ? ' phone' : ''}`} data-tab={phone ? tab : undefined} inert={focus.on}>
        <header className="masthead">
          <div className="ornament" aria-hidden="true" />
          <h1>
            Lehra Baithak <span className="deva" lang="hi">लहरा बैठक</span>
          </h1>
          <p className="tagline">Nagma with tanpura and taal for tabla &amp; kathak riyaz</p>
          {install.kind && !install.open && (
            <button type="button" className="install-link" onClick={install.show}>
              Install
            </button>
          )}
        </header>

        <main className="layout">
          <div className="primary">
          <section className="stage panel" aria-label="Taal and lehra">
            <TaalSelector
              taal={taal}
              lehra={lehra}
              instrument={settings.instrument}
              onInstrument={(instrument) => dispatch({ type: 'patch', patch: { instrument } })}
              onTaal={(taalId) => dispatch({ type: 'setTaal', taalId })}
              onLehra={(lehraId) => dispatch({ type: 'patch', patch: { lehraId } })}
            />
            <BeatChakra taal={taal} beatIndex={frame.beatIndex} cycle={frame.cycle} countIn={frame.countIn} />
            {phone && (
              <Chips
                label="Sounds"
                chips={[
                  { label: 'Tanpura', on: settings.tanpuraOn, onChange: setTanpura },
                  { label: 'Tabla', on: settings.tablaOn, onChange: setTabla },
                  {
                    label: 'Metronome',
                    on: settings.metronomeOn,
                    onChange: (metronomeOn) => dispatch({ type: 'patch', patch: { metronomeOn } }),
                  },
                  {
                    label: 'Lehra',
                    on: settings.lehraOn,
                    onChange: (lehraOn) => dispatch({ type: 'patch', patch: { lehraOn } }),
                  },
                ]}
              />
            )}
            <Transport
              playing={playing}
              onToggle={toggle}
              showPlay={!phone}
              practiceSeconds={frame.practiceSeconds}
              onResetPractice={() => {
                engine.resetPractice();
                countReset();
              }}
              onFullscreen={focus.enter}
            />
            <CycleGrid
              taal={taal}
              lehra={shownLehra}
              beatIndex={frame.beatIndex}
              showNotes={settings.showNotes}
              onShowNotes={(showNotes) => dispatch({ type: 'patch', patch: { showNotes } })}
            />
          </section>
          {twoColumns && riyaz}
          </div>

          <div className="controls">
            <TempoControl
              bpm={settings.bpm}
              onSet={setBpm}
              onNudge={nudgeBpm}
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
              round={settings.tanpuraRound}
              saHz={tanpuraSaFrequency(settings.saIndex, settings.fineCents)}
              status={frame.tanpuraStatus}
              onToggle={setTanpura}
              onFirst={(tanpuraFirst) => dispatch({ type: 'patch', patch: { tanpuraFirst } })}
              onRound={(tanpuraRound) => dispatch({ type: 'patch', patch: { tanpuraRound } })}
            />
            <TablaPanel
              on={settings.tablaOn}
              saName={SA_OPTIONS[settings.saIndex].name}
              saHz={tablaSaFrequency(settings.saIndex, settings.fineCents)}
              failed={playing && frame.tablaSource === 'failed'}
              onToggle={setTabla}
            />
            <MetronomePanel
              on={settings.metronomeOn}
              onToggle={(metronomeOn) => dispatch({ type: 'patch', patch: { metronomeOn } })}
            />
            {!twoColumns && riyaz}
            <Mixer
              volumes={settings.volumes}
              onVolume={(channel, value) => dispatch({ type: 'setVolume', channel, value })}
              lehraOn={settings.lehraOn}
              onLehra={(lehraOn) => dispatch({ type: 'patch', patch: { lehraOn } })}
              instrument={settings.instrument}
              reeds={settings.reeds}
              onReeds={(reeds) => dispatch({ type: 'patch', patch: { reeds } })}
              source={playing ? frame.lehraSource : 'recorded'}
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

        {install.open && install.kind && !playing && (
          <InstallPrompt kind={install.kind} onInstall={install.install} onDismiss={install.dismiss} />
        )}
        {phone && (
          <PhoneDock tab={tab} onTab={showTab} playing={playing} onToggle={toggle} bpm={settings.bpm} onNudge={nudgeBpm} />
        )}
      </div>

      {focus.on && (
        <FocusView
          taal={taal}
          lehra={shownLehra}
          settings={settings}
          frame={frame}
          playing={playing}
          onToggle={toggle}
          onNudge={nudgeBpm}
          onTap={tap}
          onTanpura={setTanpura}
          onTabla={setTabla}
          onMetronome={(metronomeOn) => dispatch({ type: 'patch', patch: { metronomeOn } })}
          onLehra={(lehraOn) => dispatch({ type: 'patch', patch: { lehraOn } })}
          onShowNotes={(showNotes) => dispatch({ type: 'patch', patch: { showNotes } })}
          onExit={focus.exit}
        />
      )}
    </>
  );
}
