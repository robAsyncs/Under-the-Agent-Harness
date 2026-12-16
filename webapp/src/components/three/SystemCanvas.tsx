import { Canvas, useFrame, useThree, type ThreeEvent } from '@react-three/fiber'
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type RefObject } from 'react'
import * as THREE from 'three'
import {
  FULL,
  LAYERS,
  NODES,
  REGION,
  REPLICA,
  TILE,
  type Box,
  type IconKind,
  type Layer,
  type NodeId,
  type PathId,
  type SysStep,
} from '../../data/system'
import { hopPts, isReturn, LANE_Y, LINKS, linkPts, RETURN_CHANNEL, SPARE_LINKS, type Pt } from '../system/geometry'
import { Effects, ProjectLabels } from './shared'
import { damp, isDark, usePalette, type CssVar, type Palette } from './util'
import './system3d.css'

/**
 * The /system map in 3D: the same nodes and wiring as the flat map, standing on a floor. The region is
 * a raised slab, the replica serving the request is a chassis whose lid lifts while the request is
 * inside it, and the request is a glowing packet that runs each hop. The camera follows the tour;
 * drag to turn it, shift-drag to pan, pinch or Ctrl + scroll to zoom. Hover a node to read about
 * it, click it to jump to its step.
 */

// ── Layout ──────────────────────────────────────────────────────────────────

/** Map units to world units; the map's centre sits at the origin. */
const K = 0.01
const OX = FULL.x + FULL.w / 2
const OZ = FULL.y + FULL.h / 2
const wx = (x: number) => (x - OX) * K
const wz = (y: number) => (y - OZ) * K

const REGION_H = 0.08
const PLATE_H = 0.05
const WALL_H = 0.42
const PAD = TILE * 2 * K
const PAD_H = 0.05

type Rect = { x: number; y: number; w: number; h: number }
const inRect = (x: number, y: number, r: Rect) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h

/** Height of the floor at a map point: the replica's plate, the region slab, or the ground. */
function ground(x: number, y: number) {
  if (inRect(x, y, REPLICA)) return REGION_H + PLATE_H
  if (inRect(x, y, REGION)) return REGION_H
  return 0
}

/** The nodes inside the opened replica, hidden under its lid until the request gets there. */
const INSIDE = new Set<NodeId>(['tokenizer', 'kvcache', 'prefill', 'decode'])

const LAYER_COLOR: Record<Layer, CssVar> = {
  client: '--text',
  edge: '--core',
  front: '--planning',
  routing: '--advanced',
  gpu: '--memory',
  services: '--muted',
}

/** A route as a 3D path along the floor; `lift` raises single points, for the return channel's bridge. */
function route(pts: Pt[], lift: (i: number) => number = () => 0, hover = 0.03) {
  const v = pts.map(([x, y], i) => new THREE.Vector3(wx(x), ground(x, y) + hover + lift(i), wz(y)))
  const path = new THREE.CurvePath<THREE.Vector3>()
  v.slice(1).forEach((p, i) => {
    if (p.distanceTo(v[i]) > 1e-4) path.add(new THREE.LineCurve3(v[i], p))
  })
  return path
}

const BRIDGE = 0.4
const bridgeLift = (i: number) => (i === 1 || i === 2 ? BRIDGE : 0)

/** The path a step's packet runs, in the world. */
function hopRoute(step: SysStep) {
  const pts = hopPts(step, TILE)
  if (!pts) return null
  return isReturn(step) ? route(pts, bridgeLift, 0.12) : route(pts, undefined, 0.12)
}

const tube = (path: THREE.CurvePath<THREE.Vector3>, r: number) =>
  new THREE.TubeGeometry(path, Math.max(8, Math.round(path.getLength() * 40)), r, 6, false)

// ── Camera ──────────────────────────────────────────────────────────────────

const FOV = 26
const POL = 0.92
const TAN = Math.tan(THREE.MathUtils.degToRad(FOV / 2))

type View = { target: THREE.Vector3; dist: number; az: number; pol: number }

/** The view that frames a box of the map: looking down at it from the front, the whole box in frame. */
function fitView(box: Box, aspect: number): View {
  const w = box.w * K
  const h = box.h * K * Math.cos(POL) + 0.6
  const dist = (Math.max(w / aspect, h) / (2 * TAN)) * 1.04
  return { target: new THREE.Vector3(wx(box.x + box.w / 2), 0.1, wz(box.y + box.h / 2) + 0.15), dist, az: 0, pol: POL }
}

/** Keeps the reader's view near the map: not too close, not too far, not turned past the side. */
function clamp(v: View, el: HTMLElement) {
  const maxDist = fitView(FULL, el.clientWidth / Math.max(1, el.clientHeight)).dist * 1.3
  v.dist = Math.min(maxDist, Math.max(2.2, v.dist))
  v.az = Math.min(0.95, Math.max(-0.95, v.az))
  v.pol = Math.min(1.25, Math.max(0.2, v.pol))
  v.target.x = Math.min(6.6, Math.max(-6.6, v.target.x))
  v.target.z = Math.min(3.6, Math.max(-3.6, v.target.z))
}

export type SystemCanvasApi = { zoom: (k: number) => void; recenter: () => void }

/**
 * Moves the camera toward the tour's view of `box`, unless the reader has taken over. Handles the
 * reader's drags, pinches and Ctrl + scroll, and scales the labels with the zoom.
 */
