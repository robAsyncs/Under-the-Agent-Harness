import { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react'
import {
  ARROWS,
  CARD_COLOR,
  CONTEXT,
  MODEL,
  packetAt,
  PARTS,
  RunPlayer,
  TOOL_SIZE,
  TOOLS,
  TRACKS,
  USER,
  WORKSPACE,
  type CardKind,
  type PartId,
  type Pt,
  type Station,
} from './harnessRun'
import { canUse3d } from './three/support'

/**
 * The home-page hero: an agent's workspace, with the model in the middle, its context window growing
 * card by card, its tools to one side and the guardrails around it all, while one agent turn plays out.
 * Drawn in 3D where it can be; this flat plan of the same workspace is the fallback, and what shows
 * while the 3D one loads.
 */

// Three.js is loaded only when the hero can show it, and in its own chunk.
const HarnessCanvas = lazy(() => import('./three/HarnessCanvas'))

// Workspace plan units to SVG units.
const K = 48
const OX = 5.9
const OZ = 2.3
const sx = (x: number) => (x + OX) * K
const sy = (z: number) => (z + OZ) * K
const VIEW = { w: (4.7 + OX) * K, h: (2.4 + OZ) * K }

const CARD_ROW = 4

function restart(el: Element | null | undefined, cls: string) {
  if (!el) return
  el.classList.remove(cls)
  void (el as SVGElement).getBoundingClientRect()
  el.classList.add(cls)
}

const points = (path: Pt[]) => path.map(([x, z]) => `${sx(x)},${sy(z)}`).join(' ')

export function HarnessDiagram() {
  const [reduced] = useState(() => window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [use3d] = useState(canUse3d)
  const [glReady, setGlReady] = useState(false)
  const [visible, setVisible] = useState(true)
  const [caption, setCaption] = useState('')
  const [hover, setHover] = useState<PartId | null>(null)
  const [cards, setCards] = useState<CardKind[]>(['system', 'user'])
  const [turn, setTurn] = useState(0)
  const [route, setRoute] = useState<{ path: Pt[]; color: string } | null>(null)
  const [steps, setSteps] = useState<string[]>([])
  const [step, setStep] = useState(0)
  const [at, setAt] = useState<Station>('')
  const [calls, setCalls] = useState<number[]>(() => TOOLS.map(() => 0))

  const rootRef = useRef<HTMLDivElement>(null)
  const visibleRef = useRef(true)
  const modelRef = useRef<SVGGElement>(null)
  const packetRef = useRef<SVGCircleElement>(null)
  const wallRef = useRef<SVGRectElement>(null)
  const toolRefs = useRef<(SVGGElement | null)[]>([])

  useEffect(() => {
    const io = new IntersectionObserver(([e]) => {
      visibleRef.current = e.isIntersecting
      setVisible(e.isIntersecting)
    })
    io.observe(rootRef.current!)
    return () => io.disconnect()
  }, [])

  // The flat run. It stops once the 3D hero has taken over.
  useEffect(() => {
    if (reduced || glReady) return
    const packet = packetRef.current!
    let last = performance.now()
    let raf = 0

    const player = new RunPlayer({
      begin: (seg) => {
        if (seg.kind !== 'rest') setCaption(seg.caption)
        setStep(seg.step)
        setAt(seg.at)
        packet.style.opacity = '0'
        setRoute(seg.kind === 'move' ? { path: seg.path, color: seg.color } : null)
        if (seg.kind === 'move') packet.style.setProperty('--pc', `var(${seg.color})`)
        if (seg.kind === 'think') {
          modelRef.current?.classList.add('thinking')
          setTurn(seg.turn)
        }
        if (seg.kind === 'tool') {
          toolRefs.current[seg.tool]?.classList.add('running')
          setCalls((c) => c.map((n, i) => (i === seg.tool ? seg.call : n)))
        }
        if (seg.kind === 'rest') setTurn(0)
      },
      end: (seg) => {
        if (seg.kind === 'think') modelRef.current?.classList.remove('thinking')
        if (seg.kind === 'tool') toolRefs.current[seg.tool]?.classList.remove('running')
      },
      cards: setCards,
      gate: () => restart(wallRef.current, 'hit'),
      run: (s) => {
        setSteps(s)
        setCalls(TOOLS.map(() => 0))
      },
    })

    const frame = (now: number) => {
      const dt = visibleRef.current && !document.hidden ? Math.min(now - last, 50) : 0
      last = now
      player.step(dt)
      const seg = player.seg
      if (seg.kind === 'move') {
        const { x, z, opacity } = packetAt(seg, player.progress)
        packet.setAttribute('cx', String(sx(x)))
        packet.setAttribute('cy', String(sy(z)))
        packet.style.opacity = String(opacity)
      }
      raf = requestAnimationFrame(frame)
    }
    raf = requestAnimationFrame(frame)
    return () => cancelAnimationFrame(raf)
  }, [reduced, glReady])

  const tray = {
    x: sx(CONTEXT.x - CONTEXT.w / 2),
    y: sy(CONTEXT.z - CONTEXT.d / 2),
    w: CONTEXT.w * K,
    h: CONTEXT.d * K,
  }

  return (
    <div className="harness" ref={rootRef}>
      <div className="harness-stage">
        {use3d && (
          <div className={`harness-gl${glReady ? ' on' : ''}`}>
            <Suspense fallback={null}>
              <HarnessCanvas
                active={visible}
                onReady={() => setGlReady(true)}
                onCaption={setCaption}
                onSteps={setSteps}
                onStep={setStep}
                onHover={setHover}
              />
            </Suspense>
          </div>
        )}
        <svg
          className={glReady ? 'is-replaced' : undefined}
          viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
          role="img"
          aria-label="An agent's workspace: a message comes in from the user and is added to the context window; the model reads the context, calls tools, and each tool result is added to the context, until the model answers. Guardrails surround it all."
        >
          {/* Guardrails around the workspace */}
          <rect
            ref={wallRef}
            className="hd-wall"
            x={sx(WORKSPACE.x0)}
            y={sy(WORKSPACE.z0)}
            width={(WORKSPACE.x1 - WORKSPACE.x0) * K}
            height={(WORKSPACE.z1 - WORKSPACE.z0) * K}
            rx={14}
          />
          <text className="hd-part hd-guard" x={sx(WORKSPACE.x0) + 12} y={sy(WORKSPACE.z1) - 10}>
            GUARDRAILS
          </text>

          {/* The tracks messages run along, and which way */}
          {TRACKS.map((t, i) => (
            <polyline key={i} className="hd-track" points={points(t)} />
          ))}
          {ARROWS.map((a, i) => (
            <path
              key={i}
              className="hd-arrow"
              d="M5 0 L-3 -4 L-3 4 Z"
              transform={`translate(${sx(a.x)} ${sy(a.z)}) rotate(${(a.angle * 180) / Math.PI})`}
            />
          ))}

          <text className={`hd-user${at === 'user' ? ' on' : ''}`} x={sx(USER[0])} y={sy(USER[1])} textAnchor="middle" dominantBaseline="central">
            user
          </text>

          {route && <polyline className="hd-route" points={points(route.path)} style={{ stroke: `var(${route.color})` }} />}

          {/* The context window: one row per message */}
          <rect className="hd-tray" x={tray.x - 6} y={tray.y - 6} width={tray.w + 12} height={tray.h + 12} rx={6} />
          {cards.map((kind, i) => (
            <rect
              key={i}
              className="hd-card"
              x={tray.x}
              y={tray.y + tray.h - (i + 1) * CARD_ROW}
              width={tray.w}
              height={CARD_ROW - 1}
              rx={1}
              style={{ fill: `var(${CARD_COLOR[kind]})` }}
            />
          ))}
          <text className={`hd-part${at === 'context' ? ' on' : ''}`} x={tray.x + tray.w / 2} y={tray.y + tray.h + 22} textAnchor="middle">
            CONTEXT · {cards.length}
          </text>

          {/* The model */}
          <g ref={modelRef} className="hd-model">
            <rect
              className="hd-model-body"
              x={sx(MODEL.x - MODEL.w / 2)}
              y={sy(MODEL.z - MODEL.d / 2)}
              width={MODEL.w * K}
              height={MODEL.d * K}
              rx={8}
            />
            <text className="hd-model-label" x={sx(MODEL.x)} y={sy(MODEL.z)} textAnchor="middle" dominantBaseline="central">
              MODEL
            </text>
          </g>
          <text className="hd-turn" x={sx(MODEL.x)} y={sy(MODEL.z - MODEL.d / 2) - 10} textAnchor="middle">
            {turn ? `turn ${turn}` : ''}
          </text>

          {/* The tools */}
          {TOOLS.map((t, i) => (
            <g
              key={t.name}
              className={`hd-tool${at === `tool:${t.name}` ? ' on' : ''}`}
              ref={(el) => {
                toolRefs.current[i] = el
              }}
            >
              <rect
                x={sx(t.x - TOOL_SIZE.w / 2)}
                y={sy(t.z - TOOL_SIZE.d / 2)}
                width={TOOL_SIZE.w * K}
                height={TOOL_SIZE.d * K}
                rx={6}
              />
              <text x={sx(t.x)} y={sy(t.z)} textAnchor="middle" dominantBaseline="central">
                {t.name}
              </text>
              {calls[i] > 0 && (
                <g className="hd-call" transform={`translate(${sx(t.x - TOOL_SIZE.w / 2)} ${sy(t.z - TOOL_SIZE.d / 2)})`}>
                  <circle r={8} />
                  <text textAnchor="middle" dominantBaseline="central">
                    {calls[i]}
                  </text>
                </g>
              )}
            </g>
          ))}

          <circle ref={packetRef} className="hd-packet" r={6} style={{ opacity: 0 }} />
        </svg>
      </div>
      {!reduced && steps.length > 0 && (
        <ol className="harness-steps" aria-hidden="true">
          {steps.map((label, i) => (
            <Fragment key={i}>
              {i > 0 && <li className="sep">→</li>}
              <li className={i === step ? 'on' : i < step ? 'done' : undefined}>{label}</li>
            </Fragment>
          ))}
        </ol>
      )}
      {!reduced && (
        <div className={`harness-caption${hover ? ' about' : ''}`} aria-hidden="true">
          {hover ? `${PARTS[hover].label} · ${PARTS[hover].about}` : caption}
        </div>
      )}
    </div>
  )
}
