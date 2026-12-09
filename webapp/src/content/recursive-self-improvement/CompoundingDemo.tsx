import { useState } from 'react'

const GENS = 20
const START = 20
/** Fraction of the remaining gap to the ceiling each generation closes. */
const K0 = 0.12
/** How much a recursive loop sharpens its own improver each generation. */
const K_GROWTH = 1.25
const K_MAX = 0.7
/** How far the ceiling rises per generation, per point of score, when the loop can train the model. */
const WEIGHT_GAIN = 0.05

function simulate(ceiling: number, recursive: boolean, weights: boolean) {
  let s = START
  let c = ceiling
  let k = K0
  const scores = [s]
  const ceilings = [c]
  for (let g = 0; g < GENS; g++) {
    s += k * (c - s)
    if (recursive) k = Math.min(K_MAX, k * K_GROWTH)
    if (weights) c = Math.min(100, c + WEIGHT_GAIN * s)
    scores.push(s)
    ceilings.push(c)
  }
  const reach = scores.findIndex((v) => v >= 0.95 * ceiling)
  return { scores, ceilings, reach }
}

const W = 320
const H = 180
const x = (i: number) => 26 + (i / GENS) * (W - 36)
const y = (v: number) => H - 18 - (v / 100) * (H - 30)
const path = (vs: number[]) => vs.map((v, i) => `${i ? 'L' : 'M'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')

export function CompoundingDemo() {
  const [ceiling, setCeiling] = useState(60)
  const [weights, setWeights] = useState(false)
  const fixed = simulate(ceiling, false, weights)
  const rec = simulate(ceiling, true, weights)
  const end = (r: typeof fixed) => Math.round(r.scores[GENS])
  const gens = (r: typeof fixed) => (r.reach < 0 ? `more than ${GENS}` : String(r.reach))

  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <span className="small muted">Two loops that start the same. One also improves its own improver.</span>
        <label className="rsi-check small">
          <input type="checkbox" checked={weights} onChange={(e) => setWeights(e.target.checked)} />
          Loop can also train the model’s weights
        </label>
      </div>

      <div className="rsi-c">
        <svg viewBox={`0 0 ${W} ${H}`} className="rsi-c-chart" role="img" aria-label="Score over generations">
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={26} x2={W - 10} y1={y(v)} y2={y(v)} className="rsi-grid" />
              <text x={20} y={y(v) + 3} textAnchor="end" className="rsi-axis">
                {v}
              </text>
            </g>
          ))}
          <path d={path(rec.ceilings)} className="rsi-c-ceiling" />
          <path d={path(fixed.scores)} className="rsi-c-fixed" />
          <path d={path(rec.scores)} className="rsi-c-rec" />
          <text x={W / 2} y={H - 3} textAnchor="middle" className="rsi-axis">
            generation
          </text>
        </svg>

        <div className="rsi-c-side">
          <label className="slider">
            Base model ceiling
            <input
              type="range"
              min={35}
              max={95}
              step={5}
              value={ceiling}
              onChange={(e) => setCeiling(Number(e.target.value))}
            />
            <output>{ceiling}</output>
          </label>
          <dl className="rsi-stats">
            <div>
              <dt>Fixed improver</dt>
              <dd className="rsi-c-fixed-text">{end(fixed)}</dd>
            </div>
            <div>
              <dt>Improves itself</dt>
              <dd className="rsi-c-rec-text">{end(rec)}</dd>
            </div>
          </dl>
          <p className="rsi-legend">
            <span className="fixed">fixed improver</span>
            <span className="rec">improves its improver</span>
            <span className="ceil">ceiling</span>
          </p>
        </div>
      </div>

      <p className="demo-note">
        {weights
          ? 'Now each round of improvement also trains a better model, so the ceiling itself rises with the score. This is the loop people mean by an intelligence explosion, and the one frontier labs track: it compounds only if every round really does make the next model more capable, as measured by something the loop can’t game.'
          : `The self-improving loop reaches 95% of the ceiling in ${gens(rec)} generations; the fixed one takes ${gens(fixed)}. But both stop at the same place. Improving prompts, tools and the harness can only get the base model to what it is already able to do; move the slider to see that the model sets the limit.`}{' '}
        Illustrative model, not measured data.
      </p>
    </div>
  )
}
