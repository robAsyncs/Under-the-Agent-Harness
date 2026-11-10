import type { GlossaryEntry } from './types'

/** Terms introduced in Topic 12. */
export const TRUST_AND_LEARNING_TERMS = {
  calibration: {
    term: 'Calibration',
    definition:
      'How well stated confidence matches reality. A calibrated model that says “80% sure” on a hundred answers gets about eighty of them right.',
  },
  'verbalized-confidence': {
    term: 'Verbalized confidence',
    definition:
      'Asking the model to state how sure it is, as a number or a word. Cheap, but chat models tend to say “90%” far more often than they are 90% right.',
  },
  'self-consistency': {
    term: 'Self-consistency',
    definition:
      'Sampling several answers to the same question and taking the most common one. How much the samples agree is also a usable confidence signal.',
  },
  'semantic-entropy': {
    term: 'Semantic entropy',
    definition:
      'A measure of uncertainty over meanings rather than wordings: sample several answers, group the ones that mean the same thing, and see how spread out the groups are.',
  },
  abstention: {
    term: 'Abstention',
    definition:
      'Choosing not to answer, or to ask or escalate, when confidence is too low. Trades coverage (how many questions get answered) for accuracy on the ones that do.',
  },
  'lesson-memory': {
    term: 'Lesson memory',
    definition:
      'Notes an agent writes after a task about what to do differently next time, retrieved on similar tasks later. Learning without changing the model’s weights.',
  },
  provenance: {
    term: 'Provenance',
    definition:
      'Where a piece of information came from: which agent wrote it, from which sources, and whether anyone checked it. Lets trust travel with the data.',
  },
  'memory-poisoning': {
    term: 'Memory poisoning',
    definition:
      'Getting false facts or hidden instructions saved into an agent’s long-term memory or a shared store, so they affect every later run that reads them.',
  },
  'prompt-worm': {
    term: 'Self-replicating prompt',
    definition:
      'Injected text that tells each agent reading it to copy it into whatever it writes next, so it spreads from agent to agent like a computer worm.',
  },
  'circuit-breaker': {
    term: 'Circuit breaker',
    definition:
      'An automatic stop: when error rates, costs or suspicious events cross a threshold, the system pauses an agent or a whole fleet until a person looks.',
  },
} satisfies Record<string, GlossaryEntry>
