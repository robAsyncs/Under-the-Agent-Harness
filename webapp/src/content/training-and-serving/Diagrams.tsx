const PROMPT = ['Summarize', 'this', 'email', ':', '…']
const OUT = ['The', 'sender', 'asks', 'to', 'move']

/** Prefill handles the whole prompt in one pass; decode makes one pass per new token. */
export function PrefillDecode() {
  return (
    <div className="ts-pd">
      <div className="ts-pd-phase">
        <span className="ts-pd-head">
          Prefill <em>one pass, all prompt tokens at once · compute-bound · sets time to first token</em>
        </span>
        <div className="ts-pd-row">
          <span className="ts-pd-pass">pass 1</span>
          {PROMPT.map((t, i) => (
            <span key={i} className="ts-tok ts-tok-prompt">
              {t}
            </span>
          ))}
          <span className="ts-pd-arrow">→</span>
          <span className="ts-tok ts-tok-out">{OUT[0]}</span>
        </div>
      </div>
      <div className="ts-pd-phase">
        <span className="ts-pd-head">
          Decode <em>one pass per token, reading all the weights each time · memory-bound · sets tokens per second</em>
        </span>
        {OUT.slice(1).map((t, i) => (
          <div key={t} className="ts-pd-row">
            <span className="ts-pd-pass">pass {i + 2}</span>
            <span className="ts-tok ts-tok-cache">KV cache: prompt + {i + 1}</span>
            <span className="ts-tok ts-tok-prompt">{OUT[i]}</span>
            <span className="ts-pd-arrow">→</span>
            <span className="ts-tok ts-tok-out">{t}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

const LAYERS: { name: string; does: string[] }[] = [
  { name: 'Clients', does: ['your app, agents, SDKs', 'streaming HTTP (Topic 3)'] },
  { name: 'API gateway', does: ['authentication and API keys', 'rate limits and quotas per customer', 'usage metering for billing'] },
  {
    name: 'Router and scheduler',
    does: ['picks a model pool and replica', 'sends repeat prefixes to the replica that cached them', 'interactive before batch traffic'],
  },
  {
    name: 'Model replicas',
    does: ['each: a group of GPUs running an inference engine', 'continuous batching, paged KV cache', 'prefill and decode, sometimes on separate GPUs'],
  },
]

const SIDE = ['Autoscaler: adds replicas on queue depth', 'Weights store: loaded at start-up', 'Monitoring: TTFT, tokens/s, errors, GPU use']

/** The layers between an API call and a GPU. */
export function ServingArchitecture() {
  return (
    <div className="ts-arch">
      <ol className="ts-arch-stack">
        {LAYERS.map((l) => (
          <li key={l.name}>
            <strong>{l.name}</strong>
            <ul>
              {l.does.map((d) => (
                <li key={d}>{d}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
      <ul className="ts-arch-side">
        {SIDE.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ul>
    </div>
  )
}

const TECHNIQUES: [string, string, string][] = [
  ['Continuous batching', 'GPUs idle while a batch waits for its longest reply', 'Swap requests in and out of the batch after every step'],
  ['PagedAttention', 'KV cache memory wasted on reserved, unused space', 'Store the cache in small blocks allocated as needed'],
  ['Prefix caching', 'The same system prompt prefilled again for every request', 'Keep the KV cache of shared prefixes and reuse it (prompt caching, from the server side)'],
  ['FlashAttention', 'Attention reads and writes huge intermediate matrices', 'Compute attention in tiles that stay in fast on-chip memory'],
  ['Quantization', 'Weights too big, decoding limited by memory bandwidth', 'Store weights in 8 or 4 bits; less to read per token'],
  ['Speculative decoding', 'One slow pass of the big model per token', 'A small model drafts several tokens; the big one checks them in one pass'],
  ['Disaggregated serving', 'Long prefills stall everyone else’s decoding', 'Run prefill and decode on separate GPU pools and move the KV cache between them'],
  ['Mixture of experts', 'Bigger models cost more per token', 'Many experts, few active per token: large capacity, smaller compute per token'],
]

/** The main techniques inference engines use, and the problem each one solves. */
export function TechniquesTable() {
  return (
    <div className="llm-table-wrap">
      <table className="llm-table ts-table">
        <thead>
          <tr>
            <th>Technique</th>
            <th>Problem</th>
            <th>Idea</th>
          </tr>
        </thead>
        <tbody>
          {TECHNIQUES.map((r) => (
            <tr key={r[0]}>
              {r.map((c) => (
                <td key={c}>{c}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

const FUNNEL: { step: string; detail: string; width: number; extra?: number }[] = [
  { step: 'Crawled pages', detail: 'Common Crawl: billions of raw HTML pages', width: 100 },
  { step: 'Extract text', detail: 'strip markup, menus and boilerplate', width: 72 },
  { step: 'Filter by language', detail: 'keep the languages being trained on', width: 52 },
  { step: 'Remove near-duplicates', detail: 'the same page copied across many sites', width: 34 },
  { step: 'Drop low quality', detail: 'heuristics and trained classifiers', width: 22 },
  { step: 'Mix in other sources', detail: 'code, books, papers, math, in chosen shares', width: 22, extra: 12 },
  { step: 'Tokenize and shard', detail: 'stored in pieces each GPU can stream', width: 34 },
]

/** From raw crawl to training shards. Widths show the shape, not measured sizes. */
export function DataFunnel() {
  return (
    <ol className="ts-funnel">
      {FUNNEL.map((f, i) => (
        <li key={f.step}>
          <span className="ts-funnel-n">{i + 1}</span>
          <div className="ts-funnel-text">
            <strong>{f.step}</strong>
            <span>{f.detail}</span>
          </div>
          <div className="ts-funnel-track">
            <span className="ts-funnel-bar" style={{ width: `${f.width}%` }} />
            {f.extra && <span className="ts-funnel-bar ts-funnel-extra" style={{ width: `${f.extra}%` }} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

const LINKS = [
  { name: 'GPU memory (HBM)', where: 'inside one GPU', gbs: 3350, label: '3.35 TB/s', use: 'every weight and activation it computes on' },
  { name: 'NVLink', where: 'between the 8 GPUs of a server', gbs: 900, label: '900 GB/s', use: 'tensor parallelism: talks every layer' },
  { name: 'InfiniBand', where: 'between servers, per GPU', gbs: 50, label: '~50 GB/s', use: 'pipeline and data parallelism: talks less often' },
]

/** The shape of a cluster: fast inside a server, much slower between servers. */
export function ClusterShape() {
  return (
    <div className="ts-cluster">
      <div className="ts-cluster-map" aria-hidden="true">
        {[0, 1].map((s) => (
          <div key={s} className="ts-cluster-server">
            <span>Server {s + 1}</span>
            <div className="ts-cluster-gpus">
              {Array.from({ length: 8 }, (_, g) => (
                <i key={g} />
              ))}
            </div>
            <em>NVLink</em>
          </div>
        ))}
        <div className="ts-cluster-net">⋯ InfiniBand network to thousands more ⋯</div>
      </div>
      <ul className="ts-cluster-bw">
        {LINKS.map((l) => (
          <li key={l.name}>
            <div className="ts-cluster-bw-head">
              <strong>{l.name}</strong>
              <span>{l.label}</span>
            </div>
            <div className="ts-cluster-bw-track">
              <span style={{ width: `max(3px, ${(l.gbs / 3350) * 100}%)` }} />
            </div>
            <span className="ts-cluster-bw-use">
              {l.where} · {l.use}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

const BYTES: { what: string; bytes: number; kind: string }[] = [
  { what: 'Weights', bytes: 2, kind: 'bf16' },
  { what: 'Gradients', bytes: 2, kind: 'bf16' },
  { what: 'Master weights', bytes: 4, kind: 'fp32' },
  { what: 'Adam momentum', bytes: 4, kind: 'fp32' },
  { what: 'Adam variance', bytes: 4, kind: 'fp32' },
]

/** Why a parameter costs 16 bytes to train, and what that means for a 70B model. */
export function BytesPerParam() {
  return (
    <div className="ts-bytes">
      <div className="ts-bytes-bar">
        {BYTES.map((b, i) => (
          <div key={b.what} className={`ts-bytes-seg ts-bytes-${i}`} style={{ flexGrow: b.bytes }}>
            <strong>{b.bytes} B</strong>
            <span>{b.what}</span>
            <em>{b.kind}</em>
          </div>
        ))}
      </div>
      <div className="ts-bytes-sum">
        <span>
          16 bytes × 70 billion parameters = <strong>1.12 TB</strong>
        </span>
        <span>
          one H100 holds <strong>80 GB</strong>, so it takes more than a dozen just to hold it
        </span>
      </div>
    </div>
  )
}

const RL_STEPS = [
  { name: 'Prompts', does: 'tasks with a way to check the answer' },
  { name: 'Inference engine', does: 'generates many attempts per prompt; often most of the cost' },
  { name: 'Scorer', does: 'tests, verifiers or a reward model' },
  { name: 'Trainer', does: 'updates the weights toward high-scoring attempts' },
]

/** Reinforcement learning runs an inference engine and a trainer side by side. */
export function RlLoop() {
  return (
    <div className="ts-rl">
      <ol className="ts-rl-row">
        {RL_STEPS.map((s, i) => (
          <li key={s.name} className={i === 1 ? 'ts-rl-hot' : ''}>
            <strong>{s.name}</strong>
            <span>{s.does}</span>
          </li>
        ))}
      </ol>
      <div className="ts-rl-back">
        <span>↺ copy the new weights back to the inference engine, then repeat</span>
      </div>
    </div>
  )
}
