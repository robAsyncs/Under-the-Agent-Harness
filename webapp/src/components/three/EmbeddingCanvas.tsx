import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import {
  CONTEXT_VEC,
  DIMS,
  forDisplay,
  jitter,
  NEAREST,
  RAW,
  VECTORS,
  type Cluster,
  type Step,
} from '../vectorWords'
import { Effects, LabelLayer, ProjectLabels } from './shared'
import { clamp01, damp, easeOut, usePalette, type CssVar, type LabelEls, type Palette } from './util'
import './embedding.css'

/**
 * The language-model stage's word map, drawn in 3D behind the SVG picture. Each word is a point in
 * twelve dimensions, and the map shows three at a time: it turns slowly through the others, so words
 * drift while their neighbourhoods hold together. The camera flies in as the sentence lands.
 */

// ── Layout ──────────────────────────────────────────────────────────────────

const COLOR_VAR: Record<Cluster, CssVar> = { animal: '--core', space: '--memory', verb: '--planning', thing: '--accent' }

const WORDS = RAW.map((w) => ({ ...w, phase: (jitter(w.word, 2) + 0.5) * Math.PI * 2 }))
const NEAR = new Set(NEAREST)
const NEAR_INDEX = NEAREST.map((n) => WORDS.findIndex((w) => w.word === n))

const CLUSTERS: { c: Cluster; label: string }[] = [
  { c: 'animal', label: 'animals' },
  { c: 'space', label: 'sky' },
  { c: 'verb', label: 'actions' },
  { c: 'thing', label: 'things you sit on' },
]

// Where the map sits in the 480 × 400 SVG frame (VectorScene's MAP rect), as fractions of the frame.
const MAP_CENTER = { u: 173 / 480, v: 210 / 400 }
const MAP_BOX = { left: 16 / 480, right: 330 / 480, top: 92 / 400, bottom: 328 / 400 }
/** How far, as a fraction of the frame, a label fades out as it leaves the map. */
const EDGE_FADE = 0.06

/** Every label drawn over the scene. Words and the sentence carry their vectors. */
const LABELS = [
  ...WORDS.map((w) => ({ id: w.word, text: w.word, className: `es-word ${w.c}`, vector: forDisplay(VECTORS[w.word]) })),
  ...CLUSTERS.map((c) => ({ id: `cluster:${c.c}`, text: c.label, className: `es-cluster ${c.c}` })),
  { id: 'sentence', text: 'your sentence', className: 'es-sentence', vector: forDisplay(CONTEXT_VEC) },
]

// ── The tour through the dimensions ─────────────────────────────────────────

/**
 * Turns pairs of dimensions into each other: each of the three visible axes in turn swaps some of
 * its place with a hidden dimension, back and forth, at its own pace. At time 0 every angle is 0, so
 * the tour starts from the opening view.
 */
const PLANES = [
  [0, 3],
  [1, 4],
  [2, 5],
  [0, 6],
  [1, 7],
  [2, 8],
  [0, 9],
  [1, 10],
  [2, 11],
].map(([i, j], k) => ({ i, j, speed: 0.11 + jitter(`plane${k}`, 7) * 0.12 + 0.06 }))
const AMPLITUDE = 0.62

/** How fast the tour moves at each step: it all but stops while the model looks at the neighbours. */
const TOUR_SPEED: Record<Step, number> = { read: 1, place: 0.55, look: 0.08, predict: 0.08 }

class Tour {
  time = 0
  words = WORDS.map((w) => new THREE.Vector3(...VECTORS[w.word].slice(0, 3)))
  context = new THREE.Vector3(...CONTEXT_VEC.slice(0, 3))
  clusters = CLUSTERS.map(() => new THREE.Vector3())
  private v = new Array<number>(DIMS).fill(0)

