import { useState } from 'react'

type Span = {
  id: string
  name: string
  kind: 'run' | 'llm' | 'tool'
  depth: number
  start: number
  ms: number
  tokens?: string
  input: string
  output: string
  error?: boolean
  note?: string
}

const TOTAL = 14_200

const SPANS: Span[] = [
  {
    id: 'run',
    name: 'agent run',
    kind: 'run',
    depth: 0,
    start: 0,
    ms: TOTAL,
    tokens: '9.8k in · 1.1k out',
    input: 'Is it cheaper for two of us to drive or take the train from London to Manchester and back next Saturday?',
    output: 'The train is cheaper: about £58 versus about £70 to drive.',
    note: 'The final answer looks reasonable. Nothing here says it’s wrong; you have to open the spans.',
  },
  {
    id: 'llm1',
    name: 'llm #1',
    kind: 'llm',
    depth: 1,
    start: 0,
    ms: 1900,
    tokens: '1.2k in · 140 out',
    input: 'system + user question',
    output: 'tool_use: web_search("train fare London Manchester Saturday")',
  },
  {
    id: 'search1',
    name: 'web_search',
    kind: 'tool',
    depth: 1,
    start: 1900,
    ms: 2600,
    input: '{"query": "train fare London Manchester Saturday"}',
    output: '“Advance single from £29 per person, London Euston to Manchester Piccadilly…”',
    note: 'The result is a one-way fare for one person. The question asked for two people, there and back.',
  },
  {
    id: 'llm2',
    name: 'llm #2',
    kind: 'llm',
    depth: 1,
    start: 4500,
    ms: 2100,
    tokens: '2.0k in · 120 out',
    input: '… + search result',
    output: 'tool_use: web_search("UK petrol price per litre")',
  },
  {
    id: 'search2',
    name: 'web_search',
    kind: 'tool',
    depth: 1,
    start: 6600,
    ms: 2300,
    input: '{"query": "UK petrol price per litre"}',
    output: '“Average unleaded: 137p per litre…”',
  },
  {
    id: 'llm3',
    name: 'llm #3',
    kind: 'llm',
    depth: 1,
    start: 8900,
    ms: 1600,
    tokens: '2.6k in · 90 out',
    input: '… + petrol price',
    output: 'tool_use: calculator("400 miles / 45 mpg * 4.546 L * £1.37")',
  },
  {
    id: 'calc1',
    name: 'calculator',
    kind: 'tool',
    depth: 1,
    start: 10500,
    ms: 20,
    input: '{"expression": "400 miles / 45 mpg * 4.546 L * £1.37"}',
    output: 'Error: invalid syntax',
    error: true,
    note: 'Units and £ signs in the expression. The tool description should say “numbers and + - * / only”.',
  },
  {
    id: 'llm4',
    name: 'llm #4',
    kind: 'llm',
    depth: 1,
    start: 10520,
    ms: 1300,
    tokens: '2.8k in · 70 out',
    input: '… + error',
    output: 'tool_use: calculator("400 / 45 * 4.546 * 1.37")',
  },
  {
    id: 'calc2',
    name: 'calculator',
    kind: 'tool',
    depth: 1,
    start: 11820,
    ms: 20,
    input: '{"expression": "400 / 45 * 4.546 * 1.37"}',
    output: '55.36',
  },
  {
    id: 'llm5',
    name: 'llm #5',
    kind: 'llm',
    depth: 1,
    start: 11840,
    ms: 2360,
    tokens: '1.2k in · 680 out',
    input: '… + 55.36',
    output: '“The train is cheaper: about £58 (2 × £29) versus about £70 to drive (£55 fuel + parking).”',
    note: 'The bug lands here: 2 × £29 is two one-way tickets. Two returns cost about £116, so driving is cheaper.',
  },
]

export function TraceDemo() {
  const [sel, setSel] = useState('run')
  const s = SPANS.find((x) => x.id === sel)!

  return (
    <div className="demo">
      <div className="ev-trace">
        <ul className="ev-spans" aria-label="Spans in this run">
          {SPANS.map((x) => (
            <li key={x.id}>
              <button
                type="button"
                className={`ev-span ev-span-${x.kind} ${x.error ? 'error' : ''} ${x.note ? 'flag' : ''} ${sel === x.id ? 'on' : ''}`}
                onClick={() => setSel(x.id)}
                aria-pressed={sel === x.id}
              >
                <span className="ev-span-name" style={{ paddingLeft: x.depth * 14 }}>
                  {x.name}
                </span>
                <span className="ev-span-track">
                  <span
                    className="ev-span-bar"
                    style={{ left: `${(x.start / TOTAL) * 100}%`, width: `max(3px, ${(x.ms / TOTAL) * 100}%)` }}
                  />
                </span>
                <span className="ev-span-ms">{x.ms >= 1000 ? `${(x.ms / 1000).toFixed(1)}s` : `${x.ms}ms`}</span>
              </button>
            </li>
          ))}
        </ul>
        <div className="ev-detail" key={sel}>
          <span className="ev-detail-head">
            {s.name}
            {s.tokens && <em> · {s.tokens}</em>}
          </span>
          <span className="ev-detail-label">Input</span>
          <pre>{s.input}</pre>
          <span className="ev-detail-label">Output</span>
          <pre className={s.error ? 'error' : ''}>{s.output}</pre>
          {s.note && <p className="ev-detail-note">{s.note}</p>}
        </div>
      </div>
      <p className="demo-note">
        Click the spans. Marked ones have something worth seeing. The final answer reads fine; the mistake is two
        steps back, in a search result the model misread. Only the trace shows it. Times and prices are illustrative.
      </p>
    </div>
  )
}
