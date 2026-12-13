import { useState } from 'react'

type Mode = 'standing' | 'jit'

const START = 8
const END = 20
const SCOPES = ['crm:read', 'crm:write', 'email:send', 'repo:write']

/** Short, narrow grants for each task the agent actually did, in hours of the day. */
const GRANTS: { scope: string; from: number; to: number; task: string }[] = [
  { scope: 'crm:read', from: 9.2, to: 9.45, task: 'look up a customer' },
  { scope: 'email:send', from: 9.4, to: 9.5, task: 'reply to them (approved)' },
  { scope: 'crm:read', from: 11, to: 11.3, task: 'monthly report' },
  { scope: 'repo:write', from: 13.5, to: 14, task: 'fix a typo in the docs' },
  { scope: 'crm:write', from: 16.2, to: 16.35, task: 'update an address (approved)' },
]

const x = (h: number) => `${((h - START) / (END - START)) * 100}%`
const hhmm = (h: number) => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`

export function JitDemo() {
  const [mode, setMode] = useState<Mode>('standing')
  const [at, setAt] = useState(14.75)

  const held =
    mode === 'standing' ? SCOPES : [...new Set(GRANTS.filter((g) => at >= g.from && at < g.to).map((g) => g.scope))]
  const hours = mode === 'standing' ? (END - START) * SCOPES.length : GRANTS.reduce((s, g) => s + (g.to - g.from), 0)

  return (
    <div className="demo">
      <div className="demo-controls sf-tabs-head">
        <div className="speed" role="group" aria-label="Access model">
          <button type="button" className={mode === 'standing' ? 'on' : ''} onClick={() => setMode('standing')}>
            Standing access
          </button>
          <button type="button" className={mode === 'jit' ? 'on' : ''} onClick={() => setMode('jit')}>
            Just-in-time grants
          </button>
        </div>
      </div>

      <div className="sf-jit">
        {SCOPES.map((scope) => (
          <div key={scope} className="sf-jit-row">
            <code>{scope}</code>
            <span className="sf-jit-track">
              {mode === 'standing' ? (
                <span className="sf-jit-bar standing" style={{ left: 0, width: '100%' }} />
              ) : (
                GRANTS.filter((g) => g.scope === scope).map((g, i) => (
                  <span
                    key={i}
                    className="sf-jit-bar"
                    title={g.task}
                    style={{ left: x(g.from), width: `max(4px, calc(${x(g.to)} - ${x(g.from)}))` }}
                  />
                ))
              )}
              <span className="sf-jit-now" style={{ left: x(at) }} />
            </span>
          </div>
        ))}
        <div className="sf-jit-row sf-jit-axis" aria-hidden="true">
          <span />
          <span className="sf-jit-track">
            {[8, 11, 14, 17, 20].map((h) => (
              <span key={h} style={{ left: x(h) }}>
                {h}:00
              </span>
            ))}
          </span>
        </div>
      </div>

      <label className="slider sf-jit-slider">
        Agent compromised at
        <input type="range" min={START} max={END - 0.25} step={0.25} value={at} onChange={(e) => setAt(Number(e.target.value))} />
        <output>{hhmm(at)}</output>
      </label>

      <dl className="sf-jit-stats">
        <div>
          <dt>Attacker gets</dt>
          <dd>{held.length ? held.join(', ') : 'nothing: no grant is active'}</dd>
        </div>
        <div>
          <dt>Scope-hours of exposure today</dt>
          <dd>{hours.toFixed(1)}</dd>
        </div>
      </dl>
      <p className="demo-note">
        With standing access, the agent holds every permission all day, whether it is working or idle, so a compromise at
        any moment gets everything. With just-in-time grants it asks for one narrow scope when a task needs it, the
        grant expires minutes later, and the risky ones wait for approval. Drag the slider: most of the day there is
        nothing to steal.
      </p>
    </div>
  )
}
