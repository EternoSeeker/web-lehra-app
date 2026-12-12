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
    // The Dha closing the first, second and last vibhag.
    lightMatras: [4, 8, 16],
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
  {
    id: 'ektaal',
    name: 'Ektaal',
    nameDevanagari: 'एकताल',
    matras: 12,
    vibhags: [2, 2, 2, 2, 2, 2],
    marks: ['X', '0', '2', '0', '3', '4'],
    theka: [
      'Dhin', 'Dhin',
      'DhaGe', 'TiRaKiTa',
      'Tu', 'Na',
      'Kat', 'Ta',
      'DhaGe', 'TiRaKiTa',
      'Dhi', 'Na',
    ],
  },
  {
    // Rupak's sam falls on khali; it is marked X here because the app needs a
    // sam mark on beat 1, and the metronome plays the sam sound there.
    id: 'rupak',
    name: 'Rupak',
    nameDevanagari: 'रूपक',
    matras: 7,
    vibhags: [3, 2, 2],
    marks: ['X', '1', '2'],
    theka: [
      'Tin', 'Tin', 'Na',
      'Dhi', 'Na',
      'Dhi', 'Na',
    ],
  },
];

export function getTaal(id: string): Taal | undefined {
  return TAALS.find((t) => t.id === id);
}
