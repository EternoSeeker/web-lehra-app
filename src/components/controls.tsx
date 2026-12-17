import { useEffect, useId, useState, type ReactNode } from 'react';

export function Panel(props: { title: string; accent?: string; className?: string; children: ReactNode; actions?: ReactNode }) {
  const id = useId();
  return (
    <section className={`panel ${props.className ?? ''}`} aria-labelledby={id}>
      <header className="panel-head">
        <h2 id={id}>
          {props.title}
          {props.accent && (
            <span className="deva" lang="hi">
              {props.accent}
            </span>
          )}
        </h2>
        {props.actions}
      </header>
      {props.children}
    </section>
  );
}

export function Toggle(props: { label: string; checked: boolean; onChange: (on: boolean) => void; hint?: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={props.checked}
      className="toggle"
      title={props.hint}
      onClick={() => props.onChange(!props.checked)}
    >
      <span className="toggle-track" aria-hidden="true">
        <span className="toggle-thumb" />
      </span>
      <span className="toggle-label">{props.label}</span>
    </button>
  );
}

/** On/off buttons in one row: the phone's quick switches. */
export function Chips(props: { label: string; chips: { label: string; on: boolean; onChange: (on: boolean) => void }[] }) {
  return (
    <div className="chips" role="group" aria-label={props.label}>
      {props.chips.map((c) => (
        <button key={c.label} type="button" aria-pressed={c.on} onClick={() => c.onChange(!c.on)}>
          {c.label}
        </button>
      ))}
    </div>
  );
}

export function Slider(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  display?: string;
  onChange: (v: number) => void;
  ariaValueText?: string;
}) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>{props.label}</label>
      <input
        id={id}
        type="range"
        min={props.min}
        max={props.max}
        step={props.step ?? 1}
        value={props.value}
        aria-valuetext={props.ariaValueText ?? props.display}
        onChange={(e) => props.onChange(Number(e.target.value))}
      />
      <output htmlFor={id}>{props.display ?? props.value}</output>
    </div>
  );
}

/** A small labelled number box that applies its value on Enter or on leaving it. */
export function NumberField(props: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const [draft, setDraft] = useState(String(props.value));
  useEffect(() => setDraft(String(props.value)), [props.value]);

  const commit = () => {
    const v = Number(draft);
    const next = draft.trim() !== '' && Number.isFinite(v) ? Math.min(props.max, Math.max(props.min, Math.round(v))) : props.value;
    setDraft(String(next));
    if (next !== props.value) props.onChange(next);
  };

  return (
    <label className="number-field">
      <span>{props.label}</span>
      <input
        type="number"
        inputMode="numeric"
        min={props.min}
        max={props.max}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
        }}
      />
    </label>
  );
}

export function Segmented<T extends string>(props: {
  label: string;
  value: T;
  options: { value: T; label: ReactNode; title?: string }[];
  onChange: (v: T) => void;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={props.label}>
      {props.options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={o.value === props.value}
          title={o.title}
          onClick={() => props.onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