  /** Where `vector` lands in the current three-dimensional view. */
  private project(vector: number[], out: THREE.Vector3) {
    const v = this.v
    for (let k = 0; k < DIMS; k++) v[k] = vector[k]
    for (const p of PLANES) {
      const a = AMPLITUDE * Math.sin(this.time * p.speed)
      const c = Math.cos(a)
      const s = Math.sin(a)
      const vi = v[p.i]
      v[p.i] = c * vi - s * v[p.j]
      v[p.j] = s * vi + c * v[p.j]
    }
    out.set(v[0], v[1], v[2])
  }

  advance(dt: number) {
    this.time += dt
    WORDS.forEach((w, i) => this.project(VECTORS[w.word], this.words[i]))
    this.project(CONTEXT_VEC, this.context)
    // Each cluster's name floats over the middle of its words.
    CLUSTERS.forEach((c, i) => {
      const out = this.clusters[i].set(0, 0, 0)
      const members = WORDS.flatMap((w, k) => (w.c === c.c ? [this.words[k]] : []))
      members.forEach((m) => out.add(m))
      out.divideScalar(members.length)
      out.y += 0.55
    })
  }
}

/** Camera position and look-at point for each step, following wherever the sentence is in this view. */
function shot(step: Step, ctx: THREE.Vector3, pos: THREE.Vector3, look: THREE.Vector3) {
  if (step === 'read') {
    pos.set(0.5, 0.8, 17.5)
    look.set(0, 0, -0.5)
  } else if (step === 'place') {
    pos.copy(ctx).add(PLACE_OFFSET)
    look.copy(ctx).multiplyScalar(0.55)
  } else {
    pos.copy(ctx).add(step === 'look' ? LOOK_OFFSET : PREDICT_OFFSET)
    look.copy(ctx)
  }
}
const PLACE_OFFSET = new THREE.Vector3(1.2, 1.2, 12.5)
const LOOK_OFFSET = new THREE.Vector3(1, 0.6, 8.6)
const PREDICT_OFFSET = new THREE.Vector3(-1.2, 0.4, 9.4)

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Seconds since `step` last changed, read inside useFrame. */
function useStepTimer(step: Step) {
  const start = useRef(0)
  useEffect(() => {
    start.current = performance.now()
  }, [step])
  return () => (performance.now() - start.current) / 1000
}

// ── Scene pieces ────────────────────────────────────────────────────────────

/** Faint points for the rest of the vocabulary, so the sixteen labelled words sit inside a much bigger space. */
function Dust({ color }: { color: string }) {
  const ref = useRef<THREE.Points>(null)
  const positions = useMemo(() => {
    const n = 900
    const a = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      a[i * 3] = (jitter(`x${i}`, 3) * 2) * 9
      a[i * 3 + 1] = (jitter(`y${i}`, 4) * 2) * 6
      a[i * 3 + 2] = (jitter(`z${i}`, 5) * 2) * 9 - 2
    }
    return a
  }, [])
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.012
  })
  return (
    <points ref={ref}>
      <bufferGeometry>
        <bufferAttribute attach="attributes-position" args={[positions, 3]} />
      </bufferGeometry>
      <pointsMaterial color={color} size={0.05} sizeAttenuation transparent opacity={0.55} depthWrite={false} />
    </points>
  )
}

type TourProps = { tour: Tour; step: Step; palette: Palette }

/** Moves the tour on, at the pace of the current step. Mounted first, so the rest of the frame reads fresh positions. */
function TourDriver({ tour, step }: { tour: Tour; step: Step }) {
  useFrame((_, dt) => tour.advance(Math.min(dt, 0.05) * TOUR_SPEED[step]))
  return null
}

const bob = (phase: number) => Math.sin((performance.now() / 1000) * 0.6 + phase) * 0.05

