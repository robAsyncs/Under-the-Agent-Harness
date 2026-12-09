import { useState } from 'react'

/** A 12-hour window. Failures land about every 3 hours, as Meta saw training Llama 3 405B. */
const SPAN = 720
const FAILURES = [130, 355, 425, 625]
/** Minutes to notice a failure, swap the machine and reload the last checkpoint. */
const RESTART = 6
const INTERVALS = [5, 10, 15, 20, 30, 60, 120, 240]

type Seg = { kind: 'work' | 'save' | 'lost' | 'restart'; from: number; to: number }

function simulate(interval: number, save: number) {
  const segs: Seg[] = []
  let t = 0
  let lastCk = 0
  let pending: Seg[] = [] // this interval's work and save, kept only if no failure interrupts them
  const push = (s: Seg) => s.to > s.from && pending.push(s)
  while (t < SPAN) {
    const f = FAILURES.find((x) => x >= t && x < SPAN) ?? Infinity
    const ckAt = lastCk + interval
    if (f < ckAt + save) {
      // Everything since the last checkpoint is rolled back.
      segs.push({ kind: 'lost', from: lastCk, to: f })
      segs.push({ kind: 'restart', from: f, to: Math.min(SPAN, f + RESTART) })
      pending = []
      t = lastCk = f + RESTART
      continue
    }
    push({ kind: 'work', from: t, to: Math.min(SPAN, ckAt) })
    push({ kind: 'save', from: Math.min(SPAN, ckAt), to: Math.min(SPAN, ckAt + save) })
    segs.push(...pending)
    pending = []
    t = lastCk = ckAt + save
  }
  const sum = (k: Seg['kind']) => segs.filter((s) => s.kind === k).reduce((a, s) => a + Math.min(s.to, SPAN) - s.from, 0)
  return { segs, work: sum('work'), save: sum('save'), lost: sum('lost'), restart: sum('restart') }
}

const pct = (m: number) => `${Math.round((m / SPAN) * 100)}%`

export function CheckpointDemo() {
  const [ii, setIi] = useState(4)
  const [background, setBackground] = useState(false)
  const interval = INTERVALS[ii]
  const save = background ? 0.2 : 2
  const r = simulate(interval, save)
  const best = Math.sqrt(2 * save * 180)

  return (
    <div className="demo">
      <div className="demo-controls ts-tabs-head">
        <label className="slider ts-slider-left">
          Checkpoint every
          <input type="range" min={0} max={INTERVALS.length - 1} value={ii} onChange={(e) => setIi(Number(e.target.value))} />
          <output>{interval < 60 ? `${interval} min` : `${interval / 60} h`}</output>
        </label>
        <label className="ts-check small">
          <input type="checkbox" checked={background} onChange={(e) => setBackground(e.target.checked)} />
          Save in the background
        </label>
      </div>

      <div className="ts-ck-strip" role="img" aria-label="Twelve hours of a training run">
        {r.segs.map((s, i) => (
          <span
            key={i}
            className={`ts-ck-seg ts-ck-${s.kind}`}
            style={{ left: `${(s.from / SPAN) * 100}%`, width: `${((Math.min(s.to, SPAN) - s.from) / SPAN) * 100}%` }}
          />
        ))}
        {FAILURES.map((f) => (
          <span key={f} className="ts-ck-fail" style={{ left: `${(f / SPAN) * 100}%` }} title="hardware failure">
            ⚡
          </span>
        ))}
      </div>
      <div className="ts-ck-axis">
        {[0, 3, 6, 9, 12].map((h) => (
          <span key={h}>{h} h</span>
        ))}
      </div>

      <p className="ts-legend">
        <span className="ts-swatch ts-ck-work" /> training
        <span className="ts-swatch ts-ck-save" /> saving a checkpoint
        <span className="ts-swatch ts-ck-lost" /> work rolled back
        <span className="ts-swatch ts-ck-restart" /> restarting
      </p>

      <dl className="ts-stats">
        <div>
          <dt>Useful time</dt>
          <dd className={r.work / SPAN < 0.85 ? 'ts-warn' : ''}>{pct(r.work)}</dd>
        </div>
        <div>
          <dt>Lost to rollbacks</dt>
          <dd>{pct(r.lost + r.restart)}</dd>
        </div>
        <div>
          <dt>Spent saving</dt>
          <dd>{pct(r.save)}</dd>
        </div>
      </dl>

      <p className="demo-note">
        Checkpoint too rarely and every failure throws away hours; too often and the GPUs spend their time saving.
        A classic rule of thumb (Young, 1974) puts the best interval near √(2 × save time × time between failures),
        about {Math.round(best)} minutes here.{' '}
        {background
          ? 'Saving in the background takes the save off the critical path, so checkpoints can be frequent and the run stays above 90% useful, as Meta’s did.'
          : 'Each save here pauses training for 2 minutes. Tick the box to write checkpoints in the background instead.'}{' '}
        Failure times are illustrative.
      </p>
    </div>
  )
}
