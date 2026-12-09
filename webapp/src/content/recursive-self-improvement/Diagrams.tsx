/** Static figures for Topic 14. Interactive ones live in their own *Demo files. */

/** Propose, test, compare, keep: the loop every self-improving system runs. */
export function LoopDiagram() {
  const steps = [
    { x: 200, y: 34, title: 'Propose', sub: 'a change to itself' },
    { x: 330, y: 115, title: 'Test', sub: 'run it on tasks' },
    { x: 200, y: 196, title: 'Compare', sub: 'score vs. current' },
    { x: 70, y: 115, title: 'Keep or discard', sub: 'keep only if better' },
  ]
  const arcs = [
    'M 262 30 Q 322 36 334 88',
    'M 334 142 Q 322 194 262 200',
    'M 138 200 Q 78 194 66 142',
    'M 66 88 Q 78 36 138 30',
  ]
  return (
    <svg viewBox="0 0 400 232" className="rsi-loop" role="img" aria-label="The self-improvement loop">
      <defs>
        <marker id="rsi-loop-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="rsi-arrowhead" />
        </marker>
      </defs>
      {arcs.map((d) => (
        <path key={d} d={d} className="rsi-loop-arc" markerEnd="url(#rsi-loop-arrow)" />
      ))}
      <line x1={132} y1={115} x2={146} y2={115} className="rsi-loop-arc dashed" markerEnd="url(#rsi-loop-arrow)" />
      <circle cx={200} cy={115} r={52} className="rsi-loop-core" />
      <text x={200} y={106} textAnchor="middle" className="rsi-loop-core-title">
        Current version
      </text>
      <text x={200} y={122} textAnchor="middle" className="rsi-loop-core-sub">
        prompts · tools
      </text>
      <text x={200} y={135} textAnchor="middle" className="rsi-loop-core-sub">
        harness · weights
      </text>
      {steps.map((s) => (
        <g key={s.title}>
          <rect x={s.x - 62} y={s.y - 21} width={124} height={42} rx={10} className="rsi-loop-step" />
          <text x={s.x} y={s.y - 3} textAnchor="middle" className="rsi-loop-title">
            {s.title}
          </text>
          <text x={s.x} y={s.y + 12} textAnchor="middle" className="rsi-loop-sub">
            {s.sub}
          </text>
        </g>
      ))}
    </svg>
  )
}

type Kind = 'idea' | 'fixed' | 'recursive'

const EVENTS: { year: string; name: string; what: string; kind: Kind }[] = [
  { year: '1965', name: 'I. J. Good', what: 'Argues a machine that designs better machines would set off an intelligence explosion.', kind: 'idea' },
  { year: '2003', name: 'Gödel Machine', what: 'May rewrite any of its own code, including the rewriter, but only with a proof that it helps.', kind: 'idea' },
  { year: '2022', name: 'STaR', what: 'Fine-tunes on its own reasoning, keeping only what reached a checked answer.', kind: 'fixed' },
  { year: '2023', name: 'OPRO, DSPy', what: 'A fixed optimizer tunes prompts and examples against a metric.', kind: 'fixed' },
  { year: '2023', name: 'Promptbreeder, STOP', what: 'The prompts or code that do the improving are improved too.', kind: 'recursive' },
  { year: '2024', name: 'ADAS', what: 'A fixed meta-agent writes new agent designs in code and keeps an archive.', kind: 'fixed' },
  { year: '2024', name: 'Self-Rewarding LMs', what: 'The model also judges the answers it is trained on next.', kind: 'fixed' },
  { year: '2025', name: 'AlphaEvolve', what: 'Evolves programs against automated evaluators; finds new algorithms.', kind: 'fixed' },
  { year: '2025', name: 'Darwin Gödel Machine', what: 'A coding agent edits its own source; tested on benchmarks instead of proved.', kind: 'recursive' },
]

/** From thought experiment to working systems. */
export function Timeline() {
  return (
    <div className="rsi-tl-wrap">
      <ol className="rsi-tl">
        {EVENTS.map((e) => (
          <li key={e.name} className={e.kind}>
            <span className="rsi-tl-year">{e.year}</span>
            <span className="rsi-tl-dot" aria-hidden="true" />
            <div>
              <strong>{e.name}</strong>
              <span>{e.what}</span>
            </div>
          </li>
        ))}
      </ol>
      <p className="rsi-legend rsi-tl-legend">
        <span className="dot idea">theory</span>
        <span className="dot fixed">fixed improver</span>
        <span className="dot recursive">improver improves itself</span>
      </p>
    </div>
  )
}

const GAINS = Array.from({ length: 12 }, (_, i) => 12 * 0.72 ** i)
const NOISE = 1.5

