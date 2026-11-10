import { useMemo, useState } from 'react'

const SAMPLE = `Hi, this is Maria Lopez. I was charged twice for order #20931.
My card is 4111 1111 1111 1111 and you can reach me at maria.lopez@example.com or +44 7700 900123.`

type Kind = 'EMAIL' | 'CARD' | 'PHONE'

const RULES: { kind: Kind; re: RegExp; label: string }[] = [
  { kind: 'EMAIL', re: /[\w.+-]+@[\w-]+\.[\w.-]+/g, label: 'Email addresses' },
  { kind: 'CARD', re: /\b(?:\d[ -]?){12,15}\d\b/g, label: 'Card numbers' },
  { kind: 'PHONE', re: /\+?\d[\d ()-]{8,}\d/g, label: 'Phone numbers' },
]

function redact(text: string, kinds: Set<Kind>) {
  const found: { token: string; value: string }[] = []
  let out = text
  for (const r of RULES) {
    if (!kinds.has(r.kind)) continue
    let n = 0
    out = out.replace(r.re, (value) => {
      const token = `[${r.kind}_${++n}]`
      found.push({ token, value })
      return token
    })
  }
  return { out, found }
}

/** Splits redacted text so placeholders can be highlighted. */
function Marked({ text }: { text: string }) {
  return text.split(/(\[[A-Z]+_\d+\])/).map((part, i) =>
    i % 2 ? (
      <mark key={i} className="sf-mark">
        {part}
      </mark>
    ) : (
      part
    ),
  )
}

export function RedactionDemo() {
  const [text, setText] = useState(SAMPLE)
  const [kinds, setKinds] = useState<Set<Kind>>(new Set(['EMAIL', 'CARD', 'PHONE']))
  const { out, found } = useMemo(() => redact(text, kinds), [text, kinds])
  const toggle = (k: Kind) =>
    setKinds((prev) => {
      const next = new Set(prev)
      if (next.has(k)) next.delete(k)
      else next.add(k)
      return next
    })

  return (
    <div className="demo">
      <div className="sf-redact">
        <label className="sf-pane">
          <span className="sf-pane-label">What the user typed (edit it)</span>
          <textarea value={text} onChange={(e) => setText(e.target.value)} rows={6} spellCheck={false} />
        </label>
        <div className="sf-pane">
          <span className="sf-pane-label">What leaves your server</span>
          <pre className="sf-sent">
            <Marked text={out} />
          </pre>
        </div>
      </div>
      <fieldset className="sf-toggles sf-toggles-row">
        <legend className="small muted">Redact</legend>
        {RULES.map((r) => (
          <label key={r.kind}>
            <input type="checkbox" checked={kinds.has(r.kind)} onChange={() => toggle(r.kind)} />
            {r.label}
          </label>
        ))}
      </fieldset>
      {found.length > 0 && (
        <>
          <p className="small muted sf-map-label">Kept on your server, used to fill the reply back in</p>
          <table className="sf-map">
            <tbody>
              {found.map((f) => (
                <tr key={f.token}>
                  <th>{f.token}</th>
                  <td>{f.value}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      <p className="demo-note">
        The name “Maria Lopez” still goes through. Patterns catch data with a fixed shape; names, addresses and
        free-text health details need a named-entity model, and nothing catches everything. Redact what the task
        doesn’t need, and assume the rest is sent.
      </p>
    </div>
  )
}
