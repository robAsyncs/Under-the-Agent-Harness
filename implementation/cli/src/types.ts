export type LaneId = 'user' | 'agent' | 'llm' | 'tools' | 'memory'

export interface TraceStep {
  kind: string
  from: LaneId
  to: LaneId
  label: string
  note: string
  payload?: unknown
  context?: {
    tokens?: number
  }
}

export interface ToolSchema {
  name: string
  description: string
  input_schema: Record<string, unknown>
}

export type StreamEvent =
  | { type: 'ready'; provider: string; model: string; tools: ToolSchema[] }
  | { type: 'step'; step: TraceStep }
  | {
      type: 'done'
      answer: string
      stop_reason: string
      iterations: number
      total_input_tokens: number
      total_output_tokens: number
      total_tokens: number
    }
  | { type: 'cleared' }
  | { type: 'error'; message: string }

export interface CompletedTurn {
  id: number
  prompt: string
  steps: TraceStep[]
  answer: string
  stopReason: string
  iterations: number
  inputTokens: number
  outputTokens: number
  totalTokens: number
}
