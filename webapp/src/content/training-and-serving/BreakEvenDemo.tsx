import { useState } from 'react'

/** Daily volumes on the x axis, in millions of tokens (log scale). */
const VOLUMES = [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000, 2000]
const LOG_MIN = Math.log10(VOLUMES[0])
const LOG_MAX = Math.log10(VOLUMES[VOLUMES.length - 1])

const W = 340
const H = 190
const x = (v: number) => 36 + ((Math.log10(v) - LOG_MIN) / (LOG_MAX - LOG_MIN)) * (W - 46)

const money = (d: number) => (d >= 1000 ? `$${(d / 1000).toFixed(d >= 10000 ? 0 : 1)}k` : `$${Math.round(d)}`)

export function BreakEvenDemo() {
  const [vi, setVi] = useState(5)
  const [gpuHour, setGpuHour] = useState(25)
  const [apiPrice, setApiPrice] = useState(3)
  const [capacity, setCapacity] = useState(300)

  const volume = VOLUMES[vi]
  const selfCost = (v: number) => Math.max(1, Math.ceil(v / capacity)) * gpuHour * 24
  const apiCost = (v: number) => v * apiPrice
  // Both axes are logarithmic, so the API line is straight and small volumes stay readable.
  const C_MIN = 1
  const C_MAX = 10 ** Math.ceil(Math.log10(Math.max(apiCost(VOLUMES[VOLUMES.length - 1]), selfCost(VOLUMES[VOLUMES.length - 1]))))
  const y = (c: number) =>
    H - 22 - ((Math.log10(Math.max(C_MIN, Math.min(c, C_MAX))) - Math.log10(C_MIN)) / (Math.log10(C_MAX) - Math.log10(C_MIN))) * (H - 34)
  const ticks = Array.from({ length: Math.log10(C_MAX) + 1 }, (_, i) => 10 ** i).filter((_, i, a) => i % 2 === 0 || i === a.length - 1)

  const samples = Array.from({ length: 120 }, (_, i) => 10 ** (LOG_MIN + (i / 119) * (LOG_MAX - LOG_MIN)))
  const line = (f: (v: number) => number) => samples.map((v, i) => `${i ? 'L' : 'M'} ${x(v).toFixed(1)} ${y(f(v)).toFixed(1)}`).join(' ')
  const breakEven = (gpuHour * 24) / apiPrice
  const cheaper = selfCost(volume) < apiCost(volume) ? 'self' : 'api'

  return (
    <div className="demo">
      <div className="ts-be">
        <svg viewBox={`0 0 ${W} ${H}`} className="ts-be-chart" role="img" aria-label="Daily cost against daily token volume">
          {ticks.map((c) => (
            <g key={c}>
              <line x1={36} x2={W - 10} y1={y(c)} y2={y(c)} className="ts-grid" />
              <text x={32} y={y(c) + 3} textAnchor="end" className="ts-axis">
                {money(c)}
              </text>
            </g>
          ))}
          <text x={8} y={10} className="ts-axis">
            cost per day
          </text>
          {[1, 10, 100, 1000].map((v) => (
            <text key={v} x={x(v)} y={H - 8} textAnchor="middle" className="ts-axis">
              {v >= 1000 ? `${v / 1000}B` : `${v}M`}
            </text>
          ))}
          <path d={line(apiCost)} className="ts-be-api" />
          <path d={line(selfCost)} className="ts-be-self" />
          <line x1={x(volume)} x2={x(volume)} y1={12} y2={H - 22} className="ts-be-now" />
          <circle cx={x(volume)} cy={y(apiCost(volume))} r={4} className="ts-be-api-dot" />
          <circle cx={x(volume)} cy={y(selfCost(volume))} r={4} className="ts-be-self-dot" />
        </svg>

        <div className="ts-sliders">
          <label className="slider">
            <span className="ts-be-label">Tokens per day</span>
            <input type="range" min={0} max={VOLUMES.length - 1} value={vi} onChange={(e) => setVi(Number(e.target.value))} />
            <output>{volume >= 1000 ? `${volume / 1000}B` : `${volume}M`}</output>
          </label>
          <label className="slider">
            <span className="ts-be-label">GPU server, $/hour</span>
            <input type="range" min={5} max={60} step={5} value={gpuHour} onChange={(e) => setGpuHour(Number(e.target.value))} />
            <output>${gpuHour}</output>
          </label>
          <label className="slider">
            <span className="ts-be-label">Server capacity, M tokens/day</span>
            <input type="range" min={50} max={1000} step={50} value={capacity} onChange={(e) => setCapacity(Number(e.target.value))} />
            <output>{capacity}</output>
          </label>
          <label className="slider">
            <span className="ts-be-label">API price, $ per M tokens</span>
            <input type="range" min={0.5} max={15} step={0.5} value={apiPrice} onChange={(e) => setApiPrice(Number(e.target.value))} />
            <output>${apiPrice}</output>
          </label>
          <p className="ts-legend">
            <span className="ts-swatch ts-be-api-key" /> API
            <span className="ts-swatch ts-be-self-key" /> your own GPUs
          </p>
        </div>
      </div>

      <dl className="ts-stats">
        <div>
          <dt>API per day</dt>
          <dd className={cheaper === 'api' ? 'ts-good' : ''}>{money(apiCost(volume))}</dd>
        </div>
        <div>
          <dt>Self-hosted per day</dt>
          <dd className={cheaper === 'self' ? 'ts-good' : ''}>{money(selfCost(volume))}</dd>
        </div>
        <div>
          <dt>Break-even</dt>
          <dd>{breakEven >= 1000 ? `${(breakEven / 1000).toFixed(1)}B` : `${Math.round(breakEven)}M`}/day</dd>
        </div>
      </dl>

      <p className="demo-note">
        A GPU server costs the same whether it is busy or idle; an API charges per token. Below the break-even
        volume you pay for idle GPUs, above it the API bill passes the server’s, and the server line steps up each
        time you need another one. Break-even assumes the load is steady around the clock: real traffic peaks, so
        you buy for the peak and sit idle the rest of the time. The defaults are made-up round numbers, not
        anyone’s prices; set them to your own, and remember engineers’ time isn’t on the chart.
      </p>
    </div>
  )
}
