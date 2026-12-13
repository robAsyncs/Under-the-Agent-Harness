"""Stdlib HTTP clients for Anthropic, OpenAI, and an offline Mock provider."""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any, Callable, Protocol

from .types import Message, ModelResponse, StopReason, TokenUsage, ToolCall


class ProviderError(RuntimeError):
    """Raised when an LLM API request fails or returns an unexpected payload."""


class LLMProvider(Protocol):
    """Interface implemented by all model providers."""

    name: str
    model: str

    def create_message(
        self,
        *,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        max_tokens: int = 1024,
    ) -> ModelResponse:
        """Send conversation history + tool schemas and return a normalized response."""
        ...


def load_env_file(paths: list[Path] | None = None) -> None:
    """Load key=value pairs from .env files into os.environ without overwriting existing keys."""
    candidates = paths or [
        Path.cwd() / ".env",
        Path(__file__).resolve().parent.parent / ".env",
        Path(__file__).resolve().parent.parent.parent / ".env",
    ]
    for path in candidates:
        if not path.is_file():
            continue
        for raw_line in path.read_text(encoding="utf-8").splitlines():
            line = raw_line.strip()
            if not line or line.startswith("#") or "=" not in line:
                continue
            key, _, value = line.partition("=")
            key = key.strip()
            value = value.strip().strip('"').strip("'")
            if key and key not in os.environ:
                os.environ[key] = value


def _post_json(url: str, headers: dict[str, str], payload: dict[str, Any], timeout: float = 60.0) -> dict[str, Any]:
    """Send a JSON POST request using urllib and return the parsed JSON body."""
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=body, headers=headers, method="POST")
    try:
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        raise ProviderError(f"HTTP {exc.code} from {url}: {detail}") from exc
    except urllib.error.URLError as exc:
        raise ProviderError(f"Network error calling {url}: {exc.reason}") from exc


class AnthropicProvider:
    """Direct client for the Anthropic Messages API (/v1/messages)."""

    name = "anthropic"
    API_URL = "https://api.anthropic.com/v1/messages"
    API_VERSION = "2023-06-01"

    def __init__(
        self,
        api_key: str | None = None,
        model: str = "claude-sonnet-4-5",
        http_post: Callable[[str, dict[str, str], dict[str, Any]], dict[str, Any]] | None = None,
    ) -> None:
        self.api_key = api_key or os.environ.get("ANTHROPIC_API_KEY", "")
        if not self.api_key:
            raise ProviderError("ANTHROPIC_API_KEY is not set. Add it to .env or pass --provider mock.")
        self.model = model
        self._post = http_post or _post_json

    @staticmethod
    def _serialize_messages(messages: list[Message]) -> list[dict[str, Any]]:
        serialized: list[dict[str, Any]] = []
        for msg in messages:
            if msg.role == "user" and msg.tool_results:
                serialized.append(
                    {
                        "role": "user",
                        "content": [
                            {
                                "type": "tool_result",
                                "tool_use_id": res.tool_call_id,
                                "content": res.content,
                                **({"is_error": True} if res.is_error else {}),
                            }
                            for res in msg.tool_results
                        ],
                    }
                )
            elif msg.role == "assistant" and msg.tool_calls:
                blocks: list[dict[str, Any]] = []
                if msg.text:
                    blocks.append({"type": "text", "text": msg.text})
                for tc in msg.tool_calls:
                    blocks.append(
                        {
                            "type": "tool_use",
                            "id": tc.id,
                            "name": tc.name,
                            "input": tc.arguments,
                        }
                    )
                serialized.append({"role": "assistant", "content": blocks})
            else:
                serialized.append({"role": msg.role, "content": msg.text})
        return serialized

    def create_message(
        self,
        *,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        max_tokens: int = 1024,
    ) -> ModelResponse:
        payload: dict[str, Any] = {
            "model": self.model,
            "max_tokens": max_tokens,
            "system": system,
            "messages": self._serialize_messages(messages),
        }
        if tools:
            payload["tools"] = tools

        headers = {
            "Content-Type": "application/json",
            "x-api-key": self.api_key,
            "anthropic-version": self.API_VERSION,
        }
        raw = self._post(self.API_URL, headers, payload)

        text_parts: list[str] = []
        tool_calls: list[ToolCall] = []
        for block in raw.get("content", []):
            kind = block.get("type")
            if kind == "text":
                text_parts.append(block.get("text", ""))
            elif kind == "tool_use":
                tool_calls.append(
                    ToolCall(
                        id=block["id"],
                        name=block["name"],
                        arguments=block.get("input") or {},
                    )
                )

        raw_stop = raw.get("stop_reason")
        stop_reason: StopReason = (
            "tool_use"
            if raw_stop == "tool_use" or tool_calls
            else "max_tokens"
            if raw_stop == "max_tokens"
            else "end_turn"
        )
        usage_raw = raw.get("usage", {})
        usage = TokenUsage(
            input_tokens=int(usage_raw.get("input_tokens", 0)),
            output_tokens=int(usage_raw.get("output_tokens", 0)),
        )
        return ModelResponse(
            text="\n".join(part for part in text_parts if part).strip(),
            tool_calls=tool_calls,
            stop_reason=stop_reason,
            usage=usage,
            raw=raw,
        )


