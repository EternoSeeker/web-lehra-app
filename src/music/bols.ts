/** Recorded tabla strokes, on the dayan (right drum) or the bayan (left drum). */
export type Stroke = 'na' | 'tin' | 'tun' | 'te' | 're' | 'ta' | 'ghe' | 'ge' | 'ke' | 'kat';

export interface BolHit {
  /** Where in the matra, as a fraction of it. */
  at: number;
  stroke: Stroke;
}

const together = (...strokes: Stroke[]): BolHit[] => strokes.map((stroke) => ({ at: 0, stroke }));

/** Strokes played one after another, sharing the matra equally. */
const inTurn = (...parts: Stroke[][]): BolHit[] =>
  parts.flatMap((strokes, i) => strokes.map((stroke) => ({ at: i / parts.length, stroke })));

/** How each bol of a theka is played. A bol fills one matra. */
export const BOLS: Record<string, BolHit[]> = {
  Dha: together('na', 'ghe'),
  Dhin: together('tin', 'ghe'),
  Dhi: together('tin', 'ghe'),
  Tin: together('tin'),
  Ti: together('tin'),
  Ta: together('na'),
  Na: together('na'),
  Tu: together('tun'),
  Kat: together('kat'),
  DhaGe: inTurn(['na', 'ghe'], ['ge']),
  TiRaKiTa: inTurn(['te'], ['re'], ['ke'], ['ta']),
};
