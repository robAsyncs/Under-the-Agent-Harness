import type { Scenario } from '../../types'
import { ctx } from './ctx'

const SYSTEM =
  'You are a coding agent working in a repository. Tools: run_tests, read_file, edit_file, task (delegate a search to a subagent). edit_file needs the user\'s approval. Verify every change by running the tests.'

const REQUEST = 'parseDate crashes on bad input. Make it throw a clear error and update every caller to handle it.'

const BRIEF =
  'List every call site of parseDate in this repo. For each, give file:line and whether it already handles a thrown error. Reply in under 150 words.'

const CALLERS = `3 callers:
- src/api/events.ts:42, no error handling
- src/import/csv.ts:17, wrapped in try/catch
- src/ui/DatePicker.tsx:88, no error handling`

const EDITS = [
  { path: 'src/date.ts', change: 'throw new Error(`Invalid date: "${s}"`) when s is not YYYY-MM-DD' },
  { path: 'src/api/events.ts', change: 'let the error propagate' },
  { path: 'src/ui/DatePicker.tsx', change: 'catch and show an inline error' },
]

const REJECTION =
  'User rejected src/api/events.ts: "Catch the error and return a 400, don\'t let it crash the handler." The other 2 edits were approved and applied.'

const REVISED = { path: 'src/api/events.ts', change: 'catch the error and return 400 { error: message }' }

const PASS_OUTPUT = 'PASS  src/date.test.ts\nPASS  src/api/events.test.ts\n\nTests: 19 passed'

const DRAFT = 'Done. parseDate now throws on bad input and the callers handle it. Tests pass.'

const SUMMARY =
  'Done. `parseDate` now throws `Invalid date: "<input>"` for anything that isn\'t YYYY-MM-DD. Callers: the events API returns a 400 with that message, DatePicker shows it inline, and the CSV importer already had a try/catch. 19 tests pass.'

