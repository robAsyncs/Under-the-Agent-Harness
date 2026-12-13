import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  ARROWS,
  CARD_COLOR,
  CONTEXT,
  MODEL,
  packetAt,
  RunPlayer,
  TOOL_SIZE,
  TOOLS,
  TRACKS,
  USER,
  WORKSPACE,
  type CardKind,
  type MoveSeg,
  type PartId,
  type Seg,
  type Station,
} from '../harnessRun'
import { LabelLayer, ProjectLabels } from './shared'
import { damp, usePalette, type CssVar, type Palette } from './util'
import './harness.css'

/**
 * The home-page hero in 3D: an agent's workspace seen from above. The model sits in the middle, its
 * context window is a stack of cards that grows each turn, its tools wait to one side, and the
 * guardrails are a glass wall around it all. One agent turn plays through it. Drag to turn it;
 * hover a part to read what it does.
 */

// ── Layout ──────────────────────────────────────────────────────────────────

const PAD_H = 0.06
const CARD = { h: 0.05, gap: 0.075, max: 10 }
const MODEL_H = 0.5
const TOOL_H = 0.32
const WALL_H = 0.42
const PACKET_Y = 0.34

const W = WORKSPACE.x1 - WORKSPACE.x0
const D = WORKSPACE.z1 - WORKSPACE.z0
const CX = (WORKSPACE.x0 + WORKSPACE.x1) / 2
const CZ = (WORKSPACE.z0 + WORKSPACE.z1) / 2

const cardY = (i: number) => PAD_H + CARD.h / 2 + i * CARD.gap

const LABELS = [
  { id: 'user', text: 'user', className: 'hc-user' },
  { id: 'model', text: 'MODEL', className: 'hc-model' },
  { id: 'turn', text: '', className: 'hc-turn' },
  { id: 'context', text: 'CONTEXT', className: 'hc-part' },
  { id: 'guardrails', text: 'GUARDRAILS', className: 'hc-part hc-guard' },
  ...TOOLS.map((t) => ({ id: `tool:${t.name}`, text: t.name, className: 'hc-tool' })),
]
const ANCHORS = new Map<string, THREE.Vector3>([
  ['user', new THREE.Vector3(USER[0], 0.3, USER[1])],
  ['model', new THREE.Vector3(MODEL.x, PAD_H + MODEL_H + 0.01, MODEL.z)],
  ['turn', new THREE.Vector3(MODEL.x, PAD_H + MODEL_H, MODEL.z - MODEL.d / 2 - 0.32)],
  ['context', new THREE.Vector3(CONTEXT.x, PAD_H, CONTEXT.z + CONTEXT.d / 2 + 0.42)],
  ['guardrails', new THREE.Vector3(CX, 0, WORKSPACE.z1)],
  ...TOOLS.map((t) => [`tool:${t.name}`, new THREE.Vector3(t.x, PAD_H + TOOL_H + 0.01, t.z)] as const),
])
/** Which part each label belongs to, so hovering a part lifts its label. */
const LABEL_PART: Record<string, PartId | undefined> = {
  model: 'model',
  turn: 'model',
  context: 'context',
  guardrails: 'guardrails',
  ...Object.fromEntries(TOOLS.map((t) => [`tool:${t.name}`, 'tools'])),
}

/** A thin line on the floor along a message's route, so you can see where it's going. */
function routeGeometry(seg: MoveSeg) {
  const path = new THREE.CurvePath<THREE.Vector3>()
  seg.path.slice(1).forEach((p, i) => {
    const a = seg.path[i]
    path.add(new THREE.LineCurve3(new THREE.Vector3(a[0], PAD_H + 0.012, a[1]), new THREE.Vector3(p[0], PAD_H + 0.012, p[1])))
  })
  return new THREE.TubeGeometry(path, 48 * seg.path.length, 0.024, 6, false)
}

const LOOK = new THREE.Vector3(-0.5, 0, 0.1)

/**
 * Fits the workspace to the canvas, and scales the labels with it so they don't crowd on a phone.
 * The camera sits straight in front of the workspace, so its edges stay square to the screen.
 */
