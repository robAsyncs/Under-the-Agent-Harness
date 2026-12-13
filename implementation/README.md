# Python CLI Agent (`implementation/`)

A zero-dependency, from-scratch Python agent loop built without external agent frameworks so every harness step (`system_prompt` → `llm_request` → `tool_selection` → `tool_call` → `tool_result` → `observe` → `final_response`) is visible in the terminal.

## Quickstart

### 1. Interactive React Ink TUI (recommended)

```bash
cd implementation/cli
npm install
npm start
```

Or run a single prompt with expanded step payloads (`--details`):

```bash
cd implementation/cli
npm start -- --provider mock --details -p "What's the weather in Lisbon? Also calculate 18 * 1.8 + 32."
```

Interactive TUI controls:
- Type a prompt and press `Enter` (use `↑` / `↓` for prompt history)
- `Ctrl+D` or `/details` — toggle detailed harness notes and JSON payloads
- `/tools` — toggle the registered Python tools panel
- `/clear` — reset conversation history and token meter
- `/quit` or `Ctrl+C` — exit

### 2. Plain Python CLI

Run directly with Python 3.11+ from inside `implementation/`:

```bash
cd implementation

# Offline mock mode (no API key needed)
python3 -m agent --provider mock -p "What's the weather in Lisbon? Also calculate 18 * 1.8 + 32."

# Interactive REPL (auto-detects ANTHROPIC_API_KEY or OPENAI_API_KEY, falls back to mock)
python3 -m agent
```

To use a real LLM API, copy `.env.example` to `.env` and set `ANTHROPIC_API_KEY` (or `OPENAI_API_KEY`):

```bash
cp .env.example .env
python3 -m agent --provider anthropic -p "Search the docs for agent loop and summarize the core pattern."
```

## Included Tools

| Tool | Purpose |
| --- | --- |
| `calculator` | Safe AST-based arithmetic evaluator (`+`, `-`, `*`, `/`, `**`, `sqrt`, etc.; no `eval()`). |
| `get_weather` | Structured weather lookup (mock forecasts for learning/testing). |
| `search_docs` | Keyword search across `.md` files in this repository. |
| `save_note` | Saves sanitized markdown notes inside `implementation/notes/`. |

## Trace Export

Pass `--save-trace trace.json` to export the step-by-step run in a JSON shape aligned with `webapp/src/types.ts`.

## Running Tests

```bash
cd implementation
python3 -m unittest discover -s tests -v
```
