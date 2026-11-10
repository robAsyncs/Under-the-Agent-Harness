import { useMemo, useState } from 'react'
import { seeded } from './random'

/** Each task’s chance of success on one try. Some are easy, some flaky, some mostly fail. */
const TASKS = [
  { name: 'Unit conversion', p: 0.97 },
  { name: 'Look up a fact', p: 0.9 },
  { name: 'Compare two prices', p: 0.8 },
  { name: 'Multi-step booking', p: 0.6 },
  { name: 'Refund with policy exception', p: 0.5 },
  { name: 'Summarize a long thread', p: 0.85 },
  { name: 'Find a rarely cited figure', p: 0.3 },
  { name: 'Reconcile two invoices', p: 0.65 },
]

const MAX_K = 8

const pct = (x: number) => `${Math.round(x * 100)}%`

export function PassKDemo() {
  const [k, setK] = useState(4)
  const [seed, setSeed] = useState(7)

  // Draw all 8 tries once per seed, so moving the slider reveals more of the same runs.
  const runs = useMemo(() => {
    const rand = seeded(seed)
    return TASKS.map((t) => Array.from({ length: MAX_K }, () => rand() < t.p))
  }, [seed])

  const shown = runs.map((r) => r.slice(0, k))
  const anyPass = shown.filter((r) => r.some(Boolean)).length
  const allPass = shown.filter((r) => r.every(Boolean)).length
  const single = TASKS.reduce((s, t) => s + t.p, 0) / TASKS.length
  const expAny = TASKS.reduce((s, t) => s + 1 - (1 - t.p) ** k, 0) / TASKS.length
  const expAll = TASKS.reduce((s, t) => s + t.p ** k, 0) / TASKS.length

  return (
    <div className="demo">
      <div className="demo-controls">
        <button type="button" className="pill" onClick={() => setSeed((s) => s + 1)}>
          Run again
        </button>
        <label className="slider">
          Tries per task (k)
          <input type="range" min={1} max={MAX_K} value={k} onChange={(e) => setK(Number(e.target.value))} />
          <output>{k}</output>
        </label>
      </div>

      <ul className="ev-grid">
        {TASKS.map((t, i) => {
          const r = shown[i]
          return (
            <li key={t.name}>
              <span className="ev-grid-name">
                {t.name}
                <em>{pct(t.p)} per try</em>
              </span>
              <span className="ev-tries">
                {r.map((ok, j) => (
                  <span key={j} className={ok ? 'ok' : 'bad'} title={ok ? 'passed' : 'failed'}>
                    {ok ? '✓' : '✗'}
                  </span>
                ))}
              </span>
              <span className="ev-flags">
                <span className={r.some(Boolean) ? 'on' : ''}>any</span>
                <span className={r.every(Boolean) ? 'on' : ''}>all</span>
              </span>
            </li>
          )
        })}
      </ul>

      <dl className="ev-stats">
        <div>
          <dt>One try</dt>
          <dd>{pct(single)}</dd>
          <span className="small muted">average success</span>
        </div>
        <div>
          <dt>pass@{k}</dt>
          <dd>
            {anyPass}/{TASKS.length}
          </dd>
          <span className="small muted">expected {pct(expAny)}</span>
        </div>
        <div>
          <dt>pass^{k}</dt>
          <dd>
            {allPass}/{TASKS.length}
          </dd>
          <span className="small muted">expected {pct(expAll)}</span>
        </div>
      </dl>
      <p className="demo-note">
        Raise k. pass@k climbs toward 100%: with enough tries, almost everything works once. pass^k falls: only the
        tasks the agent always gets right survive. A user who asks once gets the first number; a business running the
        same task a thousand times a day lives with the third.
      </p>
    </div>
  )
}
