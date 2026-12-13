import { Canvas, useFrame, useThree } from '@react-three/fiber'
import {
  BlendFunction,
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
} from 'postprocessing'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import { CONTEXT_RAW, RAW, type Cluster, type Step } from '../vectorWords'
import './embedding.css'

/**
 * The language-model stage's word map, drawn in 3D behind the SVG picture.
 * The flat map's words keep their layout, and each cluster gets its own depth, so the camera can fly
 * through the space: wide while the sentence is read, then in towards the point where it lands.
 */

// ── Layout ──────────────────────────────────────────────────────────────────

const SCALE = 1 / 45
const DEPTH: Record<Cluster, number> = { animal: -1.2, space: -3.2, verb: 0.6, thing: 1.4 }
const COLOR_VAR: Record<Cluster, string> = { animal: '--core', space: '--memory', verb: '--planning', thing: '--accent' }

/** A stable pseudo-random number in [-0.5, 0.5) for a word, so the layout is the same on every visit. */
function jitter(seed: string, salt: number) {
  let h = 2166136261 ^ salt
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619)
  return ((h >>> 0) % 1000) / 1000 - 0.5
}

const toWorld = (x: number, y: number, z: number) => new THREE.Vector3((x - 161) * SCALE, -(y - 192) * SCALE, z)

const WORDS = RAW.map((w) => ({
  ...w,
  pos: toWorld(w.x, w.y, DEPTH[w.c] + jitter(w.word, 1) * 1.1),
  phase: (jitter(w.word, 2) + 0.5) * Math.PI * 2,
}))

const CLUSTERS: { c: Cluster; label: string; pos: THREE.Vector3 }[] = [
  { c: 'animal', label: 'animals', pos: toWorld(78, 70, DEPTH.animal) },
  { c: 'space', label: 'sky', pos: toWorld(234, 60, DEPTH.space) },
  { c: 'verb', label: 'actions', pos: toWorld(76, 236, DEPTH.verb) },
  { c: 'thing', label: 'things you sit on', pos: toWorld(214, 316, DEPTH.thing) },
]

const CONTEXT = toWorld(CONTEXT_RAW.x, CONTEXT_RAW.y, 1.3)
const NEAREST = [...WORDS].sort((a, b) => a.pos.distanceTo(CONTEXT) - b.pos.distanceTo(CONTEXT)).slice(0, 3)
const NEAR = new Set(NEAREST.map((w) => w.word))
const REACH = Math.max(...NEAREST.map((w) => w.pos.distanceTo(CONTEXT))) + 0.12

// The sentence falls in from above and to the right, where the SVG draws the model.
const DROP = new THREE.QuadraticBezierCurve3(
  CONTEXT.clone().add(new THREE.Vector3(3.2, 4.6, -2.5)),
  CONTEXT.clone().add(new THREE.Vector3(2.8, 0.9, 0)),
  CONTEXT.clone(),
)

/** Camera position and look-at point for each step. */
const SHOTS: Record<Step, { pos: THREE.Vector3; look: THREE.Vector3 }> = {
  read: { pos: new THREE.Vector3(0.5, 0.8, 17.5), look: new THREE.Vector3(0, 0, -0.5) },
  place: {
    pos: CONTEXT.clone().add(new THREE.Vector3(1.2, 1.2, 12.5)),
    look: CONTEXT.clone().lerp(new THREE.Vector3(), 0.45),
  },
  look: { pos: CONTEXT.clone().add(new THREE.Vector3(1, 0.6, 8.6)), look: CONTEXT.clone() },
  predict: { pos: CONTEXT.clone().add(new THREE.Vector3(-1.2, 0.4, 9.4)), look: CONTEXT.clone() },
}

// Where the map sits in the 480 × 400 SVG frame (VectorScene's MAP rect), as fractions of the frame.
const MAP_CENTER = { u: 173 / 480, v: 210 / 400 }
const MAP_BOX = { left: 16 / 480, right: 330 / 480, top: 92 / 400, bottom: 328 / 400 }
/** How far, as a fraction of the frame, a label fades out as it leaves the map. */
const EDGE_FADE = 0.06

