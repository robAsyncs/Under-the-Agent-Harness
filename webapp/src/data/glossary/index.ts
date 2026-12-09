import { ADVANCED_ARCHITECTURES_TERMS } from './advanced-architectures'
import { AGENT_LOOP_TERMS } from './agent-loop'
import { CORE_TERMS } from './core'
import { EVALUATION_TERMS } from './evaluation'
import { FRAMEWORKS_AND_PROTOCOLS_TERMS } from './frameworks-and-protocols'
import { HOW_LLMS_WORK_TERMS } from './how-llms-work'
import { LLM_APIS_TERMS } from './llm-apis'
import { MEMORY_AND_RAG_TERMS } from './memory-and-rag'
import { MULTI_AGENT_TERMS } from './multi-agent'
import { RECURSIVE_SELF_IMPROVEMENT_TERMS } from './recursive-self-improvement'
import { SAFETY_TERMS } from './safety'
import { TOOL_USE_TERMS } from './tool-use'
import { TRAINING_AND_SERVING_TERMS } from './training-and-serving'
import { TRUST_AND_LEARNING_TERMS } from './trust-and-learning'
import type { GlossaryEntry } from './types'

export type { GlossaryEntry } from './types'

/** Short definitions shown in popovers when a highlighted term is clicked. One file per topic. */
export const GLOSSARY = {
  ...CORE_TERMS,
  ...HOW_LLMS_WORK_TERMS,
  ...LLM_APIS_TERMS,
  ...TOOL_USE_TERMS,
  ...AGENT_LOOP_TERMS,
  ...MEMORY_AND_RAG_TERMS,
  ...ADVANCED_ARCHITECTURES_TERMS,
  ...MULTI_AGENT_TERMS,
  ...FRAMEWORKS_AND_PROTOCOLS_TERMS,
  ...EVALUATION_TERMS,
  ...SAFETY_TERMS,
  ...TRUST_AND_LEARNING_TERMS,
  ...TRAINING_AND_SERVING_TERMS,
  ...RECURSIVE_SELF_IMPROVEMENT_TERMS,
} satisfies Record<string, GlossaryEntry>

export type GlossaryId = keyof typeof GLOSSARY

/** Terms each topic introduces, by topic id. Used by topic search. */
export const TERMS_BY_TOPIC: Record<string, Record<string, GlossaryEntry>> = {
  'language-to-agents': CORE_TERMS,
  'how-llms-work': HOW_LLMS_WORK_TERMS,
  'llm-apis': LLM_APIS_TERMS,
  'tool-use': TOOL_USE_TERMS,
  'agent-loop': AGENT_LOOP_TERMS,
  'memory-and-rag': MEMORY_AND_RAG_TERMS,
  'advanced-architectures': ADVANCED_ARCHITECTURES_TERMS,
  'multi-agent': MULTI_AGENT_TERMS,
  'frameworks-and-protocols': FRAMEWORKS_AND_PROTOCOLS_TERMS,
  evaluation: EVALUATION_TERMS,
  safety: SAFETY_TERMS,
  'trust-and-learning': TRUST_AND_LEARNING_TERMS,
  'training-and-serving': TRAINING_AND_SERVING_TERMS,
  'recursive-self-improvement': RECURSIVE_SELF_IMPROVEMENT_TERMS,
}
