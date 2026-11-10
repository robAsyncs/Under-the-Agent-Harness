const FIELDS: [string, string][] = [
  ['content', '“Supplier B raised its prices by 4% in March.”'],
  ['author', 'pricing-worker-3'],
  ['sources', 'industry-news.example/b-prices (fetched 09:14), note #812'],
  ['trust', 'untrusted: built from a web page'],
  ['checked by', 'nobody yet'],
]

/** One shared note with its provenance. */
export function ProvenanceCard() {
  return (
    <dl className="tr-card">
      {FIELDS.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd>{v}</dd>
        </div>
      ))}
    </dl>
  )
}

const CELLS: { stakes: string; conf: string; action: string; tone: 'go' | 'flag' | 'ask' | 'stop' }[] = [
  { stakes: 'Low', conf: 'High', action: 'Act', tone: 'go' },
  { stakes: 'Low', conf: 'Low', action: 'Act, and say what is uncertain', tone: 'flag' },
  { stakes: 'High', conf: 'High', action: 'Act if reversible; otherwise confirm', tone: 'flag' },
  { stakes: 'High', conf: 'Low', action: 'Gather more evidence, ask, or hand to a person', tone: 'ask' },
]

/** What to do, given how sure the agent is and how much a mistake costs. */
export function ActionMatrix() {
  return (
    <div className="tr-matrix">
      <span className="tr-matrix-corner" />
      <span className="tr-matrix-col">High confidence</span>
      <span className="tr-matrix-col">Low confidence</span>
      {['Low', 'High'].map((stakes) => (
        <div key={stakes} className="tr-matrix-row">
          <span className="tr-matrix-rowhead">{stakes} stakes</span>
          {['High', 'Low'].map((conf) => {
            const c = CELLS.find((x) => x.stakes === stakes && x.conf === conf)!
            return (
              <span key={conf} className={`tr-matrix-cell tr-${c.tone}`}>
                {c.action}
              </span>
            )
          })}
        </div>
      ))}
    </div>
  )
}
