import { useState } from 'react'

type Role = 'person' | 'fixed' | 'changes' | 'store'
type Node = { id: string; label: string; x: number; y: number; role: Role }
/** `offset` shifts an edge sideways, so a two-way pair doesn't overlap. */
type Edge = { from: string; to: string; label?: string; dashed?: boolean; offset?: number }

type System = {
  name: string
  level: 'Not recursive' | 'One level short' | 'Recursive'
  nodes: Node[]
  edges: Edge[]
  /** Node ids that rewrite themselves. */
  self: string[]
  fixed: string
  changes: string
  result: string
}

const SYSTEMS: Record<string, System> = {
  opro: {
    name: 'OPRO / DSPy',
    level: 'Not recursive',
    nodes: [
      { id: 'p', label: 'People', x: 60, y: 40, role: 'person' },
      { id: 'o', label: 'Optimizer', x: 60, y: 140, role: 'fixed' },
      { id: 'a', label: 'Task prompt', x: 250, y: 140, role: 'changes' },
    ],
    edges: [
      { from: 'p', to: 'o', label: 'write' },
      { from: 'o', to: 'a', label: 'rewrites' },
    ],
    self: [],
    fixed: 'The optimizer: OPRO’s meta-prompt that shows past prompts with their scores; DSPy’s compiler.',
    changes: 'The task prompt and its few-shot examples.',
    result: 'Better prompts for one task. The way prompts get improved never changes.',
  },
  adas: {
    name: 'ADAS',
    level: 'One level short',
    nodes: [
      { id: 'p', label: 'People', x: 60, y: 40, role: 'person' },
      { id: 'm', label: 'Meta-agent', x: 60, y: 140, role: 'fixed' },
      { id: 'a', label: 'Agent designs', x: 250, y: 140, role: 'changes' },
      { id: 's', label: 'Archive', x: 250, y: 40, role: 'store' },
    ],
    edges: [
      { from: 'p', to: 'm', label: 'write' },
      { from: 'm', to: 'a', label: 'writes code for' },
      { from: 'a', to: 's', label: 'scored, kept' },
      { from: 's', to: 'm', label: 'reuse best', dashed: true },
    ],
    self: [],
    fixed: 'The meta-agent that designs agents.',
    changes: 'Whole agent designs, written as code, with an archive of past designs and scores.',
    result: 'Designs that beat hand-made ones and transfer across domains. The designer itself never gets better.',
  },
  stop: {
    name: 'Promptbreeder / STOP',
    level: 'Recursive',
    nodes: [
      { id: 'p', label: 'People', x: 60, y: 40, role: 'person' },
      { id: 'i', label: 'Improver', x: 60, y: 140, role: 'changes' },
      { id: 'a', label: 'Task solution', x: 250, y: 140, role: 'changes' },
    ],
    edges: [
      { from: 'p', to: 'i', label: 'write the seed' },
      { from: 'i', to: 'a', label: 'improves' },
    ],
    self: ['i'],
    fixed: 'Only the seed and the model. Promptbreeder evolves its mutation prompts; STOP runs its improver on its own code.',
    changes: 'Both the task prompt or solution and the improver that changes it.',
    result: 'STOP’s improvers invented beam search and genetic algorithms with GPT-4, and got worse with GPT-3.5.',
  },
  dgm: {
    name: 'Darwin Gödel Machine',
    level: 'Recursive',
    nodes: [
      { id: 'p', label: 'People', x: 60, y: 40, role: 'person' },
      { id: 'c', label: 'Coding agent', x: 155, y: 140, role: 'changes' },
      { id: 's', label: 'Archive', x: 250, y: 40, role: 'store' },
    ],
    edges: [
      { from: 'p', to: 'c', label: 'seed' },
      { from: 'c', to: 's', label: 'all versions', offset: 7 },
      { from: 's', to: 'c', label: 'branch', dashed: true, offset: 7 },
    ],
    self: ['c'],
    fixed: 'The base model and the benchmark it is tested on.',
    changes: 'Its own source code. The agent being improved is the one doing the improving.',
    result: 'SWE-bench from 20% to 50%, mostly through better file-editing tools and a better workflow.',
  },
}

type Id = keyof typeof SYSTEMS

