# TODO

## Live mode (real Claude API)

- [ ] Decide where the API key lives. Recommended: a small local Node/Express proxy that reads
      `ANTHROPIC_API_KEY` from `.env`, so the key never reaches the browser.
- [ ] Implement a real agent loop (`messages.create` → handle `tool_use` → run tool → send
      `tool_result` → repeat until `end_turn`) with a few safe mock tools (weather, calculator,
      doc search).
- [ ] Convert each API event into a `Step` so the existing `Timeline`, `StepDetail`, and
      `ContextWindow` render live runs unchanged.
- [ ] Show real token usage from the API response in the context window meter.
- [ ] UI: "Simulated / Live" toggle + free-text prompt input.

## Agent lifecycle page

- [ ] **A full-page walkthrough of an agent's whole lifecycle**, from session start to finish,
      covering every kind of operation an agent can do. Roughly in order: a new session starts and
      loads the system prompt, global and project instructions (CLAUDE.md) and the list of
      available skills and tools; the user sends a message; the agent decides whether a skill
      fits the request and loads it only then; it plans; then it reads and searches files, runs
      scripts and shell commands, makes web requests, calls MCP tools, starts subagents, reads and
      writes memory, asks for permission or approval, compacts its context when it fills, and
      gives the final response. Show what enters the context window at each step. Could sit next
      to the System page (`/system`) and reuse the `Step` / `Timeline` / `ContextWindow` pieces.

## Content gaps

Topics and sections the outline leaves out or only mentions in passing.

- [ ] **Agent Skills / progressive disclosure**: loading instructions and scripts only when a task
      needs them. Today the only related mention is Voyager's skill library (Topics 6 and 7).
- [ ] **Context engineering**: named in Topics 5 and 6 but never taught. A section that ties
      compaction, tool-result trimming, subagents and retrieval together under one context budget.
- [ ] **Extended thinking in the API**: Topic 2 explains reasoning models, but nothing shows how to
      enable thinking, set its budget, or pass thinking blocks back during tool use.
- [ ] **Server-side tools**: code execution, web search and tool search, which run on the
      provider's side instead of in the harness. Contrast with the client-side tools in Topic 4.
- [ ] **Shipping an agent to users**: streaming progress to a UI, showing tool calls, letting users
      interrupt, auth, and per-user cost limits. The final project asks learners to deploy, but no
      topic covers how.
- [ ] **When the agent decides to stop (Topic 5)**: the stopping-conditions list covers the
      harness side (`end_turn`, `max_iterations`, budget, repeated errors), but not how the model
      itself judges it has enough. Cover deciding whether another search would change the answer
      (diminishing returns, new results repeating old ones), checking the result against the
      original question, prompting for an explicit "done" criterion, and the two failure modes:
      stopping too early on a partial answer vs. searching forever.
- [ ] **Grep / agentic search**: how coding agents find code with `grep`, glob and file reads
      in a loop instead of a vector index. Contrast with RAG in Topic 6: no embeddings to keep
      fresh, exact matches, but more tool calls and tokens per search. Cover regex basics, narrowing
      by path and file type, and why it is a good job for a subagent.
- [ ] **Voice and realtime agents** (optional): mentioned once, never covered.
