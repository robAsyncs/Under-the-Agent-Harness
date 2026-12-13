import type { ActionKind, Concept } from '../types'

/** Every kind of step an agent run can take, as the Playground labels and colours it. */
export const CONCEPTS: Concept[] = [
  // ─── Core loop ────────────────────────────────────────────────
  { kind: 'system_prompt', title: 'System prompt injection', category: 'core' },
  { kind: 'user_prompt', title: 'User prompt', category: 'core' },
  { kind: 'llm_request', title: 'LLM request', category: 'core' },
  { kind: 'reasoning', title: 'Reasoning', category: 'core' },
  { kind: 'final_response', title: 'Final response', category: 'core' },
  // ─── Planning & tools ─────────────────────────────────────────
  { kind: 'planning', title: 'Planning', category: 'planning' },
  { kind: 'tool_selection', title: 'Tool selection', category: 'planning' },
  { kind: 'tool_call', title: 'Tool execution', category: 'planning' },
  { kind: 'tool_result', title: 'Tool result', category: 'planning' },
  { kind: 'observe', title: 'Observe (loop back)', category: 'planning' },
  // ─── Memory & retrieval ───────────────────────────────────────
  { kind: 'memory_read', title: 'Memory read', category: 'memory' },
  { kind: 'memory_write', title: 'Memory write', category: 'memory' },
  { kind: 'retrieval', title: 'Retrieval (RAG)', category: 'memory' },
  { kind: 'context_management', title: 'Context management', category: 'memory' },
  // ─── Advanced ─────────────────────────────────────────────────
  { kind: 'subagent', title: 'Subagent', category: 'advanced' },
  { kind: 'reflection', title: 'Reflection', category: 'advanced' },
  { kind: 'guardrail', title: 'Guardrail', category: 'advanced' },
  { kind: 'approval', title: 'Human-in-the-loop approval', category: 'advanced' },
]

export const CONCEPT_BY_KIND = Object.fromEntries(CONCEPTS.map((c) => [c.kind, c])) as Record<
  ActionKind,
  Concept
>
