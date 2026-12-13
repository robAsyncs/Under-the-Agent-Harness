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

// ── The words as vectors ────────────────────────────────────────────────────

/**
 * Each word is a point in DIMS-dimensional space. Real models use thousands of dimensions; twelve is
 * enough to show that any 3D picture is one view of many. The first three numbers are the word's place
 * in the 3D map's opening view; the rest are shared by words of the same kind, so neighbours stay
 * neighbours whichever three directions you look along.
 */
export const DIMS = 12

/** A stable pseudo-random number in [-0.5, 0.5), so the vectors are the same on every visit. */
export function jitter(seed: string, salt: number) {
  let h = 2166136261 ^ salt
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000 - 0.5
}

const SCALE = 1 / 45
/** How far back each kind of word sits in the opening view. */
export const DEPTH: Record<Cluster, number> = { animal: -1.2, space: -3.2, verb: 0.6, thing: 1.4 }
/** The raw map box to the opening view's 3D space. */
export const home3 = (x: number, y: number, z: number): [number, number, number] => [
  (x - 161) * SCALE,
  -(y - 192) * SCALE,
  z,
]

const CENTRE: Record<Cluster, number[]> = Object.fromEntries(
  (['animal', 'space', 'verb', 'thing'] as Cluster[]).map((c) => [
    c,
    Array.from({ length: DIMS - 3 }, (_, k) => jitter(c, 10 + k) * 4.4),
  ]),
) as Record<Cluster, number[]>

export const VECTORS: Record<string, number[]> = Object.fromEntries(
  RAW.map((w) => [
    w.word,
    [
      ...home3(w.x, w.y, DEPTH[w.c] + jitter(w.word, 1) * 1.1),
      ...CENTRE[w.c].map((v, k) => v + jitter(w.word, 30 + k) * 0.7),
    ],
  ]),
)

// "The cat sat on the" means something like the things you sit on, so it lands among them.
const NEAR_WORDS = ['mat', 'rug', 'floor']
export const CONTEXT_VEC: number[] = [
  ...home3(CONTEXT_RAW.x, CONTEXT_RAW.y, 1.3),
  ...CENTRE.thing.map((_, k) => NEAR_WORDS.reduce((sum, w) => sum + VECTORS[w][3 + k], 0) / NEAR_WORDS.length),
]

export const distance = (a: number[], b: number[]) => Math.hypot(...a.map((v, k) => v - b[k]))

/** The words nearest the sentence, measured in all DIMS dimensions. */
export const NEAREST = [...RAW]
  .sort((a, b) => distance(VECTORS[a.word], CONTEXT_VEC) - distance(VECTORS[b.word], CONTEXT_VEC))
  .slice(0, 3)
  .map((w) => w.word)

/** Each dimension scaled to −1…1, for drawing a vector as a strip of cells. */
const RANGE = Array.from({ length: DIMS }, (_, k) =>
  Math.max(...[...Object.values(VECTORS), CONTEXT_VEC].map((v) => Math.abs(v[k]))),
)
export const forDisplay = (v: number[]) => v.map((x, k) => x / RANGE[k])
