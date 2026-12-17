import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { listTarget } from './listNav';

export interface DropdownOption {
  value: string;
  label: string;
  /** Shown before the label; typing a letter still goes by the label. */
  prefix?: string;
  /** Second line under the label, if any. */
  meta?: ReactNode;
}

/**
 * A select whose options carry a name and optionally a detail: on two lines, or
 * on one beside its label when compact. Closed, it is an ordinary button, so the global
 * shortcuts keep working; open, the list takes the keys.
 */
export function Dropdown(props: {
  label: string;
  value: string;
  options: DropdownOption[];
  onChange: (value: string) => void;
  compact?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const selected = Math.max(0, props.options.findIndex((o) => o.value === props.value));
  const current = props.options[selected];
  const optionId = (i: number) => `${id}-option-${i}`;

  useEffect(() => {
    if (!open) return;
    list.current?.focus();
    const onPointerDown = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${id}-option-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [open, active, id]);

  const close = () => {
    setOpen(false);
    button.current?.focus();
  };

  const choose = (i: number) => {
    props.onChange(props.options[i].value);
    close();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Tab') {
      close(); // focus returns to the button, then Tab moves on from there
      return;
    }
    if (e.key === 'Escape') close();
    else if (e.key === 'Enter' || e.key === ' ') choose(active);
    else {
      const next = listTarget(
        e.key,
        active,
        props.options.map((o) => o.label),
      );
      if (next === null) return;
      setActive(next);
    }
    e.preventDefault();
  };

  return (
    <div className={`dropdown${props.compact ? ' compact' : ''}`} ref={root}>
      <label id={`${id}-label`} htmlFor={`${id}-button`}>
        {props.label}
      </label>
      <button
        ref={button}
        id={`${id}-button`}
        type="button"
        className="dropdown-button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${id}-label ${id}-value`}
        onClick={() => {
          setActive(selected);
          setOpen(!open);
        }}
      >
        <span className="dropdown-text" id={`${id}-value`}>
          <span className="dropdown-name">
            {current.prefix} {current.label}
          </span>
          {current.meta && <span className="dropdown-meta">{current.meta}</span>}
        </span>
        <span className="dropdown-chevron" aria-hidden="true" />
      </button>
      {/* Seen only on a phone, where the list is a sheet from the bottom. */}
      {open && <div className="dropdown-backdrop" aria-hidden="true" onClick={close} />}
      {open && (
        <ul
          ref={list}
          className="dropdown-list"
          role="listbox"
          tabIndex={-1}
          aria-labelledby={`${id}-label`}
          aria-activedescendant={optionId(active)}
          onKeyDown={onKeyDown}
        >
          {props.options.map((o, i) => (
            <li
              key={o.value}
              id={optionId(i)}
              role="option"
              aria-selected={i === selected}
              className={i === active ? 'active' : undefined}
              onPointerMove={() => setActive(i)}
              onClick={() => choose(i)}
            >
              <span className="dropdown-name">
                {o.prefix} {o.label}
              </span>
              {o.meta && <span className="dropdown-meta">{o.meta}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
