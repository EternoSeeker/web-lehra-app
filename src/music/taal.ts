import type { Taal } from '../data/types';

export type BeatKind = 'sam' | 'tali' | 'khali' | 'beat';

export interface BeatInfo {
  /** 1-based matra number. */
  matra: number;
  vibhagIndex: number;
  isVibhagStart: boolean;
  /** Vibhag mark ('X', '2', '0', …) on the first beat of a vibhag, else null. */
  mark: string | null;
  kind: BeatKind;
  bol: string;
}

/** Index of the first matra (0-based) of each vibhag. */
export function vibhagStarts(taal: Taal): number[] {
  const starts: number[] = [];
  let at = 0;
  for (const len of taal.vibhags) {
    starts.push(at);
    at += len;
  }
  return starts;
}

export function beatInfo(taal: Taal, index: number): BeatInfo {
  const i = ((index % taal.matras) + taal.matras) % taal.matras;
  const starts = vibhagStarts(taal);
  let vibhagIndex = 0;
  for (let v = 0; v < starts.length; v++) if (starts[v] <= i) vibhagIndex = v;
  const isVibhagStart = starts[vibhagIndex] === i;
  const mark = isVibhagStart ? taal.marks[vibhagIndex] : null;
  let kind: BeatKind = 'beat';
  if (i === 0) kind = 'sam';
  else if (mark === '0') kind = 'khali';
  else if (mark !== null) kind = 'tali';
  return { matra: i + 1, vibhagIndex, isVibhagStart, mark, kind, bol: taal.theka[i] };
}

/** Problems with a taal definition; empty when valid. */
export function validateTaal(taal: Taal): string[] {
  const errors: string[] = [];
  const sum = taal.vibhags.reduce((a, b) => a + b, 0);
  if (sum !== taal.matras) errors.push(`vibhags sum to ${sum}, expected ${taal.matras}`);
  if (taal.marks.length !== taal.vibhags.length) errors.push('one mark is needed per vibhag');
  if (taal.marks[0] !== 'X') errors.push('the first vibhag must be marked X (sam)');
  if (taal.theka.length !== taal.matras) errors.push(`theka has ${taal.theka.length} bols, expected ${taal.matras}`);
  return errors;
}

/**
 * Group vibhag indexes into display rows of at most about `maxPerRow` matras,
 * with rows as even as possible (Teental → [X 2][0 3]; Jhaptaal on a narrow
 * screen → [X 2][0 3]). A vibhag is never split.
 */
export function splitRows(vibhags: number[], maxPerRow: number): number[][] {
  const total = vibhags.reduce((a, b) => a + b, 0);
  const rowCount = Math.max(1, Math.ceil(total / maxPerRow));
  const target = total / rowCount;
  const rows: number[][] = [[]];
  let inRow = 0;
  vibhags.forEach((len, v) => {
    const row = rows[rows.length - 1];
    const rowsLeft = rowCount - rows.length;
    // Start a new row once this one has reached its share of the remaining matras.
    if (row.length > 0 && rowsLeft > 0 && inRow + len / 2 > target) {
      rows.push([v]);
      inRow = len;
    } else {
      row.push(v);
      inRow += len;
    }
  });
  return rows;
}

/** Common laya (tempo range) name for a tempo. Boundaries are approximate. */
export function layaName(bpm: number): string {
  if (bpm < 70) return 'Vilambit';
  if (bpm < 160) return 'Madhya';
  return 'Drut';
}