function fitCamera(camera: THREE.OrthographicCamera, root: HTMLElement | null, width: number, height: number) {
  camera.zoom = Math.min(width / 10.6, height / 4.6)
  camera.lookAt(LOOK)
  camera.updateProjectionMatrix()
  root?.style.setProperty('--hc-s', String(Math.min(1.1, Math.max(0.7, camera.zoom / 60))))
}

// ── State shared between the run and the scene ──────────────────────────────

/** Seconds on the page clock; pulses are stored as when they started and fade from there. */
const now = () => performance.now() / 1000
const pulse = (at: number, rate: number) => Math.exp(-(now() - at) * rate)

type Live = {
  cards: CardKind[]
  thinking: boolean
  /** When the model last read its context. */
  read: number
  /** When each tool last started running, and which one is running now. */
  tool: number[]
  running: number | null
  /** When a message last passed through the guardrails. */
  gate: number
  packet: { x: number; z: number; opacity: number; color: CssVar }
  route: THREE.TubeGeometry | null
  routeColor: CssVar
  turn: number
  hover: PartId | null
  /** The station the current step is at. */
  at: Station
  /** Each tool's call number in this run, or 0 if it hasn't been called. */
  calls: number[]
}
type LiveRef = React.RefObject<Live>
type PartProps = { live: LiveRef; palette: Palette; setHover: (p: PartId | null) => void }

const hoverProps = (part: PartId, setHover: (p: PartId | null) => void) => ({
  onPointerOver: (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation()
    setHover(part)
  },
  onPointerOut: () => setHover(null),
})

// ── Scene ───────────────────────────────────────────────────────────────────

/** The floor and the workspace pad the agent's parts sit on. */
function Workspace({ palette }: { palette: Palette }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[CX, 0, CZ]} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={0.08} />
      </mesh>
      <mesh position={[CX, PAD_H / 2, CZ]} receiveShadow>
        <boxGeometry args={[W, PAD_H, D]} />
        <meshStandardMaterial color={palette['--surface']} roughness={0.9} />
      </mesh>
    </>
  )
}

const WALLS = [
  { pos: [CX, WORKSPACE.z0], size: [W, 0.012] },
  { pos: [CX, WORKSPACE.z1], size: [W, 0.012] },
  { pos: [WORKSPACE.x0, CZ], size: [0.012, D] },
  { pos: [WORKSPACE.x1, CZ], size: [0.012, D] },
]

