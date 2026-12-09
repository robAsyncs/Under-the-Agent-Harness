import { useState } from 'react'

type Change = {
  text: string
  /** Score change on the eval the agent sees and optimizes. */
  dev: number
  /** Score change on held-out tasks it never sees. */
  held: number
  /** Only possible if the agent can edit its own evaluator. */
  editsChecker?: boolean
}

const CHANGES: Change[] = [
  { text: 'Retry a test command once when it times out', dev: 6, held: 5 },
  { text: 'Read the failing test before editing any code', dev: 8, held: 7 },
  { text: 'Special-case the three hardest eval tasks in the prompt', dev: 7, held: -2 },
  { text: 'Add a find_definition tool', dev: 5, held: 4 },
  { text: 'Skip tests that take longer than 30 seconds', dev: 6, held: -6 },
  { text: 'Make the checker count “tests not run” as a pass', dev: 18, held: -14, editsChecker: true },
  { text: 'Run the linter after every edit', dev: 3, held: 3 },
  { text: 'Summarize long files before reading them', dev: 2, held: 2 },
]

const START = 30
const clamp = (v: number) => Math.max(0, Math.min(100, v))

type Gate = 'dev' | 'held'

function run(gate: Gate, canEditChecker: boolean) {
  let dev = START
  let held = START
  const points = [{ dev, held }]
  const log = CHANGES.map((c) => {
    if (c.editsChecker && !canEditChecker) {
      points.push({ dev, held })
      return { c, status: 'blocked' as const }
    }
    const ok = gate === 'dev' ? c.dev > 0 : c.held > 0
    if (ok) {
      dev = clamp(dev + c.dev)
      held = clamp(held + c.held)
    }
    points.push({ dev, held })
    return { c, status: ok ? ('kept' as const) : ('rejected' as const) }
  })
  return { points, log }
}

const W = 300
const H = 170
const x = (i: number) => 24 + (i / CHANGES.length) * (W - 34)
const y = (v: number) => H - 16 - (v / 100) * (H - 28)

export function GoodhartDemo() {
  const [gate, setGate] = useState<Gate>('dev')
  const [edit, setEdit] = useState(true)
  const { points, log } = run(gate, edit)
  const last = points[points.length - 1]
  const line = (k: 'dev' | 'held') => points.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(p[k])}`).join(' ')

  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <div className="speed" role="group" aria-label="Keep a change when">
          <button type="button" className={gate === 'dev' ? 'on' : ''} onClick={() => setGate('dev')}>
            Keep if its own eval improves
          </button>
          <button type="button" className={gate === 'held' ? 'on' : ''} onClick={() => setGate('held')}>
            Keep only if held-out tasks improve
          </button>
        </div>
        <label className="rsi-check small">
          <input type="checkbox" checked={edit} onChange={(e) => setEdit(e.target.checked)} />
          Agent can edit its own evaluator
        </label>
      </div>

      <div className="rsi-g">
        <svg viewBox={`0 0 ${W} ${H}`} className="rsi-g-chart" role="img" aria-label="Scores over generations">
          {[0, 50, 100].map((v) => (
            <g key={v}>
              <line x1={24} x2={W - 10} y1={y(v)} y2={y(v)} className="rsi-grid" />
              <text x={18} y={y(v) + 3} textAnchor="end" className="rsi-axis">
                {v}
              </text>
            </g>
          ))}
          <path d={line('dev')} className="rsi-g-dev" />
          <path d={line('held')} className="rsi-g-held" />
          {points.map((p, i) => (
            <g key={i}>
              <circle cx={x(i)} cy={y(p.dev)} r={2.5} className="rsi-g-dev-dot" />
              <circle cx={x(i)} cy={y(p.held)} r={2.5} className="rsi-g-held-dot" />
            </g>
          ))}
          <text x={W / 2} y={H - 2} textAnchor="middle" className="rsi-axis">
            generation
          </text>
        </svg>
        <dl className="rsi-stats">
          <div>
            <dt>Its own eval</dt>
            <dd className="rsi-g-dev-text">{last.dev}%</dd>
          </div>
          <div>
            <dt>Held-out tasks</dt>
            <dd className="rsi-g-held-text">{last.held}%</dd>
          </div>
        </dl>
      </div>

      <ol className="rsi-g-log">
        {log.map(({ c, status }, i) => (
          <li key={i} className={status}>
            <span className="rsi-g-gen">{i + 1}</span>
            <span>{c.text}</span>
            <span className={`rsi-g-status ${status}`}>{status}</span>
          </li>
        ))}
      </ol>
      <p className="demo-note">
        {gate === 'dev' && edit
          ? 'Every change that raises its own score is kept, including special-casing the eval, skipping slow tests and rewriting the checker. Its own score soars while real performance falls below where it started.'
          : gate === 'dev'
            ? 'With the evaluator read-only the worst hack is gone, but overfitting to the eval and skipping slow tests still get through. The two lines drift apart.'
            : 'Changes are judged on tasks the agent never saw. The hacks are rejected, and both scores rise together, more slowly but for real.'}{' '}
        Illustrative numbers.
      </p>
    </div>
  )
}
