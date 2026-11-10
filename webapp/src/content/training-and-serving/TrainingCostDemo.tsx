import { useState } from 'react'

const PRESETS = [
  { name: 'GPT-3', params: 175e9, tokens: 300e9 },
  { name: 'Chinchilla', params: 70e9, tokens: 1.4e12 },
  { name: 'Llama 3 8B', params: 8e9, tokens: 15e12 },
  { name: 'Llama 3 405B', params: 405e9, tokens: 15.6e12 },
]

/** H100 peak dense BF16 throughput, FLOP/s. */
const PEAK = 989e12
const GPU_STEPS = [256, 512, 1024, 2048, 4096, 8192, 16384, 32768]

function fmt(n: number, unit = '') {
  const units: [number, string][] = [
    [1e12, 'T'],
    [1e9, 'B'],
    [1e6, 'M'],
    [1e3, 'k'],
  ]
  for (const [v, s] of units) if (n >= v) return `${(n / v).toFixed(n / v < 100 ? 1 : 0).replace(/\.0$/, '')}${s}${unit}`
  return `${Math.round(n)}${unit}`
}

const sci = (n: number) => {
  const e = Math.floor(Math.log10(n))
  return (
    <>
      {(n / 10 ** e).toFixed(1)} × 10<sup>{e}</sup>
    </>
  )
}

export function TrainingCostDemo() {
  const [preset, setPreset] = useState(3)
  const [gpuIdx, setGpuIdx] = useState(6)
  const [mfu, setMfu] = useState(0.4)
  const [price, setPrice] = useState(2)
  const p = PRESETS[preset]
  const gpus = GPU_STEPS[gpuIdx]

  const flops = 6 * p.params * p.tokens
  const gpuSeconds = flops / (PEAK * mfu)
  const gpuHours = gpuSeconds / 3600
  const days = gpuSeconds / gpus / 86400

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <div className="speed" role="group" aria-label="Model">
          {PRESETS.map((x, i) => (
            <button key={x.name} type="button" className={preset === i ? 'on' : ''} onClick={() => setPreset(i)}>
              {x.name}
            </button>
          ))}
        </div>
      </div>
      <p className="ts-formula">
        6 × {fmt(p.params)} parameters × {fmt(p.tokens)} tokens = <strong>{sci(flops)} FLOPs</strong>
      </p>
      <div className="ts-sliders">
        <label className="slider">
          H100 GPUs
          <input type="range" min={0} max={GPU_STEPS.length - 1} value={gpuIdx} onChange={(e) => setGpuIdx(Number(e.target.value))} />
          <output>{gpus.toLocaleString()}</output>
        </label>
        <label className="slider">
          Utilization (MFU)
          <input type="range" min={0.2} max={0.6} step={0.05} value={mfu} onChange={(e) => setMfu(Number(e.target.value))} />
          <output>{Math.round(mfu * 100)}%</output>
        </label>
        <label className="slider">
          $ per GPU-hour
          <input type="range" min={1} max={6} step={0.5} value={price} onChange={(e) => setPrice(Number(e.target.value))} />
          <output>${price}</output>
        </label>
      </div>
      <dl className="ts-stats">
        <div>
          <dt>GPU-hours</dt>
          <dd>{fmt(gpuHours)}</dd>
        </div>
        <div>
          <dt>Wall-clock time</dt>
          <dd>{days < 1 ? `${(days * 24).toFixed(1)} hours` : days < 730 ? `${days.toFixed(0)} days` : `${(days / 365).toFixed(1)} years`}</dd>
        </div>
        <div>
          <dt>Compute cost</dt>
          <dd>${fmt(gpuHours * price)}</dd>
        </div>
      </dl>
      <p className="demo-note">
        The 6 × N × D rule gives 3.8 × 10<sup>25</sup> FLOPs for Llama 3 405B, which is what Meta reported, and
        about 27M GPU-hours at 40% utilization against the 31M Meta reported. This is the final run only: experiments,
        failed runs, data processing and post-training come on top. Prices are illustrative.
      </p>
    </div>
  )
}
