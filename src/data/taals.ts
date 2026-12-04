import type { Taal } from './types';

export const TAALS: Taal[] = [
  {
    id: 'teental',
    name: 'Teental',
    nameDevanagari: 'तीनताल',
    matras: 16,
    vibhags: [4, 4, 4, 4],
    marks: ['X', '2', '0', '3'],
    theka: [
      'Dha', 'Dhin', 'Dhin', 'Dha',
      'Dha', 'Dhin', 'Dhin', 'Dha',
      'Dha', 'Tin', 'Tin', 'Ta',
      'Ta', 'Dhin', 'Dhin', 'Dha',
    ],
  },
  {
    id: 'jhaptaal',
    name: 'Jhaptaal',
    nameDevanagari: 'झपताल',
    matras: 10,
    vibhags: [2, 3, 2, 3],
    marks: ['X', '2', '0', '3'],
    theka: [
      'Dhi', 'Na',
      'Dhi', 'Dhi', 'Na',
      'Ti', 'Na',
      'Dhi', 'Dhi', 'Na',
    ],
  },
];

export function getTaal(id: string): Taal | undefined {
  return TAALS.find((t) => t.id === id);
}
