import type { Lehra } from './types';

/*
 * Lehras. The first listed for a taal is its default. See the notation guide
 * in the README.
 */
const KHAMAJ = ['S', 'R', 'G', 'm', 'P', 'D', 'n', 'N'];
const DESH = ['S', 'R', 'G', 'm', 'P', 'D', 'n', 'N'];
const ALHAIYA_BILAWAL = ['S', 'R', 'G', 'm', 'P', 'D', 'n', 'N'];
const BHOOP = ['S', 'R', 'G', 'P', 'D'];
const JANASAMOHINI = ['S', 'R', 'G', 'P', 'D', 'n'];
const BHINNA_SHADJ = ['S', 'G', 'm', 'D', 'N'];
const PILU = ['S', 'R', 'g', 'G', 'm', 'P', 'd', 'D', 'n', 'N'];
const CHARUKESHI = ['S', 'R', 'G', 'm', 'P', 'd', 'n'];
const TILANG = ['S', 'G', 'm', 'P', 'n', 'N'];
const KEDAR = ['S', 'R', 'G', 'm', 'M', 'P', 'D', 'N'];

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
    id: 'teental-desh-2',
    taalId: 'teental',
    name: 'Desh lehra 2',
    raga: 'Desh',
    ragaNotes: DESH,
    beats: [
      'N', '-', '-', "S'",
      'P', 'N', "S'", "R'",
      'n', '-', '-', 'D',
      'P', 'D', 'm', 'P',
    ],
  },
  {
    id: 'teental-alhaiya-bilawal',
    taalId: 'teental',
    name: 'Alhaiya Bilawal lehra',
    raga: 'Alhaiya Bilawal',
    ragaNotes: ALHAIYA_BILAWAL,
    beats: [
      "S'", "S'", "S'", "N S'",
      'D', 'n', 'D', 'P',
      'G', 'm', 'R', 'R',
      'G', 'P', 'D', 'N',
    ],
  },
  {
    id: 'teental-bhoop',
    taalId: 'teental',
    name: 'Bhoop lehra',
    raga: 'Bhoop',
    ragaNotes: BHOOP,
    beats: [
      "S'", '-', 'D', 'P',
      'G', 'R', 'G', 'P',
      'G', 'R', 'S', 'R',
      'G', 'P', '-', 'D',
    ],
  },
  {
    id: 'teental-janasamohini',
    taalId: 'teental',
    name: 'Janasamohini lehra',
    raga: 'Janasamohini',
    ragaNotes: JANASAMOHINI,
    beats: [
      "S'", "S'", "S'", "P S'",
      'n', 'D P', 'G P', 'D n',
      'D', 'P', 'G', 'R .n',
      'S', 'G', 'P', "n R'",
    ],
  },
  {
    id: 'teental-bhinna-shadj',
    taalId: 'teental',
    name: 'Bhinna Shadj lehra',
    raga: 'Bhinna Shadj',
    ragaNotes: BHINNA_SHADJ,
    beats: [
      "S'", '-', "S'", '-',
      'D', '-', 'm', '-',
      'G', '-', 'S', '-',
      'G', 'm', 'D', 'N',
    ],
  },
  {
    id: 'teental-pilu',
    taalId: 'teental',
    name: 'Pilu lehra',
    raga: 'Pilu',
    ragaNotes: PILU,
    beats: [
      'G', '-', 'G', 'S',
      'G', 'm', 'd', 'P',
      'g', '-', 'g', 'R',
      'S', 'R', '.N', 'S',
    ],
  },
  {
    id: 'teental-charukeshi',
    taalId: 'teental',
    name: 'Charukeshi lehra',
    raga: 'Charukeshi',
    ragaNotes: CHARUKESHI,
    beats: [
      "S'", "S'", "R'", "S'",
      'n', 'd', 'P', 'm',
      'G', 'R', 'S', 'R',
      'G', 'm', 'd', 'n',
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
  // Composed for this app, not a traditional composition.
  {
    id: 'jhaptaal-tilang',
    taalId: 'jhaptaal',
    name: 'Tilang lehra',
    raga: 'Tilang',
    ragaNotes: TILANG,
    beats: [
      "S'", "S'",
      'P N', "S' G'", "S'",
      'n', 'P',
      'G m', 'P m', 'P N',
    ],
    drut: {
      fromBpm: 160,
      beats: [
        "S'", '-',
        'P', 'N', "S'",
        "G'", "S'",
        'n', 'P', 'N',
      ],
    },
  },
  {
    id: 'ektaal-kedar',
    taalId: 'ektaal',
    name: 'Kedar lehra',
    raga: 'Kedar',
    ragaNotes: KEDAR,
    beats: [
      "S'", "S'",
      'D', 'P',
      'M P', 'D P',
      'm', 'm',
      'R', 'S',
      'M P', 'D N',
    ],
    drut: {
      fromBpm: 160,
      beats: [
        "S'", '-',
        'D', 'P',
        'm', '-',
        'R', 'S',
        'M', 'P',
        'D', 'N',
      ],
    },
  },
];

export function lehrasForTaal(taalId: string): Lehra[] {
  return LEHRAS.filter((l) => l.taalId === taalId);
}

export function getLehra(id: string): Lehra | undefined {
  return LEHRAS.find((l) => l.id === id);
}
