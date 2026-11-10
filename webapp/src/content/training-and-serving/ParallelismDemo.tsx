import { useState } from 'react'

type Strategy = 'dp' | 'fsdp' | 'tp' | 'pp'

const MODELS = [
  { name: '8B', params: 8e9 },
  { name: '70B', params: 70e9 },
  { name: '405B', params: 405e9 },
]

const STRATEGIES: { id: Strategy; name: string; holds: (g: number) => string; talk: string }[] = [
  {
    id: 'dp',
    name: 'Data parallel',
    holds: () => 'the whole model and a different slice of the batch',
    talk: 'Average gradients across all GPUs once per step (all-reduce).',
  },
  {
    id: 'fsdp',
    name: 'Sharded (FSDP)',
    holds: (g) => `1/${g} of the weights, gradients and optimizer state, and its own slice of the batch`,
    talk: 'Gather each layer’s weights just before using it, then free them. More traffic than plain data parallel.',
  },
  {
    id: 'tp',
    name: 'Tensor parallel',
    holds: (g) => `1/${g} of every weight matrix, working on the same batch`,
    talk: 'Exchange partial results inside every layer. Only fast enough over NVLink, inside one server.',
  },
  {
    id: 'pp',
    name: 'Pipeline parallel',
    holds: (g) => `${Math.round(100 / g)}% of the layers (one stage of ${g})`,
    talk: 'Pass activations to the next stage. Stages sit idle at the start and end of each step (the “bubble”).',
  },
]

const GPUS = 8
const HBM = 80 // GB per H100
/** Bytes per parameter with mixed-precision Adam: bf16 weights and grads, fp32 master weights and two moments. */
const BYTES = 16

export function ParallelismDemo() {
  const [strategy, setStrategy] = useState<Strategy>('dp')
  const [model, setModel] = useState(1)
  const s = STRATEGIES.find((x) => x.id === strategy)!
  const total = (MODELS[model].params * BYTES) / 1e9
  const perGpu = strategy === 'dp' ? total : total / GPUS
  const fits = perGpu <= HBM * 0.8 // leave room for activations
  const minGpus = Math.ceil(total / (HBM * 0.8))

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <div className="speed" role="group" aria-label="Strategy">
          {STRATEGIES.map((x) => (
            <button key={x.id} type="button" className={strategy === x.id ? 'on' : ''} onClick={() => setStrategy(x.id)}>
              {x.name}
            </button>
          ))}
        </div>
        <div className="speed" role="group" aria-label="Model size">
          {MODELS.map((m, i) => (
            <button key={m.name} type="button" className={model === i ? 'on' : ''} onClick={() => setModel(i)}>
              {m.name}
            </button>
          ))}
        </div>
      </div>

      <div className={`ts-gpus ts-gpus-${strategy}`}>
        {Array.from({ length: GPUS }, (_, i) => (
          <div key={i} className={`ts-gpu ${fits ? '' : 'over'}`}>
            <span className="ts-gpu-name">GPU {i}</span>
            <span className="ts-gpu-mem">
              <span style={{ height: `${Math.min(100, (perGpu / HBM) * 100)}%` }} />
            </span>
            <span className="ts-gpu-gb">{perGpu >= 1000 ? `${(perGpu / 1000).toFixed(1)} TB` : `${Math.round(perGpu)} GB`}</span>
            <span className="ts-gpu-part">
              {strategy === 'dp' && 'full model'}
              {strategy === 'fsdp' && `shard ${i}`}
              {strategy === 'tp' && `cols ${i}/8`}
              {strategy === 'pp' && `layers ${Math.round((i / GPUS) * 100)}–${Math.round(((i + 1) / GPUS) * 100)}%`}
            </span>
          </div>
        ))}
      </div>

      <dl className="ts-proscons">
        <div>
          <dt>Each GPU holds</dt>
          <dd>{s.holds(GPUS)}</dd>
        </div>
        <div>
          <dt>Communication</dt>
          <dd>{s.talk}</dd>
        </div>
      </dl>
      <p className="demo-note">
        Training state for a {MODELS[model].name} model is about {total >= 1000 ? `${(total / 1000).toFixed(1)} TB` : `${Math.round(total)} GB`}{' '}
        (16 bytes per parameter), before activations. An H100 has 80 GB.{' '}
        {fits
          ? 'It fits on these 8 GPUs with this strategy.'
          : `It doesn’t fit: splitting the state at all needs at least ${minGpus} GPUs, which is why large runs combine all of these at once.`}
      </p>
    </div>
  )
}