/** Every label drawn over the scene: an id, the text, its class, and where it is anchored. */
const LABELS: { id: string; text: string; className: string; pos: THREE.Vector3 }[] = [
  ...WORDS.map((w) => ({ id: w.word, text: w.word, className: `es-word ${w.c}`, pos: w.pos })),
  ...CLUSTERS.map((c) => ({ id: `cluster:${c.c}`, text: c.label, className: `es-cluster ${c.c}`, pos: c.pos })),
  { id: 'sentence', text: 'your sentence', className: 'es-sentence', pos: CONTEXT },
]

/** The label elements by id. The scene moves and fades them each frame; React only creates them. */
type LabelEls = RefObject<Map<string, HTMLSpanElement>>

// ── Helpers ─────────────────────────────────────────────────────────────────

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const easeOut = (t: number) => 1 - (1 - t) ** 3
const damp = THREE.MathUtils.damp

type Palette = { bg: string; text: string; muted: string; accent: string } & Record<Cluster, string>

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement)
  const v = (name: string) => css.getPropertyValue(name).trim()
  return {
    bg: v('--bg'),
    text: v('--text'),
    muted: v('--muted'),
    accent: v('--accent'),
    animal: v(COLOR_VAR.animal),
    space: v(COLOR_VAR.space),
    verb: v(COLOR_VAR.verb),
    thing: v(COLOR_VAR.thing),
  }
}

/** The page palette, re-read when the system switches between light and dark. */
function usePalette() {
  const [palette, setPalette] = useState(readPalette)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setPalette(readPalette())
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return palette
}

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

