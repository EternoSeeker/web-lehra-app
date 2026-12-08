import { useState } from 'react';
import type { StopAfter, TrainerPlan } from '../music/practice';
import { MAX_BPM, MIN_BPM } from '../music/tapTempo';
import { NumberField, Panel, Segmented, Toggle } from './controls';

/** Copies the link; shows it to copy by hand if the browser refuses. */
function ShareLink({ url }: { url: string }) {
  const [result, setResult] = useState<{ url: string; copied: boolean } | null>(null);
  // A message about an older setup would be wrong once the setup changes.
  const current = result?.url === url ? result : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setResult({ url, copied: true });
    } catch {
      setResult({ url, copied: false });
    }
  };

  return (
    <div className="riyaz-section">
      <div className="button-row">
        <button type="button" onClick={copy}>
          Copy link to this setup
        </button>
      </div>
      {current && !current.copied && (
        <input className="share-url" readOnly value={url} aria-label="Link to this setup" onFocus={(e) => e.target.select()} />
      )}
      <p className="sound-note" role="status">
        {current
          ? current.copied
            ? 'Link copied.'
            : 'Select the link above and copy it.'
          : 'Taal, lehra, tempo, Sa and tanpura first string.'}
      </p>
    </div>
  );
}

export function RiyazPanel(props: {
  countIn: boolean;
  stopAfter: StopAfter;
  trainer: TrainerPlan;
  training: boolean;
  shareUrl: string;
  onCountIn: (on: boolean) => void;
  onStopAfter: (stopAfter: StopAfter) => void;
  onTrainer: (trainer: TrainerPlan) => void;
  onStartTrainer: () => void;
  onStopTrainer: () => void;
}) {
  const { stopAfter, trainer } = props;
  const flat = trainer.start === trainer.target;
  const setTrainer = (patch: Partial<TrainerPlan>) => props.onTrainer({ ...trainer, ...patch });

  return (
    <Panel title="Riyaz" accent="रियाज़" className="riyaz">
      <div className="field">
        <span className="field-label">Count-in before sam</span>
        <Toggle label={props.countIn ? 'On' : 'Off'} checked={props.countIn} onChange={props.onCountIn} />
      </div>

      <div className="riyaz-section">
        <div className="field">
          <span className="field-label">Stop on sam</span>
          <Toggle
            label={stopAfter.on ? 'On' : 'Off'}
            checked={stopAfter.on}
            onChange={(on) => props.onStopAfter({ ...stopAfter, on })}
          />
        </div>
        {stopAfter.on && (
          <div className="stop-controls">
            <NumberField
              label="After"
              min={1}
              max={999}
              value={stopAfter.amount}
              onChange={(amount) => props.onStopAfter({ ...stopAfter, amount })}
            />
            <Segmented
              label="Stop after"
              value={stopAfter.unit}
              onChange={(unit) => props.onStopAfter({ ...stopAfter, unit })}
              options={[
                { value: 'minutes', label: 'minutes' },
                { value: 'cycles', label: 'avartans' },
              ]}
            />
          </div>
        )}
      </div>

      <div className="riyaz-section">
        <span className="field-label">Laya trainer</span>
        <div className="trainer-fields">
          <NumberField label="From" min={MIN_BPM} max={MAX_BPM} value={trainer.start} onChange={(start) => setTrainer({ start })} />
          <NumberField label="To" min={MIN_BPM} max={MAX_BPM} value={trainer.target} onChange={(target) => setTrainer({ target })} />
          <NumberField label="Step" min={1} max={50} value={trainer.step} onChange={(step) => setTrainer({ step })} />
          <NumberField label="Avartans" min={1} max={32} value={trainer.every} onChange={(every) => setTrainer({ every })} />
        </div>
        <div className="button-row">
          {props.training ? (
            <button type="button" onClick={props.onStopTrainer}>
              Stop trainer
            </button>
          ) : (
            <button type="button" onClick={props.onStartTrainer} disabled={flat}>
              Start trainer
            </button>
          )}
        </div>
        <p className="sound-note" role="status">
          {flat
            ? 'Choose two different tempos.'
            : props.training
              ? `Changing on sam towards ${trainer.target} BPM.`
              : `${trainer.start} to ${trainer.target} BPM, ${trainer.step} at a time, every ${trainer.every} avartan${trainer.every > 1 ? 's' : ''}.`}
        </p>
      </div>

      <ShareLink url={props.shareUrl} />
    </Panel>
  );
}
