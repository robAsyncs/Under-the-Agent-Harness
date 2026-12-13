import { Box, Text } from 'ink'

interface HeaderProps {
  provider: string
  model: string
  sessionTokens: number
  tokenBudget: number
  showDetails: boolean
  toolCount: number
}

function renderBar(used: number, budget: number, width = 12): string {
  const ratio = budget > 0 ? Math.min(1, used / budget) : 0
  const filled = Math.round(ratio * width)
  return '█'.repeat(filled) + '░'.repeat(width - filled)
}

export function Header({
  provider,
  model,
  sessionTokens,
  tokenBudget,
  showDetails,
  toolCount,
}: HeaderProps) {
  const isMock = provider === 'mock'
  const bar = renderBar(sessionTokens, tokenBudget)

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={isMock ? 'yellow' : 'cyan'}
      paddingX={1}
      marginBottom={1}
    >
      <Box justifyContent="space-between" gap={2}>
        <Box gap={1}>
          <Text bold color="cyan">
            UNDER THE HARNESS
          </Text>
          <Text dimColor>·</Text>
          <Text bold color={isMock ? 'yellow' : 'green'}>
            {provider || 'connecting...'}
          </Text>
          {model ? <Text dimColor>({model})</Text> : null}
        </Box>
        <Box gap={1}>
          <Text dimColor>tools:</Text>
          <Text color="magenta">{toolCount}</Text>
        </Box>
      </Box>
      <Box justifyContent="space-between" gap={2}>
        <Box gap={1}>
          <Text color="blue">[{bar}]</Text>
          <Text dimColor>
            {sessionTokens}/{tokenBudget} tok
          </Text>
        </Box>
        <Text dimColor>
          Ctrl+D payloads: <Text color={showDetails ? 'green' : 'gray'}>{showDetails ? 'ON' : 'OFF'}</Text>
        </Text>
      </Box>
      <Box>
        <Text dimColor>Commands: /tools · /clear · /details · /quit · ↑/↓ history</Text>
      </Box>
    </Box>
  )
}
