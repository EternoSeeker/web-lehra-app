import { REEDS, type HarmoniumSound, type LehraSource, type Reed, type ReedStops } from '../audio/instruments/harmonium';
import type { Volumes } from '../audio/mixer';
import { HARMONIUM_PAGE } from '../audio/samples/harmoniumSamples';
import { SAMPLE_SETS, type LehraInstrument, type SampledInstrumentId } from '../audio/samples/instrumentSamples';
import { Panel, Segmented, Slider, Toggle } from './controls';

const ROWS: { key: keyof Volumes; label: string }[] = [
  { key: 'lehra', label: 'Lehra' },
  { key: 'tanpura', label: 'Tanpura' },
  { key: 'tabla', label: 'Tabla' },
  { key: 'metronome', label: 'Metronome' },
  { key: 'master', label: 'Master' },
];

const REED_LABEL: Record<Reed, { label: string; title: string }> = {
  bass: { label: 'Bass', title: 'Bass reed: an octave below' },
  male: { label: 'Male', title: 'Male reed: at pitch' },
  female: { label: 'Female', title: 'Female reed: an octave above' },
};

/** Harmonium stops: any combination, but at least one reed stays drawn. */
function ReedStopsPicker(props: { reeds: ReedStops; onChange: (reeds: ReedStops) => void }) {
  const count = REEDS.filter((r) => props.reeds[r]).length;
  return (
    <div className="field">
      <span className="field-label">Harmonium reeds</span>
      <div className="segmented" role="group" aria-label="Harmonium reeds">
        {REEDS.map((r) => {
          const on = props.reeds[r];
          return (
            <button
              key={r}
              type="button"
              aria-pressed={on}
              title={REED_LABEL[r].title}
              disabled={on && count === 1}
              onClick={() => props.onChange({ ...props.reeds, [r]: !on })}
            >
              {REED_LABEL[r].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const CREDIT: Record<SampledInstrumentId, { text: string; name: string }> = {
  violin: { text: 'Violin samples from', name: 'VSCO 2 Community Edition' },
  sitar: { text: 'Sitar samples by Dr. Narayan Bhagawan Raikar, from the', name: 'Discord SFZ GM Bank' },
  flute: { text: 'Flute samples from', name: 'VSCO 2 Community Edition' },
  piano: { text: 'Grand piano samples from the', name: 'Versilian Community Sample Library' },
};

/** What is sounding when recordings are chosen, with credit for them. */
function SampleNote({ instrument, source }: { instrument: LehraInstrument; source: LehraSource }) {
  if (source === 'fallback') return <>Could not load the {instrument} recordings, so some notes use the synth.</>;
  return (
    <>
      {source === 'loading' && 'Loading… '}
      {instrument === 'harmonium' ? (
        <>
          Harmonium samples by{' '}
          <a href={HARMONIUM_PAGE} target="_blank" rel="noreferrer">
            cabled_mess
          </a>
          , from a recording by donyaquick (CC0).
        </>
      ) : (
        <>
          {CREDIT[instrument].text}{' '}
          <a href={SAMPLE_SETS[instrument].source} target="_blank" rel="noreferrer">
            {CREDIT[instrument].name}
          </a>{' '}
          (CC0).
        </>
      )}
    </>
  );
}

export function Mixer(props: {
  volumes: Volumes;
  onVolume: (channel: keyof Volumes, value: number) => void;
  lehraOn: boolean;
  onLehra: (on: boolean) => void;
  instrument: LehraInstrument;
  reeds: ReedStops;
  onReeds: (reeds: ReedStops) => void;
  sound: HarmoniumSound;
  source: LehraSource;
  onSound: (sound: HarmoniumSound) => void;
}) {
  return (
    <Panel
      title="Mixer"
      className="mixer"
      actions={<Toggle label="Lehra" checked={props.lehraOn} onChange={props.onLehra} hint="L" />}
    >
      {props.instrument === 'harmonium' && (
        <>
          <ReedStopsPicker reeds={props.reeds} onChange={props.onReeds} />
          <div className="field">
            <span className="field-label">Harmonium sound</span>
            <Segmented
              label="Harmonium sound"
              value={props.sound}
              onChange={props.onSound}
              options={[
                { value: 'synth', label: 'Synth' },
                { value: 'recorded', label: 'Recorded' },
              ]}
            />
          </div>
        </>
      )}
      {(props.instrument !== 'harmonium' || props.sound === 'recorded') && (
        <p className="sound-note" role="status">
          <SampleNote instrument={props.instrument} source={props.source} />
        </p>
      )}
      {ROWS.map((r) => (
        <Slider
          key={r.key}
          label={r.label}
          min={0}
          max={100}
          value={Math.round(props.volumes[r.key] * 100)}
          display={`${Math.round(props.volumes[r.key] * 100)}`}
          ariaValueText={`${Math.round(props.volumes[r.key] * 100)} percent`}
          onChange={(v) => props.onVolume(r.key, v / 100)}
        />
      ))}
    </Panel>
  );
}