function Rig({
  box,
  api,
  onFree,
  focus,
  root,
}: {
  box: Box
  api: RefObject<SystemCanvasApi | null>
  onFree: (free: boolean) => void
  focus: THREE.Vector3
  root: RefObject<HTMLDivElement | null>
}) {
  const { camera, gl, size } = useThree()
  const view = useRef<View | null>(null)
  const free = useRef(false)
  const onFreeRef = useRef(onFree)
  useEffect(() => {
    onFreeRef.current = onFree
  })

  const setFree = (f: boolean) => {
    if (free.current === f) return
    free.current = f
    onFreeRef.current(f)
  }

  // A new part of the tour takes the camera back.
  useEffect(() => setFree(false), [box])

  useEffect(() => {
    const el = gl.domElement
    const clampView = (v: View) => clamp(v, el)
    const pan = (v: View, dx: number, dy: number) => {
      const k = (2 * v.dist * TAN) / Math.max(1, el.clientHeight)
      const c = Math.cos(v.az)
      const s = Math.sin(v.az)
      v.target.x -= c * dx * k + (s * dy * k) / Math.cos(v.pol)
      v.target.z -= -s * dx * k + (c * dy * k) / Math.cos(v.pol)
    }

    let drag: { x: number; y: number; pan: boolean; moved: boolean } | null = null
    const touches = new Map<number, { x: number; y: number }>()
    let pinch: { d: number; x: number; y: number } | null = null
    const pinchState = () => {
      const [a, b] = [...touches.values()]
      return { d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    }

    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') {
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (touches.size === 2) pinch = pinchState()
        return
      }
      if (e.button !== 0 && e.button !== 2) return
      drag = { x: e.clientX, y: e.clientY, pan: e.button === 2 || e.shiftKey, moved: false }
    }
    const move = (e: PointerEvent) => {
      const v = view.current
      if (!v) return
      if (e.pointerType === 'touch') {
        if (!touches.has(e.pointerId)) return
        touches.set(e.pointerId, { x: e.clientX, y: e.clientY })
        if (!pinch || touches.size !== 2) return
        const next = pinchState()
        v.dist *= pinch.d / Math.max(1, next.d)
        pan(v, next.x - pinch.x, next.y - pinch.y)
        pinch = next
        clampView(v)
        setFree(true)
        return
      }
      if (!drag) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      if (!drag.moved && Math.hypot(dx, dy) < 4) return
      if (!drag.moved) {
        drag.moved = true
        root.current?.classList.add('dragging')
        setFree(true)
      }
      if (drag.pan) pan(v, dx, dy)
      else {
        v.az -= dx * 0.005
        v.pol -= dy * 0.004
      }
      clampView(v)
      drag.x = e.clientX
      drag.y = e.clientY
    }
    const up = (e: PointerEvent) => {
      touches.delete(e.pointerId)
      if (touches.size < 2) pinch = null
      drag = null
      root.current?.classList.remove('dragging')
    }
    // Plain scrolling drives the tour; a trackpad pinch arrives as Ctrl + scroll.
    const wheel = (e: WheelEvent) => {
      const v = view.current
      if (!v || !(e.ctrlKey || e.metaKey)) return
      e.preventDefault()
      v.dist *= Math.exp(e.deltaY * 0.01)
      clampView(v)
      setFree(true)
    }
    const menu = (e: MouseEvent) => e.preventDefault()

    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    el.addEventListener('wheel', wheel, { passive: false })
    el.addEventListener('contextmenu', menu)

    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      el.removeEventListener('wheel', wheel)
      el.removeEventListener('contextmenu', menu)
    }
    // setFree only reads refs.
  }, [gl, root])

  useImperativeHandle(
    api,
    () => ({
      zoom: (k) => {
        const v = view.current
        if (!v) return
        v.dist *= k
        clamp(v, gl.domElement)
        setFree(true)
      },
      recenter: () => setFree(false),
    }),
    // setFree only reads refs.
    [gl],
  )

  useFrame((_, dt) => {
    const aspect = size.width / Math.max(1, size.height)
    const want = fitView(box, aspect)
    if (!view.current) view.current = { ...want, target: want.target.clone() }
    const v = view.current
    if (!free.current) {
      const l = 3.2
      v.target.x = damp(v.target.x, want.target.x, l, dt)
      v.target.y = damp(v.target.y, want.target.y, l, dt)
      v.target.z = damp(v.target.z, want.target.z, l, dt)
      v.dist = damp(v.dist, want.dist, l, dt)
      v.az = damp(v.az, want.az, l, dt)
      v.pol = damp(v.pol, want.pol, l, dt)
    }
    camera.position.set(
      v.target.x + v.dist * Math.sin(v.pol) * Math.sin(v.az),
      v.target.y + v.dist * Math.cos(v.pol),
      v.target.z + v.dist * Math.sin(v.pol) * Math.cos(v.az),
    )
    camera.lookAt(v.target)
    focus.copy(v.target)
    // Labels grow a little as the reader zooms in, and shrink when the whole map is in view.
    const s = Math.min(1.25, Math.max(0.8, Math.sqrt(fitView(FULL, aspect).dist / v.dist) * 0.85))
    root.current?.style.setProperty('--sys3d-s', s.toFixed(3))
  })

  return null
}

// ── Floor ───────────────────────────────────────────────────────────────────

function Floor({ palette }: { palette: Palette }) {
  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.001, 0]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <shadowMaterial transparent opacity={isDark(palette) ? 0.25 : 0.08} />
      </mesh>
      <mesh position={[wx(REGION.x + REGION.w / 2), REGION_H / 2, wz(REGION.y + REGION.h / 2)]} receiveShadow>
        <boxGeometry args={[REGION.w * K, REGION_H, REGION.h * K]} />
        <meshStandardMaterial color={palette['--surface']} roughness={0.95} />
      </mesh>
      {/* The client and edge columns get a faint strip of their own. */}
      {[
        { x: 80, w: 150 },
        { x: 260, w: 170 },
      ].map((c) => (
        <mesh key={c.x} position={[wx(c.x), 0.006, wz(FULL.y + FULL.h / 2)]} receiveShadow>
          <boxGeometry args={[c.w * K, 0.012, (FULL.h - 40) * K]} />
          <meshStandardMaterial color={palette['--surface-2']} roughness={1} transparent opacity={0.6} />
        </mesh>
      ))}
    </>
  )
}

// ── Links ───────────────────────────────────────────────────────────────────

