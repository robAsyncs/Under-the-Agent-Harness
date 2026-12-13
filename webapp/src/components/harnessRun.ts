/**
 * The home-page hero, as data: an agent's workspace (the model, its context window, its tools and the
 * guardrails around them) and one randomised agent turn that plays through it. The 3D hero and its flat
 * fallback both play the run through RunPlayer, so they tell the same story.
 *
 * Positions are on the workspace floor, in plan units: x runs left to right, z from back to front.
 */

export type Pt = readonly [x: number, z: number]

export const WORKSPACE = { x0: -4, x1: 4.3, z0: -1.75, z1: 1.85 }
export const USER: Pt = [-5.3, 0]
export const CONTEXT = { x: -2.3, z: 0, w: 1.25, d: 0.85 }
export const MODEL = { x: 0, z: 0, w: 1.3, d: 1.3 }
export const TOOL_SIZE = { w: 1.3, d: 0.5 }
/** The tools stand in one column, so each has room for its name. */
export const TOOLS = [
  { name: 'search', x: 3.05, z: -1.05 },
  { name: 'read_file', x: 3.05, z: -0.35 },
  { name: 'bash', x: 3.05, z: 0.35 },
  { name: 'edit', x: 3.05, z: 1.05 },
]

export type PartId = 'model' | 'context' | 'tools' | 'guardrails'

/** One line on each part, shown when it's hovered. */
export const PARTS: Record<PartId, { label: string; about: string }> = {
  model: { label: 'model', about: 'reads the context and decides the next step' },
  context: { label: 'context', about: 'everything the model sees, growing every turn' },
  tools: { label: 'tools', about: 'functions the harness runs for the model' },
  guardrails: { label: 'guardrails', about: 'permissions, sandboxes and checks' },
}

/** What each entry in the context window is. */
export type CardKind = 'system' | 'user' | 'tool_use' | 'tool_result' | 'answer'

/** A CSS colour variable for each kind of card, and for the message that carries it. */
export const CARD_COLOR: Record<CardKind, string> = {
  system: '--muted',
  user: '--text',
  tool_use: '--core',
  tool_result: '--memory',
  answer: '--accent',
}

/** The station a step is at, which lights up while it runs: 'user', 'context', 'model' or 'tool:<name>'. */
export type Station = string

type Common = {
  /** Which step of the run, in RunPlayer.steps, this belongs to. */
  step: number
  at: Station
}

export type MoveSeg = Common & {
  kind: 'move'
  path: Pt[]
  dur: number
  caption: string
  /** A CSS colour variable. */
  color: string
  /** A card this move adds to the context, and whether it lands when the move starts or ends. */
  card?: { kind: CardKind; at: 'start' | 'end' }
  fade?: 'in' | 'out'
}

export type Seg =
  | MoveSeg
  | (Common & { kind: 'think'; dur: number; caption: string; turn: number })
  | (Common & { kind: 'tool'; tool: number; call: number; dur: number; caption: string })
  | (Common & { kind: 'rest'; dur: number })

// ── Tracks ──────────────────────────────────────────────────────────────────
// Messages only ever travel along these, always the same way round: in from the user, along the
// middle from the context to the model to the tools, back along the front into the context, and out
// along the back to the user.

/** The bus from the model out to the tools, and the one from the tools back. */
const BUS_IN = 1.72
const BUS_OUT = 4
/** The lane in front that tool results come back along, and the one behind that the answer leaves by. */
const FRONT_Z = 1.52
const BACK_Z = -1.6

const ctxLeft = CONTEXT.x - CONTEXT.w / 2 - 0.1
const ctxRight = CONTEXT.x + CONTEXT.w / 2 + 0.1
const ctxFront = CONTEXT.z + CONTEXT.d / 2 + 0.12
const modelLeft = MODEL.x - MODEL.w / 2 - 0.1
const modelRight = MODEL.x + MODEL.w / 2 + 0.1
const modelBack = MODEL.z - MODEL.d / 2 - 0.1
const toolLeft = (t: (typeof TOOLS)[number]) => t.x - TOOL_SIZE.w / 2 - 0.08
const toolRight = (t: (typeof TOOLS)[number]) => t.x + TOOL_SIZE.w / 2 + 0.08
const USER_IN: Pt = [USER[0] + 0.45, 0]
const USER_OUT: Pt = [USER[0], -0.32]

