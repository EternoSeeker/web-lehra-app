/** Semitones above Sa for each swara letter. */
export const SWARA_SEMITONES: Record<string, number> = {
  S: 0, r: 1, R: 2, g: 3, G: 4, m: 5, M: 6, P: 7, d: 8, D: 9, n: 10, N: 11,
};

export type Token =
  | { type: 'note'; swara: string; octave: number; semitones: number }
  | { type: 'hold' };

const NOTE_RE = /^(\.*)([SrRgGmMPdDnN])('*)$/;

/** Parse one token such as `S`, `d`, `S'`, `.N` or `-`. Throws on bad input. */
export function parseToken(raw: string): Token {
  const tok = raw.trim();
  if (tok === '-') return { type: 'hold' };
  const m = NOTE_RE.exec(tok);
  if (!m) throw new Error(`Unknown swara "${raw}"`);
  const octave = m[3].length - m[1].length;
  const swara = m[2];
  return { type: 'note', swara, octave, semitones: SWARA_SEMITONES[swara] + 12 * octave };
}

/** Parse the tokens of one matra (whitespace separated). */
export function parseBeat(beat: string): Token[] {
  const parts = beat.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) throw new Error('Empty matra');
  return parts.map(parseToken);
}

/** How a swara should be drawn in notation. */
export interface SwaraDisplay {
  letter: string;
  komal: boolean;
  tivra: boolean;
  octave: number;
}

export function swaraDisplay(token: Token): SwaraDisplay | null {
  if (token.type === 'hold') return null;
  const s = token.swara;
  const komal = s === 'r' || s === 'g' || s === 'd' || s === 'n';
  return {
    letter: s === 'm' || s === 'M' ? 'M' : s.toUpperCase(),
    komal,
    tivra: s === 'M',
    octave: token.octave,
  };
}

/** Sa choices. Harmonium players often name keys as safed (white) and kali (black). */
export const SA_OPTIONS = [
  { name: 'C', label: 'Safed 1' },
  { name: 'C♯', label: 'Kali 1' },
  { name: 'D', label: 'Safed 2' },
  { name: 'D♯', label: 'Kali 2' },
  { name: 'E', label: 'Safed 3' },
  { name: 'F', label: 'Safed 4' },
  { name: 'F♯', label: 'Kali 3' },
  { name: 'G', label: 'Safed 5' },
  { name: 'G♯', label: 'Kali 4' },
  { name: 'A', label: 'Safed 6' },
  { name: 'A♯', label: 'Kali 5' },
  { name: 'B', label: 'Safed 7' },
] as const;

const C4 = 261.6256;

/**
 * Frequency of the lehra's middle Sa. Keys C to G sit at or above middle C,
 * G♯ to B sit just below it, so Sa stays between about 208 Hz and 392 Hz.
 */
export function saFrequency(saIndex: number, cents = 0): number {
  const i = ((Math.round(saIndex) % 12) + 12) % 12;
  const rel = i >= 8 ? i - 12 : i;
  return C4 * 2 ** ((rel + cents / 100) / 12);
}

/**
 * Frequency of the tanpura's two middle (jodi) Sa strings: every key sits
 * between A = 110 Hz and G♯ = 207.65 Hz. This is an octave below the lehra Sa
 * for every key except G♯, where the two are in unison.
 */
export function tanpuraSaFrequency(saIndex: number, cents = 0): number {
  const fromA = (((Math.round(saIndex) - 9) % 12) + 12) % 12;
  return 110 * 2 ** ((fromA + cents / 100) / 12);
}

/**
 * Frequency of the tabla's Sa, which the dayan is tuned to. E (164.8 Hz) is the
 * lowest key; it rises through B and C to D♯ (311.1 Hz), the highest.
 */
export function tablaSaFrequency(saIndex: number, cents = 0): number {
  const i = ((Math.round(saIndex) % 12) + 12) % 12;
  const rel = i >= 4 ? i - 12 : i;
  return C4 * 2 ** ((rel + cents / 100) / 12);
}

export function swaraFrequency(saHz: number, semitones: number): number {
  return saHz * 2 ** (semitones / 12);
}