function Links({ path, palette, back }: { path: PathId; palette: Palette; back: boolean }) {
  const geos = useMemo(
    () =>
      LINKS.map((l) => ({ ...l, geo: tube(route(linkPts(l.a, l.b, TILE)), 0.011) })).concat(
        SPARE_LINKS.map((pts, i) => ({ a: 'router' as NodeId, b: `spare${i}` as NodeId, only: undefined, geo: tube(route(pts), 0.008) })),
      ),
    [],
  )
  const returnGeo = useMemo(() => tube(route(RETURN_CHANNEL, bridgeLift, 0.04), 0.013), [])
  const pylons = useMemo(
    () => [RETURN_CHANNEL[1], RETURN_CHANNEL[2]].map(([x, y]) => ({ x: wx(x), z: wz(y), y0: ground(x, y) })),
    [],
  )
  const returnMat = useRef<THREE.MeshBasicMaterial>(null)
  const flow = useRef<THREE.InstancedMesh>(null)
  const returnPath = useMemo(() => route(RETURN_CHANNEL, bridgeLift, 0.04), [])
  const dots = 7
  const m = useMemo(() => new THREE.Matrix4(), [])
  const p = useMemo(() => new THREE.Vector3(), [])

  useEffect(() => () => geos.forEach((g) => g.geo.dispose()), [geos])

  useFrame(({ clock }, dt) => {
    if (returnMat.current) returnMat.current.opacity = damp(returnMat.current.opacity, back ? 0.95 : 0.35, 6, dt)
    const f = flow.current
    if (!f) return
    f.visible = back
    if (!back) return
    for (let i = 0; i < dots; i++) {
      const u = (clock.elapsedTime * 0.45 + i / dots) % 1
      returnPath.getPointAt(u, p)
      m.makeTranslation(p.x, p.y, p.z)
      f.setMatrixAt(i, m)
    }
    f.instanceMatrix.needsUpdate = true
  })

  const glow = new THREE.Color(palette['--accent']).multiplyScalar(isDark(palette) ? 1.8 : 1.1)
  return (
    <>
      {geos.map((g) => {
        const off = g.only !== undefined && g.only !== path
        const spare = String(g.b).startsWith('spare')
        return (
          <mesh key={`${g.a}-${g.b}`} geometry={g.geo}>
            <meshBasicMaterial
              color={palette['--border-strong']}
              transparent
              opacity={off ? 0.12 : spare ? 0.3 : 0.75}
              depthWrite={!off}
            />
          </mesh>
        )
      })}
      <mesh geometry={returnGeo}>
        <meshBasicMaterial ref={returnMat} color={palette['--accent']} transparent opacity={0.35} />
      </mesh>
      {pylons.map((q, i) => (
        <mesh key={i} position={[q.x, q.y0 + (BRIDGE + 0.04) / 2, q.z]}>
          <cylinderGeometry args={[0.008, 0.008, BRIDGE + 0.04, 6]} />
          <meshBasicMaterial color={palette['--accent']} transparent opacity={0.3} />
        </mesh>
      ))}
      <instancedMesh ref={flow} args={[undefined, undefined, dots]} visible={false}>
        <sphereGeometry args={[0.028, 10, 8]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

// ── Nodes ───────────────────────────────────────────────────────────────────

let padGeo: THREE.ExtrudeGeometry | null = null
/** A rounded square tile, shared by every node. */
function pad() {
  if (padGeo) return padGeo
  const s = PAD / 2
  const r = 0.09
  const shape = new THREE.Shape()
  shape.moveTo(-s + r, -s)
  shape.lineTo(s - r, -s)
  shape.quadraticCurveTo(s, -s, s, -s + r)
  shape.lineTo(s, s - r)
  shape.quadraticCurveTo(s, s, s - r, s)
  shape.lineTo(-s + r, s)
  shape.quadraticCurveTo(-s, s, -s, s - r)
  shape.lineTo(-s, -s + r)
  shape.quadraticCurveTo(-s, -s, -s + r, -s)
  padGeo = new THREE.ExtrudeGeometry(shape, { depth: PAD_H, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 })
  padGeo.rotateX(-Math.PI / 2)
  return padGeo
}

/** Each part of a node's model has its own material; the node finds them all and animates them together. */
type M = { m: { clear: boolean } }

function Mat({ m }: M) {
  return <meshStandardMaterial roughness={0.55} metalness={0.05} transparent={m.clear} depthWrite={!m.clear} />
}

type V3 = [number, number, number]

function Bx({ m, s, p, r }: M & { s: V3; p: V3; r?: V3 }) {
  return (
    <mesh position={p} rotation={r} castShadow>
      <boxGeometry args={s} />
      <Mat m={m} />
    </mesh>
  )
}

function Cy({ m, r, h, p, seg = 24 }: M & { r: number; h: number; p: V3; seg?: number }) {
  return (
    <mesh position={p} castShadow>
      <cylinderGeometry args={[r, r, h, seg]} />
      <Mat m={m} />
    </mesh>
  )
}

/** A small model for each kind of node, standing on its tile. */
function Shape({ kind, m }: { kind: IconKind } & M) {
  switch (kind) {
    case 'browser':
      return (
        <>
          <Bx m={m} s={[0.36, 0.02, 0.2]} p={[0, 0.01, 0.06]} />
          <Bx m={m} s={[0.34, 0.22, 0.02]} p={[0, 0.13, -0.05]} r={[-0.28, 0, 0]} />
        </>
      )
    case 'code':
      return (
        <>
          <Bx m={m} s={[0.34, 0.18, 0.26]} p={[0, 0.09, 0]} />
          <Bx m={m} s={[0.18, 0.012, 0.03]} p={[-0.06, 0.186, -0.06]} />
          <Bx m={m} s={[0.12, 0.012, 0.03]} p={[-0.03, 0.186, 0.02]} />
        </>
      )
    case 'globe':
      return (
        <>
          <mesh position={[0, 0.17, 0]} castShadow>
            <sphereGeometry args={[0.14, 24, 16]} />
            <Mat m={m} />
          </mesh>
          <mesh position={[0, 0.17, 0]} rotation={[Math.PI / 2 - 0.4, 0, 0]}>
            <torusGeometry args={[0.2, 0.01, 6, 40]} />
            <Mat m={m} />
          </mesh>
        </>
      )
    case 'cloud':
      return (
        <>
          {(
            [
              [-0.09, 0.1, 0.02, 0.09],
              [0.09, 0.1, 0.02, 0.09],
              [0, 0.16, -0.02, 0.12],
            ] as const
          ).map(([x, y, z, r], i) => (
            <mesh key={i} position={[x, y, z]} castShadow>
              <sphereGeometry args={[r, 20, 14]} />
            <Mat m={m} />
            </mesh>
          ))}
        </>
      )
    case 'balancer':
      return (
        <>
          <Cy m={m} r={0.17} h={0.05} p={[0, 0.025, 0]} />
          {[-0.55, 0, 0.55].map((a) => (
            <Bx m={m} key={a} s={[0.04, 0.04, 0.2]} p={[Math.sin(a) * 0.08, 0.08, -Math.cos(a) * 0.08]} r={[0, -a, 0]} />
          ))}
          <Cy m={m} r={0.05} h={0.12} p={[0, 0.1, 0]} />
        </>
      )
    case 'server':
      return (
        <>
          {[0.04, 0.12, 0.2].map((y) => (
            <Bx m={m} key={y} s={[0.32, 0.07, 0.26]} p={[0, y, 0]} />
          ))}
        </>
      )
    case 'lock':
      return (
        <>
          <Bx m={m} s={[0.26, 0.17, 0.14]} p={[0, 0.085, 0]} />
          <mesh position={[0, 0.17, 0]} castShadow>
            <torusGeometry args={[0.08, 0.024, 8, 20, Math.PI]} />
            <Mat m={m} />
          </mesh>
        </>
      )
    case 'shield':
      return (
        <>
          <Cy m={m} r={0.17} h={0.05} p={[0, 0.025, 0]} seg={6} />
          <Cy m={m} r={0.11} h={0.22} p={[0, 0.13, 0]} seg={6} />
        </>
      )
    case 'router':
      return (
        <mesh position={[0, 0.18, 0]} castShadow>
          <octahedronGeometry args={[0.16]} />
            <Mat m={m} />
        </mesh>
      )
    case 'queue':
      return (
        <>
          {[-0.1, 0, 0.1].map((z, i) => (
            <group key={z}>
              <Bx m={m} s={[0.36, 0.03, 0.06]} p={[0, 0.015, z]} />
              {Array.from({ length: 3 - i }, (_, k) => (
                <Bx m={m} key={k} s={[0.06, 0.06, 0.05]} p={[0.12 - k * 0.09, 0.06, z]} />
              ))}
            </group>
          ))}
        </>
      )
    case 'tokens':
      return (
        <>
          {[-0.135, -0.045, 0.045, 0.135].map((x, i) => (
            <Bx m={m} key={x} s={[0.07, 0.07 + (i % 2) * 0.05, 0.07]} p={[x, 0.035 + (i % 2) * 0.025, 0]} />
          ))}
        </>
      )
    case 'memory':
      return (
        <>
          <Bx m={m} s={[0.34, 0.05, 0.24]} p={[0, 0.025, 0]} />
          {[-0.12, -0.072, -0.024, 0.024, 0.072, 0.12].map((x) => (
            <Bx m={m} key={x} s={[0.022, 0.1, 0.2]} p={[x, 0.1, 0]} />
          ))}
        </>
      )
    case 'parallel':
      return (
        <>
          {[-0.12, -0.04, 0.04, 0.12].map((x) => (
            <Bx m={m} key={x} s={[0.05, 0.26, 0.05]} p={[x, 0.13, 0]} />
          ))}
        </>
      )
    case 'loop':
      return (
        <mesh position={[0, 0.17, 0]} castShadow>
          <torusGeometry args={[0.12, 0.035, 12, 32]} />
            <Mat m={m} />
        </mesh>
      )
    case 'gpu':
      return (
        <>
          <Bx m={m} s={[0.36, 0.14, 0.28]} p={[0, 0.07, 0]} />
          {[-0.12, -0.06, 0, 0.06, 0.12].map((x) => (
            <Bx m={m} key={x} s={[0.012, 0.05, 0.24]} p={[x, 0.165, 0]} />
          ))}
        </>
      )
    case 'database':
      return (
        <>
          {[0.035, 0.12, 0.205].map((y) => (
            <Cy m={m} key={y} r={0.13} h={0.07} p={[0, y, 0]} />
          ))}
        </>
      )
    case 'gauge':
      return (
        <>
          <Cy m={m} r={0.16} h={0.05} p={[0, 0.025, 0]} />
          <Bx m={m} s={[0.02, 0.03, 0.15]} p={[0.03, 0.065, -0.05]} r={[0, -0.6, 0]} />
          <Cy m={m} r={0.03} h={0.06} p={[0, 0.06, 0]} />
        </>
      )
    case 'logs':
      return (
        <>
          {[0.015, 0.055, 0.095, 0.135].map((y, i) => (
            <Bx m={m} key={y} s={[0.3, 0.025, 0.22]} p={[(i % 2) * 0.02 - 0.01, y, 0]} />
          ))}
        </>
      )
    case 'scale':
      return (
        <>
          {[0.1, 0.18, 0.26].map((h, i) => (
            <Bx m={m} key={h} s={[0.08, h, 0.08]} p={[-0.1 + i * 0.1, h / 2, 0]} />
          ))}
        </>
      )
  }
}

type Status = 'active' | 'seen' | 'idle' | 'off'

function Node({
  id,
  status,
  hovered,
  palette,
  onHover,
  onPick,
}: {
  id: NodeId
  status: Status
  hovered: boolean
  palette: Palette
  onHover: (id: NodeId | null) => void
  onPick: (id: NodeId) => void
}) {
  const n = NODES[id]
  const base = useMemo(() => new THREE.Color(palette[LAYER_COLOR[n.layer]]), [palette, n.layer])
  const faded = useMemo(() => base.clone().lerp(new THREE.Color(palette['--surface-2']), 0.35), [base, palette])
  const mats = useRef(new Set<THREE.MeshStandardMaterial>())
  const padMat = useRef<THREE.MeshStandardMaterial>(null)
  const ring = useRef<THREE.MeshBasicMaterial>(null)
  const lift = useRef<THREE.Group>(null)
  const opacity = useRef(1)
  const glowAmt = useRef(0)
  const state = useRef({ status, hovered })
  useEffect(() => {
    state.current = { status, hovered }
  })
  const clear = status === 'off'
  const reg = useMemo(() => ({ clear }), [clear])
  // The model's parts never change, so their materials are gathered once.
  useEffect(() => {
    lift.current?.traverse((o) => {
      if (o instanceof THREE.Mesh && o.material instanceof THREE.MeshStandardMaterial) mats.current.add(o.material)
    })
  }, [])

  useFrame(({ clock }, dt) => {
    const { status: s, hovered: h } = state.current
    const k = 1 - Math.exp(-8 * dt)
    opacity.current = damp(opacity.current, s === 'off' ? 0.18 : 1, 8, dt)
    glowAmt.current = damp(glowAmt.current, s === 'active' ? 0.35 : h ? 0.18 : 0, 8, dt)
    mats.current.forEach((mat) => {
      mat.color.lerp(s === 'idle' || s === 'off' ? faded : base, k)
      mat.emissive.copy(base)
      mat.emissiveIntensity = glowAmt.current
      mat.opacity = opacity.current
    })
    if (padMat.current) padMat.current.opacity = opacity.current
    if (lift.current) {
      lift.current.position.y = damp(lift.current.position.y, (s === 'active' ? 0.07 : 0) + (h ? 0.04 : 0), 8, dt)
      lift.current.rotation.y = s === 'active' ? lift.current.rotation.y + dt * 0.7 : damp(lift.current.rotation.y, 0, 4, dt)
    }
    if (ring.current) {
      const pulse = 0.75 + 0.25 * Math.sin(clock.elapsedTime * 4)
      ring.current.opacity = damp(ring.current.opacity, s === 'active' ? pulse : h ? 0.5 : 0, 10, dt)
    }
  })

  const glow = base.clone().multiplyScalar(isDark(palette) ? 1.6 : 1)
  const usable = status !== 'off'
  return (
    <group
      position={[wx(n.cx), ground(n.cx, n.cy), wz(n.cy)]}
      onPointerOver={(e: ThreeEvent<PointerEvent>) => {
        e.stopPropagation()
        if (usable) onHover(id)
      }}
      onPointerOut={() => onHover(null)}
      onClick={(e: ThreeEvent<MouseEvent>) => {
        e.stopPropagation()
        if (usable && e.delta < 5) onPick(id)
      }}
    >
      <mesh geometry={pad()} receiveShadow castShadow>
        <meshStandardMaterial ref={padMat} color={palette['--surface']} roughness={0.8} transparent={clear} />
      </mesh>
      <mesh position={[0, 0.004, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <ringGeometry args={[PAD * 0.62, PAD * 0.7, 40]} />
        <meshBasicMaterial ref={ring} color={glow} toneMapped={false} transparent opacity={0} depthWrite={false} />
      </mesh>
      <group ref={lift}>
        <group position={[0, PAD_H + 0.012, 0]}>
          <Shape kind={n.icon} m={reg} />
        </group>
      </group>
      {/* A generous, invisible target for the pointer. */}
      <mesh position={[0, 0.2, 0]}>
        <boxGeometry args={[PAD, 0.4, PAD]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} />
      </mesh>
    </group>
  )
}

// ── The opened replica ──────────────────────────────────────────────────────

const RX0 = wx(REPLICA.x)
const RX1 = wx(REPLICA.x + REPLICA.w)
const RZ0 = wz(REPLICA.y)
const RZ1 = wz(REPLICA.y + REPLICA.h)
const RW = RX1 - RX0
const RD = RZ1 - RZ0
const RCX = (RX0 + RX1) / 2
const RCZ = (RZ0 + RZ1) / 2
const PLATE_TOP = REGION_H + PLATE_H

const chipPos = (i: number) => new THREE.Vector3(wx(REPLICA.x + 135 + i * 18), PLATE_TOP + 0.05, wz(REPLICA.y + 20))
const BATCH = 42
const OURS = 17
const batchPos = (i: number) =>
  new THREE.Vector3(wx(REPLICA.x + 24 + (i % 14) * 18.5), PLATE_TOP + 0.03, wz(385 + Math.floor(i / 14) * 15))

type Gpu = { open: boolean; prefill: boolean; kv: boolean; decoding: boolean }

/**
 * The replica serving this request: a chassis with glass walls and a lid that lifts while the request is
 * inside. Along the back are its 8 GPUs: 1–4 light together for prefill, 5–8 pulse once per token while
 * decoding. In front, the running batch: 48 conversations sharing the GPUs, ours among them.
 */
function Replica({ gpu, palette }: { gpu: Gpu; palette: Palette }) {
  const live = useRef(gpu)
  useEffect(() => {
    live.current = gpu
  })
  const lid = useRef<THREE.Mesh>(null)
  const lidMat = useRef<THREE.MeshStandardMaterial>(null)
  const walls = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const chips = useRef<(THREE.MeshStandardMaterial | null)[]>([])
  const batch = useRef<THREE.InstancedMesh>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  const q = useMemo(() => new THREE.Quaternion(), [])
  const sc = useMemo(() => new THREE.Vector3(), [])

  const memory = useMemo(() => new THREE.Color(palette['--memory']), [palette])
  const accent = useMemo(() => new THREE.Color(palette['--accent']), [palette])
  const dim = useMemo(() => memory.clone().lerp(new THREE.Color(palette['--surface-2']), 0.6), [memory, palette])


  useEffect(() => {
    const b = batch.current
    if (!b) return
    for (let i = 0; i < BATCH; i++) b.setColorAt(i, i === OURS ? accent : dim)
    if (b.instanceColor) b.instanceColor.needsUpdate = true
  }, [accent, dim])

  useFrame(({ clock }, dt) => {
    const g = live.current
    const t = clock.elapsedTime
    const o = g.open ? 1 : 0
    if (lid.current && lidMat.current) {
      lid.current.position.y = damp(lid.current.position.y, PLATE_TOP + WALL_H + o * 1.4, 4, dt)
      lidMat.current.opacity = damp(lidMat.current.opacity, g.open ? 0 : 0.94, 5, dt)
      lid.current.visible = lidMat.current.opacity > 0.01
    }
    walls.current.forEach((w) => {
      if (w) w.opacity = damp(w.opacity, g.open ? 0.07 : 0.22, 5, dt)
    })
    chips.current.forEach((c, i) => {
      if (!c) return
      const prefillChip = i < 4
      let want = 0
      if (g.prefill && prefillChip) want = 1.6
      if (g.kv) want = prefillChip ? 0.5 : 0.9
      // One pulse per token: each pass reads every weight on all four decode GPUs.
      if (g.decoding && !prefillChip) want = 0.4 + 1.2 * Math.max(0, Math.sin(t * 9)) ** 3
      c.emissiveIntensity = damp(c.emissiveIntensity, want, g.decoding ? 30 : 8, dt)
    })
    const b = batch.current
    if (b) {
      for (let i = 0; i < BATCH; i++) {
        const p = batchPos(i)
        // Every sequence in the batch grows by one token on each pass.
        const grow = g.decoding ? Math.max(0, Math.sin(t * 9 - (i % 14) * 0.25)) ** 4 : 0
        sc.set(1, 1 + grow * 0.9 + (i === OURS && g.decoding ? 0.6 : 0), 1)
        p.y += (sc.y - 1) * 0.03
        m.compose(p, q, sc)
        b.setMatrixAt(i, m)
      }
      b.instanceMatrix.needsUpdate = true
    }
  })

  const wallSpecs: { p: [number, number, number]; s: [number, number, number] }[] = [
    { p: [RCX, PLATE_TOP + WALL_H / 2, RZ0], s: [RW, WALL_H, 0.015] },
    { p: [RCX, PLATE_TOP + WALL_H / 2, RZ1], s: [RW, WALL_H, 0.015] },
    { p: [RX0, PLATE_TOP + WALL_H / 2, RCZ], s: [0.015, WALL_H, RD] },
    { p: [RX1, PLATE_TOP + WALL_H / 2, RCZ], s: [0.015, WALL_H, RD] },
  ]

  return (
    <group>
      <mesh position={[RCX, REGION_H + PLATE_H / 2, RCZ]} receiveShadow>
        <boxGeometry args={[RW, PLATE_H, RD]} />
        <meshStandardMaterial color={new THREE.Color(palette['--surface']).lerp(memory, 0.1)} roughness={0.9} />
      </mesh>
      {wallSpecs.map((w, i) => (
        <mesh key={i} position={w.p}>
          <boxGeometry args={w.s} />
          <meshStandardMaterial
            ref={(m) => {
              walls.current[i] = m
            }}
            color={memory}
            transparent
            opacity={0.22}
            depthWrite={false}
          />
        </mesh>
      ))}
      <mesh ref={lid} position={[RCX, PLATE_TOP + WALL_H, RCZ]} castShadow>
        <boxGeometry args={[RW + 0.03, 0.035, RD + 0.03]} />
        <meshStandardMaterial ref={lidMat} color={new THREE.Color(palette['--surface-2']).lerp(memory, 0.15)} transparent opacity={0.94} roughness={0.6} />
      </mesh>
      {Array.from({ length: 8 }, (_, i) => (
        <mesh key={i} position={chipPos(i)} castShadow>
          <boxGeometry args={[0.13, 0.1, 0.12]} />
          <meshStandardMaterial
            ref={(m) => {
              chips.current[i] = m
            }}
            color={palette['--ink']}
            emissive={accent}
            emissiveIntensity={0}
            roughness={0.4}
          />
        </mesh>
      ))}
      <instancedMesh ref={batch} args={[undefined, undefined, BATCH]} castShadow>
        <boxGeometry args={[0.12, 0.06, 0.1]} />
        <meshStandardMaterial roughness={0.7} />
      </instancedMesh>
    </group>
  )
}

// ── The request ─────────────────────────────────────────────────────────────

const HOP_S = 0.9

/**
 * The request running the current hop and leaving a trail; on the way back, a stream of token chips.
 * KV cache moves as a little stack of blocks instead.
 */
function Packet({ step, palette }: { step: SysStep | undefined; palette: Palette }) {
  const path = useMemo(() => (step ? hopRoute(step) : null), [step])
  const trailGeo = useMemo(() => (path ? tube(path, 0.02) : null), [path])
  useEffect(() => () => trailGeo?.dispose(), [trailGeo])
  const start = useRef(0)
  const fresh = useRef(true)
  useEffect(() => {
    fresh.current = true
  }, [step])

  const ball = useRef<THREE.Group>(null)
  const tokens = useRef<THREE.InstancedMesh>(null)
  const trailMat = useRef<THREE.MeshBasicMaterial>(null)
  const m = useMemo(() => new THREE.Matrix4(), [])
  const p = useMemo(() => new THREE.Vector3(), [])
  const back = !!step?.back
  const kv = !!step && (step.anim === 'kvtransfer' || step.at === 'kvpool' || step.from === 'kvpool')
  const N = 6

  const rest = useMemo(() => {
    if (!step) return null
    const n = NODES[step.at]
    return new THREE.Vector3(wx(n.cx), ground(n.cx, n.cy) + 0.62, wz(n.cy))
  }, [step])

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (fresh.current) {
      start.current = t
      fresh.current = false
    }
    const e = t - start.current
    const b = ball.current
    if (b) {
      b.visible = !!step && !back
      if (b.visible) {
        if (path) {
          const u = Math.min(1, e / HOP_S)
          path.getPointAt(1 - (1 - u) ** 3, p)
          // Once it has arrived, it rises to hover over the node.
          if (u >= 1 && rest) p.lerp(rest, Math.min(1, (e - HOP_S) * 2.5))
        } else if (rest) p.copy(rest)
        b.position.copy(p)
        b.position.y += hoverBob(e, t)
        b.rotation.y = t * 1.5
      }
    }
    if (trailGeo) {
      const per = 6 * 6
      const total = trailGeo.index!.count
      const u = back ? 1 : Math.min(1, e / HOP_S)
      trailGeo.setDrawRange(0, Math.floor((total / per) * (1 - (1 - u) ** 3)) * per)
    }
    if (trailMat.current) trailMat.current.opacity = back ? 0.5 : 0.28
    const tk = tokens.current
    if (tk) {
      tk.visible = back && !!path
      if (tk.visible && path) {
        for (let i = 0; i < N; i++) {
          const u = (e * 0.55 + i / N) % 1
          path.getPointAt(u, p)
          m.makeTranslation(p.x, p.y, p.z)
          tk.setMatrixAt(i, m)
        }
        tk.instanceMatrix.needsUpdate = true
      }
    }
  })

  const dark = isDark(palette)
  const glow = new THREE.Color(palette['--accent']).multiplyScalar(dark ? 2.2 : 1.15)
  const kvGlow = new THREE.Color(palette['--memory']).multiplyScalar(dark ? 2 : 1.1)
  return (
    <>
      {trailGeo && (
        <mesh geometry={trailGeo}>
          <meshBasicMaterial
            ref={trailMat}
            color={back ? palette['--accent'] : palette['--ink']}
            transparent
            opacity={0.28}
            depthWrite={false}
          />
        </mesh>
      )}
      <group ref={ball} visible={false}>
        {kv ? (
          [-0.05, 0, 0.05].map((y, i) => (
            <mesh key={i} position={[0, y, 0]}>
              <boxGeometry args={[0.1, 0.04, 0.1]} />
              <meshBasicMaterial color={kvGlow} toneMapped={false} />
            </mesh>
          ))
        ) : (
          <>
            <mesh>
              <sphereGeometry args={[0.065, 20, 14]} />
              <meshBasicMaterial color={glow} toneMapped={false} />
            </mesh>
            <pointLight color={palette['--accent']} intensity={dark ? 1.4 : 0.6} distance={1.4} decay={2} />
          </>
        )}
      </group>
      <instancedMesh ref={tokens} args={[undefined, undefined, N]} visible={false}>
        <boxGeometry args={[0.08, 0.045, 0.06]} />
        <meshBasicMaterial color={glow} toneMapped={false} />
      </instancedMesh>
    </>
  )
}

/** A gentle bob once the packet has arrived. */
const hoverBob = (e: number, t: number) => (e > HOP_S ? Math.sin(t * 2.4) * 0.025 : 0)

// ── Labels ──────────────────────────────────────────────────────────────────

type Anchor = { id: string; at: THREE.Vector3 }

const NODE_ANCHORS: Anchor[] = (Object.keys(NODES) as NodeId[]).map((id) => {
  const n = NODES[id]
  // Just in front of the tile, like the flat map's labels under each icon.
  return { id, at: new THREE.Vector3(wx(n.cx), ground(n.cx, n.cy) + PAD_H, wz(n.cy) + PAD / 2 + 0.02) }
})

const ZONES: (Anchor & { text: string; cls: string })[] = [
  { id: 'z:client', text: LAYERS.client.label, cls: 'zone', at: new THREE.Vector3(wx(80), 0.02, wz(8)) },
  { id: 'z:edge', text: LAYERS.edge.label, cls: 'zone', at: new THREE.Vector3(wx(260), 0.02, wz(8)) },
  { id: 'z:region', text: 'Region us-east · one of several', cls: 'zone left', at: new THREE.Vector3(wx(REGION.x + 14), REGION_H, wz(REGION.y + 14)) },
  { id: 'z:services', text: LAYERS.services.label, cls: 'zone left', at: new THREE.Vector3(wx(REGION.x + 20), REGION_H, wz(528)) },
  { id: 'z:replica', text: 'Replica 2 · x-ray', cls: 'chassis left', at: new THREE.Vector3(RX0 + 0.12, PLATE_TOP + WALL_H, RZ0 + 0.04) },
  { id: 'z:gpus', text: 'GPUs 1–4 prefill · 5–8 decode', cls: 'chassis inside', at: new THREE.Vector3(chipPos(3.5).x, PLATE_TOP + 0.22, chipPos(0).z) },
  { id: 'z:batch', text: 'Running batch · 48 conversations', cls: 'chassis inside left', at: new THREE.Vector3(wx(REPLICA.x + 16), PLATE_TOP, wz(372)) },
  { id: 'z:return', text: 'return channel', cls: 'lane', at: new THREE.Vector3(wx(862), REGION_H + BRIDGE + 0.06, wz(LANE_Y)) },
  {
    id: 'z:kv',
    text: 'KV transfer',
    cls: 'lane inside',
    at: new THREE.Vector3(wx((NODES.prefill.cx + NODES.decode.cx) / 2), PLATE_TOP + 0.08, wz(NODES.prefill.cy - 4)),
  },
]

const ANCHOR = new Map<string, THREE.Vector3>([...NODE_ANCHORS, ...ZONES].map((a) => [a.id, a.at]))

// ── Canvas ──────────────────────────────────────────────────────────────────

export default function SystemCanvas({
  path,
  steps,
  index,
  box,
  api,
  onFree,
  onPick,
  onReady,
}: {
  path: PathId
  steps: SysStep[]
  index: number
  /** The part of the map the tour is looking at. */
  box: Box
  /** Filled in with the camera's zoom and recenter, for the buttons over the map. */
  api: RefObject<SystemCanvasApi | null>
  /** The reader took the camera (true), or gave it back to the tour (false). */
  onFree: (free: boolean) => void
  onPick: (id: NodeId) => void
  onReady: () => void
}) {
  const palette = usePalette()
  const root = useRef<HTMLDivElement>(null)
  const labels = useRef(new Map<string, HTMLSpanElement>())
  const [focus] = useState(() => new THREE.Vector3())
  const [hover, setHover] = useState<NodeId | null>(null)

  const step = index >= 0 ? steps[index] : undefined
  const visited = new Set(steps.slice(0, index + 1).map((s) => s.at))
  const used = new Set(steps.map((s) => s.at))

  // Our sequence is in the batch from the first decode step until generation ends; the KV handoff comes first.
  const firstDecode = steps.findIndex((s) => s.at === 'decode' && s.anim !== 'kvtransfer')
  const lastDecode = steps.findLastIndex((s) => s.at === 'decode')
  // The lid stays up for as long as the request is inside the replica.
  const touches = (s: SysStep) => INSIDE.has(s.at) || (!!s.from && INSIDE.has(s.from)) || s.at === 'kvpool'
  const firstIn = steps.findIndex(touches)
  const lastIn = steps.findLastIndex(touches)
  const gpu: Gpu = {
    open: index >= firstIn && index <= lastIn,
    prefill: step?.at === 'prefill',
    kv: step?.anim === 'kvtransfer',
    decoding: index >= firstDecode && index <= lastDecode,
  }

  const status = (id: NodeId): Status => {
    const only = NODES[id].only
    if (only !== undefined && only !== path) return 'off'
    if (step?.at === id) return 'active'
    return visited.has(id) ? 'seen' : 'idle'
  }

  useEffect(() => () => void (document.body.style.cursor = ''), [])
  useEffect(() => {
    document.body.style.cursor = hover ? 'pointer' : ''
  }, [hover])

  const hoverNode = hover ? NODES[hover] : null

  return (
    <div className="three-root sys3d" ref={root} aria-hidden="true">
      <Canvas
        flat
        shadows={{ type: THREE.PCFShadowMap }}
        dpr={[1, 1.75]}
        camera={{ fov: FOV, position: [0, 20, 20], near: 0.5, far: 200 }}
        gl={{ antialias: false, powerPreference: 'high-performance' }}
        onCreated={() => onReady()}
        onPointerMissed={() => setHover(null)}
      >
        <color attach="background" args={[palette['--bg']]} />
        <ambientLight intensity={isDark(palette) ? 0.75 : 1.0} />
        <directionalLight
          position={[-4, 12, 7]}
          intensity={1.5}
          color="#fffaf2"
          castShadow
          shadow-mapSize={[2048, 2048]}
          shadow-bias={-0.0004}
          shadow-camera-left={-8}
          shadow-camera-right={8}
          shadow-camera-top={5}
          shadow-camera-bottom={-5}
        />
        <directionalLight position={[6, 5, -4]} intensity={0.35} color="#e8eef7" />

        <Floor palette={palette} />
        <Links path={path} palette={palette} back={!!step?.back} />
        <Replica gpu={gpu} palette={palette} />
        {(Object.keys(NODES) as NodeId[]).map((id) => (
          <Node
            key={id}
            id={id}
            status={status(id)}
            hovered={hover === id}
            palette={palette}
            onHover={setHover}
            onPick={onPick}
          />
        ))}
        <Packet step={step} palette={palette} />

        <Rig box={box} api={api} onFree={onFree} focus={focus} root={root} />
        <ProjectLabels labels={labels} anchor={(id, out) => void out.copy(ANCHOR.get(id)!)} />
        <Effects focus={focus} focusRange={9} bokehScale={0.9} bloom={0.7} grain={0.04} />
      </Canvas>

      <div className="three-labels">
        {(Object.keys(NODES) as NodeId[]).map((id) => {
          const n = NODES[id]
          const s = status(id)
          const shut = INSIDE.has(id) && !gpu.open
          return (
            <span
              key={id}
              ref={(el) => {
                if (el) labels.current.set(id, el)
                else labels.current.delete(id)
              }}
              className={`three-label sys3d-node layer-${n.layer} ${s} ${hover === id ? 'hover' : ''} ${shut ? 'shut' : ''}`}
            >
              <span>
                <b>{n.label}</b>
                {n.sub && <small>{n.sub}</small>}
              </span>
            </span>
          )
        })}
        {ZONES.map((z) => (
          <span
            key={z.id}
            ref={(el) => {
              if (el) labels.current.set(z.id, el)
              else labels.current.delete(z.id)
            }}
            className={`three-label sys3d-zone ${z.cls} ${z.cls.includes('inside') && !gpu.open ? 'shut' : ''} ${
              z.id === 'z:return' && step?.back ? 'on' : ''
            }`}
          >
            <span>{z.text}</span>
          </span>
        ))}
      </div>

      {hoverNode && hover && (
        <div className={`sys3d-tip layer-${hoverNode.layer}`}>
          <span className="sys3d-tip-layer">{LAYERS[hoverNode.layer].label}</span>
          <strong>{hoverNode.label}</strong>
          <span>{LAYERS[hoverNode.layer].blurb}.</span>
          <span className="sys3d-tip-act">{used.has(hover) ? 'Click to jump to this step' : 'Not on this request’s path'}</span>
        </div>
      )}

      <ul className="sys3d-legend">
        {(Object.keys(LAYERS) as Layer[]).map((l) => (
          <li key={l} className={`layer-${l}`}>
            <i />
            {LAYERS[l].label}
          </li>
        ))}
      </ul>
    </div>
  )
}
