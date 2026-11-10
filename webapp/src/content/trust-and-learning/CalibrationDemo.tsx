import { useMemo, useState } from 'react'
import { seeded } from '../evaluation/random'

type Method = 'verbal' | 'agree'

const METHODS: { id: Method; name: string; how: string }[] = [
  { id: 'verbal', name: 'Ask “how sure are you?”', how: 'The model states a percentage with its answer.' },
  { id: 'agree', name: 'Sample 5 and compare', how: 'Confidence = the share of 5 samples that give the same answer.' },
]

const N = 400

type Item = { conf: number; correct: boolean }

/** Illustrative questions: each has a hidden chance q the model gets it right. */
function makeItems(method: Method): Item[] {
  const rand = seeded(method === 'verbal' ? 11 : 12)
  return Array.from({ length: N }, () => {
    const q = 0.15 + 0.85 * rand()
    const correct = rand() < q
    let conf: number
    if (method === 'verbal') {
      // Bunched near the top whatever the real odds: chat models rarely say “40%”.
      conf = Math.min(0.99, 0.72 + 0.22 * q + (rand() - 0.5) * 0.12)
    } else {
      // Votes out of 5 track the real odds, with sampling noise.
      let votes = 0
      for (let i = 0; i < 5; i++) if (rand() < q) votes++
      conf = votes / 5
    }
    return { conf, correct }
  })
}

const BINS = 5

export function CalibrationDemo() {
  const [method, setMethod] = useState<Method>('verbal')
  const [threshold, setThreshold] = useState(0.6)
  const items = useMemo(() => makeItems(method), [method])

  const bins = Array.from({ length: BINS }, (_, b) => {
    const lo = b / BINS
    const hi = (b + 1) / BINS
    const inBin = items.filter((it) => it.conf >= lo && (it.conf < hi || (b === BINS - 1 && it.conf <= 1)))
    const acc = inBin.length ? inBin.filter((i) => i.correct).length / inBin.length : 0
    const conf = inBin.length ? inBin.reduce((s, i) => s + i.conf, 0) / inBin.length : (lo + hi) / 2
    return { lo, hi, n: inBin.length, acc, conf }
  })
  const ece = bins.reduce((s, b) => s + (b.n / N) * Math.abs(b.acc - b.conf), 0)
  const answered = items.filter((i) => i.conf >= threshold)
  const coverage = answered.length / N
  const accuracy = answered.length ? answered.filter((i) => i.correct).length / answered.length : 0
  const overall = items.filter((i) => i.correct).length / N

  const W = 260
  const H = 200
  const bw = W / BINS
  return (
    <div className="demo">
      <div className="demo-controls tr-tabs-head">
        <div className="speed" role="group" aria-label="Confidence method">
          {METHODS.map((m) => (
            <button key={m.id} type="button" className={method === m.id ? 'on' : ''} onClick={() => setMethod(m.id)}>
              {m.name}
            </button>
          ))}
        </div>
        <span className="small muted">{METHODS.find((m) => m.id === method)!.how}</span>
      </div>

      <div className="tr-calib">
        <svg viewBox={`-34 -10 ${W + 44} ${H + 40}`} className="tr-rel" role="img" aria-label="Reliability diagram">
          {[0, 0.5, 1].map((t) => (
            <g key={t}>
              <line x1={0} x2={W} y1={H - t * H} y2={H - t * H} className="tr-grid" />
              <text x={-6} y={H - t * H + 4} textAnchor="end" className="tr-axis">
                {t * 100}%
              </text>
            </g>
          ))}
          {bins.map((b, i) => (
            <g key={i}>
              {b.n > 0 && (
                <>
                  <rect
                    x={i * bw + 4}
                    width={bw - 8}
                    y={H - b.acc * H}
                    height={b.acc * H}
                    className="tr-bar"
                    opacity={Math.min(1, 0.35 + b.n / 120)}
                  />
                  <rect
                    x={i * bw + 4}
                    width={bw - 8}
                    y={Math.min(H - b.acc * H, H - b.conf * H)}
                    height={Math.abs(b.acc - b.conf) * H}
                    className="tr-gap"
                  />
                </>
              )}
              <text x={i * bw + bw / 2} y={H + 14} textAnchor="middle" className="tr-axis">
                {Math.round(b.lo * 100)}–{Math.round(b.hi * 100)}
              </text>
              <text x={i * bw + bw / 2} y={H + 26} textAnchor="middle" className="tr-axis tr-axis-n">
                n={b.n}
              </text>
            </g>
          ))}
          <line x1={0} y1={H} x2={W} y2={0} className="tr-diag" />
          <line
            x1={threshold * W}
            x2={threshold * W}
            y1={-6}
            y2={H}
            className="tr-thresh"
          />
        </svg>
        <div className="tr-calib-side">
          <p className="small muted tr-legend">
            Bars: how often answers in each confidence band were right. Dashed line: perfect calibration. Red: the
            gap.
          </p>
          <label className="slider tr-slider">
            Answer only above
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={threshold}
              onChange={(e) => setThreshold(Number(e.target.value))}
            />
            <output>{Math.round(threshold * 100)}%</output>
          </label>
          <dl className="tr-stats">
            <div>
              <dt>Answered</dt>
              <dd>{Math.round(coverage * 100)}%</dd>
            </div>
            <div>
              <dt>Right when answering</dt>
              <dd>{answered.length ? `${Math.round(accuracy * 100)}%` : '–'}</dd>
            </div>
            <div>
              <dt>Calibration error</dt>
              <dd>{(ece * 100).toFixed(0)} pts</dd>
            </div>
          </dl>
        </div>
      </div>
      <p className="demo-note">
        {method === 'verbal'
          ? `Almost every answer claims 70–100%, but overall only ${Math.round(overall * 100)}% are right, so a threshold can’t separate good answers from bad ones: raising it mostly just answers less.`
          : 'Agreement spreads answers across the whole range and tracks how often they are right. Now a threshold works: raise it and the agent answers fewer questions, but gets more of those right.'}{' '}
        Illustrative data, five times the tokens for the second method.
      </p>
    </div>
  )
}
