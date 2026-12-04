import type { Lehra } from './types';

/*
 * Lehras. The first listed for a taal is its default. See the notation guide
 * in the README.
 */
const KHAMAJ = ['S', 'R', 'G', 'm', 'P', 'D', 'n', 'N'];
const DESH = ['S', 'R', 'G', 'm', 'P', 'D', 'n', 'N'];

export const LEHRAS: Lehra[] = [
  {
    id: 'teental-desh',
    taalId: 'teental',
    name: 'Desh lehra',
    raga: 'Desh',
    ragaNotes: DESH,
    beats: [
      "S'", "S'", "S'", "P N S' R'",
      'n', 'P', 'R m', 'P D',
      'm', 'G', 'R R', '.N S',
      'R', 'm', 'P', 'N N',
    ],
  },
  {
    id: 'rupak-khamaj',
    taalId: 'rupak',
    name: 'Khamaj lehra',
    raga: 'Khamaj',
    ragaNotes: KHAMAJ,
    beats: [
      "S'", "S'", "R'",
      'N', "S'",
      'D', 'n',
    ],
  },
  // A simple original melody written for this app, not a traditional composition.
  {
    id: 'jhaptaal-kirwani',
    taalId: 'jhaptaal',
    name: 'Kirwani lehra',
    raga: 'Kirwani',
    ragaNotes: ['S', 'R', 'g', 'm', 'P', 'd', 'N'],
    beats: [
      "S'", '-',
      'd', 'P', 'm',
      'g', 'R',
      'S', 'g m', 'P N',
    ],
  },
];

export function lehrasForTaal(taalId: string): Lehra[] {
  return LEHRAS.filter((l) => l.taalId === taalId);
}

export function getLehra(id: string): Lehra | undefined {
  return LEHRAS.find((l) => l.id === id);
}
