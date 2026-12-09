import { useState } from 'react'

const STAGES = 4

type Cell = { mb: number; pass: 'fwd' | 'bwd' } | null

/** GPipe: every micro-batch goes forward through all stages, then every one goes backward. */
function schedule(m: number) {
  const T = 2 * (m + STAGES - 1)
  const rows: Cell[][] = Array.from({ length: STAGES }, () => Array<Cell>(T).fill(null))
  for (let s = 0; s < STAGES; s++) {
    for (let i = 0; i < m; i++) {
      rows[s][s + i] = { mb: i, pass: 'fwd' }
      rows[s][m + STAGES - 1 + (STAGES - 1 - s) + i] = { mb: i, pass: 'bwd' }
    }
  }
  return { rows, T }
}

const STEPS = [1, 2, 4, 8, 16, 32]

export function PipelineDemo() {
  const [mi, setMi] = useState(2)
  const m = STEPS[mi]
  const { rows, T } = schedule(m)
  const bubble = (STAGES - 1) / (m + STAGES - 1)

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <span className="small muted">One batch, split into micro-batches, through {STAGES} pipeline stages.</span>
        <label className="slider">
          Micro-batches
          <input type="range" min={0} max={STEPS.length - 1} value={mi} onChange={(e) => setMi(Number(e.target.value))} />
          <output>{m}</output>
        </label>
      </div>

      <div className="ts-pipe" style={{ ['--cols' as string]: T }}>
        {rows.map((row, s) => (
          <div key={s} className="ts-pipe-row">
            <span className="ts-pipe-label">
              GPUs {s * 2 + 1}–{s * 2 + 2}
              <em>layers {s * 20 + 1}–{s * 20 + 20}</em>
            </span>
            <div className="ts-pipe-cells">
              {row.map((c, t) => (
                <span
                  key={t}
                  className={c ? `ts-pipe-cell ts-pipe-${c.pass}` : 'ts-pipe-cell ts-pipe-idle'}
                  title={c ? `micro-batch ${c.mb + 1}, ${c.pass === 'fwd' ? 'forward' : 'backward'}` : 'idle'}
                >
                  {c && T <= 24 ? c.mb + 1 : ''}
                </span>
              ))}
            </div>
          </div>
        ))}
        <div className="ts-pipe-axis">time →</div>
      </div>

      <div className="ts-pipe-foot">
        <p className="ts-legend">
          <span className="ts-swatch ts-pipe-fwd" /> forward
          <span className="ts-swatch ts-pipe-bwd" /> backward
          <span className="ts-swatch ts-pipe-idle" /> idle (the bubble)
        </p>
        <dl className="ts-stats ts-stats-2">
          <div>
            <dt>Time idle</dt>
            <dd className={bubble > 0.3 ? 'ts-warn' : ''}>{Math.round(bubble * 100)}%</dd>
          </div>
          <div>
            <dt>Time steps</dt>
            <dd>{T}</dd>
          </div>
        </dl>
      </div>

      <p className="demo-note">
        {m === 1
          ? 'With the batch in one piece, each stage waits for the one before it, so only one stage works at a time: 75% of the GPU time is wasted.'
          : `Each stage starts as soon as the first micro-batch arrives, so the stages overlap. The idle wedges at the start and end, (stages − 1) ÷ (micro-batches + stages − 1), shrink as micro-batches grow. The cost is memory: every micro-batch’s activations are kept until its backward pass, which is why real schedules such as 1F1B start backward passes early.`}
      </p>
    </div>
  )
}
