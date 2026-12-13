"""The core agent loop: think -> act -> observe -> repeat."""

from __future__ import annotations

import json
from dataclasses import dataclass, field
from typing import Callable

from .providers import LLMProvider
from .tools import ToolRegistry
from .types import Message, TokenUsage, ToolCall, ToolResult, TraceStep

DEFAULT_SYSTEM_PROMPT = (
    "You are a concise, practical assistant running inside an explicit Python agent harness. "
    "Use the provided tools when you need computation, live/mock weather data, repository doc search, "
    "or to save a note. Stop and answer directly once you have enough information."
)


@dataclass
class RunResult:
    """Final output, updated history, trace steps, and cumulative usage from an agent run."""

    answer: str
    messages: list[Message] = field(default_factory=list)
    steps: list[TraceStep] = field(default_factory=list)
    iterations: int = 0
    total_input_tokens: int = 0
    total_output_tokens: int = 0
    stop_reason: str = "end_turn"

    @property
    def total_tokens(self) -> int:
        return self.total_input_tokens + self.total_output_tokens


def _call_signature(call: ToolCall) -> tuple[str, str]:
    """Canonical signature to detect repeated identical tool calls."""
    return (call.name, json.dumps(call.arguments, sort_keys=True))


class AgentLoop:
    """Executes a multi-turn tool-using agent loop with loop guards and full tracing."""

    def __init__(
        self,
        provider: LLMProvider,
        registry: ToolRegistry,
        *,
        system_prompt: str = DEFAULT_SYSTEM_PROMPT,
        max_iterations: int = 10,
        max_total_tokens: int = 40_000,
        max_tokens_per_turn: int = 1024,
        on_step: Callable[[TraceStep], None] | None = None,
    ) -> None:
        self.provider = provider
        self.registry = registry
        self.system_prompt = system_prompt
        self.max_iterations = max_iterations
        self.max_total_tokens = max_total_tokens
        self.max_tokens_per_turn = max_tokens_per_turn
        self.on_step = on_step

    def _emit(self, steps: list[TraceStep], step: TraceStep) -> None:
        steps.append(step)
        if self.on_step is not None:
            self.on_step(step)

    def run(self, user_prompt: str, history: list[Message] | None = None) -> RunResult:
        """Run one user turn through the loop until completion or a safety stop."""
        messages: list[Message] = list(history) if history else []
        steps: list[TraceStep] = []
        tool_schemas = self.registry.schemas()
        seen_signatures: dict[tuple[str, str], int] = {}

        total_in = 0
        total_out = 0

        if not history:
            self._emit(
                steps,
                TraceStep(
                    kind="system_prompt",
                    source="agent",
                    target="llm",
                    label="inject system prompt",
                    note="The harness sets system instructions and attaches tool schemas on every API call.",
                    payload={"system": self.system_prompt, "tools": [t["name"] for t in tool_schemas]},
                ),
            )

        messages.append(Message(role="user", text=user_prompt))
        self._emit(
            steps,
            TraceStep(
                kind="user_prompt",
                source="user",
                target="agent",
                label=user_prompt[:48] + ("..." if len(user_prompt) > 48 else ""),
                note="User sends a prompt to the harness.",
                payload={"role": "user", "content": user_prompt},
            ),
        )

        for iteration in range(1, self.max_iterations + 1):
            self._emit(
                steps,
                TraceStep(
                    kind="llm_request",
                    source="agent",
                    target="llm",
                    label=f"create_message() [turn {iteration}]",
                    note=f"Sending {len(messages)} message(s) and {len(tool_schemas)} tool schema(s) to {self.provider.model}.",
                    payload={"model": self.provider.model, "message_count": len(messages)},
                ),
            )

            response = self.provider.create_message(
                system=self.system_prompt,
                messages=messages,
                tools=tool_schemas,
                max_tokens=self.max_tokens_per_turn,
            )
            total_in += response.usage.input_tokens
            total_out += response.usage.output_tokens

            if response.stop_reason != "tool_use" or not response.tool_calls:
                final_text = response.text or "(No text returned by model.)"
                messages.append(Message(role="assistant", text=final_text))
                self._emit(
                    steps,
                    TraceStep(
                        kind="final_response",
                        source="agent",
                        target="user",
                        label="end_turn",
                        note="Model returned a final answer without requesting more tools.",
                        payload={"content": final_text, "usage": _usage_dict(response.usage)},
                        tokens=response.usage.total_tokens,
                    ),
                )
                return RunResult(
                    answer=final_text,
                    messages=messages,
                    steps=steps,
                    iterations=iteration,
                    total_input_tokens=total_in,
                    total_output_tokens=total_out,
                    stop_reason=response.stop_reason,
                )

            # Record assistant tool_use turn in history.
            messages.append(Message(role="assistant", text=response.text, tool_calls=response.tool_calls))
            self._emit(
                steps,
                TraceStep(
                    kind="tool_selection",
                    source="llm",
                    target="agent",
                    label="tool_use: " + ", ".join(tc.name for tc in response.tool_calls),
                    note=f"Model stopped with stop_reason='tool_use' requesting {len(response.tool_calls)} tool(s).",
                    payload=[{"id": tc.id, "name": tc.name, "input": tc.arguments} for tc in response.tool_calls],
                    tokens=response.usage.total_tokens,
                ),
            )

            # Loop-breaker: detect repeated identical tool calls.
            repeated = False
            for tc in response.tool_calls:
                sig = _call_signature(tc)
                seen_signatures[sig] = seen_signatures.get(sig, 0) + 1
                if seen_signatures[sig] >= 3:
                    repeated = True
                    break

            if repeated:
                msg = "Stopped: detected repeated identical tool calls without progress."
                self._emit(
                    steps,
                    TraceStep(
                        kind="guardrail",
                        source="agent",
                        target="user",
                        label="loop breaker triggered",
                        note=msg,
                    ),
                )
                return RunResult(
                    answer=msg,
                    messages=messages,
                    steps=steps,
                    iterations=iteration,
                    total_input_tokens=total_in,
                    total_output_tokens=total_out,
                    stop_reason="repeated_tool_call",
                )

            # Execute each requested tool and collect tool_result blocks.
            results: list[ToolResult] = []
            for tc in response.tool_calls:
                self._emit(
                    steps,
                    TraceStep(
                        kind="tool_call",
                        source="agent",
                        target="tools",
                        label=f"{tc.name}({json.dumps(tc.arguments)})",
                        note="The harness executes the requested Python tool.",
                        payload={"name": tc.name, "input": tc.arguments},
                    ),
                )
                result = self.registry.execute(tc)
                results.append(result)
                self._emit(
                    steps,
                    TraceStep(
                        kind="tool_result",
                        source="tools",
                        target="agent",
                        label=("ERROR: " if result.is_error else "") + result.content[:60],
                        note="Tool execution completed; harness captures result (or actionable error).",
                        payload={"tool": result.name, "is_error": result.is_error, "content": result.content},
                    ),
                )

            messages.append(Message(role="user", tool_results=results))
            self._emit(
                steps,
                TraceStep(
                    kind="observe",
                    source="agent",
                    target="llm",
                    label=f"{len(results)} tool_result(s) -> history",
                    note="Appended tool_result message(s) to history for the next model turn.",
                ),
            )

            if total_in + total_out >= self.max_total_tokens:
                msg = f"Stopped: token budget exceeded ({total_in + total_out} >= {self.max_total_tokens})."
                self._emit(
                    steps,
                    TraceStep(
                        kind="guardrail",
                        source="agent",
                        target="user",
                        label="token budget reached",
                        note=msg,
                    ),
                )
                return RunResult(
                    answer=msg,
                    messages=messages,
                    steps=steps,
                    iterations=iteration,
                    total_input_tokens=total_in,
                    total_output_tokens=total_out,
                    stop_reason="token_budget",
                )

        msg = f"Stopped: reached max_iterations ({self.max_iterations}) before the model finished."
        self._emit(
            steps,
            TraceStep(
                kind="guardrail",
                source="agent",
                target="user",
                label="max iterations reached",
                note=msg,
            ),
        )
        return RunResult(
            answer=msg,
            messages=messages,
            steps=steps,
            iterations=self.max_iterations,
            total_input_tokens=total_in,
            total_output_tokens=total_out,
            stop_reason="max_iterations",
        )


def _usage_dict(usage: TokenUsage) -> dict[str, int]:
    return {
        "input_tokens": usage.input_tokens,
        "output_tokens": usage.output_tokens,
        "total_tokens": usage.total_tokens,
    }
