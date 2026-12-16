import { NODES, PATHS, TILE, type NodeId, type PathId, type SysStep } from '../../data/system'

/**
 * The routes between nodes, as points in map units. The flat map turns them into SVG paths and the 3D
 * scene into tubes, so both draw the same wiring.
 */

export type Pt = [number, number]

/** How far below the tile centre the flat map's label block ends; vertical links leave from there. */
export const LABEL_BOTTOM = 58

/** Links that share a corridor get their own vertical, so they don't draw on top of each other. */
const MID_X: Record<string, number> = { 'rlb-webapp': 532, 'webapp-convdb': 548 }

/** The KV cache pool sits below the replica; its link runs down the replica's right edge, clear of the decode loop. */
const POOL_X = 1238
const TO_POOL: Pt[] = [
  [NODES.kvcache.cx + TILE, NODES.kvcache.cy],
  [POOL_X, NODES.kvcache.cy],
  [POOL_X, NODES.kvpool.cy],
  [NODES.kvpool.cx + TILE, NODES.kvpool.cy],
]

/**
 * A connector between two nodes, leaving and entering icon tiles. Vertical links leave from `below`
 * under the upper node: the flat map's labels sit there, the 3D scene's float above instead.
 */
export function linkPts(a: NodeId, b: NodeId, below = LABEL_BOTTOM): Pt[] {
  if (a === 'kvcache' && b === 'kvpool') return TO_POOL
  if (a === 'kvpool' && b === 'kvcache') return [...TO_POOL].reverse()
  const A = NODES[a]
  const B = NODES[b]
  if (Math.abs(A.cx - B.cx) < 4) {
    return B.cy > A.cy
      ? [
          [A.cx, A.cy + below],
          [A.cx, B.cy - TILE],
        ]
      : [
          [A.cx, A.cy - TILE],
          [A.cx, B.cy + below],
        ]
  }
  if (Math.abs(A.cy - B.cy) < 4) {
    const right = B.cx > A.cx
    return [
      [A.cx + (right ? TILE : -TILE), A.cy],
      [B.cx + (right ? -TILE : TILE), A.cy],
    ]
  }
  // Inside the replica, a short diagonal from corner to corner keeps clear of the labels and the return lane.
  if (A.layer === 'gpu' && B.layer === 'gpu') {
    const sx = Math.sign(B.cx - A.cx)
    const sy = Math.sign(B.cy - A.cy)
    return [
      [A.cx + sx * (TILE - 4), A.cy + sy * (TILE - 4)],
      [B.cx - sx * (TILE - 4), B.cy - sy * (TILE - 4)],
    ]
  }
  const right = B.cx > A.cx
  const x1 = A.cx + (right ? TILE : -TILE)
  const x2 = B.cx + (right ? -TILE : TILE)
  const mid = MID_X[`${a}-${b}`] ?? (x1 + x2) / 2
  return [
    [x1, A.cy],
    [mid, A.cy],
    [mid, B.cy],
    [x2, B.cy],
  ]
}

/** Tokens leave the replica along a return channel between the second and third rows, back to the gateway. */
export const LANE_Y = 240
export const RETURN_CHANNEL: Pt[] = [
  [NODES.decode.cx, NODES.decode.cy - TILE],
  [NODES.decode.cx, LANE_Y],
  [NODES.gateway.cx, LANE_Y],
  [NODES.gateway.cx, NODES.gateway.cy - TILE],
]

/** The router's links to the replicas this request doesn't use. */
export const SPARE_LINKS: Pt[][] = (['replica1', 'replica3'] as const).map((r) => [
  [834, 290],
  [932, 290],
  [932, NODES[r].cy],
  [NODES[r].cx - TILE, NODES[r].cy],
])

/** Whether a step's hop is the return channel out of the replica. */
export const isReturn = (step: SysStep) => step.from === 'decode' && step.at === 'gateway'

/** The packet's route for a step: one link, the return channel, or several links joined through `via`. */
export function hopPts(step: SysStep, below = LABEL_BOTTOM): Pt[] | undefined {
  if (!step.from) return undefined
  if (isReturn(step)) return RETURN_CHANNEL
  const stops = [step.from, ...(step.via ?? []), step.at]
  return stops.slice(1).flatMap((b, i) => linkPts(stops[i], b, below))
}

/** Points as an SVG path. */
export const toD = (pts: Pt[]) => pts.map(([x, y], i) => `${i ? 'L' : 'M'} ${x} ${y}`).join(' ')

/** Every link used by either path, drawn once. */
export const LINKS = (() => {
  const seen = new Set<string>()
  const out: { a: NodeId; b: NodeId; only?: PathId }[] = []
  for (const pid of ['web', 'api'] as PathId[])
    for (const s of PATHS[pid].steps) {
      if (!s.from || s.back) continue
      const key = [s.from, s.at].sort().join('-')
      if (seen.has(key)) continue
      seen.add(key)
      out.push({ a: s.from, b: s.at, only: NODES[s.from].only ?? NODES[s.at].only })
    }
  return out
})()