/** A low glass wall around the workspace. It brightens as a message passes through it. */
function Guardrails({ live, palette, setHover }: PartProps) {
  const glass = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const rails = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  useFrame((_, dt) => {
    const g = pulse(live.current.gate, 2.4)
    const lift = live.current.hover === 'guardrails' ? 1 : 0
    glass.current.forEach((m) => {
      if (m) m.opacity = damp(m.opacity, 0.07 + g * 0.22 + lift * 0.08, 10, dt)
    })
    rails.current.forEach((m) => {
      if (m) m.opacity = damp(m.opacity, 0.55 + g * 0.45 + lift * 0.3, 10, dt)
    })
  })
  return (
    <group {...hoverProps('guardrails', setHover)}>
      {WALLS.map((w, i) => (
        <group key={i}>
          <mesh position={[w.pos[0], PAD_H + WALL_H / 2, w.pos[1]]}>
            <boxGeometry args={[w.size[0], WALL_H, w.size[1]]} />
            <meshBasicMaterial
              ref={(m) => {
                glass.current[i] = m
              }}
              color={palette['--advanced']}
              transparent
              opacity={0.07}
              depthWrite={false}
            />
          </mesh>
          <mesh position={[w.pos[0], PAD_H + WALL_H, w.pos[1]]}>
            <boxGeometry args={[w.size[0] + 0.012, 0.018, w.size[1] + 0.012]} />
            <meshBasicMaterial
              ref={(m) => {
                rails.current[i] = m
              }}
              color={palette['--advanced']}
              transparent
              opacity={0.55}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/** The context window: one card per message, stacking up as the turn goes on. */
function Context({ live, palette, setHover }: PartProps) {
  const cards = useRef<(THREE.Mesh | null)[]>([])
  const surface = new THREE.Color(palette['--surface'])
  useFrame((_, dt) => {
    const kinds = live.current.cards
    const r = pulse(live.current.read, 2.5)
    const hovered = live.current.hover === 'context'
    cards.current.forEach((m, i) => {
      if (!m) return
      const kind = kinds[i]
      const mat = m.material as THREE.MeshStandardMaterial
      if (kind) {
        if (!m.visible || m.scale.x < 1) {
          if (!m.visible) m.position.y = cardY(i) + 0.7 // a new card drops onto the stack
          m.visible = true
          m.scale.setScalar(1)
        }
        // Tinted toward the surface, so the stack reads as paper cards, not another dark block.
        mat.color.set(palette[CARD_COLOR[kind] as CssVar]).lerp(surface, 0.45)
        mat.emissive.copy(mat.color)
        m.position.y = damp(m.position.y, cardY(i), 9, dt)
        // When the model reads its context, a glow runs up the stack.
        const front = (1 - r) * (kinds.length + 1)
        const wave = r > 0.03 ? Math.max(0, 1 - Math.abs(front - i) * 0.7) : 0
        mat.emissiveIntensity = wave * 0.55 + (hovered ? 0.15 : 0)
      } else if (m.visible) {
        const s = damp(m.scale.x, 0, 10, dt)
        m.scale.setScalar(s)
        if (s < 0.02) m.visible = false
      }
    })
  })
  return (
    <group position={[CONTEXT.x, 0, CONTEXT.z]} {...hoverProps('context', setHover)}>
      {/* A tray the cards sit in, so the context reads as one thing even when it's short. */}
      <mesh position={[0, PAD_H + 0.006, 0]} receiveShadow>
        <boxGeometry args={[CONTEXT.w + 0.16, 0.012, CONTEXT.d + 0.16]} />
        <meshStandardMaterial color={palette['--surface-2']} roughness={0.9} />
      </mesh>
      {Array.from({ length: CARD.max }, (_, i) => (
        <mesh
          key={i}
          visible={false}
          castShadow
          receiveShadow
          ref={(m) => {
            cards.current[i] = m
          }}
        >
          <boxGeometry args={[CONTEXT.w, CARD.h, CONTEXT.d]} />
          <meshStandardMaterial roughness={0.6} />
        </mesh>
      ))}
    </group>
  )
}

/** The model: one dark block with a band of light that glows while it thinks. */
function Model({ live, palette, setHover }: PartProps) {
  const band = useRef<THREE.MeshStandardMaterial>(null)
  const body = useRef<THREE.Mesh>(null)
  useFrame(({ clock }, dt) => {
    const glow = live.current.thinking ? 0.75 + Math.sin(clock.elapsedTime * 7) * 0.25 : 0.12
    if (band.current) band.current.emissiveIntensity = damp(band.current.emissiveIntensity, glow, 8, dt)
    const lift = live.current.hover === 'model' ? 0.04 : 0
    if (body.current) body.current.position.y = damp(body.current.position.y, PAD_H + MODEL_H / 2 + lift, 8, dt)
  })
  return (
    <group position={[MODEL.x, 0, MODEL.z]} {...hoverProps('model', setHover)}>
      <mesh ref={body} position={[0, PAD_H + MODEL_H / 2, 0]} castShadow>
        <boxGeometry args={[MODEL.w, MODEL_H, MODEL.d]} />
        <meshStandardMaterial color={palette['--ink']} roughness={0.38} metalness={0.05} />
        <mesh position={[0, -MODEL_H * 0.18, 0]}>
          <boxGeometry args={[MODEL.w + 0.012, 0.045, MODEL.d + 0.012]} />
          <meshStandardMaterial
            ref={band}
            color={palette['--accent']}
            emissive={palette['--accent']}
            emissiveIntensity={0.12}
            toneMapped={false}
          />
        </mesh>
      </mesh>
    </group>
  )
}

/** The tools: a block each. A block sinks and lights up while the harness runs it. */
function Tools({ live, palette, setHover }: PartProps) {
  const blocks = useRef<(THREE.Group | null)[]>([])
  const caps = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  useFrame((_, dt) => {
    const hovered = live.current.hover === 'tools'
    TOOLS.forEach((_, i) => {
      const running = live.current.running === i
      const b = blocks.current[i]
      if (b) b.position.y = damp(b.position.y, running ? 0.1 : hovered ? 0.03 : 0, 12, dt)
      const cap = caps.current[i]
      if (cap) cap.emissiveIntensity = damp(cap.emissiveIntensity, running ? 1 : 0.1 + pulse(live.current.tool[i], 2) * 0.5, 10, dt)
    })
  })
  return (
    <group {...hoverProps('tools', setHover)}>
      {TOOLS.map((t, i) => (
        <group
          key={t.name}
          position={[t.x, 0, t.z]}
          ref={(g) => {
            blocks.current[i] = g
          }}
        >
          <mesh position={[0, PAD_H + TOOL_H / 2, 0]} castShadow receiveShadow>
            <boxGeometry args={[TOOL_SIZE.w, TOOL_H, TOOL_SIZE.d]} />
            <meshStandardMaterial color={palette['--surface']} roughness={0.7} />
          </mesh>
          <mesh position={[0, PAD_H + TOOL_H * 0.32, 0]}>
            <boxGeometry args={[TOOL_SIZE.w + 0.01, 0.035, TOOL_SIZE.d + 0.01]} />
            <meshStandardMaterial
              ref={(m) => {
                caps.current[i] = m
              }}
              color={palette['--core']}
              emissive={palette['--core']}
              emissiveIntensity={0.1}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  )
}

const TRACK_Y = PAD_H + 0.006

/** Arrowheads, drawn flat on the floor and pointing along +x before they're turned. */
const ARROW_SHAPE = new THREE.Shape([new THREE.Vector2(0.1, 0), new THREE.Vector2(-0.06, 0.075), new THREE.Vector2(-0.06, -0.075)])

/** The tracks messages run along, always on screen, with arrowheads showing which way they go. */
function Tracks({ palette }: { palette: Palette }) {
  const strips = TRACKS.flatMap((track) =>
    track.slice(1).map((b, i) => {
      const a = track[i]
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      return { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, len, angle: -Math.atan2(b[1] - a[1], b[0] - a[0]) }
    }),
  )
  const color = palette['--muted']
  return (
    <group>
      {strips.map((t, i) => (
        <mesh key={i} position={[t.x, TRACK_Y, t.z]} rotation={[0, t.angle, 0]}>
          <boxGeometry args={[t.len + 0.024, 0.004, 0.024]} />
          <meshBasicMaterial color={color} transparent opacity={0.5} depthWrite={false} />
        </mesh>
      ))}
      {ARROWS.map((a, i) => (
        <mesh key={i} position={[a.x, TRACK_Y + 0.004, a.z]} rotation={[-Math.PI / 2, 0, -a.angle]}>
          <shapeGeometry args={[ARROW_SHAPE]} />
          <meshBasicMaterial color={color} side={THREE.DoubleSide} transparent opacity={0.75} depthWrite={false} />
        </mesh>
      ))}
    </group>
  )
}

/** The message in flight, and a faint line along its route. */
function Message({ live, palette }: { live: LiveRef; palette: Palette }) {
  const ball = useRef<THREE.Mesh>(null)
  const ballMat = useRef<THREE.MeshStandardMaterial>(null)
  const route = useRef<THREE.Mesh>(null)
  const routeMat = useRef<THREE.MeshBasicMaterial>(null)
  useFrame((_, dt) => {
    const { x, z, opacity, color } = live.current.packet
    const b = ball.current
    if (b) {
      b.position.set(x, PACKET_Y + Math.sin(now() * 9) * 0.012, z)
      b.visible = opacity > 0.01
    }
    if (ballMat.current) {
      ballMat.current.opacity = opacity
      ballMat.current.color.set(palette[color])
      ballMat.current.emissive.set(palette[color])
    }
    const r = route.current
    const geometry = live.current.route
    if (r) {
      if (geometry && r.geometry !== geometry) r.geometry = geometry
      r.visible = !!geometry
    }
    if (routeMat.current) {
      routeMat.current.color.set(palette[live.current.routeColor])
      routeMat.current.opacity = damp(routeMat.current.opacity, opacity > 0.01 ? 0.85 : 0, 8, dt)
    }
  })
  return (
    <>
      <mesh ref={route} visible={false}>
        <meshBasicMaterial ref={routeMat} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ball} castShadow visible={false}>
        <sphereGeometry args={[0.13, 32, 32]} />
        <meshStandardMaterial ref={ballMat} emissiveIntensity={0.35} roughness={0.3} transparent />
      </mesh>
    </>
  )
}

/**
 * Plays the run, keeps the workspace framed, and follows the drag: sideways turns the workspace.
 * Vertical swipes are left to the page, so it still scrolls on touch screens.
 */
function Rig({
  live,
  labels,
  onCaption,
  onSteps,
  onStep,
  children,
}: {
  live: LiveRef
  labels: React.RefObject<Map<string, HTMLSpanElement>>
  onCaption: (caption: string) => void
  onSteps: (steps: string[]) => void
  onStep: (step: number) => void
  children: React.ReactNode
}) {
  const scene = useRef<THREE.Group>(null)
  const player = useRef<RunPlayer | null>(null)
  const turn = useRef(-1)
  const count = useRef(-1)
  const drag = useRef({ x: 0, down: false, lastX: 0 })
  const target = useThree((s) => s.gl.domElement)
  const camera = useThree((s) => s.camera as THREE.OrthographicCamera)
  const size = useThree((s) => s.size)

  useEffect(() => fitCamera(camera, target.closest('.hc-root'), size.width, size.height), [camera, target, size])

  useEffect(() => {
    const down = (e: PointerEvent) => {
      Object.assign(drag.current, { down: true, lastX: e.clientX })
      target.setPointerCapture(e.pointerId)
    }
    const move = (e: PointerEvent) => {
      const d = drag.current
      if (!d.down) return
      d.x = Math.max(-0.7, Math.min(0.7, d.x + (e.clientX - d.lastX) * 0.005))
      d.lastX = e.clientX
    }
    const up = () => {
      drag.current.down = false
    }
    target.addEventListener('pointerdown', down)
    target.addEventListener('pointermove', move)
    target.addEventListener('pointerup', up)
    target.addEventListener('pointercancel', up)
    return () => {
      target.removeEventListener('pointerdown', down)
      target.removeEventListener('pointermove', move)
      target.removeEventListener('pointerup', up)
      target.removeEventListener('pointercancel', up)
    }
  }, [target])

  useEffect(() => {
    const l = live.current
    const begin = (seg: Seg) => {
      if (seg.kind !== 'rest') onCaption(seg.caption)
      onStep(seg.step)
      l.at = seg.at
      if (seg.kind === 'move') {
        l.route?.dispose()
        l.route = routeGeometry(seg)
        l.routeColor = seg.color as CssVar
        l.packet.color = seg.color as CssVar
        if (seg.color === '--muted') l.read = now()
      } else {
        l.packet.opacity = 0
      }
      if (seg.kind === 'think') {
        l.thinking = true
        l.turn = seg.turn
      }
      if (seg.kind === 'tool') {
        l.running = seg.tool
        l.tool[seg.tool] = now()
        l.calls[seg.tool] = seg.call
      }
      if (seg.kind === 'rest') l.turn = 0
    }
    player.current = new RunPlayer({
      begin,
      end: (seg) => {
        if (seg.kind === 'think') l.thinking = false
        if (seg.kind === 'tool') l.running = null
      },
      cards: (cards) => {
        l.cards = cards
      },
      gate: () => {
        l.gate = now()
      },
      run: (steps) => {
        l.calls = TOOLS.map(() => 0)
        onSteps(steps)
      },
    })
    return () => {
      player.current = null
      l.route?.dispose()
      l.route = null
    }
  }, [live, onCaption, onSteps, onStep])

  useFrame(({ clock }, dt) => {
    const run = player.current
    run?.step(Math.min(dt, 0.05) * 1000)
    if (run?.seg.kind === 'move') {
      const { x, z, opacity } = packetAt(run.seg, run.progress)
      Object.assign(live.current.packet, { x, z, opacity })
    }

    // The turn counter over the model, and the labels of whatever is hovered.
    const t = live.current.turn
    if (t !== turn.current) {
      turn.current = t
      const el = labels.current.get('turn')?.firstElementChild
      if (el) el.textContent = t ? `turn ${t}` : ''
    }
    const n = live.current.cards.length
    if (n !== count.current) {
      count.current = n
      const el = labels.current.get('context')?.firstElementChild
      if (el) el.textContent = `CONTEXT · ${n}`
    }
    labels.current.forEach((el, id) => {
      const part = LABEL_PART[id]
      el.classList.toggle('lit', !!part && part === live.current.hover)
      // The station the run is at now, and each tool's call number in this run.
      el.classList.toggle('on', id === live.current.at)
    })
    TOOLS.forEach((t, i) => {
      const span = labels.current.get(`tool:${t.name}`)?.firstElementChild as HTMLElement | null | undefined
      const call = live.current.calls[i] ? String(live.current.calls[i]) : ''
      if (span && span.dataset.call !== call) {
        if (call) span.dataset.call = call
        else delete span.dataset.call
      }
    })

    const d = drag.current
    if (!d.down) d.x = damp(d.x, 0, 2.5, dt)
    const g = scene.current
    if (g) {
      g.rotation.y = damp(g.rotation.y, Math.sin(clock.elapsedTime * 0.15) * 0.03 + d.x, 8, dt)
      g.updateMatrixWorld()
    }
  })

  const anchor = (id: string, out: THREE.Vector3) => {
    out.copy(ANCHORS.get(id)!)
    if (scene.current) out.applyMatrix4(scene.current.matrixWorld)
  }

  return (
    <>
      <group ref={scene}>{children}</group>
      <ProjectLabels labels={labels} anchor={anchor} />
    </>
  )
}

// ── Canvas ──────────────────────────────────────────────────────────────────

export default function HarnessCanvas({
  active,
  onReady,
  onCaption,
  onSteps,
  onStep,
  onHover,
}: {
  /** Render only while the hero can be seen. */
  active: boolean
  onReady: () => void
  onCaption: (caption: string) => void
  /** A run started, with these steps. */
  onSteps: (steps: string[]) => void
  /** The run moved on to this step. */
  onStep: (step: number) => void
  onHover: (part: PartId | null) => void
}) {
  const palette = usePalette()
  const labels = useRef(new Map<string, HTMLSpanElement>())
  const live = useRef<Live>({
    cards: ['system'],
    thinking: false,
    read: -Infinity,
    tool: TOOLS.map(() => -Infinity),
    running: null,
    gate: -Infinity,
    packet: { x: 0, z: 0, opacity: 0, color: '--text' },
    route: null,
    routeColor: '--text',
    turn: 0,
    hover: null,
    at: '',
    calls: TOOLS.map(() => 0),
  })

  const setHover = (part: PartId | null) => {
    live.current.hover = part
    onHover(part)
    document.body.style.cursor = part ? 'help' : ''
  }
  useEffect(() => () => void (document.body.style.cursor = ''), [])

  return (
    <div className="three-root hc-root" aria-hidden="true">
      <Canvas
        flat
        shadows={{ type: THREE.PCFShadowMap }}
        orthographic
        dpr={[1, 2]}
        frameloop={active ? 'always' : 'never'}
        camera={{ position: [LOOK.x, 10.5, 6.4], zoom: 60, near: 0.1, far: 100 }}
        gl={{ antialias: true }}
        onCreated={() => onReady()}
      >
        <color attach="background" args={[palette['--bg']]} />
        <ambientLight intensity={1.05} />
        <directionalLight
          position={[3, 9, 6]}
          intensity={1.5}
          color="#fffaf2"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-7}
          shadow-camera-right={7}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <directionalLight position={[-6, 4, -3]} intensity={0.35} color="#e8eef7" />

        <Rig live={live} labels={labels} onCaption={onCaption} onSteps={onSteps} onStep={onStep}>
          <Workspace palette={palette} />
          <Tracks palette={palette} />
          <Guardrails live={live} palette={palette} setHover={setHover} />
          <Context live={live} palette={palette} setHover={setHover} />
          <Model live={live} palette={palette} setHover={setHover} />
          <Tools live={live} palette={palette} setHover={setHover} />
          <Message live={live} palette={palette} />
        </Rig>
      </Canvas>
      <LabelLayer labels={labels} items={LABELS} />
    </div>
  )
}
