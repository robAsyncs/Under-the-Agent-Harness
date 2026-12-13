import { Box, Text } from 'ink'
import type { CompletedTurn } from '../types.js'
import { StepRow } from './StepRow.js'

interface TurnCardProps {
  turn: CompletedTurn
  showDetails: boolean
}

export function TurnCard({ turn, showDetails }: TurnCardProps) {
  return (
    <Box flexDirection="column" marginBottom={1}>
      <Box>
        <Text bold color="white">
          › {turn.prompt}
        </Text>
      </Box>
      <Box flexDirection="column" marginY={0}>
        {turn.steps.map((step, idx) => (
          <StepRow key={`${turn.id}-${idx}`} step={step} showDetails={showDetails} />
        ))}
      </Box>
      <Box
        flexDirection="column"
        borderStyle="single"
        borderColor="green"
        paddingX={1}
        marginTop={0}
      >
        <Text color="green" bold>
          assistant
        </Text>
        <Text>{turn.answer}</Text>
        <Text dimColor>
          stop={turn.stopReason} · turns={turn.iterations} · tokens={turn.totalTokens} (in={turn.inputTokens}, out=
          {turn.outputTokens})
        </Text>
      </Box>
    </Box>
  )
}
