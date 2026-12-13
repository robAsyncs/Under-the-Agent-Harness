import type { CSSProperties, ReactNode } from 'react'
import type { PathId, SysStep } from '../../data/system'
import './explainers.css'

/** A small looping animation that shows what one component does. Animations only play while the card is active. */

type Vars = CSSProperties & Record<`--${string}`, string | number>

function Ex({ cls, caption, children }: { cls: string; caption?: ReactNode; children: ReactNode }) {
  return (
    <div className={`ex ${cls}`} aria-hidden="true">
      {children}
      {caption && <span className="ex-cap">{caption}</span>}
    </div>
  )
}

const PROMPT = 'Plan a 3-day trip to Lisbon in March.'

function Browser() {
  return (
    <Ex cls="ex-chat" caption="Only the new message is sent; the server has the rest">
      <div className="ex-msg ex-old">Sure! Where would you like to go?</div>
      <div className="ex-msg ex-mine">{PROMPT}</div>
      <div className="ex-input">
        <span className="ex-type">{PROMPT}</span>
      </div>
      <span className="ex-pill ex-post">POST /messages →</span>
    </Ex>
  )
}

function Code() {
  const lines = ['client.messages.stream(', '  model="large-model-v5",', '  system=SUPPORT_PROMPT,', '  messages=history + [ticket],', ')']
  return (
    <Ex cls="ex-code" caption="Every call carries everything: prompt, history, new message">
      <pre>
        {lines.map((l, i) => (
          <span key={i} className="ex-line" style={{ '--i': i } as Vars}>
            {l}
          </span>
        ))}
      </pre>
      <span className="ex-pill ex-post">POST /v1/messages · x-api-key →</span>
    </Ex>
  )
}

function Dns() {
  return (
    <Ex cls="ex-dns" caption="Like a phone book: a name goes in, an address comes out">
      <div className="ex-node ex-left">
        <b>You</b>
        <small>browser</small>
      </div>
      <div className="ex-node ex-right">
        <b>DNS</b>
        <small>name servers</small>
      </div>
      <span className="ex-pill ex-q">where is chat.example.ai?</span>
      <span className="ex-pill ex-a">→ 203.0.113.24</span>
    </Ex>
  )
}

function Cdn() {
  return (
    <Ex cls="ex-cdn" caption="Files from a nearby copy; your message goes all the way">
      <div className="ex-node ex-left">
        <b>You</b>
      </div>
      <div className="ex-node ex-mid">
        <b>Edge cache</b>
        <small>12 ms away</small>
      </div>
      <div className="ex-node ex-right">
        <b>Origin</b>
        <small>far away</small>
      </div>
      <span className="ex-file" style={{ '--i': 0 } as Vars}>
        app.js
      </span>
      <span className="ex-file" style={{ '--i': 1 } as Vars}>
        style.css
      </span>
      <span className="ex-pill ex-through">your message</span>
    </Ex>
  )
}

function GlobalLb() {
  const regions = [
    { name: 'us-east', ms: '18 ms', cls: 'ex-r1' },
    { name: 'us-west', ms: '70 ms', cls: 'ex-r2' },
    { name: 'eu-west', ms: '95 ms', cls: 'ex-r3' },
  ]
  return (
    <Ex cls="ex-glb" caption="Nearest healthy region wins; if it fails, traffic moves">
      <div className="ex-node ex-left">
        <b>You</b>
      </div>
      <div className="ex-lb">⇶</div>
      {regions.map((r, i) => (
        <div key={r.name} className={`ex-region ${r.cls}`} style={{ '--row': i } as Vars}>
          <span className="ex-health" />
          <b>{r.name}</b>
          <small>{r.ms}</small>
        </div>
      ))}
      <span className="ex-dot ex-go1" />
      <span className="ex-dot ex-go2" />
      <span className="ex-down">us-east down</span>
    </Ex>
  )
}

/** Requests rotate across instances, skipping the busy one (least connections). */
const TARGETS = [0, 1, 3, 0, 1, 3]
function RegionalLb() {
  return (
    <Ex cls="ex-rlb" caption="Least connections: each request goes to the least busy copy">
      <div className="ex-lb">⇶</div>
      {['web-1', 'web-2', 'web-3', 'web-4'].map((n, i) => (
        <div key={n} className={`ex-inst ${i === 2 ? 'busy' : ''}`} style={{ '--row': i } as Vars}>
          <b>{n}</b>
          <span className="ex-load">
            <span style={{ width: i === 2 ? '92%' : `${30 + i * 8}%` }} />
          </span>
          {i === 2 && <small>busy</small>}
        </div>
      ))}
      {TARGETS.map((row, i) => (
        <span key={i} className="ex-dot ex-route" style={{ '--row': row, '--i': i } as Vars} />
      ))}
    </Ex>
  )
}