function Words({ step, palette, labels }: { step: Step; palette: Palette; labels: LabelEls }) {
  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const focused = step === 'look' || step === 'predict'

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime
    WORDS.forEach((w, i) => {
      const mesh = meshes.current[i]
      if (!mesh) return
      const near = NEAR.has(w.word)
      mesh.position.set(w.pos.x, w.pos.y + Math.sin(t * 0.6 + w.phase) * 0.05, w.pos.z)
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
          position={w.pos}
          ref={(m) => {
            meshes.current[i] = m
          }}
        >
          <sphereGeometry args={[0.075, 24, 24]} />
          <meshStandardMaterial
            color={palette[w.c]}
            emissive={palette[w.c]}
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

/** Moves each label to where its anchor lands on screen. Runs after the camera has moved for this frame. */
const scratch = new THREE.Vector3()

function LabelProjector({ labels }: { labels: LabelEls }) {
  const bob = useMemo(() => new Map(WORDS.map((w) => [w.word, w.phase])), [])
  useFrame(({ camera, size, clock }) => {
    for (const l of LABELS) {
      const el = labels.current.get(l.id)
      if (!el) continue
      const v = scratch.copy(l.pos)
      const phase = bob.get(l.id)
      if (phase !== undefined) v.y += Math.sin(clock.elapsedTime * 0.6 + phase) * 0.05
      v.project(camera)
      const behind = v.z > 1
      const u = (v.x + 1) / 2
      const w = (1 - v.y) / 2
      el.style.visibility = behind ? 'hidden' : 'visible'
      el.style.transform = `translate3d(${u * size.width}px, ${w * size.height}px, 0)`
      // Labels fade as they leave the map, so they never sit over the sentence or the next-word list.
      const inside = Math.min(u - MAP_BOX.left, MAP_BOX.right - u, w - MAP_BOX.top, MAP_BOX.bottom - w)
      ;(el.firstElementChild as HTMLElement).style.opacity = String(clamp01(inside / EDGE_FADE))
    }
  })
  return null
}

/** A tube along `curve` that can be drawn progressively with setDrawRange. */
function useTube(curve: THREE.Curve<THREE.Vector3>, radius: number) {
  return useMemo(() => new THREE.TubeGeometry(curve, 64, radius, 8, false), [curve, radius])
}
const TUBE_STEP = 8 * 6 // indices per tubular segment

/** The sentence: it falls onto the map along a glowing arc, then sits there while the model looks around it. */
function Sentence({ step, palette, labels }: { step: Step; palette: Palette; labels: LabelEls }) {
  const elapsed = useStepTimer(step)
  const point = useRef<THREE.Mesh>(null)
  const arcMat = useRef<THREE.MeshBasicMaterial>(null)
  const arc = useTube(DROP, 0.018)

  useFrame(({ clock }, dt) => {
    const t = elapsed()
    const fall = step === 'read' ? 0 : step === 'place' ? easeOut(clamp01((t - 0.15) / 1.1)) : 1
    const shown = step !== 'read'
    const p = point.current
    if (p) {
      DROP.getPoint(fall, p.position)
      const pulse = step === 'predict' ? 1 + Math.sin(clock.elapsedTime * 4) * 0.12 : 1
      p.scale.setScalar(damp(p.scale.x, shown ? pulse : 0, 8, dt))
      p.rotation.y += dt * 1.2
      p.rotation.x += dt * 0.4
    }
    arc.setDrawRange(0, Math.floor(fall * 64) * TUBE_STEP)
    if (arcMat.current) arcMat.current.opacity = damp(arcMat.current.opacity, step === 'place' ? 0.9 : shown ? 0.3 : 0, 4, dt)
    const label = labels.current.get('sentence')
    if (label) label.style.opacity = fall === 1 ? '1' : '0'
  })

  return (
    <>
      <mesh geometry={arc}>
        <meshBasicMaterial ref={arcMat} color={palette.accent} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={point} scale={0}>
        <octahedronGeometry args={[0.15, 0]} />
        <meshStandardMaterial color={palette.accent} emissive={palette.accent} emissiveIntensity={3} toneMapped={false} />
      </mesh>
    </>
  )
}

/** The neighbourhood around the sentence, and a line to each of its nearest words. */
function Neighbourhood({ step, palette }: { step: Step; palette: Palette }) {
  const elapsed = useStepTimer(step)
  const shell = useRef<THREE.Mesh>(null)
  const shellMat = useRef<THREE.MeshBasicMaterial>(null)
  const ring = useRef<THREE.Mesh>(null)
  const ringMat = useRef<THREE.MeshBasicMaterial>(null)
  const links = useMemo(
    () => NEAREST.map((w) => new THREE.TubeGeometry(new THREE.LineCurve3(CONTEXT, w.pos), 64, 0.012, 8, false)),
    [],
  )
  const linkMats = useRef<(THREE.MeshBasicMaterial | null)[]>([])
  const camera = useThree((s) => s.camera)

  useFrame((_, dt) => {
    const t = elapsed()
    const on = step === 'look' || step === 'predict'
    const grow = step === 'look' ? easeOut(clamp01(t / 0.8)) : on ? 1 : 0
    if (shell.current) shell.current.scale.setScalar(Math.max(0.001, grow * REACH))
    if (shellMat.current) shellMat.current.opacity = damp(shellMat.current.opacity, on ? 0.07 : 0, 5, dt)
    if (ring.current) {
      ring.current.quaternion.copy(camera.quaternion)
      ring.current.scale.setScalar(Math.max(0.001, grow * REACH))
    }
    if (ringMat.current) ringMat.current.opacity = damp(ringMat.current.opacity, on ? 0.55 : 0, 5, dt)
    const draw = step === 'look' ? easeOut(clamp01((t - 0.4) / 0.7)) : on ? 1 : 0
    links.forEach((g) => g.setDrawRange(0, Math.floor(draw * 64) * TUBE_STEP))
    linkMats.current.forEach((m) => {
      if (m) m.opacity = damp(m.opacity, on ? 0.85 : 0, 5, dt)
    })
  })

  return (
    <group>
      <mesh ref={shell} position={CONTEXT}>
        <sphereGeometry args={[1, 48, 48]} />
        <meshBasicMaterial ref={shellMat} color={palette.accent} transparent opacity={0} depthWrite={false} />
      </mesh>
      <mesh ref={ring} position={CONTEXT}>
        <ringGeometry args={[0.985, 1, 96]} />
        <meshBasicMaterial ref={ringMat} color={palette.accent} transparent opacity={0} depthWrite={false} />
      </mesh>
      {links.map((g, i) => (
        <mesh key={i} geometry={g}>
          <meshBasicMaterial
            ref={(m) => {
              linkMats.current[i] = m
            }}
            color={palette.accent}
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
function CameraRig({ step, focus }: { step: Step; focus: THREE.Vector3 }) {
  const camera = useThree((s) => s.camera as THREE.PerspectiveCamera)
  const size = useThree((s) => s.size)
  const look = useRef(SHOTS.read.look.clone())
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
    const shot = SHOTS[step]
    const t = clock.elapsedTime
    smoothed.current.x = damp(smoothed.current.x, pointer.current.x, 2, dt)
    smoothed.current.y = damp(smoothed.current.y, pointer.current.y, 2, dt)
    const tx = shot.pos.x + Math.sin(t * 0.13) * 0.5 + smoothed.current.x * 0.45
    const ty = shot.pos.y + Math.sin(t * 0.09) * 0.25 - smoothed.current.y * 0.3
    const k = 1.4
    camera.position.set(
      damp(camera.position.x, tx, k, dt),
      damp(camera.position.y, ty, k, dt),
      damp(camera.position.z, shot.pos.z, k, dt),
    )
    look.current.set(
      damp(look.current.x, shot.look.x, k, dt),
      damp(look.current.y, shot.look.y, k, dt),
      damp(look.current.z, shot.look.z, k, dt),
    )
    camera.lookAt(look.current)
    focus.copy(look.current)
  })

  return null
}

/**
 * Depth of field that follows the camera's focus point, a soft bloom on the glowing marks only
 * (their colours go past 1, the page colour never does), and a little film grain.
 * Rendering here, at priority 1, takes over from the default render.
 */
function Effects({ focus }: { focus: THREE.Vector3 }) {
  const { gl, scene, camera, size } = useThree()

  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 })
    const dof = new DepthOfFieldEffect(camera, { worldFocusRange: 2.6, bokehScale: 3.2 })
    dof.target = focus
    const bloom = new BloomEffect({ luminanceThreshold: 1, luminanceSmoothing: 0.2, intensity: 0.9, mipmapBlur: true })
    const grain = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY })
    grain.blendMode.opacity.value = 0.12
    c.addPass(new RenderPass(scene, camera))
    c.addPass(new EffectPass(camera, dof, bloom, grain))
    return c
  }, [gl, scene, camera, focus])

  useEffect(() => () => composer.dispose(), [composer])
  useEffect(() => composer.setSize(size.width, size.height), [composer, size])

  useFrame((_, dt) => composer.render(dt), 1)
  return null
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
  const focus = useMemo(() => SHOTS.read.look.clone(), [])
  const labels = useRef(new Map<string, HTMLSpanElement>())

  return (
    <div className="es-root" aria-hidden="true">
      <Canvas
        flat
        dpr={[1, 1.75]}
        frameloop={active ? 'always' : 'never'}
        camera={{ fov: 32, position: SHOTS.read.pos.toArray(), near: 0.1, far: 60 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={() => onReady()}
      >
        <color attach="background" args={[palette.bg]} />
        <fog attach="fog" args={[palette.bg, 14, 30]} />
        <ambientLight intensity={0.9} />
        <directionalLight position={[4, 6, 8]} intensity={1.4} color="#fff4e6" />
        <directionalLight position={[-6, -2, -4]} intensity={0.4} color="#dfe8f5" />

        <Dust color={palette.muted} />
        <Words step={step} palette={palette} labels={labels} />
        <Neighbourhood step={step} palette={palette} />
        <Sentence step={step} palette={palette} labels={labels} />

        <CameraRig step={step} focus={focus} />
        <LabelProjector labels={labels} />
        <Effects focus={focus} />
      </Canvas>
      <div className="es-labels">
        {LABELS.map((l) => (
          <span
            key={l.id}
            className={`es-label ${l.className}`}
            ref={(el) => {
              if (el) labels.current.set(l.id, el)
              else labels.current.delete(l.id)
            }}
          >
            <span>{l.text}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