class OpenAIProvider:
    """Direct client for the OpenAI Chat Completions API (/v1/chat/completions)."""

    name = "openai"
    API_URL = "https://api.openai.com/v1/chat/completions"

    def __init__(
        self,
        api_key: str | None = None,
        model: str = "gpt-4.1-mini",
        http_post: Callable[[str, dict[str, str], dict[str, Any]], dict[str, Any]] | None = None,
    ) -> None:
        self.api_key = api_key or os.environ.get("OPENAI_API_KEY", "")
        if not self.api_key:
            raise ProviderError("OPENAI_API_KEY is not set. Add it to .env or pass --provider mock.")
        self.model = model
        self._post = http_post or _post_json

    @staticmethod
    def _serialize_messages(system: str, messages: list[Message]) -> list[dict[str, Any]]:
        serialized: list[dict[str, Any]] = [{"role": "system", "content": system}]
        for msg in messages:
            if msg.role == "user" and msg.tool_results:
                for res in msg.tool_results:
                    serialized.append(
                        {
                            "role": "tool",
                            "tool_call_id": res.tool_call_id,
                            "content": res.content,
                        }
                    )
            elif msg.role == "assistant" and msg.tool_calls:
                serialized.append(
                    {
                        "role": "assistant",
                        "content": msg.text or None,
                        "tool_calls": [
                            {
                                "id": tc.id,
                                "type": "function",
                                "function": {
                                    "name": tc.name,
                                    "arguments": json.dumps(tc.arguments),
                                },
                            }
                            for tc in msg.tool_calls
                        ],
                    }
                )
            else:
                serialized.append({"role": msg.role, "content": msg.text})
        return serialized

    def create_message(
        self,
        *,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        max_tokens: int = 1024,
    ) -> ModelResponse:
        payload: dict[str, Any] = {
            "model": self.model,
            "max_tokens": max_tokens,
            "messages": self._serialize_messages(system, messages),
        }
        if tools:
            payload["tools"] = [
                {
                    "type": "function",
                    "function": {
                        "name": t["name"],
                        "description": t["description"],
                        "parameters": t["input_schema"],
                    },
                }
                for t in tools
            ]

        headers = {
            "Content-Type": "application/json",
            "Authorization": f"Bearer {self.api_key}",
        }
        raw = self._post(self.API_URL, headers, payload)

        choices = raw.get("choices") or []
        if not choices:
            raise ProviderError(f"OpenAI response missing choices: {raw}")

        choice = choices[0]
        message = choice.get("message", {})
        text = (message.get("content") or "").strip()
        tool_calls: list[ToolCall] = []
        for tc in message.get("tool_calls") or []:
            fn = tc.get("function", {})
            raw_args = fn.get("arguments") or "{}"
            try:
                parsed_args = json.loads(raw_args) if isinstance(raw_args, str) else dict(raw_args)
            except json.JSONDecodeError:
                parsed_args = {"_raw": raw_args}
            tool_calls.append(
                ToolCall(
                    id=tc["id"],
                    name=fn["name"],
                    arguments=parsed_args,
                )
            )

        finish = choice.get("finish_reason")
        stop_reason: StopReason = (
            "tool_use"
            if finish == "tool_calls" or tool_calls
            else "max_tokens"
            if finish == "length"
            else "end_turn"
        )
        usage_raw = raw.get("usage", {})
        usage = TokenUsage(
            input_tokens=int(usage_raw.get("prompt_tokens", 0)),
            output_tokens=int(usage_raw.get("completion_tokens", 0)),
        )
        return ModelResponse(
            text=text,
            tool_calls=tool_calls,
            stop_reason=stop_reason,
            usage=usage,
            raw=raw,
        )


