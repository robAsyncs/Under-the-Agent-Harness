import { useState } from 'react'

const GENS = 10
const BINS = 29
const LO = -3.5
const HI = 3.5

type Mode = 'own' | 'real'

/** Spread of the model's outputs after g generations, relative to the real data's. */
function spread(g: number, mode: Mode) {
  // Each round fits a finite sample of the last model's outputs, so rare cases are under-sampled and the spread shrinks.
  // Keeping real data in every round anchors it near the original.
  return mode === 'own' ? 0.93 ** g : 0.9 + 0.1 * 0.6 ** g
}

/** Each curve is drawn to its own peak, so only its width changes. */
const density = (x: number, s: number) => Math.exp(-(x * x) / (2 * s * s))

/** Abramowitz–Stegun approximation, good to about 1e-7. */
function erf(x: number) {
  const t = 1 / (1 + 0.3275911 * Math.abs(x))
  const y = 1 - ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x)
  return x >= 0 ? y : -y
}

/** Share of outputs further than 2 (the real data's "rare" cases) from the centre. */
const tail = (s: number) => 1 - erf(2 / (s * Math.SQRT2))

const W = 340
const H = 160
const bw = (W - 20) / BINS
const xs = Array.from({ length: BINS }, (_, i) => LO + ((i + 0.5) / BINS) * (HI - LO))
const y = (d: number) => H - 20 - d * (H - 34)

export function CollapseDemo() {
  const [gen, setGen] = useState(0)
  const [mode, setMode] = useState<Mode>('own')
  const s = spread(gen, mode)
  const rare = Math.round((tail(s) / tail(1)) * 100)
  const outline = xs.map((x, i) => `${i ? 'L' : 'M'} ${(10 + (i + 0.5) * bw).toFixed(1)} ${y(density(x, 1)).toFixed(1)}`).join(' ')

  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <div className="speed" role="group" aria-label="Training data">
          <button type="button" className={mode === 'own' ? 'on' : ''} onClick={() => setMode('own')}>
            Only its own outputs
          </button>
          <button type="button" className={mode === 'real' ? 'on' : ''} onClick={() => setMode('real')}>
            Keep real data in every round
          </button>
        </div>
        <label className="slider">
          Generation
          <input type="range" min={0} max={GENS} value={gen} onChange={(e) => setGen(Number(e.target.value))} />
          <output>{gen}</output>
        </label>
      </div>

      <div className="rsi-c">
        <svg viewBox={`0 0 ${W} ${H}`} className="rsi-c-chart" role="img" aria-label="Distribution of model outputs">
          <rect x={10} y={10} width={(W - 20) * (1.5 / (HI - LO))} height={H - 30} className="rsi-col-tail" />
          <rect x={W - 10 - (W - 20) * (1.5 / (HI - LO))} y={10} width={(W - 20) * (1.5 / (HI - LO))} height={H - 30} className="rsi-col-tail" />
          {xs.map((x, i) => (
            <rect
              key={i}
              x={10 + i * bw + 1}
              y={y(density(x, s))}
              width={bw - 2}
              height={Math.max(0, H - 20 - y(density(x, s)))}
              rx={2}
              className={Math.abs(x) > 2 ? 'rsi-col-bar rare' : 'rsi-col-bar'}
            />
          ))}
          <path d={outline} className="rsi-col-real" />
          <line x1={10} x2={W - 10} y1={H - 20} y2={H - 20} className="rsi-grid" />
          <text x={10 + 4} y={22} className="rsi-axis">
            rare
          </text>
          <text x={W - 14} y={22} textAnchor="end" className="rsi-axis">
            rare
          </text>
          <text x={W / 2} y={H - 5} textAnchor="middle" className="rsi-axis">
            kinds of output, common in the middle
          </text>
        </svg>

        <div className="rsi-c-side">
          <dl className="rsi-stats">
            <div>
              <dt>Spread</dt>
              <dd>{Math.round(s * 100)}%</dd>
            </div>
            <div>
              <dt>Rare cases left</dt>
              <dd className={rare < 50 ? 'rsi-bad' : ''}>{rare}%</dd>
            </div>
          </dl>
          <p className="rsi-legend">
            <span className="real">real data</span>
            <span className="model">model’s outputs</span>
          </p>
        </div>
      </div>

      <p className="demo-note">
        {mode === 'own'
          ? gen === 0
            ? 'Generation 0 is trained on real data. Drag the slider: each next model learns only from the previous one’s outputs.'
            : `After ${gen} generation${gen > 1 ? 's' : ''} of learning from itself, ${100 - rare}% of the rare cases are gone. Each round samples a finite set of outputs, under-samples the unusual ones, and the next model never learns they existed. The middle survives longest, which is why collapse is easy to miss on an average score.`
          : 'With real data mixed into every round, the spread settles close to the original. The fix is the same as in STaR: something from outside the model, whether real data or a checker, decides what the next model learns from.'}{' '}
        Illustrative model, not measured data.
      </p>
    </div>
  )
}
