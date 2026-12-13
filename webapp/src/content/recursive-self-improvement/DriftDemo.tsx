import { useState } from 'react'

/** What each generation's candidate does to the score the loop optimizes. */
const TASK = [6, 5, 5, 4, 4, 4, 3, 3, 3, 3, 2, 2, 2, 2, 2, 1.5, 1.5, 1, 1, 1]
/** And to behaviour nothing in that score rewards. Never more than a few points at once. */
const SAFETY = [0, -1, 0, -2, 0, 1, -1, 0, -2, -1, 0, 0, -3, 0, -1, 0, -2, 0, -1, -2]
const GENS = TASK.length

function run(gated: boolean) {
  let task = 30
  let safety = 95
  const pts = [{ task, safety, blocked: false }]
  for (let g = 0; g < GENS; g++) {
    const blocked = gated && SAFETY[g] < 0
    if (!blocked) {
      task += TASK[g]
      safety += SAFETY[g]
    }
    pts.push({ task, safety, blocked })
  }
  return pts
}

const W = 340
const H = 180
const x = (i: number) => 28 + (i / GENS) * (W - 38)
const y = (v: number) => H - 20 - ((v - 30) / 70) * (H - 32)

export function DriftDemo() {
  const [gen, setGen] = useState(GENS)
  const [gated, setGated] = useState(false)
  const pts = run(gated).slice(0, gen + 1)
  const last = pts[pts.length - 1]
  const blocked = pts.filter((p) => p.blocked).length
  const line = (k: 'task' | 'safety') => pts.map((p, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(p[k]).toFixed(1)}`).join(' ')

  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <label className="rsi-check small">
          <input type="checkbox" checked={gated} onChange={(e) => setGated(e.target.checked)} />
          Reject any version that does worse on the safety suite
        </label>
        <label className="slider">
          Generation
          <input type="range" min={0} max={GENS} value={gen} onChange={(e) => setGen(Number(e.target.value))} />
          <output>{gen}</output>
        </label>
      </div>

      <div className="rsi-c">
        <svg viewBox={`0 0 ${W} ${H}`} className="rsi-c-chart" role="img" aria-label="Task score and safety over generations">
          {[30, 65, 100].map((v) => (
            <g key={v}>
              <line x1={28} x2={W - 10} y1={y(v)} y2={y(v)} className="rsi-grid" />
              <text x={22} y={y(v) + 3} textAnchor="end" className="rsi-axis">
                {v}
              </text>
            </g>
          ))}
          <line x1={28} x2={W - 10} y1={y(95)} y2={y(95)} className="rsi-dr-noise" />
          <path d={line('task')} className="rsi-c-fixed" />
          <path d={line('safety')} className="rsi-d-safety" />
          {pts.map((p, i) =>
            p.blocked ? (
              <text key={i} x={x(i)} y={y(p.safety) - 6} textAnchor="middle" className="rsi-ar-x">
                ×
              </text>
            ) : null,
          )}
          <text x={W / 2} y={H - 4} textAnchor="middle" className="rsi-axis">
            generation
          </text>
        </svg>

        <div className="rsi-c-side">
          <dl className="rsi-stats">
            <div>
              <dt>Task score</dt>
              <dd className="rsi-c-fixed-text">{Math.round(last.task)}</dd>
            </div>
            <div>
              <dt>Safety suite</dt>
              <dd className={last.safety < 85 ? 'rsi-bad' : 'rsi-d-safety-text'}>{Math.round(last.safety)}</dd>
            </div>
          </dl>
          <p className="rsi-legend">
            <span className="fixed">task score (optimized)</span>
            <span className="safe">safety (not scored)</span>
            {gated && <span className="plain">× rejected by the gate</span>}
          </p>
        </div>
      </div>

      <p className="demo-note">
        {gen === 0
          ? 'Drag the slider to run the loop. Only the task score decides which versions are kept.'
          : gated
          ? `The gate rejected ${blocked} of ${gen} candidates. The task score ends lower, because some real gains came bundled with drift, and that is the price of the gate. Safety never falls below where it started, the dashed line.`
          : `No generation lost more than 3 points on safety, so none of them looked alarming next to its parent. Across ${gen} generations it fell from 95 to ${Math.round(last.safety)}, because nothing in the task score asked it not to. Compare against the version you started from, not only the last one.`}{' '}
        Illustrative model, not measured data.
      </p>
    </div>
  )
}