export const supervised: Scenario = {
  id: 'supervised',
  title: 'Supervised coding agent',
  tagline: 'Guardrails, a subagent, an approval gate and a self-review in one run.',
  steps: [
    {
      kind: 'system_prompt',
      from: 'agent',
      to: 'llm',
      label: 'inject system prompt',
      note: 'The prompt says edits need approval, but it is the harness that enforces it.',
      payload: { system: SYSTEM },
      context: ctx('system', 'System prompt', SYSTEM),
    },
    {
      kind: 'user_prompt',
      from: 'user',
      to: 'agent',
      label: '"Make parseDate throw…"',
      note: 'A change that touches several files the agent hasn’t seen yet.',
      payload: { role: 'user', content: REQUEST },
    },
    {
      kind: 'guardrail',
      from: 'agent',
      to: 'agent',
      label: 'input check: pass',
      note: 'Before the model sees the message, the harness scans it for secrets and off-limits requests.',
      payload: { checks: { secrets: 'none found', pii: 'none found', in_scope: true }, decision: 'pass' },
      context: ctx('user', '"Make parseDate throw…"', REQUEST),
    },
    {
      kind: 'llm_request',
      from: 'agent',
      to: 'llm',
      label: 'messages.create()',
      note: 'Tools: run_tests, read_file, edit_file, task.',
    },
    {
      kind: 'planning',
      from: 'llm',
      to: 'llm',
      label: 'plan: find callers first',
      note: 'The model doesn’t know where parseDate is used, and searching could take many file reads.',
      payload: '1. Delegate: find every caller\n2. Edit parseDate and the callers\n3. Run the tests\n4. Check the result against the request',
    },
    {
      kind: 'tool_selection',
      from: 'llm',
      to: 'agent',
      label: 'tool_use: task',
      note: 'Rather than grep and read files itself, the model delegates the search.',
      payload: { type: 'tool_use', id: 'toolu_01', name: 'task', input: { description: 'Find parseDate callers', prompt: BRIEF } },
      context: ctx('assistant', 'tool_use task (find callers)', BRIEF),
    },
    {
      kind: 'subagent',
      from: 'agent',
      to: 'subagent',
      label: 'spawn with brief',
      note: 'A fresh agent loop with an empty history and read-only tools. The brief is all it knows.',
      payload: { system: 'You are a code search agent. Tools: grep, read_file.', messages: [{ role: 'user', content: BRIEF }] },
    },
    {
      kind: 'subagent',
      from: 'subagent',
      to: 'subagent',
      label: 'grep + read 9 files',
      note: 'The subagent runs its own loop. Its ~38k tokens of search results stay in its own context window.',
      payload: '$ grep -rn "parseDate(" src\n… 11 matches in 9 files\nread_file × 9 (~38,000 tokens), 6 matches are tests or re-exports',
    },
    {
      kind: 'subagent',
      from: 'subagent',
      to: 'agent',
      label: 'summary (380 tokens)',
      note: 'Only the answer comes back, as the result of the task tool.',
      payload: CALLERS,
    },
    {
      kind: 'observe',
      from: 'agent',
      to: 'llm',
      label: 'summary → model',
      note: 'The orchestrator’s context grows by a few hundred tokens, not 38k.',
      context: ctx('tool_result', 'subagent: 3 callers', CALLERS),
    },
    {
      kind: 'tool_selection',
      from: 'llm',
      to: 'agent',
      label: 'tool_use: edit_file ×3',
      note: 'The model proposes all three edits at once.',
      payload: EDITS.map((input, i) => ({ type: 'tool_use', id: `toolu_0${i + 2}`, name: 'edit_file', input })),
      context: ctx('assistant', 'tool_use edit_file ×3', EDITS),
    },
    {
      kind: 'guardrail',
      from: 'agent',
      to: 'agent',
      label: 'tool check: needs approval',
      note: 'Paths are inside the repo and none are secrets, so the edits are allowed. edit_file writes, so it needs a person.',
      payload: { tool: 'edit_file', paths_ok: true, policy: { read_file: 'allow', run_tests: 'allow', edit_file: 'ask', 'shell:rm': 'deny' }, decision: 'ask' },
    },
    {
      kind: 'approval',
      from: 'agent',
      to: 'user',
      label: 'approve 3 edits?',
      note: 'The loop pauses. Nothing has been written yet.',
      payload: EDITS,
    },
    {
      kind: 'approval',
      from: 'user',
      to: 'agent',
      label: 'approve 2, reject 1',
      note: 'The user wants the API to return a 400 instead of crashing.',
      payload: { approved: ['src/date.ts', 'src/ui/DatePicker.tsx'], rejected: { 'src/api/events.ts': 'Catch the error and return a 400.' } },
    },
    {
      kind: 'tool_call',
      from: 'agent',
      to: 'tools',
      label: 'edit_file ×2',
      note: 'Only the approved edits run.',
    },
    {
      kind: 'tool_result',
      from: 'tools',
      to: 'agent',
      label: 'ok: 2 files changed',
      note: 'Both edits applied.',
      payload: { ok: true, files: ['src/date.ts', 'src/ui/DatePicker.tsx'] },
    },
    {
      kind: 'observe',
      from: 'agent',
      to: 'llm',
      label: 'results + rejection → model',
      note: 'The rejection is a tool result like any other, with the user’s reason attached.',
      context: ctx('tool_result', '2 applied, 1 rejected with reason', REJECTION),
    },
    {
      kind: 'tool_selection',
      from: 'llm',
      to: 'agent',
      label: 'tool_use: edit_file (revised)',
      note: 'The model follows the feedback.',
      payload: { type: 'tool_use', id: 'toolu_05', name: 'edit_file', input: REVISED },
      context: ctx('assistant', 'tool_use edit_file (revised)', REVISED),
    },
    {
      kind: 'approval',
      from: 'agent',
      to: 'user',
      label: 'approve revised edit?',
      note: 'Same gate, second try.',
      payload: REVISED,
    },
    {
      kind: 'approval',
      from: 'user',
      to: 'agent',
      label: 'approved',
      note: 'The user accepts.',
      payload: { approved: ['src/api/events.ts'] },
    },
    {
      kind: 'tool_call',
      from: 'agent',
      to: 'tools',
      label: 'edit_file(src/api/events.ts)',
      note: 'The revised edit is written.',
    },
    {
      kind: 'observe',
      from: 'agent',
      to: 'llm',
      label: 'edit ok → model',
      note: 'Applied.',
      context: ctx('tool_result', 'edit ok', { ok: true }),
    },
    {
      kind: 'tool_selection',
      from: 'llm',
      to: 'agent',
      label: 'tool_use: run_tests',
      note: 'run_tests is read-only, so it runs without approval.',
      payload: { type: 'tool_use', id: 'toolu_06', name: 'run_tests', input: {} },
      context: ctx('assistant', 'tool_use run_tests', {}),
    },
    {
      kind: 'tool_call',
      from: 'agent',
      to: 'tools',
      label: '$ npx vitest',
      note: 'The full suite this time, since several files changed.',
    },
    {
      kind: 'observe',
      from: 'agent',
      to: 'llm',
      label: '19 passed → model',
      note: 'Evidence the change works.',
      payload: PASS_OUTPUT,
      context: ctx('tool_result', 'tests pass', PASS_OUTPUT),
    },
    {
      kind: 'reflection',
      from: 'llm',
      to: 'llm',
      label: 'critique draft answer',
      note: 'Before replying, the model checks its draft against the original request.',
      payload: `Draft: "${DRAFT}"\nRequest asked for a clear error and every caller handled.\n- Draft doesn't say what the error message is.\n- "Callers handle it" hides that the API now returns 400, a behaviour change the user should know about.\n- csv.ts was already handled; say so, or the user will wonder.\n→ Revise.`,
    },
    {
      kind: 'final_response',
      from: 'llm',
      to: 'agent',
      label: 'stop_reason: end_turn',
      note: 'The revised answer.',
      context: ctx('assistant', 'summary of change', SUMMARY),
    },
    {
      kind: 'guardrail',
      from: 'agent',
      to: 'agent',
      label: 'output check: pass',
      note: 'One last scan before the user sees it: no secrets, keys or file contents that shouldn’t leave the repo.',
      payload: { checks: { secrets: 'none found', pii: 'none found' }, decision: 'pass' },
    },
    {
      kind: 'final_response',
      from: 'agent',
      to: 'user',
      label: '"Done: throws, API returns 400"',
      note: 'Three guardrail checks, two approval pauses, one subagent and one self-review. The subagent kept 38k tokens out of the meter.',
      payload: SUMMARY,
    },
  ],
}
