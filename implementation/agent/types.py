"""Normalized data structures for the agent harness and trace output."""

from __future__ import annotations

from dataclasses import asdict, dataclass, field
from typing import Any, Literal

Role = Literal["user", "assistant"]
StopReason = Literal["end_turn", "tool_use", "max_tokens", "error"]
LaneId = Literal["user", "agent", "llm", "tools", "memory"]


@dataclass(frozen=True)
class ToolCall:
    """A structured tool invocation requested by the model."""

    id: str
    name: str
    arguments: dict[str, Any]


@dataclass(frozen=True)
class ToolResult:
    """The result (or error) produced by executing a tool in the harness."""

    tool_call_id: str
    name: str
    content: str
    is_error: bool = False


@dataclass(frozen=True)
class TokenUsage:
    """Token counts reported by a single model API call."""

    input_tokens: int = 0
    output_tokens: int = 0

    @property
    def total_tokens(self) -> int:
        return self.input_tokens + self.output_tokens


@dataclass
class Message:
    """A provider-neutral conversation turn stored in the harness history."""

    role: Role
    text: str = ""
    tool_calls: list[ToolCall] = field(default_factory=list)
    tool_results: list[ToolResult] = field(default_factory=list)


@dataclass(frozen=True)
class ModelResponse:
    """Normalized output from a single LLM API request."""

    text: str
    tool_calls: list[ToolCall]
    stop_reason: StopReason
    usage: TokenUsage
    raw: dict[str, Any] = field(default_factory=dict)


@dataclass(frozen=True)
class TraceStep:
    """A single observable harness event, aligned with the webapp Step schema."""

    kind: str
    source: LaneId
    target: LaneId
    label: str
    note: str
    payload: Any = None
    tokens: int = 0

    def to_dict(self) -> dict[str, Any]:
        """Serialize to a JSON-friendly dict matching the webapp Step fields."""
        data = {
            "kind": self.kind,
            "from": self.source,
            "to": self.target,
            "label": self.label,
            "note": self.note,
        }
        if self.payload is not None:
            data["payload"] = self.payload
        if self.tokens:
            data["context"] = {"tokens": self.tokens}
        return data