function WebApp() {
  const parts = ['system prompt', '6 earlier messages', 'tools: web_search', 'new message']
  return (
    <Ex cls="ex-build" caption="The backend assembles the full request the model needs">
      <div className="ex-box">
        <span className="ex-box-title">model request</span>
        {parts.map((p, i) => (
          <span key={p} className={`ex-part ${i === 3 ? 'new' : ''}`} style={{ '--i': i } as Vars}>
            {p}
          </span>
        ))}
      </div>
    </Ex>
  )
}

function ConvDb() {
  const rows = ['c_17aa', 'c_81f2', 'c_903b', 'c_81f2', 'c_44d0', 'c_81f2']
  let k = 0
  return (
    <Ex cls="ex-db" caption="WHERE conversation_id = 'c_81f2' → 6 messages">
      <svg className="ex-cyl" viewBox="-14 -18 28 36">
        <ellipse cy={-11} rx={12} ry={4.5} />
        <path d="M -12 -11 V 11 a 12 4.5 0 0 0 24 0 V -11" />
        <path d="M -12 0 a 12 4.5 0 0 0 24 0" />
      </svg>
      <div className="ex-rows">
        {rows.map((r, i) => {
          const hit = r === 'c_81f2'
          return (
            <span key={i} className={`ex-row ${hit ? 'hit' : ''}`} style={{ '--i': hit ? k++ : 0 } as Vars}>
              <code>{r}</code> <span className="ex-bar" />
            </span>
          )
        })}
      </div>
    </Ex>
  )
}

function Save() {
  return (
    <Ex cls="ex-save" caption="Saved, so the next message or another device sees it">
      <div className="ex-rows">
        {['user', 'assistant', 'user', 'assistant'].map((r, i) => (
          <span key={i} className="ex-row">
            <small>{r}</small> <span className="ex-bar" />
          </span>
        ))}
        <span className="ex-row ex-newrow" style={{ '--i': 0 } as Vars}>
          <small>user</small> <span className="ex-bar" /> <em>Lisbon…</em>
        </span>
        <span className="ex-row ex-newrow" style={{ '--i': 1 } as Vars}>
          <small>assistant</small> <span className="ex-bar long" /> <em>✓ saved</em>
        </span>
      </div>
    </Ex>
  )
}

function Gateway() {
  return (
    <Ex cls="ex-gw" caption="Each request spends a token; an empty bucket means 429">
      <div className="ex-bucket">
        <span className="ex-bucket-title">limit: 3 per minute</span>
        <span className="ex-coins">
          {[0, 1, 2].map((i) => (
            <span key={i} className="ex-coin" style={{ '--i': i } as Vars} />
          ))}
        </span>
      </div>
      {[0, 1, 2].map((i) => (
        <span key={i} className="ex-pill ex-req" style={{ '--i': i } as Vars}>
          🔑 ✓
        </span>
      ))}
      <span className="ex-pill ex-rej">429 · retry later</span>
    </Ex>
  )
}

function Safety({ output = false }: { output?: boolean }) {
  return (
    <Ex
      cls={`ex-safe ${output ? 'out' : ''}`}
      caption={output ? 'A sliding window of the reply is checked as it streams' : 'A small fast model screens every request'}
    >
      <div className="ex-scan" />
      {output ? (
        ['Here', 'are', 'three', 'options', 'for', 'a'].map((t, i) => (
          <span key={i} className="ex-tok ex-flow" style={{ '--i': i } as Vars}>
            {t}
          </span>
        ))
      ) : (
        <>
          <span className="ex-pill ex-msgflow ok" style={{ '--i': 0 } as Vars}>
            Plan a trip… <b>0.002 ✓</b>
          </span>
          <span className="ex-pill ex-msgflow bad" style={{ '--i': 1 } as Vars}>
            how do I make… <b>blocked</b>
          </span>
          <span className="ex-pill ex-msgflow ok" style={{ '--i': 2 } as Vars}>
            Summarize this… <b>0.001 ✓</b>
          </span>
        </>
      )}
    </Ex>
  )
}

