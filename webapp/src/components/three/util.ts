import { useEffect, useState, type RefObject } from 'react'
import * as THREE from 'three'

/** Non-component pieces shared by the 3D scenes. */

// ── Palette ─────────────────────────────────────────────────────────────────

const VARS = [
  '--bg',
  '--surface',
  '--surface-2',
  '--text',
  '--muted',
  '--accent',
  '--ink',
  '--on-ink',
  '--core',
  '--memory',
  '--planning',
  '--advanced',
  '--border-strong',
] as const
export type CssVar = (typeof VARS)[number]
export type Palette = Record<CssVar, string>

function readPalette(): Palette {
  const css = getComputedStyle(document.documentElement)
  return Object.fromEntries(VARS.map((v) => [v, css.getPropertyValue(v).trim()])) as Palette
}

/** The page palette, re-read when the system switches between light and dark, or a page sets its own theme. */
export function usePalette() {
  const [palette, setPalette] = useState(readPalette)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)')
    const onChange = () => setPalette(readPalette())
    mq.addEventListener('change', onChange)
    const theme = new MutationObserver(onChange)
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    onChange()
    return () => {
      mq.removeEventListener('change', onChange)
      theme.disconnect()
    }
  }, [])
  return palette
}

/** Whether the page is in its dark theme. Glow reads on dark; on ivory, colour has to come from saturation instead. */
export const isDark = (palette: Palette) => new THREE.Color(palette['--bg']).getHSL({ h: 0, s: 0, l: 0 }).l < 0.5

// ── Labels ──────────────────────────────────────────────────────────────────

/** The label elements by id. A scene moves and fades them each frame; React only creates them. */
export type LabelEls = RefObject<Map<string, HTMLSpanElement>>
export type LabelItem = {
  id: string
  text: string
  className: string
  /** A vector to draw under the text as a strip of cells, each scaled to −1…1. */
  vector?: number[]
}

// ── Helpers ─────────────────────────────────────────────────────────────────

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const easeOut = (t: number) => 1 - (1 - t) ** 3
export const damp = THREE.MathUtils.damp
