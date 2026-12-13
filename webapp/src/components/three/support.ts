// Kept apart from the scenes so pages can ask before loading three.js.

/** Whether to draw a 3D scene: it needs WebGL, and is skipped for people who ask for less motion. */
export function canUse3d() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  try {
    return !!document.createElement('canvas').getContext('webgl2')
  } catch {
    return false
  }
}
