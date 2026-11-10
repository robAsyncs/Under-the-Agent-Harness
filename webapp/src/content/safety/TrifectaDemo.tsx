import { useState } from 'react'

type Leg = 'private' | 'untrusted' | 'send'

const LEGS: { id: Leg; title: string; tools: string; without: string }[] = [
  {
    id: 'private',
    title: 'Private data',
    tools: 'read_inbox, query_db, read_file',
    without: 'Injected text can still make the agent do odd things, but there is nothing secret for it to steal.',
  },
  {
    id: 'untrusted',
    title: 'Untrusted content',
    tools: 'web_fetch, read_email, an MCP server you didn’t write',
    without: 'Every token in the context came from you or your user, so there is nowhere for an attacker to write instructions.',
  },
  {
    id: 'send',
    title: 'A way to send data out',
    tools: 'send_email, http_post, a rendered image link',
    without: 'The agent can read secrets and be told to leak them, but has no channel to do it through.',
  },
]

export function TrifectaDemo() {
  const [on, setOn] = useState<Record<Leg, boolean>>({ private: true, untrusted: true, send: true })
  const all = on.private && on.untrusted && on.send
  const off = LEGS.filter((l) => !on[l.id])

  return (
    <div className="demo">
      <div className={`sf-tri ${all ? 'danger' : ''}`}>
        <svg viewBox="0 0 300 250" aria-hidden="true" className="sf-tri-svg">
          <line x1="150" y1="40" x2="45" y2="210" className={on.private && on.untrusted ? 'on' : ''} />
          <line x1="150" y1="40" x2="255" y2="210" className={on.private && on.send ? 'on' : ''} />
          <line x1="45" y1="210" x2="255" y2="210" className={on.untrusted && on.send ? 'on' : ''} />
          <text x="150" y="150" textAnchor="middle" className="sf-tri-center">
            {all ? 'Data can leak' : 'Path closed'}
          </text>
        </svg>
        {LEGS.map((l) => (
          <button
            key={l.id}
            type="button"
            className={`sf-leg sf-leg-${l.id} ${on[l.id] ? 'on' : ''}`}
            aria-pressed={on[l.id]}
            onClick={() => setOn((s) => ({ ...s, [l.id]: !s[l.id] }))}
          >
            <strong>{l.title}</strong>
            <span>{l.tools}</span>
          </button>
        ))}
      </div>
      <p className="demo-note">
        {all
          ? 'All three are present: text an attacker wrote can tell the agent to read your data and send it to them. Click a corner to remove it.'
          : off.map((l) => `Without ${l.title.toLowerCase()}: ${l.without}`).join(' ')}
      </p>
    </div>
  )
}
