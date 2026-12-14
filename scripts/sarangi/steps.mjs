// Prints, as JSON, every step from one swara to the next that the app's lehras
// play (semitones from Sa), with the swaras allowed in all the ragas using it.
// build.py runs this, so a new lehra only needs `npm run sarangi:build`.
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const server = await createServer({
  root: fileURLToPath(new URL('../../', import.meta.url)),
  server: { middlewareMode: true },
  appType: 'custom',
  logLevel: 'error',
});
try {
  const { LEHRAS } = await server.ssrLoadModule('/src/data/lehras.ts');
  const { compileLehra } = await server.ssrLoadModule('/src/music/sequence.ts');
  const { SWARA_SEMITONES } = await server.ssrLoadModule('/src/music/swara.ts');
  const steps = new Map();
  for (const lehra of LEHRAS) {
    const raga = new Set(lehra.ragaNotes.map((n) => SWARA_SEMITONES[n]));
    const forms = [lehra.beats, ...(lehra.drut ? [lehra.drut.beats] : [])];
    const notes = forms.map((beats) => compileLehra(lehra, beats).flat());
    const add = (from, to, matras) => {
      const key = `${from},${to}`;
      const step = steps.get(key) ?? { from, to, raga: [...raga], shortest: 99, lehras: [] };
      step.raga = step.raga.filter((s) => raga.has(s));
      step.shortest = Math.min(step.shortest, matras);
      if (!step.lehras.includes(lehra.id)) step.lehras.push(lehra.id);
      steps.set(key, step);
    };
    notes.forEach((list) => {
      list.forEach((note, i) => {
        const next = list[(i + 1) % list.length];
        add(note.semitones, next.semitones, Math.min(note.duration, next.duration));
      });
      // Crossing between the slow and drut forms happens at sam.
      for (const other of notes) {
        const last = list[list.length - 1];
        add(last.semitones, other[0].semitones, Math.min(last.duration, other[0].duration));
      }
    });
  }
  process.stdout.write(JSON.stringify([...steps.values()].sort((a, b) => a.from - b.from || a.to - b.to)));
} finally {
  await server.close();
}
