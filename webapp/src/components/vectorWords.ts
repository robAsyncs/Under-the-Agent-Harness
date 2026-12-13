/** The word map shared by the flat language-model picture and its 3D version. */

export type Step = 'read' | 'place' | 'look' | 'predict'

export type Cluster = 'animal' | 'thing' | 'space' | 'verb'

// Laid out in a 290 × 252 box; VectorScene fits it into its map.
export const RAW: { word: string; x: number; y: number; c: Cluster }[] = [
  { word: 'cat', x: 66, y: 108, c: 'animal' },
  { word: 'kitten', x: 96, y: 126, c: 'animal' },
  { word: 'dog', x: 52, y: 138, c: 'animal' },
  { word: 'mouse', x: 104, y: 94, c: 'animal' },
  { word: 'moon', x: 228, y: 100, c: 'space' },
  { word: 'star', x: 258, y: 120, c: 'space' },
  { word: 'planet', x: 202, y: 134, c: 'space' },
  { word: 'sun', x: 268, y: 80, c: 'space' },
  { word: 'sat', x: 64, y: 262, c: 'verb' },
  { word: 'ran', x: 96, y: 284, c: 'verb' },
  { word: 'slept', x: 52, y: 296, c: 'verb' },
  { word: 'mat', x: 190, y: 236, c: 'thing' },
  { word: 'rug', x: 222, y: 270, c: 'thing' },
  { word: 'floor', x: 170, y: 274, c: 'thing' },
  { word: 'sofa', x: 238, y: 226, c: 'thing' },
  { word: 'chair', x: 256, y: 256, c: 'thing' },
]

// Where "The cat sat on the" lands, in the same raw box as RAW.
export const CONTEXT_RAW = { x: 198, y: 252 }
