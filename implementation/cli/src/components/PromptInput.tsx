import { useState } from 'react'
import { Box, Text, useInput } from 'ink'

const SLASH_COMMANDS = ['/tools', '/details', '/clear', '/quit']

interface PromptInputProps {
  disabled: boolean
  history: string[]
  onSubmit: (value: string) => void
  onToggleDetails: () => void
  onExit: () => void
}

export function PromptInput({
  disabled,
  history,
  onSubmit,
  onToggleDetails,
  onExit,
}: PromptInputProps) {
  const [value, setValue] = useState('')
  const [historyIndex, setHistoryIndex] = useState<number>(-1)

  useInput((input, key) => {
    if (key.ctrl && input === 'c') {
      onExit()
      return
    }
    if (key.ctrl && input === 'd') {
      onToggleDetails()
      return
    }
    if (disabled) return

    if (key.return) {
      const trimmed = value.trim()
      if (trimmed) {
        onSubmit(trimmed)
        setValue('')
        setHistoryIndex(-1)
      }
      return
    }

    if (key.backspace || key.delete) {
      setValue((prev) => prev.slice(0, -1))
      return
    }

    if (key.upArrow) {
      if (history.length === 0) return
      const nextIdx = historyIndex === -1 ? history.length - 1 : Math.max(0, historyIndex - 1)
      setHistoryIndex(nextIdx)
      setValue(history[nextIdx] ?? '')
      return
    }

    if (key.downArrow) {
      if (historyIndex === -1) return
      const nextIdx = historyIndex + 1
      if (nextIdx >= history.length) {
        setHistoryIndex(-1)
        setValue('')
      } else {
        setHistoryIndex(nextIdx)
        setValue(history[nextIdx] ?? '')
      }
      return
    }

    if (key.tab && value.startsWith('/')) {
      const match = SLASH_COMMANDS.find((cmd) => cmd.startsWith(value))
      if (match) setValue(match)
      return
    }

    if (!key.ctrl && !key.meta && input) {
      setValue((prev) => prev + input)
    }
  })

  const matchingCmds = value.startsWith('/')
    ? SLASH_COMMANDS.filter((cmd) => cmd.startsWith(value))
    : []

  return (
    <Box flexDirection="column" marginTop={1}>
      <Box borderStyle="round" borderColor={disabled ? 'gray' : 'cyan'} paddingX={1}>
        <Text bold color={disabled ? 'gray' : 'cyan'}>
          you ›{' '}
        </Text>
        {disabled ? (
          <Text dimColor>waiting for agent loop...</Text>
        ) : value ? (
          <Text>
            {value}
            <Text color="cyan">▌</Text>
          </Text>
        ) : (
          <Text dimColor>
            Ask anything (e.g. "Weather in Lisbon and calculate 18 * 1.8 + 32")<Text color="cyan">▌</Text>
          </Text>
        )}
      </Box>
      {matchingCmds.length > 0 && !disabled ? (
        <Box marginLeft={1} gap={2}>
          <Text dimColor>Tab:</Text>
          {matchingCmds.map((cmd) => (
            <Text key={cmd} color="yellow">
              {cmd}
            </Text>
          ))}
        </Box>
      ) : null}
    </Box>
  )
}
