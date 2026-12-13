import { useState } from 'react'

type Mode = 'shared' | 'identity'

const EVENTS = [
  { time: '09:12', agent: 'research-agent', run: 'r_7f2', user: 'alice', action: 'crm.read', target: 'customer 4417' },
  { time: '09:13', agent: 'support-agent', run: 'r_a19', user: 'bob', action: 'email.send', target: 'to: customer 4417' },
  { time: '09:15', agent: 'research-agent', run: 'r_7f2', user: 'alice', action: 'web.fetch', target: 'competitor-pricing.example' },
  { time: '09:16', agent: 'billing-agent', run: 'r_c03', user: 'carol', action: 'refund.issue', target: '$40 · order 20931' },
  { time: '09:18', agent: 'support-agent', run: 'r_a19', user: 'bob', action: 'crm.delete', target: 'customer 4417', bad: true },
]

export function IdentityDemo() {
  const [mode, setMode] = useState<Mode>('shared')
  return (
    <div className="demo">
      <div className="demo-controls sf-tabs-head">
        <div className="speed" role="group" aria-label="Credentials">
          <button type="button" className={mode === 'shared' ? 'on' : ''} onClick={() => setMode('shared')}>
            One shared API key
          </button>
          <button type="button" className={mode === 'identity' ? 'on' : ''} onClick={() => setMode('identity')}>
            An identity per agent
          </button>
        </div>
        <span className="small muted">Audit log · Tuesday morning</span>
      </div>
      <ol className="sf-audit" key={mode}>
        {EVENTS.map((e, i) => (
          <li key={i} className={e.bad ? 'bad' : ''}>
            <span className="sf-audit-time">{e.time}</span>
            <span className="sf-audit-who">
              {mode === 'shared' ? (
                <code>svc-automation</code>
              ) : (
                <>
                  <code>{e.agent}</code>
                  <small>
                    run {e.run} · for {e.user}
                  </small>
                </>
              )}
            </span>
            <span className="sf-audit-what">
              <code>{e.action}</code> <small>{e.target}</small>
            </span>
          </li>
        ))}
      </ol>
      <p className="demo-note">
        {mode === 'shared'
          ? 'Someone deleted customer 4417 at 09:18. Every action says svc-automation, so you can’t tell which agent did it, which run to read, or whose request started it. Revoking the key stops every agent at once.'
          : 'It was support-agent, in run r_a19, working for bob. Open that run’s trace to see why, revoke just that agent, and notice that a support agent should never have had crm.delete in the first place.'}
      </p>
    </div>
  )
}
