import type { GlossaryEntry } from './types'

/** Terms introduced in Topic 11. */
export const SAFETY_TERMS = {
  'prompt-injection': {
    term: 'Prompt injection',
    definition:
      'Text that gets a model to follow instructions its developer or user didn’t give. Possible because instructions and data reach the model as the same kind of text.',
  },
  'indirect-injection': {
    term: 'Indirect prompt injection',
    definition:
      'Instructions hidden in content the agent reads while working, such as a web page, an email, a file or a tool description, rather than typed by the user.',
  },
  jailbreak: {
    term: 'Jailbreak',
    definition:
      'A prompt written to get a model to ignore its own safety training, for example through role-play or a long, convincing setup. Usually typed by the user directly.',
  },
  'lethal-trifecta': {
    term: 'Lethal trifecta',
    definition:
      'Simon Willison’s name for the dangerous combination: access to private data, exposure to untrusted content, and a way to send data out. Remove any one and injected text can’t steal data.',
  },
  exfiltration: {
    term: 'Exfiltration',
    definition:
      'Getting data out to an attacker, for example in an email, a web request, or an image link whose URL carries the data.',
  },
  spotlighting: {
    term: 'Spotlighting',
    definition:
      'Marking untrusted content so the model can tell it apart from instructions: wrapping it in tags, interleaving a marker character, or encoding it.',
  },
  'least-privilege': {
    term: 'Least privilege',
    definition:
      'Give each tool and credential only the access its job needs: read-only where reading is enough, one folder instead of the disk, one API scope instead of all of them.',
  },
  'agent-identity': {
    term: 'Agent identity',
    definition:
      'A distinct identity for each agent, and often each run, so its credentials, permissions, rate limits and log entries are its own rather than borrowed from a user or shared with other agents.',
  },
  'jit-access': {
    term: 'Just-in-time access',
    definition:
      'Granting a permission only when a task needs it: narrow in scope, for one run, expiring after minutes. The opposite of standing access, where permissions are held all the time.',
  },
  guardrail: {
    term: 'Guardrail',
    definition:
      'A check in the harness around the model: on what comes in, on each tool call, on what goes out, or on how much is spent. It runs whatever the model decides.',
  },
  'dual-llm': {
    term: 'Dual LLM pattern',
    definition:
      'A privileged model that plans and calls tools but never sees untrusted text, and a quarantined model that reads that text but has no tools. Code passes references between them.',
  },
  pii: {
    term: 'Personal data (PII)',
    definition:
      'Personally identifiable information: names, email addresses, phone numbers, account and card numbers, health details, anything that identifies a person.',
  },
  'graceful-degradation': {
    term: 'Graceful degradation',
    definition:
      'When part of the system fails, doing less instead of failing completely or making something up: a narrower answer, a handoff to a person, or a clear message about what didn’t work.',
  },
} satisfies Record<string, GlossaryEntry>
