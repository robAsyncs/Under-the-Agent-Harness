const PATHS: { label: string; steps: string[]; verdict: string; ok: boolean }[] = [
  {
    label: 'Run A',
    steps: ['search: train fares', 'search: petrol price', 'calculator', 'answer'],
    verdict: 'The path a test author would write down.',
    ok: true,
  },
  {
    label: 'Run B',
    steps: ['search: petrol price', 'search: train fares', 'calculator', 'answer'],
    verdict: 'Same steps, different order. A path-matching test fails it.',
    ok: true,
  },
  {
    label: 'Run C',
    steps: ['search: “drive vs train London Manchester cost”', 'answer'],
    verdict: 'Found a comparison page. Fewer steps, same correct answer.',
    ok: true,
  },
  {
    label: 'Run D',
    steps: ['search: train fares', 'search: petrol price', 'calculator', 'answer'],
    verdict: 'The “right” path, but it priced one person one way. Wrong answer.',
    ok: false,
  },
]

/** Four runs of the same task: the path doesn’t tell you whether the answer is right. */
export function PathsDiagram() {
  return (
    <ul className="ev-paths">
      {PATHS.map((p) => (
        <li key={p.label} className={p.ok ? '' : 'bad'}>
          <span className="ev-paths-label">{p.label}</span>
          <ol>
            {p.steps.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ol>
          <span className="ev-paths-verdict">
            <strong>{p.ok ? '✓ correct' : '✗ wrong'}</strong> {p.verdict}
          </span>
        </li>
      ))}
    </ul>
  )
}

const GRADERS: [string, string, string, string][] = [
  [
    'Code',
    'Exact or fuzzy match, number in range, regex, JSON schema, tests pass, file exists, tool called with the right arguments',
    'Free, instant, never changes its mind',
    'Only checks what you can write a rule for; brittle on wording',
  ],
  [
    'LLM judge',
    'Open-ended answers, tone, whether a summary is faithful to its sources, whether the agent followed a policy',
    'Handles nuance, scales to thousands of cases',
    'Costs tokens; biased toward long, confident and its own answers; must be checked against people',
  ],
  [
    'Human',
    'Building the first labels, checking the judge, anything high-stakes or subjective',
    'The ground truth for what “good” means',
    'Slow, expensive, inconsistent between people and over time',
  ],
]

/** The three kinds of grader and what each is good for. */
export function GraderTable() {
  return (
    <div className="llm-table-wrap">
      <table className="llm-table ev-table">
        <thead>
          <tr>
            <th>Grader</th>
            <th>Use it for</th>
            <th>Strength</th>
            <th>Weakness</th>
          </tr>
        </thead>
        <tbody>
          {GRADERS.map((r) => (
            <tr key={r[0]}>
              {r.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const LOOP = [
  { name: 'Ship', detail: 'behind a flag, to a small group first' },
  { name: 'Trace', detail: 'every run in production' },
  { name: 'Grade', detail: 'a sample with online evals, plus user feedback' },
  { name: 'Analyze', detail: 'read failures, group and count them' },
  { name: 'Add cases', detail: 'each new failure becomes a test case' },
  { name: 'Fix and rerun', detail: 'the whole suite, before the next ship' },
]

/** The loop that keeps an agent improving after launch. */
export function Flywheel() {
  return (
    <ol className="ev-loop">
      {LOOP.map((s, i) => (
        <li key={s.name}>
          <span className="ev-loop-n">{i + 1}</span>
          <strong>{s.name}</strong>
          <span>{s.detail}</span>
        </li>
      ))}
    </ol>
  )
}

const METRICS: [string, string, string][] = [
  ['Task success', 'Online judge score on a sample; thumbs up/down; did the user have to ask again', 'Drops after a deploy or a model update'],
  ['Cost per task', 'Tokens from every response’s usage field, times price', 'Steady creep means longer loops or a bigger context'],
  ['Latency', 'Time to first token and to the final answer, at the median and the 95th percentile', 'p95 matters: the slow runs are the ones users remember'],
  ['Steps per task', 'Iterations and tool calls per run', 'Rising steps mean the agent is struggling or looping'],
  ['Errors', 'Tool errors, API errors, retries, runs that hit a limit', 'A spike usually means a tool or upstream API changed'],
  ['Guardrail hits', 'Blocked inputs, denied tool calls, redactions', 'A jump can be an attack or an over-eager rule'],
]

/** What to put on the production dashboard. */
export function MetricsTable() {
  return (
    <div className="llm-table-wrap">
      <table className="llm-table ev-table">
        <thead>
          <tr>
            <th>Metric</th>
            <th>How to measure</th>
            <th>Watch for</th>
          </tr>
        </thead>
        <tbody>
          {METRICS.map((r) => (
            <tr key={r[0]}>
              {r.map((cell) => (
                <td key={cell}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
