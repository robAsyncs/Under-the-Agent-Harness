"""Unit tests for the from-scratch Python CLI agent loop, tools, and providers."""

from __future__ import annotations

import json
import tempfile
import unittest
from pathlib import Path
from typing import Any

from agent.loop import AgentLoop
from agent.providers import AnthropicProvider, MockProvider, OpenAIProvider
from agent.stream import serve_stdio
from agent.tools import Tool, ToolRegistry, build_default_registry, safe_calculate
from agent.types import Message, ModelResponse, TokenUsage, ToolCall


class ScriptedProvider:
    """Test helper that returns pre-scripted ModelResponse objects in order."""

    name = "scripted"
    model = "scripted-v1"

    def __init__(self, responses: list[ModelResponse]) -> None:
        self._responses = list(responses)
        self.calls: list[list[Message]] = []

    def create_message(
        self,
        *,
        system: str,
        messages: list[Message],
        tools: list[dict[str, Any]],
        max_tokens: int = 1024,
    ) -> ModelResponse:
        del system, tools, max_tokens
        self.calls.append(list(messages))
        return self._responses.pop(0)


class CalculatorTests(unittest.TestCase):
    def test_basic_arithmetic_and_functions(self) -> None:
        self.assertEqual(safe_calculate("18 * 1.8 + 32"), "64.4")
        self.assertEqual(safe_calculate("sqrt(144) + 2 ** 3"), "20")

    def test_rejects_division_by_zero_and_code_injection(self) -> None:
        with self.assertRaises(ValueError):
            safe_calculate("10 / 0")
        with self.assertRaises(ValueError):
            safe_calculate("__import__('os').system('echo pwned')")
        with self.assertRaises(ValueError):
            safe_calculate("2 ** 5000")


class ToolsTests(unittest.TestCase):
    def test_search_docs_finds_matches_in_temp_repo(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "guide.md").write_text("# Agent Loop\nThink act observe repeat.\n", encoding="utf-8")
            registry = build_default_registry(repo_root=root, notes_dir=root / "notes")
            res = registry.execute(ToolCall(id="1", name="search_docs", arguments={"query": "observe repeat"}))
            self.assertFalse(res.is_error)
            data = json.loads(res.content)
            self.assertEqual(len(data["matches"]), 1)
            self.assertEqual(data["matches"][0]["file"], "guide.md")

    def test_save_note_sanitizes_filename_and_blocks_traversal(self) -> None:
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            notes_dir = root / "notes"
            registry = build_default_registry(repo_root=root, notes_dir=notes_dir)
            res = registry.execute(
                ToolCall(id="1", name="save_note", arguments={"title": "../../etc/My Note!", "content": "Hello"})
            )
            self.assertFalse(res.is_error)
            saved_files = list(notes_dir.glob("*.md"))
            self.assertEqual([p.name for p in saved_files], ["etc-my-note.md"])

    def test_unknown_tool_and_missing_args_return_actionable_errors(self) -> None:
        registry = build_default_registry()
        unknown = registry.execute(ToolCall(id="1", name="nope", arguments={}))
        self.assertTrue(unknown.is_error)
        self.assertIn("Unknown tool", unknown.content)

        missing = registry.execute(ToolCall(id="2", name="calculator", arguments={}))
        self.assertTrue(missing.is_error)
        self.assertIn("Missing required argument", missing.content)


class AgentLoopTests(unittest.TestCase):
    def test_multi_step_tool_use_then_end_turn(self) -> None:
        provider = ScriptedProvider(
            [
                ModelResponse(
                    text="",
                    tool_calls=[ToolCall(id="t1", name="calculator", arguments={"expression": "6 * 7"})],
                    stop_reason="tool_use",
                    usage=TokenUsage(input_tokens=100, output_tokens=20),
                ),
                ModelResponse(
                    text="The answer is 42.",
                    tool_calls=[],
                    stop_reason="end_turn",
                    usage=TokenUsage(input_tokens=140, output_tokens=10),
                ),
            ]
        )
        loop = AgentLoop(provider=provider, registry=build_default_registry())
        result = loop.run("What is 6 * 7?")

        self.assertEqual(result.answer, "The answer is 42.")
        self.assertEqual(result.iterations, 2)
        self.assertEqual(result.stop_reason, "end_turn")
        self.assertEqual(result.total_tokens, 270)
        self.assertEqual([s.kind for s in result.steps][-1], "final_response")
        # Second LLM call receives user -> assistant(tool_use) -> user(tool_result)
        self.assertEqual(len(provider.calls[1]), 3)
        self.assertEqual(json.loads(provider.calls[1][2].tool_results[0].content)["result"], "42")

    def test_repeated_identical_tool_call_triggers_loop_breaker(self) -> None:
        call = ToolCall(id="t1", name="calculator", arguments={"expression": "1 + 1"})
        repeating = [
            ModelResponse(
                text="",
                tool_calls=[call],
                stop_reason="tool_use",
                usage=TokenUsage(input_tokens=50, output_tokens=10),
            )
            for _ in range(5)
        ]
        loop = AgentLoop(provider=ScriptedProvider(repeating), registry=build_default_registry(), max_iterations=10)
        result = loop.run("Loop forever")
        self.assertEqual(result.stop_reason, "repeated_tool_call")
        self.assertEqual(result.iterations, 3)

    def test_max_iterations_stops_run(self) -> None:
        responses = [
            ModelResponse(
                text="",
                tool_calls=[ToolCall(id=f"t{i}", name="calculator", arguments={"expression": f"{i} + 1"})],
                stop_reason="tool_use",
                usage=TokenUsage(input_tokens=20, output_tokens=5),
            )
            for i in range(4)
        ]
        loop = AgentLoop(provider=ScriptedProvider(responses), registry=build_default_registry(), max_iterations=2)
        result = loop.run("Keep going")
        self.assertEqual(result.stop_reason, "max_iterations")
        self.assertEqual(result.iterations, 2)

    def test_token_budget_stops_run(self) -> None:
        responses = [
            ModelResponse(
                text="",
                tool_calls=[ToolCall(id="t1", name="calculator", arguments={"expression": "2 + 2"})],
                stop_reason="tool_use",
                usage=TokenUsage(input_tokens=400, output_tokens=150),
            ),
            ModelResponse(
                text="Should not be reached",
                tool_calls=[],
                stop_reason="end_turn",
                usage=TokenUsage(input_tokens=10, output_tokens=10),
            ),
        ]
        loop = AgentLoop(
            provider=ScriptedProvider(responses),
            registry=build_default_registry(),
            max_total_tokens=500,
        )
        result = loop.run("Check budget")
        self.assertEqual(result.stop_reason, "token_budget")

    def test_mock_provider_end_to_end(self) -> None:
        loop = AgentLoop(provider=MockProvider(), registry=build_default_registry())
        result = loop.run("Weather in Lisbon and calculate 18 * 1.8 + 32")
        self.assertEqual(result.stop_reason, "end_turn")
        self.assertIn("Lisbon", result.answer)
        self.assertIn("64.4", result.answer)