/** Each generation costs the same; the gains it buys shrink until they sink into noise. */
export function DiminishingReturns() {
  const W = 360
  const H = 170
  const left = 30
  const bw = (W - left - 10) / GAINS.length
  const y = (v: number) => H - 22 - (v / 13) * (H - 36)
  return (
    <div className="rsi-dr">
      <svg viewBox={`0 0 ${W} ${H}`} className="rsi-dr-chart" role="img" aria-label="Gain per generation">
        {[0, 5, 10].map((v) => (
          <g key={v}>
            <line x1={left} x2={W - 10} y1={y(v)} y2={y(v)} className="rsi-grid" />
            <text x={left - 6} y={y(v) + 3} textAnchor="end" className="rsi-axis">
              +{v}
            </text>
          </g>
        ))}
        {GAINS.map((g, i) => (
          <rect
            key={i}
            x={left + i * bw + 3}
            y={y(g)}
            width={bw - 6}
            height={y(0) - y(g)}
            rx={3}
            className={g < NOISE ? 'rsi-dr-bar lost' : 'rsi-dr-bar'}
          />
        ))}
        <line x1={left} x2={W - 10} y1={y(NOISE)} y2={y(NOISE)} className="rsi-dr-noise" />
        <text x={W - 12} y={y(NOISE) - 5} textAnchor="end" className="rsi-axis">
          noise floor
        </text>
        <text x={(W + left) / 2} y={H - 4} textAnchor="middle" className="rsi-axis">
          generation (each costs the same compute)
        </text>
      </svg>
    </div>
  )
}

const INSIDE = [
  ['Agent prompt', 'level 1, the thing doing the work'],
  ['Improver prompt', 'level 2, rewrites prompts and itself'],
  ['Tool and harness code', 'when the loop works at that level'],
]

const OUTSIDE = [
  ['Evaluator and scorer', 'decides what “better” means'],
  ['Held-out tasks', 'only used to accept or reject'],
  ['Safety suite', 'refusals, honesty, permissions'],
  ['Budget and generation cap', 'a stop the loop can’t raise'],
  ['Permissions and sandbox', 'what a candidate may touch'],
  ['Archive and human review', 'rollback, and a person before shipping'],
]

/** What the loop may write, and what must stay out of its reach. */
export function CheckerBoundary() {
  return (
    <div className="rsi-cb">
      <div className="rsi-cb-box inside">
        <span className="rsi-cb-head">Inside the loop · writable</span>
        <ul>
          {INSIDE.map(([what, detail]) => (
            <li key={what}>
              <strong>{what}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
        <span className="rsi-cb-foot">runs in a sandbox</span>
      </div>
      <div className="rsi-cb-mid" aria-hidden="true">
        <span>
          candidate <em>(text only)</em> →
        </span>
        <span>← score</span>
      </div>
      <div className="rsi-cb-box outside">
        <span className="rsi-cb-head">Outside the loop · read-only to it</span>
        <ul>
          {OUTSIDE.map(([what, detail]) => (
            <li key={what}>
              <strong>{what}</strong>
              <span>{detail}</span>
            </li>
          ))}
        </ul>
        <span className="rsi-cb-foot">another process or account</span>
      </div>
    </div>
  )
}

type Step = { code: string; label: string; sub?: string; kind?: 'gate' | 'recursive' | 'human'; fail?: string }

const STEPS: Step[] = [
  { code: 'spent_usd() > budget_usd', label: 'Over budget?', kind: 'gate', fail: 'yes → stop the loop' },
  { code: 'pick(archive)', label: 'Pick a parent', sub: 'any earlier version, not only the latest' },
  {
    code: 'improve_improver(parent)',
    label: 'On odd generations, rewrite the improver',
    sub: 'kept only if the agents it produces score better on dev tasks',
    kind: 'recursive',
  },
  { code: 'improve_agent(...)', label: 'Rewrite the agent', sub: 'a few rounds of propose and score on dev tasks' },
  { code: 'child.held_out > parent.held_out', label: 'Better on held-out tasks?', kind: 'gate', fail: 'no → discard' },
  { code: 'child.safety >= parent.safety', label: 'No worse on the safety suite?', kind: 'gate', fail: 'no → discard' },
  { code: 'archive.append(child)', label: 'Add to the archive', sub: 'every accepted version stays, for rollback' },
]

/** One generation of the loop in section 5, box by box. */
export function GenerationFlow() {
  return (
    <div className="rsi-flow">
      <ol>
        {STEPS.map((s) => (
          <li key={s.code} className={s.kind ?? ''}>
            <div>
              <strong>{s.label}</strong>
              {s.sub && <span>{s.sub}</span>}
              <code>{s.code}</code>
            </div>
            {s.fail && <span className="rsi-flow-fail">{s.fail}</span>}
          </li>
        ))}
      </ol>
      <p className="rsi-flow-loop">↺ next generation, until the cap</p>
      <ol>
        <li className="human">
          <div>
            <strong>A person reviews the diff</strong>
            <span>best version against the seed, before anything ships</span>
            <code>request_review(best, diff_against=seed)</code>
          </div>
        </li>
      </ol>
    </div>
  )
}