function Words({ tour, step, palette, labels }: TourProps & { labels: LabelEls }) {
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const focused = step === 'look' || step === 'predict'

  useFrame((_, dt) => {
    WORDS.forEach((w, i) => {
      const mesh = meshes.current[i]
      if (!mesh) return
      const near = NEAR.has(w.word)
      mesh.position.copy(tour.words[i])
      mesh.position.y += bob(w.phase)
      const mat = mesh.material as THREE.MeshStandardMaterial
      mat.opacity = damp(mat.opacity, focused && !near ? 0.2 : 1, 4, dt)
      const glow = focused && near ? (step === 'predict' ? 2.4 : 1.6) : 0.35
      mat.emissiveIntensity = damp(mat.emissiveIntensity, glow, 4, dt)
      mesh.scale.setScalar(damp(mesh.scale.x, focused && near ? 1.35 : 1, 5, dt))
      const label = labels.current.get(w.word)
      if (label) {
        label.style.opacity = String(mat.opacity)
        label.classList.toggle('near', focused && near)
      }
    })
    CLUSTERS.forEach((c) => {
      const el = labels.current.get(`cluster:${c.c}`)
      if (el) el.style.opacity = focused && c.c !== 'thing' ? '0.25' : '0.85'
    })
  })

  return (
    <>
      {WORDS.map((w, i) => (
        <mesh
          key={w.word}
          ref={(m) => {
            meshes.current[i] = m
          }}
        >
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial
            color={palette[COLOR_VAR[w.c]]}
            emissive={palette[COLOR_VAR[w.c]]}
            emissiveIntensity={0.35}
            roughness={0.35}
            transparent
            toneMapped={false}
          />
        </mesh>
      ))}
    </>
  )
}

const DROP_DOTS = 48
/** The sentence falls in from above and to the right, where the SVG draws the model. */
const DROP_FROM = new THREE.Vector3(3.2, 4.6, -2.5)
const DROP_BEND = new THREE.Vector3(2.8, 0.9, 0)

/** The sentence: it falls onto the map along a dotted arc, then sits there while the model looks around it. */
function Sentence({ tour, step, palette, labels }: TourProps & { labels: LabelEls }) {
  const elapsed = useStepTimer(step)
  const point = useRef<THREE.Mesh>(null)
  const dots = useRef<THREE.InstancedMesh>(null)
  const dotsMat = useRef<THREE.MeshBasicMaterial>(null)
  const [curve] = useState(() => new THREE.QuadraticBezierCurve3())
  const [m] = useState(() => new THREE.Matrix4())
  const [p] = useState(() => new THREE.Vector3())

  useFrame(({ clock }, dt) => {
    const t = elapsed()
    const fall = step === 'read' ? 0 : step === 'place' ? easeOut(clamp01((t - 0.15) / 1.1)) : 1
    const shown = step !== 'read'
    curve.v0.copy(tour.context).add(DROP_FROM)
    curve.v1.copy(tour.context).add(DROP_BEND)
    curve.v2.copy(tour.context)
    const pt = point.current
    if (pt) {
      curve.getPoint(fall, pt.position)
      const pulse = step === 'predict' ? 1 + Math.sin(clock.elapsedTime * 4) * 0.12 : 1
      pt.scale.setScalar(damp(pt.scale.x, shown ? pulse : 0, 8, dt))
      pt.rotation.y += dt * 1.2
      pt.rotation.x += dt * 0.4
    }
    const d = dots.current
    if (d) {
      d.count = Math.floor(fall * DROP_DOTS)
      for (let k = 0; k < d.count; k++) d.setMatrixAt(k, m.makeTranslation(curve.getPoint(k / DROP_DOTS, p)))
      d.instanceMatrix.needsUpdate = true
    }
    if (dotsMat.current) dotsMat.current.opacity = damp(dotsMat.current.opacity, step === 'place' ? 0.9 : shown ? 0.3 : 0, 4, dt)
    const label = labels.current.get('sentence')
    if (label) label.style.opacity = fall === 1 ? '1' : '0'
  })

  return (
    <>
      <instancedMesh ref={dots} args={[undefined, undefined, DROP_DOTS]} count={0}>
        <sphereGeometry args={[0.022, 10, 10]} />
        <meshBasicMaterial ref={dotsMat} color={palette['--accent']} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <mesh ref={point} scale={0}>
        <octahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial color={palette['--accent']} emissive={palette['--accent']} emissiveIntensity={3} toneMapped={false} />
      </mesh>
    </>
  )
}