class ProviderSerializationTests(unittest.TestCase):
    def test_anthropic_provider_serializes_and_parses(self) -> None:
        captured: dict[str, Any] = {}

        def fake_post(url: str, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
            captured["url"] = url
            captured["headers"] = headers
            captured["payload"] = payload
            return {
                "stop_reason": "tool_use",
                "content": [
                    {"type": "tool_use", "id": "toolu_1", "name": "get_weather", "input": {"city": "Lisbon"}}
                ],
                "usage": {"input_tokens": 111, "output_tokens": 22},
            }

        provider = AnthropicProvider(api_key="test-key", http_post=fake_post)
        res = provider.create_message(
            system="Be helpful.",
            messages=[Message(role="user", text="Weather?")],
            tools=ToolRegistry().schemas(),
        )
        self.assertEqual(captured["url"], AnthropicProvider.API_URL)
        self.assertEqual(captured["headers"]["x-api-key"], "test-key")
        self.assertEqual(res.stop_reason, "tool_use")
        self.assertEqual(res.tool_calls[0].name, "get_weather")
        self.assertEqual(res.usage.total_tokens, 133)

    def test_openai_provider_serializes_and_parses(self) -> None:
        captured: dict[str, Any] = {}

        def fake_post(url: str, headers: dict[str, str], payload: dict[str, Any]) -> dict[str, Any]:
            captured["url"] = url
            captured["headers"] = headers
            captured["payload"] = payload
            return {
                "choices": [
                    {
                        "finish_reason": "tool_calls",
                        "message": {
                            "content": None,
                            "tool_calls": [
                                {
                                    "id": "call_1",
                                    "type": "function",
                                    "function": {"name": "calculator", "arguments": '{"expression": "2+2"}'},
                                }
                            ],
                        },
                    }
                ],
                "usage": {"prompt_tokens": 90, "completion_tokens": 15},
            }

        provider = OpenAIProvider(api_key="sk-test", http_post=fake_post)
        res = provider.create_message(
            system="Be helpful.",
            messages=[Message(role="user", text="2+2?")],
            tools=[
                Tool(
                    name="calculator",
                    description="calc",
                    input_schema={"type": "object", "properties": {}},
                    handler=lambda _: "4",
                ).to_schema()
            ],
        )
        self.assertEqual(captured["url"], OpenAIProvider.API_URL)
        self.assertEqual(res.stop_reason, "tool_use")
        self.assertEqual(res.tool_calls[0].arguments, {"expression": "2+2"})
        self.assertEqual(res.usage.total_tokens, 105)


class StreamBridgeTests(unittest.TestCase):
    def test_stdio_stream_emits_ready_steps_and_done(self) -> None:
        import io
        from contextlib import redirect_stdout
        from unittest.mock import patch

        stdin_data = json.dumps({"type": "prompt", "text": "Calculate 2 + 2"}) + "\n" + json.dumps({"type": "quit"}) + "\n"
        out = io.StringIO()
        with patch("sys.stdin", io.StringIO(stdin_data)), redirect_stdout(out):
            code = serve_stdio(["--provider", "mock"])

        self.assertEqual(code, 0)
        events = [json.loads(line) for line in out.getvalue().strip().splitlines()]
        self.assertEqual(events[0]["type"], "ready")
        self.assertEqual(events[0]["provider"], "mock")
        self.assertTrue(any(e["type"] == "step" for e in events))
        self.assertEqual(events[-1]["type"], "done")
        self.assertIn("50", str(events[-1]["answer"]))


if __name__ == "__main__":
    unittest.main()
