import { useFrame, useThree } from '@react-three/fiber'
import {
  BlendFunction,
  BloomEffect,
  DepthOfFieldEffect,
  EffectComposer,
  EffectPass,
  NoiseEffect,
  RenderPass,
} from 'postprocessing'
import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import type { LabelEls, LabelItem } from './util'
import './three.css'

/** Pieces shared by the 3D scenes: the page palette, DOM labels that follow points in a scene, and the effects. */

// ── Labels ──────────────────────────────────────────────────────────────────


/** Plain DOM labels over a canvas, so they use the site's fonts and stay sharp. */
export function LabelLayer({ labels, items }: { labels: LabelEls; items: LabelItem[] }) {
  return (
    <div className="three-labels">
      {items.map((l) => (
        <span
          key={l.id}
          className={`three-label ${l.className}`}
          ref={(el) => {
            if (el) labels.current.set(l.id, el)
            else labels.current.delete(l.id)
          }}
        >
          <span>
            {l.text}
            {l.vector && <VectorStrip values={l.vector} />}
          </span>
        </span>
      ))}
    </div>
  )
}

/** A vector as a row of cells: warm for positive numbers, cool for negative, stronger the bigger. */
function VectorStrip({ values }: { values: number[] }) {
  return (
    <span className="three-vec">
      {values.map((v, k) => (
        <i
          key={k}
          style={{
            background: `color-mix(in srgb, var(${v >= 0 ? '--accent' : '--core'}) ${Math.round(Math.abs(v) * 100)}%, var(--surface-2))`,
          }}
        />
      ))}
    </span>
  )
}

const scratch = new THREE.Vector3()

/**
 * Moves each label to where its anchor lands on screen. Mount it after whatever moves the camera,
 * so it runs after the camera for the frame. `anchor` writes a label's world position into `out`;
 * `fade`, given the label's place as fractions of the canvas, returns how visible it should be.
 */
export function ProjectLabels({
  labels,
  anchor,
  fade,
}: {
  labels: LabelEls
  anchor: (id: string, out: THREE.Vector3) => void
  fade?: (u: number, v: number) => number
}) {
  useFrame(({ camera, size }) => {
    labels.current.forEach((label, id) => {
      const el = label
      const v = scratch
      anchor(id, v)
      v.project(camera)
      const u = (v.x + 1) / 2
      const w = (1 - v.y) / 2
      el.style.visibility = v.z > 1 ? 'hidden' : 'visible'
      el.style.transform = `translate3d(${u * size.width}px, ${w * size.height}px, 0)`
      if (fade) (el.firstElementChild as HTMLElement).style.opacity = String(fade(u, w))
    })
  })
  return null
}

// ── Effects ─────────────────────────────────────────────────────────────────

/**
 * Depth of field around `focus`, a soft bloom on glowing marks only (their colours go past 1, the page
 * colour never does), and a little film grain. Rendering here, at priority 1, replaces the default render.
 */
export function Effects({
  focus,
  focusRange = 2.6,
  bokehScale = 3.2,
  bloom = 0.9,
  grain = 0.12,
}: {
  focus: THREE.Vector3
  focusRange?: number
  bokehScale?: number
  bloom?: number
  grain?: number
}) {
  const { gl, scene, camera, size } = useThree()

  const composer = useMemo(() => {
    const c = new EffectComposer(gl, { frameBufferType: THREE.HalfFloatType, multisampling: 4 })
    const dof = new DepthOfFieldEffect(camera, { worldFocusRange: focusRange, bokehScale })
    dof.target = focus
    const glow = new BloomEffect({ luminanceThreshold: 1, luminanceSmoothing: 0.2, intensity: bloom, mipmapBlur: true })
    const noise = new NoiseEffect({ blendFunction: BlendFunction.OVERLAY })
    noise.blendMode.opacity.value = grain
    c.addPass(new RenderPass(scene, camera))
    c.addPass(new EffectPass(camera, dof, glow, noise))
    return c
  }, [gl, scene, camera, focus, focusRange, bokehScale, bloom, grain])

  useEffect(() => () => composer.dispose(), [composer])
  useEffect(() => composer.setSize(size.width, size.height), [composer, size])

  useFrame((_, dt) => composer.render(dt), 1)
  return null
}