const UP = new THREE.Vector3(0, 1, 0)

/** The neighbourhood around the sentence, and a line to each of its nearest words. */
function Neighbourhood({ tour, step, palette }: TourProps) {
  const elapsed = useStepTimer(step)
  const shell = useRef<THREE.Mesh>(null)
  const shellMat = useRef<THREE.MeshBasicMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const links = useRef<(THREE.Mesh | null)[]>([])
  const linkMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const [dir] = useState(() => new THREE.Vector3())
  const camera = useThree((s) => s.camera)

  useFrame((_, dt) => {
    const t = elapsed()
    const on = step === 'look' || step === 'predict'
    const grow = step === 'look' ? easeOut(clamp01(t / 0.8)) : on ? 1 : 0
    const ctx = tour.context
    const reach = Math.max(...NEAR_INDEX.map((i) => tour.words[i].distanceTo(ctx))) + 0.12
    const r = Math.max(0.001, grow * reach)
    shell.current?.position.copy(ctx)
    shell.current?.scale.setScalar(r)
    if (shellMat.current) shellMat.current.opacity = damp(shellMat.current.opacity, on ? 0.07 : 0, 5, dt)
    if (ring.current) {
      ring.current.position.copy(ctx)
      ring.current.quaternion.copy(camera.quaternion)
      ring.current.scale.setScalar(r)
    }
    if (ringMat.current) ringMat.current.opacity = damp(ringMat.current.opacity, on ? 0.55 : 0, 5, dt)
    // Each link grows out from the sentence to its word.
    const draw = step === 'look' ? easeOut(clamp01((t - 0.4) / 0.7)) : on ? 1 : 0
    NEAR_INDEX.forEach((wi, k) => {
      const link = links.current[k]
      if (!link) return
      dir.copy(tour.words[wi]).sub(ctx)
      const len = dir.length() * draw
      dir.normalize()
      link.quaternion.setFromUnitVectors(UP, dir)
      link.position.copy(ctx).addScaledVector(dir, len / 2)
      link.scale.set(1, Math.max(0.001, len), 1)
    })
    linkMats.current.forEach((mat) => {
      if (mat) mat.opacity = damp(mat.opacity, on ? 0.85 : 0, 5, dt)
    })
  })

  return (
    <group>
      <mesh ref={shell}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshBasicMaterial ref={shellMat} color={palette['--accent']} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ring}>
        <ringGeometry args={[0.985, 1, 96]} />
        <meshBasicMaterial ref={ringMat} color={palette['--accent']} transparent opacity={0} depthWrite={false} />
      </mesh>
      {NEAREST.map((w, k) => (
        <mesh
          key={w}
          ref={(mesh) => {
            links.current[k] = mesh
          }}
        >
          <cylinderGeometry args={[0.012, 0.012, 1, 8]} />
          <meshBasicMaterial
            ref={(mat) => {
              linkMats.current[k] = mat
            }}
            color={palette['--accent']}
            transparent
            opacity={0}
            toneMapped={false}
          />
        </mesh>
      ))}
    </group>
  )
}

