import { useEffect, useState } from 'react'
import { Text } from 'ink'

const FRAMES = ['⠋', '⠙', '⠹', '⠸', '⠼', '⠴', '⠦', '⠧', '⠇', '⠏']

interface SpinnerProps {
  label: string
}

export function Spinner({ label }: SpinnerProps) {
  const [frame, setFrame] = useState(0)
  const [elapsedMs, setElapsedMs] = useState(0)

  useEffect(() => {
    const start = Date.now()
    const timer = setInterval(() => {
      setFrame((f) => (f + 1) % FRAMES.length)
      setElapsedMs(Date.now() - start)
    }, 80)
    return () => clearInterval(timer)
  }, [])

  return (
    <Text color="cyan">
      {FRAMES[frame]} {label} <Text dimColor>({(elapsedMs / 1000).toFixed(1)}s)</Text>
    </Text>
  )
}