const PATHS = {
  in: [USER_IN, [ctxLeft, 0]] as Pt[],
  read: [
    [ctxRight, 0],
    [modelLeft, 0],
  ] as Pt[],
  call: (t: (typeof TOOLS)[number]): Pt[] => [
    [modelRight, 0],
    [BUS_IN, 0],
    [BUS_IN, t.z],
    [toolLeft(t), t.z],
  ],
  result: (t: (typeof TOOLS)[number]): Pt[] => [
    [toolRight(t), t.z],
    [BUS_OUT, t.z],
    [BUS_OUT, FRONT_Z],
    [CONTEXT.x, FRONT_Z],
    [CONTEXT.x, ctxFront],
  ],
  answer: [[MODEL.x, modelBack], [MODEL.x, BACK_Z], [USER_OUT[0], BACK_Z], USER_OUT] as Pt[],
}

const first = TOOLS[0]
const last = TOOLS[TOOLS.length - 1]

/** Every track, drawn faintly all the time, so the way a message will go is always on screen. */
export const TRACKS: Pt[][] = [
  PATHS.in,
  PATHS.read,
  [
    [modelRight, 0],
    [BUS_IN, 0],
  ],
  [
    [BUS_IN, first.z],
    [BUS_IN, last.z],
  ],
  ...TOOLS.map((t) => [
    [BUS_IN, t.z],
    [toolLeft(t), t.z],
  ] as Pt[]),
  ...TOOLS.map((t) => [
    [toolRight(t), t.z],
    [BUS_OUT, t.z],
  ] as Pt[]),
  [[BUS_OUT, first.z], ...PATHS.result(first).slice(2)],
  PATHS.answer,
]

/** Small arrowheads along the tracks, each a point and the direction (radians, in plan) it points. */
export const ARROWS: { x: number; z: number; angle: number }[] = [
  { x: (USER_IN[0] + ctxLeft) / 2, z: 0, angle: 0 },
  { x: (ctxRight + modelLeft) / 2, z: 0, angle: 0 },
  { x: (modelRight + BUS_IN) / 2, z: 0, angle: 0 },
  { x: (BUS_OUT + CONTEXT.x) / 2 + 1.2, z: FRONT_Z, angle: Math.PI },
  { x: (BUS_OUT + CONTEXT.x) / 2 - 1.2, z: FRONT_Z, angle: Math.PI },
  { x: BUS_OUT, z: (last.z + FRONT_Z) / 2, angle: Math.PI / 2 },
  { x: (MODEL.x + USER_OUT[0]) / 2, z: BACK_Z, angle: Math.PI },
]

/**
 * One agent turn: a message comes in, one to three tool calls go out and come back, and the answer
 * leaves. Alongside the segments it returns the steps, in order, for the step strip under the hero.
 */
export function buildRun(): { segs: Seg[]; steps: string[] } {
  const calls = [...TOOLS.keys()].sort(() => Math.random() - 0.5).slice(0, 1 + Math.floor(Math.random() * 3))
  const steps: string[] = []
  const step = (label: string) => steps.push(label) - 1

  const read = (turn: number): Seg[] => {
    const n = step('reads')
    return [
      {
        kind: 'move',
        step: n,
        at: 'model',
        path: PATHS.read,
        dur: 800,
        caption: `turn ${turn} · the model reads the whole context`,
        color: '--muted',
      },
      { kind: 'think', step: n, at: 'model', dur: 1300, caption: `turn ${turn} · the model decides what to do`, turn },
    ]
  }

  const segs: Seg[] = [
    {
      kind: 'move',
      step: step('you ask'),
      at: 'context',
      path: PATHS.in,
      dur: 1500,
      caption: 'your message is added to the context',
      color: '--text',
      card: { kind: 'user', at: 'end' },
      fade: 'in',
    },
    ...read(1),
  ]
  calls.forEach((i, n) => {
    const t = TOOLS[i]
    const at = `tool:${t.name}`
    const callStep = step(`${t.name}()`)
    segs.push(
      {
        kind: 'move',
        step: callStep,
        at,
        path: PATHS.call(t),
        dur: 1100,
        caption: `tool_use · the model asks for ${t.name}`,
        color: '--core',
        card: { kind: 'tool_use', at: 'start' },
      },
      { kind: 'tool', step: callStep, at, tool: i, call: n + 1, dur: 1000, caption: `the harness runs ${t.name}` },
      {
        kind: 'move',
        step: step('result'),
        at: 'context',
        path: PATHS.result(t),
        dur: 2000,
        caption: `tool_result · ${t.name}'s output is added to the context`,
        color: '--memory',
        card: { kind: 'tool_result', at: 'end' },
      },
      ...read(n + 2),
    )
  })
  segs.push(
    {
      kind: 'move',
      step: step('answer'),
      at: 'user',
      path: PATHS.answer,
      dur: 2000,
      caption: 'end_turn · the final answer goes back to you',
      color: '--accent',
      card: { kind: 'answer', at: 'start' },
      fade: 'out',
    },
    { kind: 'rest', step: steps.length, at: '', dur: 2000 },
  )
  return { segs, steps }
}