function Router() {
  return (
    <Ex cls="ex-router" caption="Replica 2 still has this conversation’s prefix cached">
      <span className="ex-pill ex-prefix">prefix 9c41…</span>
      {['replica 1', 'replica 2', 'replica 3', 'replica 4'].map((r, i) => (
        <div key={r} className={`ex-rep ${i === 1 ? 'match' : ''}`} style={{ '--row': i } as Vars}>
          <b>{r}</b>
          <span className="ex-cache">{['51ad', '9c41', 'e0f3', '77b2'][i]}</span>
          <small>{[72, 61, 58, 80][i]}%</small>
        </div>
      ))}
    </Ex>
  )
}

function Queue() {
  return (
    <Ex cls="ex-queue" caption="A batch slot frees up; interactive requests go first">
      <div className="ex-lane">
        <small>interactive</small>
        <span className="ex-chip you">you</span>
        <span className="ex-chip">r2</span>
      </div>
      <div className="ex-lane batch">
        <small>batch</small>
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="ex-chip" />
        ))}
      </div>
      <div className="ex-slots">
        <small>GPU batch</small>
        <span className="ex-grid">
          {Array.from({ length: 12 }, (_, i) => (
            <span key={i} className={`ex-slot ${i === 7 ? 'frees' : ''}`} />
          ))}
        </span>
      </div>
      <span className="ex-chip you ex-mover">you</span>
    </Ex>
  )
}

const TOKENS = [
  ['Plan', 5872],
  [' a', 264],
  [' 3', 220],
  ['-day', 1316],
  [' trip', 8577],
  [' to', 311],
  [' Lisbon', 41229],
  [' in', 304],
  [' March', 5587],
  ['.', 13],
] as const

function Tokenizer() {
  return (
    <Ex cls="ex-tokz" caption="Text in, numbers out: the model only ever sees the ids (illustrative)">
      <div className="ex-raw">“{PROMPT}”</div>
      <div className="ex-toks">
        {TOKENS.map(([t, id], i) => (
          <span key={i} className={`ex-t c${i % 5}`} style={{ '--i': i } as Vars}>
            <span className="ex-t-text">{t.replace(' ', '·')}</span>
            <span className="ex-t-id">{id}</span>
          </span>
        ))}
      </div>
    </Ex>
  )
}

function KvCache({ path }: { path: PathId }) {
  if (path === 'api')
    return (
      <Ex cls="ex-kv" caption="System prompt’s cache evicted from GPU memory · checking the shared pool next">
        <div className="ex-blocks">
          {Array.from({ length: 40 }, (_, i) => (
            <span key={i} className={`ex-blk ${i < 31 ? 'gone' : 'new'}`} style={{ '--i': i } as Vars} />
          ))}
        </div>
        <span className="ex-pill ex-hit ex-miss">not in GPU memory</span>
      </Ex>
    )
  return (
    <Ex cls="ex-kv" caption="3,840 tokens reused from last turn · 122 computed · input billed ~87% less">
      <div className="ex-blocks">
        {Array.from({ length: 40 }, (_, i) => (
          <span key={i} className={`ex-blk ${i < 39 ? 'hit' : 'new'}`} style={{ '--i': i } as Vars} />
        ))}
      </div>
      <span className="ex-pill ex-hit">cache HIT</span>
    </Ex>
  )
}

/** Cache blocks moving between two places, left to right or back. */
function KvMove({
  from,
  to,
  pill,
  caption,
  reverse = false,
}: {
  from: [string, string]
  to: [string, string]
  pill: string
  caption: string
  reverse?: boolean
}) {
  const [l, r] = reverse ? [to, from] : [from, to]
  return (
    <Ex cls={`ex-kvmove ${reverse ? 'rev' : ''}`} caption={caption}>
      <div className="ex-node ex-left">
        <b>{l[0]}</b>
        <small>{l[1]}</small>
      </div>
      <div className="ex-node ex-right">
        <b>{r[0]}</b>
        <small>{r[1]}</small>
      </div>
      {Array.from({ length: 6 }, (_, i) => (
        <span key={i} className="ex-kvb" style={{ '--i': i } as Vars} />
      ))}
      <span className="ex-pill ex-kvdone">{pill}</span>
    </Ex>
  )
}

