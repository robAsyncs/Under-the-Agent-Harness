import { useState } from 'react'

/** Llama-3-style shapes: grouped-query attention with 8 KV heads of size 128. */
const MODELS = [
  { name: '8B', params: 8e9, layers: 32 },
  { name: '70B', params: 70.6e9, layers: 80 },
]
const PRECISIONS = [
  { name: 'BF16', bytes: 2 },
  { name: 'FP8', bytes: 1 },
  { name: 'INT4', bytes: 0.5 },
]
const KV_HEADS = 8
const HEAD_DIM = 128
const KV_BYTES = 2

const HBM = 80e9 * 0.9 // usable bytes per H100
const BANDWIDTH = 3.35e12 * 0.7 // achievable bytes/s per H100
const COMPUTE = 989e12 * 0.5 // achievable FLOP/s per H100

const BATCHES = [1, 2, 4, 8, 16, 32, 64, 128, 256]
const CONTEXTS = [1024, 2048, 4096, 8192, 16384, 32768, 65536, 131072]

const gb = (b: number) => `${(b / 1e9).toFixed(b < 10e9 ? 1 : 0)} GB`
const k = (n: number) => (n >= 1024 ? `${n / 1024}k` : `${n}`)

export function ServingDemo() {
  const [m, setM] = useState(1)
  const [p, setP] = useState(0)
  const [gpus, setGpus] = useState(4)
  const [bi, setBi] = useState(4)
  const [ci, setCi] = useState(2)
  const model = MODELS[m]
  const batch = BATCHES[bi]
  const ctx = CONTEXTS[ci]

  const weights = model.params * PRECISIONS[p].bytes
  const kvPerToken = 2 * model.layers * KV_HEADS * HEAD_DIM * KV_BYTES
  const kv = kvPerToken * ctx * batch
  const capacity = HBM * gpus
  const fits = weights + kv <= capacity

  // One decode step reads every weight once (shared by the whole batch) plus each sequence's KV cache.
  // Average context during generation is about half the maximum.
  const memTime = (weights + kv / 2) / (BANDWIDTH * gpus)
  const computeTime = (2 * model.params * batch) / (COMPUTE * gpus)
  const step = Math.max(memTime, computeTime)
  const perUser = 1 / step
  const total = batch / step
  const bound = computeTime > memTime ? 'compute' : 'memory bandwidth'

  const pct = (b: number) => `${Math.min(100, (b / capacity) * 100)}%`

  return (
    <div className="demo">
      <div className="ts-serve-controls">
        <div className="speed" role="group" aria-label="Model">
          {MODELS.map((x, i) => (
            <button key={x.name} type="button" className={m === i ? 'on' : ''} onClick={() => setM(i)}>
              {x.name}
            </button>
          ))}
        </div>
        <div className="speed" role="group" aria-label="Weight precision">
          {PRECISIONS.map((x, i) => (
            <button key={x.name} type="button" className={p === i ? 'on' : ''} onClick={() => setP(i)}>
              {x.name}
            </button>
          ))}
        </div>
        <div className="speed" role="group" aria-label="GPUs">
          {[1, 2, 4, 8].map((g) => (
            <button key={g} type="button" className={gpus === g ? 'on' : ''} onClick={() => setGpus(g)}>
              {g} GPU{g > 1 ? 's' : ''}
            </button>
          ))}
        </div>
      </div>
      <div className="ts-sliders">
        <label className="slider">
          Concurrent requests
          <input type="range" min={0} max={BATCHES.length - 1} value={bi} onChange={(e) => setBi(Number(e.target.value))} />
          <output>{batch}</output>
        </label>
        <label className="slider">
          Context length
          <input type="range" min={0} max={CONTEXTS.length - 1} value={ci} onChange={(e) => setCi(Number(e.target.value))} />
          <output>{k(ctx)}</output>
        </label>
      </div>

      <div className="ts-memory" aria-label="GPU memory use">
        <span className="ts-memory-label">
          GPU memory: {gb(weights + kv)} of {gb(capacity)}
        </span>
        <span className={`ts-memory-bar ${fits ? '' : 'over'}`}>
          <span className="ts-mem-w" style={{ width: pct(weights) }} />
          <span className="ts-mem-kv" style={{ width: fits ? pct(kv) : `max(0%, calc(100% - ${pct(weights)}))` }} />
        </span>
        <span className="ts-memory-legend small muted">
          <span className="ts-key ts-key-w">weights {gb(weights)}</span>
          <span className="ts-key ts-key-kv">
            KV cache {gb(kv)} ({(kvPerToken / 1024).toFixed(0)} KB per token)
          </span>
        </span>
      </div>

      {fits ? (
        <dl className="ts-stats">
          <div>
            <dt>Per user</dt>
            <dd>{perUser.toFixed(0)} tok/s</dd>
          </div>
          <div>
            <dt>Whole server</dt>
            <dd>{total >= 10000 ? `${(total / 1000).toFixed(0)}k` : total.toFixed(0)} tok/s</dd>
          </div>
          <div>
            <dt>Limited by</dt>
            <dd className="ts-bound">{bound}</dd>
          </div>
        </dl>
      ) : (
        <p className="ts-oom">Out of memory. Use fewer requests, shorter contexts, more GPUs, or lower precision.</p>
      )}
      <p className="demo-note">
        Decoding is limited by how fast weights stream from memory, not by math, so one request leaves the GPU mostly
        idle. Raise the number of requests: total throughput climbs almost for free, until the KV cache runs out of
        memory or the step becomes compute-bound. Rough estimates for H100s, ignoring overheads.
      </p>
    </div>
  )
}
