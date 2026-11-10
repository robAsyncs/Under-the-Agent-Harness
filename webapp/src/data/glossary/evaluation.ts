import type { GlossaryEntry } from './types'

/** Terms introduced in Topic 10. */
export const EVALUATION_TERMS = {
  eval: {
    term: 'Eval',
    definition:
      'A repeatable test of an AI system: a set of tasks, a way to run the system on each, and a grader that scores the results. The AI version of a test suite.',
  },
  'eval-dataset': {
    term: 'Eval dataset',
    definition:
      'The tasks an eval runs, each with what counts as success: an exact answer, a check to run, or a rubric. Best built from real requests and real failures.',
  },
  'code-grader': {
    term: 'Code-based grader',
    definition:
      'A check written in ordinary code: exact match, a number within a range, a regular expression, a test suite that passes, a file that exists. Fast, cheap and repeatable.',
  },
  'llm-judge': {
    term: 'LLM-as-judge',
    definition:
      'Using a model to grade another model’s output against a rubric. Handles open-ended answers that code can’t check, but has biases of its own and must be checked against people.',
  },
  rubric: {
    term: 'Rubric',
    definition:
      'The written criteria a grader applies: what a passing answer must contain, what it must not do, and how to decide borderline cases.',
  },
  'pass-at-k': {
    term: 'pass@k',
    definition:
      'The share of tasks solved at least once in k attempts. Measures what the system can do if you can retry or pick the best try.',
  },
  'pass-hat-k': {
    term: 'pass^k',
    definition:
      'The share of tasks solved in all k attempts, introduced by τ-bench. Measures reliability: what a user who asks the same thing k times can count on.',
  },
  trace: {
    term: 'Trace and span',
    definition:
      'A trace is the record of one run. It is made of spans, one per step (a model call, a tool call, a sub-agent), each with its inputs, outputs, timing, cost and parent.',
  },
  observability: {
    term: 'Observability',
    definition:
      'Being able to see what a system did and why from what it records. For agents: traces of every call, plus metrics such as success rate, cost and latency over time.',
  },
  'error-analysis': {
    term: 'Error analysis',
    definition:
      'Reading failed traces, writing down what went wrong in each, grouping the notes into categories and counting them, so you fix the most common failure first.',
  },
  regression: {
    term: 'Regression',
    definition:
      'Something that used to work and broke after a change. An eval rerun after every prompt, tool or model change is how you catch them.',
  },
  'model-routing': {
    term: 'Model routing',
    definition:
      'Sending each request to the cheapest model that handles it well: easy requests to a small, fast model and hard ones to a large one.',
  },
  'online-eval': {
    term: 'Online evaluation',
    definition:
      'Grading a sample of real production runs as they happen, with the same graders as offline evals, to catch problems the test set doesn’t cover.',
  },
} satisfies Record<string, GlossaryEntry>
