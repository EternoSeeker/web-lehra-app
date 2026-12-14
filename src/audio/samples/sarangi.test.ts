import { describe, expect, it } from 'vitest';
import { LEHRAS } from '../../data/lehras';
import { compileLehra, currentNote, upcomingNotes } from '../../music/sequence';
import {
  bodyFilter,
  decoderDelay,
  GLIDES,
  glidesFor,
  inStep,
  leadIn,
  pickGlide,
  SARANGI_DIR,
  SARANGI_NOTES,
  sarangiFiles,
  steadyNote,
  type Glide,
} from './sarangiSamples';

/** The shipped files (only their names are read). */
const files = Object.keys(import.meta.glob('../../../public/samples/sarangi/*.mp3')).map((f) => f.split('/').pop());
const melodies = LEHRAS.flatMap((l) =>
  [l.beats, ...(l.drut ? [l.drut.beats] : [])].map((beats) => ({ id: l.id, events: compileLehra(l, beats) })),
);
const swaras = (events: ReturnType<typeof compileLehra>) => events.flat().map((ev) => ev.semitones);
const glide = (before: number, after: number): Glide => ({ from: 0, to: 2, file: `${before}`, seconds: 1, at: 0.3, before, after });

describe('sarangi recordings', () => {
  // A new lehra may need `npm run sarangi:build`.
  it.each(melodies.map((m) => [m.id, swaras(m.events)] as const))('has every note and every step of %s', (_id, notes) => {
    notes.forEach((n, i) => {
      const next = notes[(i + 1) % notes.length];
      expect(steadyNote(n), `steady ${n}`).toBeDefined();
      expect(glidesFor(n, next).length, `slide ${n} to ${next}`).toBeGreaterThan(0);
    });
  });

  it('ships exactly the files it lists', () => {
    const listed = [...SARANGI_NOTES, ...GLIDES].map((s) => s.file);
    expect([...files].sort()).toEqual([...listed].sort());
  });

  it('keeps every loop and slide inside its recording', () => {
    for (const n of SARANGI_NOTES) {
      expect(n.loopStart).toBeGreaterThan(0.05);
      expect(n.loopEnd - n.loopStart).toBeGreaterThan(0.5);
      expect(n.loopEnd + 0.05).toBeLessThan(n.seconds);
    }
    for (const g of GLIDES) {
      expect(g.at - g.before).toBeGreaterThan(0.02);
      expect(g.at + g.after + 0.1).toBeLessThan(g.seconds);
    }
  });

  it('asks only for the files a melody needs, once each', () => {
    const wanted = sarangiFiles([0, 2, 0]);
    expect(new Set(wanted).size).toBe(wanted.length);
    expect(wanted).toContain(`${SARANGI_DIR}/${steadyNote(2)!.file}`);
    expect(wanted.length).toBeLessThan(12);
  });
});

describe('sarangi slides', () => {
  it('takes turns between the slides that fit', () => {
    const options = [glide(0.1, 0.1), glide(0.02, 0.02), glide(0.05, 0.05)];
    expect([0, 1, 2].map((turn) => pickGlide(options, 1, 1, 1, turn)?.before)).toEqual([0.1, 0.02, 0.05]);
    expect([0, 1].map((turn) => pickGlide(options, 0.15, 0.15, 1, turn)?.before)).toEqual([0.02, 0.05]);
  });

  it('uses the quickest when none fits, and nothing for an unknown step', () => {
    expect(pickGlide([glide(0.1, 0.1), glide(0.03, 0.02)], 0.02, 0.02, 1, 0)?.before).toBe(0.03);
    expect(pickGlide([], 1, 1, 1, 0)).toBeUndefined();
  });

  it('starts before the beat, but leaves a short note its time', () => {
    expect(leadIn(glide(0.1, 0.1), 2, 1)).toBeCloseTo(0.19);
    expect(leadIn(glide(0.1, 0.1), 2, 0.5)).toBeCloseTo(0.38);
    expect(leadIn(glide(0.1, 0.1), 0.1, 1)).toBeCloseTo(0.045);
  });

  it('finds where two recordings of a note are in step', () => {
    const wave = (shift: number) => Float32Array.from({ length: 2000 }, (_, i) => Math.sin((2 * Math.PI * (i - shift)) / 150));
    expect(inStep(wave(0), 0, wave(40), 0, 150, 600)).toBe(40);
  });

  it('notices a decoder that keeps the encoder padding', () => {
    const sound = (silence: number) => Float32Array.from({ length: 4000 }, (_, i) => (i < silence ? 0 : 0.1));
    expect(decoderDelay(sound(0), 48000)).toBe(0);
    expect(decoderDelay(sound(1105), 48000)).toBeCloseTo(0.023, 3);
  });

  it('leaves the sound alone at its own pitch', () => {
    const fir = bodyFilter(1, 48000);
    const mid = (fir.length - 1) / 2;
    expect(fir[mid]).toBeCloseTo(1, 3);
    expect(Math.max(...fir.filter((_, i) => i !== mid).map(Math.abs))).toBeLessThan(1e-3);
  });
});

describe('phrases', () => {
  const lehra = { id: 't', taalId: 'x', name: 't', raga: 't', ragaNotes: [], beats: ['S', '-', 'g m', 'P -'] };
  const melody = compileLehra(lehra);

  it('gives the notes up to the next matra, with their neighbours', () => {
    expect(upcomingNotes(melody, melody, 0)).toEqual([]);
    expect(upcomingNotes(melody, melody, 1)).toMatchObject([{ at: 1, semitones: 3, length: 0.5, previousLength: 2, next: { semitones: 5 } }]);
    expect(upcomingNotes(melody, melody, 2).map((n) => [n.at, n.semitones])).toEqual([
      [0.5, 5],
      [1, 7],
    ]);
  });

  it('runs on into the next avartan, whose form may differ', () => {
    const drut = compileLehra(lehra, ['R', '-', 'G', '-']);
    expect(upcomingNotes(melody, drut, 3)).toMatchObject([{ at: 1, semitones: 2, length: 2, previousLength: 1, next: { semitones: 4 } }]);
  });

  it('knows the note being held', () => {
    expect(currentNote(melody, melody, 1)).toMatchObject({ at: 0, semitones: 0, length: 1, next: { semitones: 3 } });
    expect(currentNote(melody, melody, 0)).toMatchObject({ semitones: 0, length: 2, previousLength: 1 });
  });

  it('gives every note of every lehra exactly once a cycle', () => {
    for (const { events } of melodies) {
      const given = events.flatMap((_, i) => upcomingNotes(events, events, i));
      expect(given.length).toBe(events.flat().length);
    }
  });
});