function KvTransfer() {
  return (
    <KvMove
      from={['GPUs 1–4', 'prefill']}
      to={['GPUs 5–8', 'decode']}
      pill="1.3 GB · 4 ms"
      caption="The whole conversation’s keys and values move to the decode GPUs before generation goes on"
    />
  )
}

function KvPool() {
  return (
    <KvMove
      from={['KV cache pool', 'CPU RAM + SSD']}
      to={['Replica 2', 'GPU memory']}
      reverse
      pill="pool HIT · 690 MB · 14 ms"
      caption="Loaded over RDMA in 14 ms · recomputing the 2,100 tokens would take ~230 ms"
    />
  )
}

function Prefill() {
  return (
    <Ex cls="ex-prefill" caption="All new tokens go through every layer together, in one pass">
      <div className="ex-layers">
        {['layer 80', '…', 'layer 3', 'layer 2', 'layer 1'].map((l, i) => (
          <span key={l} className="ex-layer" style={{ '--i': 4 - i } as Vars}>
            {l}
          </span>
        ))}
      </div>
      <div className="ex-group">
        {Array.from({ length: 6 }, (_, i) => (
          <span key={i} className="ex-gtok" />
        ))}
      </div>
      <span className="ex-pill ex-first">“Here”</span>
    </Ex>
  )
}

function Decode() {
  const rows = [
    ['Here', 'are', 'three', 'options', 'for'],
    ['The', 'ticket', 'says', 'the', 'refund'],
    ['def', 'parse', '(', 'line', ')'],
    ['Sure', ',', 'the', 'capital', 'of'],
  ]
  return (
    <Ex cls="ex-decode" caption="Each pass reads all the weights once and adds one token to every sequence">
      <div className="ex-weights">
        <span>read all weights · 140 GB</span>
        <span className="ex-sweep" />
      </div>
      {rows.map((r, i) => (
        <div key={i} className={`ex-seq ${i === 0 ? 'you' : ''}`}>
          {r.map((t, j) => (
            <span key={j} className={`ex-tok ex-pop p${j}`}>
              {t}
            </span>
          ))}
        </div>
      ))}
    </Ex>
  )
}

function Return() {
  return (
    <Ex cls="ex-return" caption="The connection stays open; tokens leave one by one">
      <div className="ex-node ex-left">
        <b>Gateway</b>
        <small>open stream</small>
      </div>
      <div className="ex-node ex-right">
        <b>Replica 2</b>
        <small>decoding</small>
      </div>
      <div className="ex-pipe" />
      {['Here', 'are', 'three', 'options'].map((t, i) => (
        <span key={i} className="ex-tok ex-fly" style={{ '--i': i } as Vars}>
          {t}
        </span>
      ))}
    </Ex>
  )
}

function Relay() {
  return (
    <Ex cls="ex-relay" caption="Forward each token at once, keep a copy to save later">
      <div className="ex-node ex-mid">
        <b>Web backend</b>
      </div>
      {['Here', 'are', 'three'].map((t, i) => (
        <span key={i} className="ex-tok ex-pass" style={{ '--i': i } as Vars}>
          {t}
        </span>
      ))}
      <div className="ex-copy">
        <small>copy</small>
        {['Here', 'are', 'three'].map((t, i) => (
          <span key={i} className="ex-tok ex-keep" style={{ '--i': i } as Vars}>
            {t}
          </span>
        ))}
      </div>
    </Ex>
  )
}

function Stream({ path }: { path: PathId }) {
  const words = ['Here', ' are', ' three', ' options', ' for', ' a', ' 3-day', ' trip', ':']
  return path === 'web' ? (
    <Ex cls="ex-stream" caption="Words appear while the model is still writing">
      <div className="ex-msg ex-mine">{PROMPT}</div>
      <div className="ex-msg ex-reply">
        {words.map((w, i) => (
          <span key={i} className="ex-word" style={{ '--i': i } as Vars}>
            {w}
          </span>
        ))}
        <span className="ex-cursor" />
      </div>
    </Ex>
  ) : (
    <Ex cls="ex-stream ex-term" caption="Your loop prints each text delta as it arrives">
      <pre>
        <span className="ex-dim">$ python summarize.py</span>
        {'\n'}
        {['The', ' customer', ' was', ' charged', ' twice', ' and', ' wants', ' a', ' refund.'].map((w, i) => (
          <span key={i} className="ex-word" style={{ '--i': i } as Vars}>
            {w}
          </span>
        ))}
        <span className="ex-cursor" />
      </pre>
    </Ex>
  )
}

