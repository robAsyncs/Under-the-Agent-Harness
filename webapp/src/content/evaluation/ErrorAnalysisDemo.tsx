import { useState } from 'react'

const CATEGORIES = ['Misread the question', 'Bad tool input', 'Stopped too early', 'Trusted a bad source', 'Other'] as const
type Category = (typeof CATEGORIES)[number]

/** Notes written while reading failed traces, each with the category a careful reader would give it. */
const FAILURES: { note: string; suggested: Category }[] = [
  { note: 'Priced one adult one-way when the user asked for two people, return.', suggested: 'Misread the question' },
  { note: 'Calculator got “£1.37 × 400mi” and errored twice before giving up.', suggested: 'Bad tool input' },
  { note: 'Answered from the first search result without checking the date.', suggested: 'Stopped too early' },
  { note: 'Quoted a 2019 forum post as the current price.', suggested: 'Trusted a bad source' },
  { note: 'Asked for weekend weather, gave a weekday forecast.', suggested: 'Misread the question' },
  { note: 'Passed a city name where the tool wanted an airport code.', suggested: 'Bad tool input' },
  { note: 'Converted to USD although the user is in the UK.', suggested: 'Misread the question' },
  { note: 'Said “I couldn’t find it” after one search with no results.', suggested: 'Stopped too early' },
  { note: 'Used a content-farm page over the operator’s own timetable.', suggested: 'Trusted a bad source' },
  { note: 'Answered for Manchester, New Hampshire.', suggested: 'Misread the question' },
  { note: 'Hit the step limit looping between two searches.', suggested: 'Other' },
  { note: 'Ignored “excluding VAT” in the question.', suggested: 'Misread the question' },
]

export function ErrorAnalysisDemo() {
  const [labels, setLabels] = useState<(Category | '')[]>(() => FAILURES.map(() => ''))
  const set = (i: number, c: Category | '') => setLabels((l) => l.map((x, j) => (j === i ? c : x)))
  const counts = CATEGORIES.map((c) => ({ c, n: labels.filter((l) => l === c).length })).sort((a, b) => b.n - a.n)
  const done = labels.filter(Boolean).length
  const max = Math.max(1, ...counts.map((x) => x.n))

  return (
    <div className="demo">
      <div className="demo-controls ev-tabs-head">
        <span className="small muted">
          12 failed traces from an eval run. Label each one: {done}/{FAILURES.length}
        </span>
        <span className="ev-actions">
          <button type="button" className="pill" onClick={() => setLabels(FAILURES.map((f) => f.suggested))}>
            Fill in for me
          </button>
          <button type="button" className="pill" onClick={() => setLabels(FAILURES.map(() => ''))}>
            Clear
          </button>
        </span>
      </div>
      <div className="ev-ea">
        <ol className="ev-notes">
          {FAILURES.map((f, i) => (
            <li key={i}>
              <span>{f.note}</span>
              <select
                value={labels[i]}
                onChange={(e) => set(i, e.target.value as Category | '')}
                aria-label={`Category for: ${f.note}`}
              >
                <option value="">Category…</option>
                {CATEGORIES.map((c) => (
                  <option key={c}>{c}</option>
                ))}
              </select>
            </li>
          ))}
        </ol>
        <ul className="ev-tally" aria-label="Failures per category">
          {counts.map(({ c, n }, i) => (
            <li key={c} className={i === 0 && n > 0 ? 'top' : ''}>
              <span>{c}</span>
              <span className="ev-tally-track">
                <span className="ev-tally-bar" style={{ width: `${(n / max) * 100}%` }} />
              </span>
              <strong>{n}</strong>
            </li>
          ))}
        </ul>
      </div>
      <p className="demo-note">
        {done < FAILURES.length
          ? 'The categories aren’t given in advance in a real analysis; you invent them from your notes. Here they are fixed so the tally works.'
          : `“${counts[0].c}” is the biggest group, so that is the first fix: here, restating the request (who, where, how many, which currency) before acting. A better tool description would only fix two of twelve.`}
      </p>
    </div>
  )
}
