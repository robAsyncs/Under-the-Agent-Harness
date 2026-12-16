import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { ScrollCue } from '../components/ScrollCue'
import { Explainer } from '../components/system/Explainers'
import { LatencyStrip } from '../components/system/LatencyStrip'
import { SystemMap } from '../components/system/SystemMap'
import { usePanZoom, zoomAt } from '../components/system/usePanZoom'
import '../components/system/system.css'
import type { SystemCanvasApi } from '../components/three/SystemCanvas'
import { canUse3d } from '../components/three/support'
import { FULL, LAYERS, NODES, PATHS, type Box, type NodeId, type PathId, type SysStep } from '../data/system'
import { useDocumentTitle } from '../hooks/useDocumentTitle'

const SystemCanvas = lazy(() => import('../components/three/SystemCanvas'))

/** Where the camera looks for each part of the system. */
const BOXES: Record<string, Box> = {
  edge: { x: 0, y: 10, w: 560, h: 480 },
  front: { x: 370, y: 110, w: 480, h: 280 },
  frontDb: { x: 370, y: 110, w: 480, h: 540 },
  routing: { x: 560, y: 110, w: 420, h: 380 },
  gpu: { x: 930, y: 0, w: 320, h: 560 },
  gpuPool: { x: 930, y: 0, w: 320, h: 646 },
  services: { x: 370, y: 520, w: 880, h: 130 },
  returning: { x: 560, y: 110, w: 690, h: 380 },
  exit: { x: 0, y: 100, w: 720, h: 400 },
}

function boxFor(step: SysStep | undefined): Box {
  if (!step) return FULL
  // Leaving the replica: frame both the GPU server and the gateway.
  if (step.back && step.from === 'decode') return BOXES.returning
  // The last hop out through the load balancers to the client.
  if (step.back && step.via) return BOXES.exit
  if (step.at === 'convdb') return BOXES.frontDb
  if (step.at === 'kvpool') return BOXES.gpuPool
  const layer = NODES[step.at].layer
  return BOXES[layer === 'client' ? 'edge' : layer] ?? FULL
}

const ease = (t: number) => 1 - (1 - t) ** 3

/**
 * Moves the viewBox smoothly toward its target. The reader can take over with `move`; the camera
 * follows the tour again on `recenter`, or when the tour moves on to a different target.
 */
function useCamera(target: Box) {
  const [box, setBox] = useState(target)
  const current = useRef(target)
  const raf = useRef(0)
  // The target the reader broke away from; the view is free until the target changes.
  const [freedAt, setFreedAt] = useState<Box | null>(null)
  const [nonce, setNonce] = useState(0)
  const targetRef = useRef(target)

  useEffect(() => {
    targetRef.current = target
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const from = current.current
    const start = performance.now()
    const dur = reduce ? 0 : 900
    const tick = (now: number) => {
      const t = dur ? Math.min(1, (now - start) / dur) : 1
      const e = ease(t)
      const next = {
        x: from.x + (target.x - from.x) * e,
        y: from.y + (target.y - from.y) * e,
        w: from.w + (target.w - from.w) * e,
        h: from.h + (target.h - from.h) * e,
      }
      current.current = next
      setBox(next)
      if (t < 1) raf.current = requestAnimationFrame(tick)
    }
    raf.current = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf.current)
  }, [target, nonce])

  const move = useCallback((b: Box) => {
    cancelAnimationFrame(raf.current)
    current.current = b
    setBox(b)
    setFreedAt(targetRef.current)
  }, [])

  const recenter = useCallback(() => {
    setFreedAt(null)
    setNonce((n) => n + 1)
  }, [])

  return { box, free: freedAt === target, move, recenter }
}

