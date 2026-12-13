"""CLI entrypoint and interactive REPL for the from-scratch Python agent."""

from __future__ import annotations

import argparse
import json
import os
import sys
from pathlib import Path
from typing import Sequence

from .loop import AgentLoop
from .providers import AnthropicProvider, LLMProvider, MockProvider, OpenAIProvider, ProviderError, load_env_file
from .tools import build_default_registry
from .types import Message, TraceStep


def _select_provider(provider_name: str, model: str | None) -> LLMProvider:
    if provider_name == "auto":
        if os.environ.get("ANTHROPIC_API_KEY"):
            provider_name = "anthropic"
        elif os.environ.get("OPENAI_API_KEY"):
            provider_name = "openai"
        else:
            provider_name = "mock"
            print("[info] No API key found in environment/.env; running in offline mock mode.", file=sys.stderr)

    if provider_name == "anthropic":
        return AnthropicProvider(model=model or "claude-sonnet-4-5")
    if provider_name == "openai":
        return OpenAIProvider(model=model or "gpt-4.1-mini")
    if provider_name == "mock":
        return MockProvider(model=model or "mock-harness-v1")
    raise ValueError(f"Unsupported provider: {provider_name}")


def _format_step(step: TraceStep) -> str:
    route = f"{step.source} -> {step.target}"
    tokens = f" ({step.tokens} tok)" if step.tokens else ""
    return f"  [{step.kind}] {route}: {step.label}{tokens}"


def _build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="python -m agent",
        description="Run the Under the Harness CLI agent loop (no external frameworks).",
    )
    parser.add_argument("-p", "--prompt", help="Run a single prompt and exit. Omit to start an interactive REPL.")
    parser.add_argument(
        "--provider",
        choices=["auto", "anthropic", "openai", "mock"],
        default="auto",
        help="LLM provider to use (default: auto-detect from env, fallback to mock).",
    )
    parser.add_argument("--model", help="Override the default model name for the chosen provider.")
    parser.add_argument("--max-steps", type=int, default=10, help="Maximum loop iterations per turn (default: 10).")
    parser.add_argument(
        "--max-tokens",
        type=int,
        default=40_000,
        help="Cumulative token budget per turn before stopping (default: 40000).",
    )
    parser.add_argument("-q", "--quiet", action="store_true", help="Hide the live harness trace steps.")
    parser.add_argument("--save-trace", type=Path, help="Write the run's trace steps as JSON to this path.")
    return parser


def main(argv: Sequence[str] | None = None) -> int:
    load_env_file()
    parser = _build_parser()
    args = parser.parse_args(argv)

    try:
        provider = _select_provider(args.provider, args.model)
    except (ProviderError, ValueError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    registry = build_default_registry()
    on_step = None if args.quiet else (lambda step: print(_format_step(step)))
    loop = AgentLoop(
        provider=provider,
        registry=registry,
        max_iterations=args.max_steps,
        max_total_tokens=args.max_tokens,
        on_step=on_step,
    )

    if args.prompt is not None:
        return _run_once(loop, args.prompt, args.save_trace)

    print(f"Under the Harness CLI ({provider.name}: {provider.model})")
    print("Commands: /tools, /clear, exit\n")
    history: list[Message] = []
    all_steps: list[TraceStep] = []

    while True:
        try:
            user_input = input("you> ").strip()
        except (EOFError, KeyboardInterrupt):
            print()
            break
        if not user_input:
            continue
        if user_input.lower() in {"exit", "quit"}:
            break
        if user_input == "/clear":
            history = []
            print("[cleared conversation history]\n")
            continue
        if user_input == "/tools":
            for schema in registry.schemas():
                print(f"  - {schema['name']}: {schema['description']}")
            print()
            continue

        try:
            result = loop.run(user_input, history=history)
        except ProviderError as exc:
            print(f"[provider error] {exc}\n", file=sys.stderr)
            continue

        history = result.messages
        all_steps.extend(result.steps)
        print(f"\nassistant> {result.answer}")
        print(
            f"[done: stop_reason={result.stop_reason}, turns={result.iterations}, "
            f"tokens={result.total_tokens} (in={result.total_input_tokens}, out={result.total_output_tokens})]\n"
        )

    if args.save_trace and all_steps:
        _write_trace(args.save_trace, all_steps)
    return 0


def _run_once(loop: AgentLoop, prompt: str, save_trace: Path | None) -> int:
    try:
        result = loop.run(prompt)
    except ProviderError as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1

    print(f"\nassistant> {result.answer}")
    print(
        f"[done: stop_reason={result.stop_reason}, turns={result.iterations}, "
        f"tokens={result.total_tokens} (in={result.total_input_tokens}, out={result.total_output_tokens})]"
    )
    if save_trace:
        _write_trace(save_trace, result.steps)
    return 0


def _write_trace(path: Path, steps: list[TraceStep]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = [step.to_dict() for step in steps]
    path.write_text(json.dumps(payload, indent=2) + "\n", encoding="utf-8")
    print(f"[trace saved to {path}]")


if __name__ == "__main__":
    raise SystemExit(main())