function Generate() {
  return (
    <Ex cls="ex-gen" caption="One token per pass, until an end-of-turn token">
      <div className="ex-lines">
        {[92, 78, 96, 64, 40].map((w, i) => (
          <span key={i} className="ex-gline" style={{ '--w': `${w}%`, '--i': i } as Vars} />
        ))}
      </div>
      <div className="ex-progress">
        <span className="ex-fill" />
      </div>
      <span className="ex-pill ex-stop">stop_reason: end_turn</span>
    </Ex>
  )
}

function Metering() {
  const lines = [
    ['input', '3,962'],
    ['  from cache', '3,840'],
    ['output', '650'],
  ]
  return (
    <Ex cls="ex-meter" caption="Counted off the request path, so billing never slows a reply">
      <div className="ex-receipt">
        {lines.map(([k, v], i) => (
          <span key={k} className="ex-rline" style={{ '--i': i } as Vars}>
            <span>{k}</span>
            <b>{v}</b>
          </span>
        ))}
        <span className="ex-rline total" style={{ '--i': 3 } as Vars}>
          <span>recorded</span>
          <b>✓</b>
        </span>
      </div>
      <div className="ex-gauge">
        <span className="ex-needle" />
      </div>
    </Ex>
  )
}

function Logs() {
  const spans: [string, number, number][] = [
    ['load balancers', 0, 6],
    ['web backend', 6, 14],
    ['gateway + safety', 20, 10],
    ['queue', 30, 22],
    ['prefill', 52, 26],
    ['decode → stream', 78, 22],
  ]
  return (
    <Ex cls="ex-logs" caption="Every hop writes a span; together they explain a slow request">
      {spans.map(([n, start, w], i) => (
        <span key={n} className="ex-span" style={{ '--i': i } as Vars}>
          <small>{n}</small>
          <span className="ex-span-track">
            <span className="ex-span-bar" style={{ left: `${start}%`, width: `${w}%` }} />
          </span>
        </span>
      ))}
    </Ex>
  )
}

function Autoscaler() {
  return (
    <Ex cls="ex-scale" caption="Queues grow → start a replica → minutes to load weights → queues drain">
      <svg viewBox="0 0 160 70" className="ex-chart">
        <line x1={0} x2={160} y1={28} y2={28} className="ex-threshold" />
        <polyline points="0,60 30,55 60,40 90,22 110,18" className="ex-q1" />
        <polyline points="110,18 130,34 160,52" className="ex-q2" />
      </svg>
      <div className="ex-reps">
        {[0, 1, 2].map((i) => (
          <span key={i} className="ex-reptile">GPU</span>
        ))}
        <span className="ex-reptile ex-boot">
          <span className="ex-loadbar" />
        </span>
      </div>
    </Ex>
  )
}

export function Explainer({ step, path }: { step: SysStep; path: PathId }) {
  switch (step.anim) {
    case 'save':
      return <Save />
    case 'return':
      return <Return />
    case 'kvtransfer':
      return <KvTransfer />
    case 'outcheck':
      return <Safety output />
    case 'relay':
      return <Relay />
    case 'stream':
      return <Stream path={path} />
    case 'generate':
      return <Generate />
  }
  switch (step.at) {
    case 'browser':
      return <Browser />
    case 'sdk':
      return <Code />
    case 'dns':
      return <Dns />
    case 'cdn':
      return <Cdn />
    case 'glb':
      return <GlobalLb />
    case 'rlb':
      return <RegionalLb />
    case 'webapp':
      return <WebApp />
    case 'convdb':
      return <ConvDb />
    case 'gateway':
      return <Gateway />
    case 'safety':
      return <Safety />
    case 'router':
      return <Router />
    case 'queue':
      return <Queue />
    case 'tokenizer':
      return <Tokenizer />
    case 'kvcache':
      return <KvCache path={path} />
    case 'kvpool':
      return <KvPool />
    case 'prefill':
      return <Prefill />
    case 'decode':
      return <Decode />
    case 'metering':
      return <Metering />
    case 'logs':
      return <Logs />
    case 'autoscaler':
      return <Autoscaler />
    default:
      return null
  }
}