const time = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(2)} s`)

export function System() {
  const [search, setSearch] = useSearchParams()
  const path: PathId = search.get('path') === 'api' ? 'api' : 'web'
  const { steps, prompt, title } = PATHS[path]
  const [index, setIndex] = useState(-1)
  const cardRefs = useRef<(HTMLElement | null)[]>([])
  const introRef = useRef<HTMLElement>(null)
  useDocumentTitle('Inside an LLM service')

  // The card crossing the middle of the screen is the current step.
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) if (e.isIntersecting) setIndex(Number((e.target as HTMLElement).dataset.index))
      },
      { rootMargin: '-48% 0px -48% 0px' },
    )
    cardRefs.current.forEach((el) => el && observer.observe(el))
    // Back at the intro, no step is current.
    if (introRef.current) observer.observe(introRef.current)
    return () => observer.disconnect()
  }, [path])

  const step = index >= 0 ? steps[index] : undefined
  // boxFor returns shared constants, so the camera only moves when the layer changes.
  const target = boxFor(step)
  const camera = useCamera(target)
  const svgRef = useRef<SVGSVGElement>(null)
  usePanZoom(svgRef, camera.box, camera.move)

  // The 3D map takes over from the flat one once it has drawn; without WebGL, or with less motion asked for, the flat one stays.
  const [use3d] = useState(canUse3d)
  const [glReady, setGlReady] = useState(false)
  const [glFree, setGlFree] = useState(false)
  const gl = useRef<SystemCanvasApi | null>(null)
  const free = glReady ? glFree : camera.free

  const zoom = (k: number) => {
    if (glReady) return gl.current?.zoom(k)
    const el = svgRef.current
    if (el) camera.move(zoomAt(camera.box, el.getBoundingClientRect(), k))
  }
  const recenter = () => (glReady ? gl.current?.recenter() : camera.recenter())

  /** Scrolls a step's card to the middle of the screen, which makes it the current step. */
  const jumpTo = (i: number) => cardRefs.current[i]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  const pick = (id: NodeId) => {
    const i = steps.findIndex((s) => s.at === id)
    if (i >= 0) jumpTo(i)
  }

  const elapsed = steps.slice(0, index + 1).reduce((s, x) => s + x.ms, 0)
  const ftIndex = steps.findIndex((s) => s.firstToken)
  const ttft = steps.slice(0, ftIndex + 1).reduce((s, x) => s + x.ms, 0)
  const total = steps.reduce((s, x) => s + x.ms, 0)

  const choose = (p: PathId) => {
    setIndex(-1)
    setSearch(p === 'web' ? {} : { path: p }, { replace: true })
    window.scrollTo({ top: 0 })
  }

  return (
    <main className="app sys-tour">
      <div className="sys-tour-grid">
        <div className="sys-tour-text">
          <header className="sys-tour-intro" data-index={-1} ref={introRef}>
            <h1>Inside an LLM service</h1>
            <p>
              What happens between pressing Enter and the first word of the reply? Scroll to follow one request
              through every layer of a model provider, from the edge of the internet to a single GPU and back.
            </p>
            <div className="sys-pick">
              <div className="speed" role="group" aria-label="Entry point">
                {(['web', 'api'] as PathId[]).map((p) => (
                  <button key={p} type="button" className={path === p ? 'on' : ''} onClick={() => choose(p)}>
                    {PATHS[p].title}
                  </button>
                ))}
              </div>
              <span className="sys-prompt">“{prompt}”</span>
            </div>
            <ScrollCue label="Start" target="sys-step-1" block="center" className="sys-start" />
          </header>

          {steps.map((s, i) => {
            const n = NODES[s.at]
            return (
              <section
                key={`${path}${i}`}
                ref={(el) => {
                  cardRefs.current[i] = el
                }}
                data-index={i}
                id={i === 0 ? 'sys-step-1' : undefined}
                className={`sys-card layer-${n.layer} ${i === index ? 'on' : ''}`}
              >
                <span className="sys-card-meta">
                  <span className={`sys-badge layer-${n.layer}`}>
                    {LAYERS[n.layer].label} · {n.label}
                  </span>
                  <span className="muted small">
                    {i + 1} / {steps.length}
                    {s.ms ? ` · +${time(s.ms)}` : ''}
                  </span>
                </span>
                <h2>{s.title}</h2>
                <Explainer step={s} path={path} />
                <p>{s.body}</p>
                {s.payload && <pre className="sys-payload">{s.payload}</pre>}
                {s.fails && (
                  <p className="sys-note sys-fails">
                    <strong>If it fails</strong> {s.fails}
                  </p>
                )}
                {s.diff && (
                  <p className="sys-note sys-diff">
                    <strong>{path === 'web' ? 'Web vs API' : 'API vs web'}</strong> {s.diff}
                  </p>
                )}
                {s.topic && (
                  <Link className="sys-topic" to={`/topics/${s.topic.id}`}>
                    {s.topic.label} →
                  </Link>
                )}
              </section>
            )
          })}

          {/* Pinned to the bottom of the column while the tour runs: how far along it is, and that scrolling moves on. */}
          <div className={`sys-progress${index >= 0 ? ' on' : ''}`} aria-hidden="true">
            <span>
              {Math.max(index, 0) + 1} / {steps.length}
            </span>
            <span className="sys-progress-hint">
              {index === steps.length - 1 ? 'scroll for the summary' : 'scroll for the next step'}
              <svg viewBox="0 0 24 24" width="14" height="14">
                <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </span>
            <i style={{ width: `calc((100% - 36px) * ${(Math.max(index, 0) + 1) / steps.length})` }} />
          </div>

          <footer className="sys-tour-outro">
            <h2>{time(ttft)} to the first word</h2>
            <p>
              That {title.toLowerCase()} touched {new Set(steps.map((s) => s.at)).size} systems and took{' '}
              {time(total)} in all. Almost all of that time was decoding, one token per pass over the weights; the
              whole trip through the edge, gateway, router and queue cost under a tenth of a second.
            </p>
            <p>
              Two details differ between providers: whether prefill and decode run on separate GPUs, and whether
              evicted KV cache moves to a shared pool. Both are common at large scale; smaller deployments often do
              neither, and simply recompute what falls out of GPU memory.
            </p>
            <div className="sys-tour-links">
              {path === 'web' ? (
                <button type="button" className="pill primary" onClick={() => choose('api')}>
                  Now follow an API call
                </button>
              ) : (
                <button type="button" className="pill primary" onClick={() => choose('web')}>
                  Now follow a web chat message
                </button>
              )}
              <Link className="pill" to="/topics/training-and-serving">
                Topic 13: Training and serving
              </Link>
            </div>
          </footer>
        </div>

        <div className="sys-tour-stage">
          <div className="sys-tour-map">
            {use3d && (
              <div className={`sys-gl${glReady ? ' on' : ''}`}>
                <Suspense fallback={null}>
                  <SystemCanvas
                    path={path}
                    steps={steps}
                    index={index}
                    box={target}
                    api={gl}
                    onFree={setGlFree}
                    onPick={pick}
                    onReady={() => setGlReady(true)}
                  />
                </Suspense>
              </div>
            )}
            <SystemMap
              path={path}
              steps={steps}
              index={index}
              box={camera.box}
              svgRef={svgRef}
              className={`sys-map-tour${glReady ? ' is-replaced' : ''}`}
            />
            <LatencyStrip steps={steps} index={index} onJump={jumpTo} />
            <dl className="sys-tour-clock">
              <div>
                <dt>Elapsed</dt>
                <dd>{time(elapsed)}</dd>
              </div>
              <div>
                <dt>First token</dt>
                <dd>{index >= ftIndex ? time(ttft) : '…'}</dd>
              </div>
            </dl>
            {step && <span className="sys-tour-where">{step.title}</span>}
            <div className="sys-zoom" role="group" aria-label="Map view">
              <span
                className="sys-zoom-mode"
                title={
                  glReady
                    ? 'Drag to turn · Shift-drag to pan · Ctrl + scroll or pinch to zoom'
                    : 'Drag to pan · Ctrl + scroll or pinch to zoom'
                }
              >
                {free ? 'Free view' : 'Following tour'}
              </span>
              <button type="button" onClick={() => zoom(1 / 1.4)} aria-label="Zoom in" title="Zoom in">
                +
              </button>
              <button type="button" onClick={() => zoom(1.4)} aria-label="Zoom out" title="Zoom out">
                −
              </button>
              <button
                type="button"
                onClick={recenter}
                disabled={!free}
                aria-label="Recenter on the tour"
                title="Recenter on the tour"
              >
                ⟲
              </button>
            </div>
          </div>
        </div>
      </div>
    </main>
  )
}
