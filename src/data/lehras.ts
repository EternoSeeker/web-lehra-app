import type { Lehra } from './types';

/*
 * Draft lehras. These are simple original melodies written to fit each
 * taal, not traditional compositions; correct them by ear as needed.
 * See the notation guide in ./types.ts.
 */
export const LEHRAS: Lehra[] = [
  {
    id: 'teental-chandrakauns',
    taalId: 'teental',
    name: 'Chandrakauns lehra',
    raga: 'Chandrakauns',
    ragaNotes: ['S', 'g', 'm', 'd', 'N'],
    beats: [
      "S'", '-', 'N', 'd',
      'm', '-', 'g', 'm',
      'g', 'S', '.N', 'S',
      'g', 'm', 'd', 'N',
    ],
  },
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
