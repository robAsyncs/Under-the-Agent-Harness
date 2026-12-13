"""JSON-lines stdio bridge so external UIs (like React Ink) can drive the Python agent loop."""

from __future__ import annotations

import json
import sys
from typing import Any, Sequence

from .cli import _select_provider
from .loop import AgentLoop
from .providers import ProviderError, load_env_file
from .tools import build_default_registry
from .types import Message, TraceStep


def _emit(event_type: str, **data: Any) -> None:
    payload = {"type": event_type, **data}
    sys.stdout.write(json.dumps(payload, ensure_ascii=False) + "\n")
    sys.stdout.flush()


def serve_stdio(argv: Sequence[str] | None = None) -> int:
    """Read JSON-lines commands from stdin and stream TraceStep/answer events to stdout."""
    import argparse

    load_env_file()
    parser = argparse.ArgumentParser(prog="python -m agent.stream")
    parser.add_argument("--provider", choices=["auto", "anthropic", "openai", "mock"], default="auto")
    parser.add_argument("--model", default=None)
    parser.add_argument("--max-steps", type=int, default=10)
    parser.add_argument("--max-tokens", type=int, default=40_000)
    args = parser.parse_args(argv)

    try:
        provider = _select_provider(args.provider, args.model)
    except (ProviderError, ValueError) as exc:
        _emit("error", message=str(exc))
        return 1

    registry = build_default_registry()
    history: list[Message] = []

    def on_step(step: TraceStep) -> None:
        _emit("step", step=step.to_dict())

    loop = AgentLoop(
        provider=provider,
        registry=registry,
        max_iterations=args.max_steps,
        max_total_tokens=args.max_tokens,
        on_step=on_step,
    )

    _emit(
        "ready",
        provider=provider.name,
        model=provider.model,
        tools=registry.schemas(),
    )

    for raw_line in sys.stdin:
        line = raw_line.strip()
        if not line:
            continue
        try:
            cmd = json.loads(line)
        except json.JSONDecodeError as exc:
            _emit("error", message=f"Invalid JSON command: {exc}")
            continue

        action = cmd.get("type")
        if action == "quit":
            break
        if action == "clear":
            history = []
            _emit("cleared")
            continue
        if action == "prompt":
            text = str(cmd.get("text", "")).strip()
            if not text:
                _emit("error", message="Prompt text cannot be empty.")
                continue
            try:
                result = loop.run(text, history=history)
            except ProviderError as exc:
                _emit("error", message=str(exc))
                continue
            history = result.messages
            _emit(
                "done",
                answer=result.answer,
                stop_reason=result.stop_reason,
                iterations=result.iterations,
                total_input_tokens=result.total_input_tokens,
                total_output_tokens=result.total_output_tokens,
                total_tokens=result.total_tokens,
            )
            continue

        _emit("error", message=f"Unknown command type: {action}")

    return 0


if __name__ == "__main__":
    raise SystemExit(serve_stdio())
