import { useMemo, useState } from 'react'
import { seeded } from './random'

const RUNS = 40

/** Score of one suite run: n cases, each passing with probability p. */
function score(rand: () => number, n: number, p: number) {
  let pass = 0
  for (let i = 0; i < n; i++) if (rand() < p) pass++
  return pass / n
}

export function NoiseDemo() {
  const [n, setN] = useState(20)
  const [seed, setSeed] = useState(3)
  const before = 0.7
  const after = 0.75

  const { a, b, worse } = useMemo(() => {
    const rand = seeded(seed * 1000 + n)
    const a = Array.from({ length: RUNS }, () => score(rand, n, before))
    const b = Array.from({ length: RUNS }, () => score(rand, n, after))
    return { a, b, worse: b.filter((x, i) => x <= a[i]).length }
  }, [n, seed])

  // 95% interval half-width for one run, normal approximation.
  const half = 1.96 * Math.sqrt((before * (1 - before)) / n)
  const x = (v: number) => `${Math.min(100, Math.max(0, ((v - 0.4) / 0.6) * 100))}%`

  return (
    <div className="demo">
      <div className="demo-controls">
        <button type="button" className="pill" onClick={() => setSeed((s) => s + 1)}>
          Rerun
        </button>
        <label className="slider">
          Cases in the suite
          <input type="range" min={10} max={400} step={10} value={n} onChange={(e) => setN(Number(e.target.value))} />
          <output>{n}</output>
        </label>
      </div>
      <p className="small muted ev-noise-head">
        The old prompt really passes 70% of the time and the new one 75%. Each dot is one run of the whole suite.
      </p>
      <div className="ev-noise">
        {[
          { label: 'Old prompt', vals: a, cls: 'old' },
          { label: 'New prompt', vals: b, cls: 'new' },
        ].map((row) => (
          <div key={row.label} className="ev-noise-row">
            <span>{row.label}</span>
            <span className="ev-noise-track">
              {row.vals.map((v, i) => (
                <span key={i} className={`ev-dot ${row.cls}`} style={{ left: x(v) }} />
              ))}
              <span className="ev-true" style={{ left: x(row.cls === 'old' ? before : after) }} />
            </span>
          </div>
        ))}
        <div className="ev-noise-row ev-noise-axis" aria-hidden="true">
          <span />
          <span className="ev-noise-track">
            {[0.4, 0.6, 0.8, 1].map((t) => (
              <span key={t} style={{ left: x(t) }}>
                {t * 100}%
              </span>
            ))}
          </span>
        </div>
      </div>
      <dl className="ev-stats">
        <div>
          <dt>Margin of error</dt>
          <dd>±{Math.round(half * 100)} pts</dd>
          <span className="small muted">95%, one run</span>
        </div>
        <div>
          <dt>New didn’t beat old</dt>
          <dd>
            {worse}/{RUNS}
          </dd>
          <span className="small muted">paired runs</span>
        </div>
        <div>
          <dt>One case is worth</dt>
          <dd>{(100 / n).toFixed(n >= 100 ? 1 : 0)} pts</dd>
          <span className="small muted">of the score</span>
        </div>
      </dl>
      <p className="demo-note">
        With 20 cases, a real 5-point improvement often looks like no change or a step back. Small suites are for
        spotting big effects and reading failures; to trust a small difference you need hundreds of cases, several
        tries per case, or both.
      </p>
    </div>
  )
}
