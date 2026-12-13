import { useState } from 'react'

type V = { id: string; parent: string | null; gen: number; score: number; kept: boolean }

const GENS = 8

/** Hill-climbing: always branch from the latest version, keep a child only if it beats it. */
const CLIMB: V[] = [
  { id: 'r', parent: null, gen: 0, score: 20, kept: true },
  { id: 'a', parent: 'r', gen: 1, score: 27, kept: true },
  { id: 'b', parent: 'a', gen: 2, score: 32, kept: true },
  { id: 'c', parent: 'b', gen: 3, score: 35, kept: true },
  { id: 'c4', parent: 'c', gen: 4, score: 33, kept: false },
  { id: 'c5', parent: 'c', gen: 5, score: 34, kept: false },
  { id: 'c6', parent: 'c', gen: 6, score: 31, kept: false },
  { id: 'c7', parent: 'c', gen: 7, score: 34.5, kept: false },
  { id: 'c8', parent: 'c', gen: 8, score: 33, kept: false },
]

/** Archive: every working version stays, and any of them can be the next parent. */
const ARCHIVE: V[] = [
  { id: 'r', parent: null, gen: 0, score: 20, kept: true },
  { id: 'a', parent: 'r', gen: 1, score: 27, kept: true },
  { id: 'd', parent: 'r', gen: 1, score: 17, kept: true },
  { id: 'b', parent: 'a', gen: 2, score: 32, kept: true },
  { id: 'e', parent: 'd', gen: 2, score: 24, kept: true },
  { id: 'c', parent: 'b', gen: 3, score: 35, kept: true },
  { id: 'f', parent: 'e', gen: 3, score: 33, kept: true },
  { id: 'c4', parent: 'c', gen: 4, score: 34, kept: true },
  { id: 'g', parent: 'f', gen: 4, score: 39, kept: true },
  { id: 'h', parent: 'g', gen: 5, score: 43, kept: true },
  { id: 'h2', parent: 'c4', gen: 5, score: 33, kept: true },
  { id: 'i', parent: 'h', gen: 6, score: 46, kept: true },
  { id: 'j', parent: 'i', gen: 7, score: 49, kept: true },
  { id: 'j2', parent: 'g', gen: 7, score: 41, kept: true },
  { id: 'k', parent: 'j', gen: 8, score: 50, kept: true },
]

/** The line from the seed to the archive's best version. */
const WINNING = new Set(['r', 'd', 'e', 'f', 'g', 'h', 'i', 'j', 'k'])

const W = 260
const H = 170
const x = (g: number) => 26 + (g / GENS) * (W - 40)
const y = (s: number) => H - 20 - ((s - 10) / 45) * (H - 32)

function Panel({ title, versions, gen, highlight }: { title: string; versions: V[]; gen: number; highlight?: Set<string> }) {
  const shown = versions.filter((v) => v.gen <= gen)
  const at = Object.fromEntries(versions.map((v) => [v.id, v]))
  const best = Math.max(...shown.filter((v) => v.kept).map((v) => v.score))
  const show = (v: V) => highlight && gen === GENS && highlight.has(v.id)
  return (
    <div className="rsi-ar-panel">
      <div className="rsi-ar-title">
        <strong>{title}</strong>
        <span>
          best <em>{best}</em>
        </span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="rsi-ar-chart" role="img" aria-label={`${title}: score by generation`}>
        {[20, 35, 50].map((v) => (
          <g key={v}>
            <line x1={26} x2={W - 10} y1={y(v)} y2={y(v)} className="rsi-grid" />
            <text x={20} y={y(v) + 3} textAnchor="end" className="rsi-axis">
              {v}
            </text>
          </g>
        ))}
        {shown
          .filter((v) => v.parent)
          .map((v) => {
            const p = at[v.parent!]
            return (
              <line
                key={`e-${v.id}`}
                x1={x(p.gen)}
                y1={y(p.score)}
                x2={x(v.gen)}
                y2={y(v.score)}
                className={`rsi-ar-edge ${v.kept ? '' : 'rejected'} ${show(v) ? 'win' : ''}`}
              />
            )
          })}
        {shown.map((v) =>
          v.kept ? (
            <circle key={v.id} cx={x(v.gen)} cy={y(v.score)} r={v.score === best ? 6 : 4.5} className={`rsi-ar-node ${show(v) ? 'win' : ''}`} />
          ) : (
            <text key={v.id} x={x(v.gen)} y={y(v.score) + 4} textAnchor="middle" className="rsi-ar-x">
              ×
            </text>
          ),
        )}
        <text x={(W + 26) / 2} y={H - 4} textAnchor="middle" className="rsi-axis">
          generation
        </text>
      </svg>
    </div>
  )
}

export function ArchiveDemo() {
  const [gen, setGen] = useState(0)
  const note =
    gen < 3
      ? 'Both loops start from the same seed. The archive also keeps a version that scored lower than its parent; the hill-climber would throw that one away.'
      : gen < GENS
        ? gen === 3
          ? 'The hill-climber reaches 35 and every change it now tries from there is worse. The archive is at 35 on the same line, but it has other branches to try.'
          : 'The hill-climber is stuck: every child of its best version scores lower, and it never goes back. The archive has started building on the version it kept at generation 1.'
        : 'The archive’s best version descends from the one that scored 17, worse than the seed. Getting past a dead end sometimes means going through a worse version first, which is why the Darwin Gödel Machine keeps every working variant.'
  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <span className="small muted">Same seed, same budget. One loop only builds on its latest version.</span>
        <div className="rsi-ar-step">
          <button type="button" className="pill" onClick={() => setGen(0)} disabled={gen === 0}>
            Reset
          </button>
          <button type="button" className="pill primary" onClick={() => setGen((g) => Math.min(GENS, g + 1))} disabled={gen === GENS}>
            Next generation ({gen}/{GENS})
          </button>
        </div>
      </div>
      <div className="rsi-ar">
        <Panel title="Hill-climb from the latest" versions={CLIMB} gen={gen} />
        <Panel title="Archive, branch from any" versions={ARCHIVE} gen={gen} highlight={WINNING} />
      </div>
      <p className="rsi-legend">
        <span className="dot kept">kept version</span>
        <span className="dot win">line to the best</span>
        <span className="plain">× rejected</span>
      </p>
      <p className="demo-note">{note} Illustrative model, not measured data.</p>
    </div>
  )
}
