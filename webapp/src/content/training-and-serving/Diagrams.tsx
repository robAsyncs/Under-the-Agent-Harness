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
