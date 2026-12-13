import { useEffect, useState } from 'react'

/**
 * A labelled "scroll for more" button for pages whose first screen is full. Clicking it scrolls to
 * `target`; it fades out once the reader has started scrolling.
 */
export function ScrollCue({
  label,
  target,
  className,
  block = 'start',
}: {
  label: string
  /** The id of the element to scroll to. */
  target: string
  className?: string
  /** Where the target lands in the window. */
  block?: ScrollLogicalPosition
}) {
  const [gone, setGone] = useState(false)

  useEffect(() => {
    const onScroll = () => setGone(window.scrollY > 40)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  return (
    <button
      type="button"
      className={`scroll-cue${gone ? ' gone' : ''}${className ? ` ${className}` : ''}`}
      tabIndex={gone ? -1 : undefined}
      onClick={() => document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block })}
    >
      <span>{label}</span>
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true">
        <path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  )
}