export const ease = (p: number) => (p < 0.5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2)

/** The point `t` (0–1) of the way along a path, by distance. */
export function along(path: Pt[], t: number): [number, number] {
  const lens = path.slice(1).map((p, i) => Math.hypot(p[0] - path[i][0], p[1] - path[i][1]))
  let d = t * lens.reduce((a, b) => a + b, 0)
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? Math.min(1, d / lens[i]) : 1
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * k, path[i][1] + (path[i + 1][1] - path[i][1]) * k]
    }
    d -= lens[i]
  }
  return [path[path.length - 1][0], path[path.length - 1][1]]
}

/** Where a moving message is part-way through its segment, and how visible. */
export function packetAt(seg: MoveSeg, p: number) {
  const [x, z] = along(seg.path, ease(p))
  const opacity = seg.fade === 'in' ? Math.min(1, p * 4) : seg.fade === 'out' ? Math.min(1, (1 - p) * 4) : 1
  return { x, z, opacity }
}

type Handlers = {
  begin(seg: Seg): void
  end(seg: Seg): void
  /** The context window changed. */
  cards(cards: CardKind[]): void
  /** A message passed through the guardrails, going in or out. */
  gate(): void
  /** A new run started; these are its steps, in order. */
  run(steps: string[]): void
}

/** Plays runs back to back. Call step() each frame with the milliseconds since the last one. */
export class RunPlayer {
  private segs: Seg[] = []
  private i = 0
  private t = 0
  private lastX: number | null = null
  private on: Handlers
  cards: CardKind[] = ['system']

  constructor(on: Handlers) {
    this.on = on
    on.cards(this.cards)
    this.next()
    this.begin()
  }

  private next() {
    const { segs, steps } = buildRun()
    this.segs = segs
    this.i = 0
    this.on.run(steps)
  }

  get seg() {
    return this.segs[this.i]
  }

  get progress() {
    return Math.min(1, this.t / this.seg.dur)
  }

  private addCard(kind: CardKind) {
    this.cards = [...this.cards, kind]
    this.on.cards(this.cards)
  }

  private begin() {
    const seg = this.seg
    this.lastX = null
    if (seg.kind === 'rest') {
      this.cards = ['system']
      this.on.cards(this.cards)
    }
    if (seg.kind === 'move' && seg.card?.at === 'start') this.addCard(seg.card.kind)
    this.on.begin(seg)
  }

  step(dt: number) {
    this.t += dt
    const seg = this.seg
    if (seg.kind === 'move') {
      const { x } = packetAt(seg, this.progress)
      if (this.lastX !== null && (this.lastX - WORKSPACE.x0) * (x - WORKSPACE.x0) < 0) this.on.gate()
      this.lastX = x
    }
    if (this.progress >= 1) {
      if (seg.kind === 'move' && seg.card?.at === 'end') this.addCard(seg.card.kind)
      this.on.end(seg)
      this.i += 1
      this.t = 0
      if (this.i >= this.segs.length) this.next()
      this.begin()
    }
  }
}
