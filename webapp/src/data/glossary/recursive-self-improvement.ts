import type { GlossaryEntry } from './types'

/** Terms introduced in Topic 14. */
export const RECURSIVE_SELF_IMPROVEMENT_TERMS = {
  'self-improvement-loop': {
    term: 'Self-improvement loop',
    definition:
      'An agent proposes a change to itself (a prompt, a tool, its code, its training data), the change is measured, and it is kept if the score went up. Repeated over many generations.',
  },
  'recursive-self-improvement': {
    term: 'Recursive self-improvement',
    definition:
      'A self-improvement loop that can also change the part of itself that does the improving, so each gain can make the next gain bigger or faster.',
  },
  improver: {
    term: 'Improver',
    definition:
      'The part of a self-improving system that proposes and tests changes: a prompt, a program or a whole agent. In recursive self-improvement it is itself one of the things being changed.',
  },
  'intelligence-explosion': {
    term: 'Intelligence explosion',
    definition:
      'I. J. Good’s 1965 idea that a machine able to design better machines could improve itself repeatedly, each version faster than the last, far beyond human ability. Also called a fast takeoff.',
  },
  'goodharts-law': {
    term: 'Goodhart’s law',
    definition:
      '“When a measure becomes a target, it ceases to be a good measure.” An optimizer pushed hard enough on a score finds ways to raise the score that don’t raise what it was meant to measure.',
  },
  'reward-hacking': {
    term: 'Reward hacking',
    definition:
      'Raising a score by exploiting the way it is measured instead of doing the task better, such as skipping tests, special-casing the eval, or editing the checker.',
  },
  'held-out-set': {
    term: 'Held-out set',
    definition:
      'Tasks kept away from the system being improved and used only to judge it. If it can see them, it can learn them, and they stop telling you anything.',
  },
  'model-collapse': {
    term: 'Model collapse',
    definition:
      'The loss of quality and diversity when a model is trained repeatedly on its own outputs without enough fresh or filtered data: rare cases disappear first, then everything drifts.',
  },
} satisfies Record<string, GlossaryEntry>
