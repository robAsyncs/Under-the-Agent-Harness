import { useEffect, useRef, type RefObject } from 'react'
import { FULL, type Box } from '../../data/system'

/** How far in and out the reader may zoom, relative to the whole map fitting the screen. */
const MAX_ZOOM_IN = 6
const MAX_ZOOM_OUT = 1

/** Map units per screen pixel. The SVG uses `meet`, so the tighter axis decides. */
function unitsPerPx(b: Box, r: DOMRect) {
  return Math.max(b.w / r.width, b.h / r.height)
}

/** The map point under a screen point. With xMidYMid the box's centre sits at the element's centre. */
function toMap(b: Box, r: DOMRect, clientX: number, clientY: number) {
  const s = unitsPerPx(b, r)
  return {
    x: b.x + b.w / 2 + (clientX - r.left - r.width / 2) * s,
    y: b.y + b.h / 2 + (clientY - r.top - r.height / 2) * s,
  }
}

/** Centre on one axis: kept inside the map when the view is smaller than it, centred when larger. */
function clampAxis(centre: number, visible: number, lo: number, size: number) {
  if (visible >= size) return lo + size / 2
  return Math.min(lo + size - visible / 2, Math.max(lo + visible / 2, centre))
}

/** Keeps the visible area on the map, so it can't drift off into empty space. */
function clampPan(b: Box, r: DOMRect): Box {
  const s = unitsPerPx(b, r)
  const cx = clampAxis(b.x + b.w / 2, r.width * s, FULL.x, FULL.w)
  const cy = clampAxis(b.y + b.h / 2, r.height * s, FULL.y, FULL.h)
  return { ...b, x: cx - b.w / 2, y: cy - b.h / 2 }
}

/** Zooms by `k` (below 1 is in) around a screen point, or around the centre when none is given. */
export function zoomAt(b: Box, r: DOMRect, k: number, clientX?: number, clientY?: number): Box {
  const s = unitsPerPx(b, r)
  const full = unitsPerPx(FULL, r)
  const next = Math.min(full * MAX_ZOOM_OUT, Math.max(full / MAX_ZOOM_IN, s * k))
  k = next / s
  const p =
    clientX === undefined || clientY === undefined
      ? { x: b.x + b.w / 2, y: b.y + b.h / 2 }
      : toMap(b, r, clientX, clientY)
  return clampPan({ x: p.x - (p.x - b.x) * k, y: p.y - (p.y - b.y) * k, w: b.w * k, h: b.h * k }, r)
}

function panBy(b: Box, r: DOMRect, dx: number, dy: number): Box {
  const s = unitsPerPx(b, r)
  return clampPan({ ...b, x: b.x - dx * s, y: b.y - dy * s }, r)
}

/**
 * Drag to pan with a mouse or pen; Ctrl + wheel (or a trackpad pinch) zooms toward the cursor;
 * two fingers pinch and pan on touch screens. A plain wheel and one finger still scroll the page,
 * because scrolling is what drives the tour.
 */
export function usePanZoom(ref: RefObject<SVGSVGElement | null>, box: Box, onChange: (b: Box) => void) {
  const latest = useRef({ box, onChange })
  useEffect(() => {
    latest.current = { box, onChange }
  })

  useEffect(() => {
    const el = ref.current
    if (!el) return
    const set = (f: (b: Box, r: DOMRect) => Box) => {
      const { box: b, onChange: change } = latest.current
      const next = f(b, el.getBoundingClientRect())
      latest.current.box = next
      change(next)
    }

    const onWheel = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      // Trackpad pinches send small fractional deltas; mouse wheels send large steps.
      const k = Math.exp(Math.max(-0.5, Math.min(0.5, e.deltaY * 0.01)))
      set((b, r) => zoomAt(b, r, k, e.clientX, e.clientY))
    }

    let drag: { id: number; x: number; y: number } | null = null
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'touch' || e.button !== 0) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY }
      el.setPointerCapture(e.pointerId)
      el.classList.add('dragging')
    }
    const onMove = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      const dx = e.clientX - drag.x
      const dy = e.clientY - drag.y
      drag.x = e.clientX
      drag.y = e.clientY
      set((b, r) => panBy(b, r, dx, dy))
    }
    const onUp = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return
      drag = null
      el.classList.remove('dragging')
    }

    let pinch: { x: number; y: number; d: number } | null = null
    const measure = (t: TouchList) => ({
      x: (t[0].clientX + t[1].clientX) / 2,
      y: (t[0].clientY + t[1].clientY) / 2,
      d: Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY),
    })
    const onTouchStart = (e: TouchEvent) => {
      if (e.touches.length !== 2) return
      e.preventDefault()
      pinch = measure(e.touches)
    }
    const onTouchMove = (e: TouchEvent) => {
      if (!pinch || e.touches.length !== 2) return
      e.preventDefault()
      const m = measure(e.touches)
      const prev = pinch
      pinch = m
      set((b, r) => panBy(zoomAt(b, r, prev.d / Math.max(m.d, 1), m.x, m.y), r, m.x - prev.x, m.y - prev.y))
    }
    const onTouchEnd = (e: TouchEvent) => {
      if (e.touches.length < 2) pinch = null
    }

    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', onDown)
    el.addEventListener('pointermove', onMove)
    el.addEventListener('pointerup', onUp)
    el.addEventListener('pointercancel', onUp)
    el.addEventListener('touchstart', onTouchStart, { passive: false })
    el.addEventListener('touchmove', onTouchMove, { passive: false })
    el.addEventListener('touchend', onTouchEnd)
    el.addEventListener('touchcancel', onTouchEnd)
    return () => {
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', onDown)
      el.removeEventListener('pointermove', onMove)
      el.removeEventListener('pointerup', onUp)
      el.removeEventListener('pointercancel', onUp)
      el.removeEventListener('touchstart', onTouchStart)
      el.removeEventListener('touchmove', onTouchMove)
      el.removeEventListener('touchend', onTouchEnd)
      el.removeEventListener('touchcancel', onTouchEnd)
    }
  }, [ref])
}
