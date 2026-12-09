import { useState } from 'react'

/** Reply lengths, in decode steps, of the requests waiting in line. */
const LENGTHS = [3, 8, 2, 5, 4, 2, 6, 3, 7, 2, 4, 3]
const SLOTS = 4
const NAMES = 'ABCDEFGHIJKL'

/** grid[slot][step] = request index, or -1 when the slot is idle. */
type Grid = number[][]

function staticBatches(): Grid {
  const grid: Grid = Array.from({ length: SLOTS }, () => [])
  for (let start = 0; start < LENGTHS.length; start += SLOTS) {
    const group = LENGTHS.slice(start, start + SLOTS)
    const longest = Math.max(...group)
    for (let s = 0; s < SLOTS; s++) {
      for (let t = 0; t < longest; t++) grid[s].push(t < (group[s] ?? 0) ? start + s : -1)
    }
  }
  return grid
}

function continuousBatches(): Grid {
  const grid: Grid = Array.from({ length: SLOTS }, () => [])
  const left = Array(SLOTS).fill(0)
  const who = Array(SLOTS).fill(-1)
  let next = 0
  while (next < LENGTHS.length || left.some((l) => l > 0)) {
    for (let s = 0; s < SLOTS; s++) {
      if (left[s] === 0 && next < LENGTHS.length) {
        who[s] = next
        left[s] = LENGTHS[next++]
      }
    }
    for (let s = 0; s < SLOTS; s++) {
      grid[s].push(left[s] > 0 ? who[s] : -1)
      if (left[s] > 0) left[s]--
    }
  }
  return grid
}

const STATIC = staticBatches()
const CONTINUOUS = continuousBatches()
const STEPS = STATIC[0].length

function done(grid: Grid, upTo: number) {
  const last = new Map<number, number>()
  grid.forEach((row) => row.forEach((r, t) => r >= 0 && last.set(r, t)))
  return [...last.values()].filter((t) => t < upTo).length
}

function Lane({ title, grid, step }: { title: string; grid: Grid; step: number }) {
  const finished = done(grid, step)
  const idle = grid.reduce((a, row) => a + row.slice(0, Math.min(step, row.length)).filter((r) => r < 0).length, 0)
  const end = grid[0].length
  return (
    <div className="ts-batch-lane">
      <div className="ts-batch-title">
        <strong>{title}</strong>
        <span>
          {finished}/{LENGTHS.length} replies done · {idle} idle slot-steps
          {step >= end && ` · finished at step ${end}`}
        </span>
      </div>
      <div className="ts-batch-grid" style={{ ['--cols' as string]: STEPS }}>
        {grid.map((row, s) =>
          Array.from({ length: STEPS }, (_, t) => {
            const r = row[t] ?? -2
            const shown = t < step
            const first = r >= 0 && row[t - 1] !== r
            return (
              <span
                key={`${s}-${t}`}
                className={`ts-batch-cell ${!shown || r === -2 ? '' : r < 0 ? 'ts-batch-idle' : `ts-batch-r${r % 5}`}`}
              >
                {shown && first ? NAMES[r] : ''}
              </span>
            )
          }),
        )}
      </div>
    </div>
  )
}

export function BatchingDemo() {
  const [step, setStep] = useState(STEPS)
  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <span className="small muted">
          {LENGTHS.length} requests, {SLOTS} batch slots. Each letter is a request; its colour runs for as many steps as its reply is long.
        </span>
        <label className="slider">
          Decode step
          <input type="range" min={0} max={STEPS} value={step} onChange={(e) => setStep(Number(e.target.value))} />
          <output>{step}</output>
        </label>
      </div>
      <Lane title="Static batching" grid={STATIC} step={step} />
      <Lane title="Continuous batching" grid={CONTINUOUS} step={step} />
      <p className="demo-note">
        With static batching, a batch runs until its longest reply is done, and finished slots sit idle (hatched)
        while new requests wait in line. Continuous batching hands a free slot to the next request at the very next
        step, so the same {LENGTHS.length} replies finish in {CONTINUOUS[0].length} steps instead of {STEPS}, and
        short replies no longer wait behind long ones.
      </p>
    </div>
  )
}
