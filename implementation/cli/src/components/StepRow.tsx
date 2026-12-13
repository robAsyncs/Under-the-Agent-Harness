import { Box, Text } from 'ink'
import type { TraceStep } from '../types.js'

const KIND_STYLE: Record<string, { color: string; badge: string }> = {
  system_prompt: { color: 'gray', badge: 'SYS' },
  user_prompt: { color: 'white', badge: 'USR' },
  llm_request: { color: 'cyan', badge: 'REQ' },
  tool_selection: { color: 'magenta', badge: 'SEL' },
  tool_call: { color: 'yellow', badge: 'RUN' },
  tool_result: { color: 'blue', badge: 'RES' },
  observe: { color: 'cyan', badge: 'OBS' },
  final_response: { color: 'green', badge: 'END' },
  guardrail: { color: 'red', badge: 'HLT' },
}

function formatPayload(payload: unknown): string {
  if (typeof payload === 'string') return payload
  try {
    const raw = JSON.stringify(payload, null, 2)
    const lines = raw.split('\n')
    if (lines.length > 8) {
      return [...lines.slice(0, 8), '  ...'].join('\n')
    }
    return raw
  } catch {
    return String(payload)
  }
}

interface StepRowProps {
  step: TraceStep
  showDetails: boolean
}

export function StepRow({ step, showDetails }: StepRowProps) {
  const style = KIND_STYLE[step.kind] ?? { color: 'white', badge: 'STP' }
  const isError = step.kind === 'tool_result' && step.label.startsWith('ERROR:')
  const badgeColor = isError ? 'red' : style.color
  const tokens = step.context?.tokens

  return (
    <Box flexDirection="column" marginLeft={1}>
      <Box gap={1}>
        <Text bold color={badgeColor}>
          [{style.badge}]
        </Text>
        <Text dimColor>
          {step.from}→{step.to}
        </Text>
        <Text color={isError ? 'red' : undefined}>{step.label}</Text>
        {tokens ? <Text dimColor>({tokens} tok)</Text> : null}
      </Box>
      {showDetails ? (
        <Box flexDirection="column" marginLeft={6} marginBottom={0}>
          <Text dimColor italic>
            {step.note}
          </Text>
          {step.payload !== undefined ? (
            <Text color="gray">{formatPayload(step.payload)}</Text>
          ) : null}
        </Box>
      ) : null}
    </Box>
  )
}