class MockProvider:
    """Offline deterministic provider that exercises real tool calls without an API key."""

    name = "mock"

    def __init__(self, model: str = "mock-harness-v1") -> None:
        self.model = model
        self._call_counter = 0

    def create_message(
        self,
        *,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        max_tokens: int = 1024,
    ) -> ModelResponse:
        del system, tools, max_tokens
        self._call_counter += 1
        last = messages[-1]

        # If the previous message delivered tool results, synthesize a final answer.
        if last.role == "user" and last.tool_results:
            summary_lines = [f"- {res.name}: {res.content}" for res in last.tool_results]
            answer = "Here is what I found from the tools:\n" + "\n".join(summary_lines)
            return ModelResponse(
                text=answer,
                tool_calls=[],
                stop_reason="end_turn",
                usage=TokenUsage(input_tokens=180 + len(messages) * 40, output_tokens=55),
            )

        prompt_lower = last.text.lower()
        planned_calls: list[ToolCall] = []

        if "weather" in prompt_lower:
            city = "Lisbon" if "lisbon" in prompt_lower else "San Francisco" if "san francisco" in prompt_lower else "Tokyo"
            planned_calls.append(
                ToolCall(
                    id=f"toolu_mock_{self._call_counter}_1",
                    name="get_weather",
                    arguments={"city": city},
                )
            )
        if any(token in prompt_lower for token in ("calculate", "math", "+", "*", "/", "-")):
            expr = "18 * 1.8 + 32" if "18" in prompt_lower else "(42 + 8) * 3"
            planned_calls.append(
                ToolCall(
                    id=f"toolu_mock_{self._call_counter}_2",
                    name="calculator",
                    arguments={"expression": expr},
                )
            )
        if any(token in prompt_lower for token in ("search", "doc", "outline", "rag", "loop")):
            query = "agent loop" if "loop" in prompt_lower else "rag" if "rag" in prompt_lower else "tools"
            planned_calls.append(
                ToolCall(
                    id=f"toolu_mock_{self._call_counter}_3",
                    name="search_docs",
                    arguments={"query": query},
                )
            )

        if planned_calls:
            return ModelResponse(
                text="",
                tool_calls=planned_calls,
                stop_reason="tool_use",
                usage=TokenUsage(input_tokens=150, output_tokens=35 * len(planned_calls)),
            )

        return ModelResponse(
            text=(
                "Mock mode active (no API call made). Try asking about the weather in Lisbon, "
                "a calculation (e.g. 'calculate 18 * 1.8 + 32'), or searching the repo docs."
            ),
            tool_calls=[],
            stop_reason="end_turn",
            usage=TokenUsage(input_tokens=120, output_tokens=32),
        )