/** Eases the camera between the shots for each step, with a slow drift and a little pointer parallax. */
function CameraRig({ tour, step, focus }: { tour: Tour; step: Step; focus: THREE.Vector3 }) {
  const camera = useThree((s) => s.camera as THREE.PerspectiveCamera)
  const size = useThree((s) => s.size)
  const look = useRef(new THREE.Vector3(0, 0, -0.5))
  const target = useRef({ pos: new THREE.Vector3(), look: new THREE.Vector3() })
  const pointer = useRef({ x: 0, y: 0 })
  const smoothed = useRef({ x: 0, y: 0 })

  // Shift the lens so the middle of the map, not the middle of the frame, is what the camera centres on.
  useEffect(() => {
    const { width: w, height: h } = size
    camera.setViewOffset(w, h, (0.5 - MAP_CENTER.u) * w, (0.5 - MAP_CENTER.v) * h, w, h)
  }, [camera, size])

  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      pointer.current.x = (e.clientX / window.innerWidth) * 2 - 1
      pointer.current.y = (e.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener('pointermove', onMove, { passive: true })
    return () => window.removeEventListener('pointermove', onMove)
  }, [])

  useFrame(({ clock }, dt) => {
    const { pos, look: aim } = target.current
    shot(step, tour.context, pos, aim)
    const t = clock.elapsedTime
    smoothed.current.x = damp(smoothed.current.x, pointer.current.x, 2, dt)
    smoothed.current.y = damp(smoothed.current.y, pointer.current.y, 2, dt)
    const tx = pos.x + Math.sin(t * 0.13) * 0.5 + smoothed.current.x * 0.45
    const ty = pos.y + Math.sin(t * 0.09) * 0.25 - smoothed.current.y * 0.3
    const k = 1.4
    camera.position.set(
      damp(camera.position.x, tx, k, dt),
      damp(camera.position.y, ty, k, dt),
      damp(camera.position.z, pos.z, k, dt),
    )
    look.current.set(damp(look.current.x, aim.x, k, dt), damp(look.current.y, aim.y, k, dt), damp(look.current.z, aim.z, k, dt))
    camera.lookAt(look.current)
    focus.copy(look.current)
  })

  return null
}

/** Labels fade as they leave the map, so they never sit over the sentence or the next-word list. */
function edgeFade(u: number, v: number) {
  return clamp01(Math.min(u - MAP_BOX.left, MAP_BOX.right - u, v - MAP_BOX.top, MAP_BOX.bottom - v) / EDGE_FADE)
}

// ── Canvas ──────────────────────────────────────────────────────────────────

export default function EmbeddingCanvas({
  step,
  active,
  onReady,
}: {
  step: Step
  /** Render only while the stage can be seen. */
  active: boolean
  onReady: () => void
}) {
  const palette = usePalette()
  const [focus] = useState(() => new THREE.Vector3(0, 0, -0.5))
  const [tour] = useState(() => new Tour())
  const labels = useRef(new Map<string, HTMLSpanElement>())

  /** Where each label sits: words bob with their dots, and everything follows the tour. */
  const anchor = (id: string, out: THREE.Vector3) => {
    if (id === 'sentence') return void out.copy(tour.context)
    if (id.startsWith('cluster:')) return void out.copy(tour.clusters[CLUSTERS.findIndex((c) => `cluster:${c.c}` === id)])
    const i = WORDS.findIndex((w) => w.word === id)
    out.copy(tour.words[i])
    out.y += bob(WORDS[i].phase)
  }

  return (
    <div className="three-root" aria-hidden="true">
      <Canvas
        flat
        dpr={[1, 1.75]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 32, position: [0.5, 0.8, 17.5], near: 0.1, far: 60 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={() => onReady()}
      >
        <color attach="background" args={[palette['--bg']]} />
        <fog attach="fog" args={[palette['--bg'], 14, 30]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[4, 6, 8]} intensity={1.4} color="#fff4e6" />
        <directionalLight position={[-6, -2, -4]} intensity={0.4} color="#dfe8f5" />

        <TourDriver tour={tour} step={step} />
        <Dust color={palette['--muted']} />
        <Words tour={tour} step={step} palette={palette} labels={labels} />
        <Neighbourhood tour={tour} step={step} palette={palette} />
        <Sentence tour={tour} step={step} palette={palette} labels={labels} />

        <CameraRig tour={tour} step={step} focus={focus} />
        <ProjectLabels labels={labels} anchor={anchor} fade={edgeFade} />
        <Effects focus={focus} />
      </Canvas>
      <LabelLayer labels={labels} items={LABELS} />
      <p className="es-dims">
        3 of {DIMS} dimensions at a time · real models use thousands
      </p>
    </div>
  )
}
