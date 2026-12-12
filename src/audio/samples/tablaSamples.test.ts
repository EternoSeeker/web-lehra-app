import { describe, expect, it } from 'vitest';
import { BOLS, type Stroke } from '../../music/bols';
import { tablaSaFrequency } from '../../music/swara';
import { DAYAN_HZ, onsetSeconds, TABLA_FILES, TABLA_STROKES, tablaRate } from './tablaSamples';

/** The shipped files (only their names are read). */
const files = Object.keys(import.meta.glob('../../../public/samples/tabla/*.mp3'));

describe('tabla samples', () => {
  it('ships every file', () => {
    expect(TABLA_FILES.length).toBe(files.length);
    for (const file of TABLA_FILES) expect(files).toContain(`../../../public/${file}`);
  });

  it('has a recording for every stroke a bol uses', () => {
    for (const hit of Object.values(BOLS).flat()) expect(Object.keys(TABLA_STROKES)).toContain(hit.stroke);
  });

  it('tunes the dayan to Sa and leaves the bayan as recorded', () => {
    for (const stroke of Object.keys(TABLA_STROKES) as Stroke[]) {
      const dayan = TABLA_STROKES[stroke].drum === 'dayan';
      expect(tablaRate(stroke, 2 * DAYAN_HZ)).toBe(dayan ? 2 : 1);
    }
  });

  it('runs the tabla Sa from E, the lowest, up to D sharp', () => {
    const fromE = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3].map((sa) => tablaSaFrequency(sa));
    expect(fromE).toEqual([...fromE].sort((a, b) => a - b));
    expect(fromE[0]).toBeCloseTo(164.81, 1);
    expect(fromE[11]).toBeCloseTo(311.13, 1);
    expect(tablaSaFrequency(7)).toBeCloseTo(196, 1); // G stays low
    expect(tablaSaFrequency(3, 100)).toBeCloseTo(311.13 * 2 ** (1 / 12), 1);
  });

  it('finds where a stroke begins, after any silence from the decoder', () => {
    const x = new Float32Array(1000);
    x[300] = 0.01; // decoder ripple, far below the strike
    x[500] = 0.8;
    expect(onsetSeconds(x, 1000)).toBeCloseTo(0.499, 6);
    expect(onsetSeconds(new Float32Array(10), 1000)).toBe(0);
  });
});
