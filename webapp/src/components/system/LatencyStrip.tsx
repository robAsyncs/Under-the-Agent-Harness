import { NODES, type SysStep } from '../../data/system'

const time = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`)

/**
 * The whole request as one bar, a segment per step sized by the time it took, coloured by layer.
 * Steps that cost next to nothing still get a sliver, so every step can be clicked.
 */
export function LatencyStrip({
  steps,
  index,
  onJump,
}: {
  steps: SysStep[]
  index: number
  onJump: (i: number) => void
}) {
  const total = steps.reduce((s, x) => s + x.ms, 0)
  const decode = steps.filter((s) => s.at === 'decode').reduce((s, x) => s + x.ms, 0)
  return (
    <div className="sys-strip">
      <span className="sys-strip-caption">
        Where the {time(total)} went · decoding is <strong>{Math.round((decode / total) * 100)}%</strong>
      </span>
      <div className="sys-strip-bar" role="group" aria-label="Time spent in each step">
        {steps.map((s, i) => (
          <button
            key={i}
            type="button"
            className={`layer-${NODES[s.at].layer} ${i === index ? 'on' : ''} ${i <= index ? 'done' : ''}`}
            style={{ flexGrow: s.ms }}
            title={`${i + 1}. ${s.title}${s.ms ? ` · +${time(s.ms)}` : ''}`}
            aria-label={`Step ${i + 1}: ${s.title}${s.ms ? `, ${time(s.ms)}` : ''}`}
            onClick={() => onJump(i)}
          />
        ))}
      </div>
    </div>
  )
}