function Graph({ sys }: { sys: System }) {
  const at = Object.fromEntries(sys.nodes.map((n) => [n.id, n]))
  const NW = 56
  const NH = 18
  // Trim each edge to the edge of its boxes.
  const clip = (a: Node, b: Node) => {
    const dx = b.x - a.x
    const dy = b.y - a.y
    const t = (n: number) => Math.min(Math.abs(dx) > 0 ? NW / Math.abs(dx) : 1, Math.abs(dy) > 0 ? NH / Math.abs(dy) : 1) * n
    const ta = t(1) + 0.03
    return [a.x + dx * ta, a.y + dy * ta, b.x - dx * ta, b.y - dy * ta]
  }
  return (
    <svg viewBox="0 0 310 210" className="rsi-it-graph" role="img" aria-label={`${sys.name}: who improves whom`}>
      <defs>
        <marker id="rsi-it-arrow" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="rsi-arrowhead" />
        </marker>
        <marker id="rsi-it-arrow-self" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="4.5" markerHeight="4.5" orient="auto">
          <path d="M0,0 L8,4 L0,8 z" className="rsi-arrowhead rsi-self" />
        </marker>
      </defs>
      {sys.edges.map((e) => {
        const [ax, ay, bx, by] = clip(at[e.from], at[e.to])
        const len = Math.hypot(bx - ax, by - ay)
        const off = e.offset ?? 0
        // Perpendicular to the direction of travel, so a pair drawn both ways splits apart.
        const px = (-(by - ay) / len) * off
        const py = ((bx - ax) / len) * off
        const [x1, y1, x2, y2] = [ax + px, ay + py, bx + px, by + py]
        const vertical = Math.abs(x1 - x2) < 1
        const horizontal = Math.abs(y1 - y2) < 1
        const right = x1 > 155
        // Diagonal labels sit beside the line: on the offset side for a pair, otherwise on its left.
        const nx = off ? px / off : -(by - ay) / len
        const ny = off ? py / off : (bx - ax) / len
        const lx = (x1 + x2) / 2 + (vertical ? (right ? -6 : 6) : horizontal ? 0 : nx * 10)
        const ly = (y1 + y2) / 2 + (vertical ? 0 : horizontal ? -6 : ny * 10 + 3)
        return (
          <g key={`${e.from}-${e.to}`}>
            <line x1={x1} y1={y1} x2={x2} y2={y2} className={`rsi-it-edge ${e.dashed ? 'dashed' : ''}`} markerEnd="url(#rsi-it-arrow)" />
            {e.label && (
              <text x={lx} y={ly} textAnchor={vertical ? (right ? 'end' : 'start') : horizontal ? 'middle' : nx > 0 ? 'start' : 'end'} className="rsi-it-label">
                {e.label}
              </text>
            )}
          </g>
        )
      })}
      {sys.nodes.map((n) => (
        <g key={n.id} className={`rsi-it-node ${n.role}`}>
          <rect x={n.x - NW} y={n.y - NH} width={NW * 2} height={NH * 2} rx={n.role === 'store' ? 4 : 10} />
          <text x={n.x} y={n.y + 4} textAnchor="middle">
            {n.label}
          </text>
        </g>
      ))}
      {sys.self.map((id) => {
        const n = at[id]
        return (
          <g key={`self-${id}`}>
            <path
              d={`M ${n.x - 26} ${n.y + NH} C ${n.x - 40} ${n.y + 52}, ${n.x + 40} ${n.y + 52}, ${n.x + 26} ${n.y + NH + 1}`}
              className="rsi-it-self"
              markerEnd="url(#rsi-it-arrow-self)"
            />
            <text x={n.x} y={n.y + 60} textAnchor="middle" className="rsi-it-label rsi-self">
              rewrites itself
            </text>
          </g>
        )
      })}
    </svg>
  )
}

export function ImproverTabs() {
  const [id, setId] = useState<Id>('opro')
  const sys = SYSTEMS[id]
  return (
    <div className="demo">
      <div className="demo-controls rsi-head">
        <div className="speed" role="group" aria-label="System">
          {(Object.keys(SYSTEMS) as Id[]).map((k) => (
            <button key={k} type="button" className={id === k ? 'on' : ''} onClick={() => setId(k)}>
              {SYSTEMS[k].name}
            </button>
          ))}
        </div>
      </div>

      <div className="rsi-it" key={id}>
        <div>
          <Graph sys={sys} />
          <p className="rsi-legend rsi-it-legend">
            <span className="dot fixed">fixed</span>
            <span className="dot changes">changed by the loop</span>
          </p>
        </div>
        <div>
          <span className={`rsi-it-level ${sys.level === 'Recursive' ? 'rec' : ''}`}>{sys.level}</span>
          <dl className="rsi-it-dl">
            <div>
              <dt>Stays fixed</dt>
              <dd>{sys.fixed}</dd>
            </div>
            <div>
              <dt>Gets improved</dt>
              <dd>{sys.changes}</dd>
            </div>
            <div>
              <dt>What came of it</dt>
              <dd>{sys.result}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  )
}
