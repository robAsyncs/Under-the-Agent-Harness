"""Tool definitions, safe AST calculator, and sandboxed local tools."""

from __future__ import annotations

import ast
import json
import math
import operator
import re
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Callable

from .types import ToolCall, ToolResult

_BINARY_OPS: dict[type[ast.operator], Callable[[float, float], float]] = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}

_UNARY_OPS: dict[type[ast.unaryop], Callable[[float], float]] = {
    ast.UAdd: operator.pos,
    ast.USub: operator.neg,
}

_SAFE_FUNCS: dict[str, Callable[..., float]] = {
    "abs": abs,
    "round": round,
    "min": min,
    "max": max,
    "sqrt": math.sqrt,
}

_SAFE_CONSTS: dict[str, float] = {
    "pi": math.pi,
    "e": math.e,
}


@dataclass(frozen=True)
class Tool:
    """A tool exposed to the model with its JSON schema and Python handler."""

    name: str
    description: str
    input_schema: dict[str, Any]
    handler: Callable[[dict[str, Any]], str]

    def to_schema(self) -> dict[str, Any]:
        """Return the provider-ready JSON schema definition."""
        return {
            "name": self.name,
            "description": self.description,
            "input_schema": self.input_schema,
        }


class ToolRegistry:
    """Holds registered tools and executes model tool calls safely."""

    def __init__(self) -> None:
        self._tools: dict[str, Tool] = {}

    def register(self, tool: Tool) -> None:
        self._tools[tool.name] = tool

    def schemas(self) -> list[dict[str, Any]]:
        return [tool.to_schema() for tool in self._tools.values()]

    def execute(self, call: ToolCall) -> ToolResult:
        tool = self._tools.get(call.name)
        if tool is None:
            available = ", ".join(sorted(self._tools)) or "none"
            return ToolResult(
                tool_call_id=call.id,
                name=call.name,
                content=f"Unknown tool '{call.name}'. Available tools: {available}.",
                is_error=True,
            )

        if not isinstance(call.arguments, dict):
            return ToolResult(
                tool_call_id=call.id,
                name=call.name,
                content="Tool arguments must be a JSON object.",
                is_error=True,
            )

        required = tool.input_schema.get("required", [])
        missing = [field for field in required if field not in call.arguments]
        if missing:
            return ToolResult(
                tool_call_id=call.id,
                name=call.name,
                content=f"Missing required argument(s) for '{call.name}': {', '.join(missing)}.",
                is_error=True,
            )

        try:
            output = tool.handler(call.arguments)
            return ToolResult(tool_call_id=call.id, name=call.name, content=output, is_error=False)
        except Exception as exc:  # noqa: BLE001 - return actionable errors to the model
            return ToolResult(
                tool_call_id=call.id,
                name=call.name,
                content=f"Tool '{call.name}' failed: {exc}",
                is_error=True,
            )


def _eval_ast(node: ast.AST) -> float:
    """Recursively evaluate a restricted arithmetic AST."""
    if isinstance(node, ast.Expression):
        return _eval_ast(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)) and not isinstance(node.value, bool):
        return float(node.value)
    if isinstance(node, ast.Name) and node.id in _SAFE_CONSTS:
        return _SAFE_CONSTS[node.id]
    if isinstance(node, ast.BinOp) and type(node.op) in _BINARY_OPS:
        left = _eval_ast(node.left)
        right = _eval_ast(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 1000:
            raise ValueError("Exponent magnitude too large (max 1000).")
        if isinstance(node.op, (ast.Div, ast.FloorDiv, ast.Mod)) and right == 0:
            raise ValueError("Division by zero.")
        return float(_BINARY_OPS[type(node.op)](left, right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
        return float(_UNARY_OPS[type(node.op)](_eval_ast(node.operand)))
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in _SAFE_FUNCS:
        if node.keywords:
            raise ValueError("Keyword arguments are not supported in calculator expressions.")
        args = [_eval_ast(arg) for arg in node.args]
        return float(_SAFE_FUNCS[node.func.id](*args))
    raise ValueError(f"Unsupported expression element: {type(node).__name__}")


def safe_calculate(expression: str) -> str:
    """Evaluate a mathematical expression without calling eval()."""
    cleaned = expression.strip()
    if not cleaned:
        raise ValueError("Expression cannot be empty.")
    try:
        tree = ast.parse(cleaned, mode="eval")
    except SyntaxError as exc:
        raise ValueError(f"Invalid syntax: {exc.msg}") from exc
    result = _eval_ast(tree)
    if result.is_integer():
        return str(int(result))
    return f"{result:.6g}"


def _make_calculator_tool() -> Tool:
    def run(args: dict[str, Any]) -> str:
        expr = str(args["expression"])
        return json.dumps({"expression": expr, "result": safe_calculate(expr)})

    return Tool(
        name="calculator",
        description="Evaluate an arithmetic expression (+, -, *, /, //, %, **, sqrt, abs, round, min, max, pi, e).",
        input_schema={
            "type": "object",
            "properties": {
                "expression": {"type": "string", "description": "Arithmetic expression, e.g. '(18 * 1.8) + 32'."}
            },
            "required": ["expression"],
        },
        handler=run,
    )


_MOCK_FORECASTS: dict[str, dict[str, Any]] = {
    "lisbon": {"temp_c": 18, "condition": "cloudy", "precipitation_chance": 0.7, "rain_expected": "15:00-18:00"},
    "san francisco": {"temp_c": 16, "condition": "partly cloudy", "precipitation_chance": 0.15, "wind_kph": 21},
    "tokyo": {"temp_c": 22, "condition": "clear", "precipitation_chance": 0.05, "humidity": 0.48},
    "london": {"temp_c": 12, "condition": "light rain", "precipitation_chance": 0.8, "wind_kph": 18},
}


def _make_weather_tool() -> Tool:
    def run(args: dict[str, Any]) -> str:
        city = str(args["city"]).strip()
        if not city:
            raise ValueError("City name cannot be empty.")
        forecast = _MOCK_FORECASTS.get(
            city.lower(),
            {"temp_c": 20, "condition": "clear", "precipitation_chance": 0.1},
        )
        return json.dumps({"city": city, **forecast})

    return Tool(
        name="get_weather",
        description="Get the current weather and today's forecast for a city.",
        input_schema={
            "type": "object",
            "properties": {"city": {"type": "string", "description": "City name, e.g. 'Lisbon'."}},
            "required": ["city"],
        },
        handler=run,
    )


def _make_search_docs_tool(docs_root: Path) -> Tool:
    root = docs_root.resolve()
    ignored_dirs = {".git", "node_modules", ".venv", "__pycache__", "dist"}

    def run(args: dict[str, Any]) -> str:
        query = str(args["query"]).strip()
        if not query:
            raise ValueError("Search query cannot be empty.")
        max_results = min(int(args.get("max_results", 5)), 10)
        terms = [t.lower() for t in query.split() if t.strip()]

        matches: list[dict[str, Any]] = []
        for path in sorted(root.rglob("*.md")):
            if any(part in ignored_dirs for part in path.parts):
                continue
            try:
                text = path.read_text(encoding="utf-8")
            except OSError:
                continue
            for line_no, line in enumerate(text.splitlines(), start=1):
                lowered = line.lower()
                if all(term in lowered for term in terms):
                    matches.append(
                        {
                            "file": str(path.relative_to(root)),
                            "line": line_no,
                            "snippet": line.strip()[:160],
                        }
                    )
                    if len(matches) >= max_results:
                        return json.dumps({"query": query, "matches": matches})

        return json.dumps({"query": query, "matches": matches})

    return Tool(
        name="search_docs",
        description="Search markdown documentation in this repository for matching lines.",
        input_schema={
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Keywords to match on a line."},
                "max_results": {"type": "integer", "description": "Maximum matches to return (1-10, default 5)."},
            },
            "required": ["query"],
        },
        handler=run,
    )


def _make_save_note_tool(notes_dir: Path) -> Tool:
    base = notes_dir.resolve()

    def run(args: dict[str, Any]) -> str:
        raw_title = str(args["title"]).strip()
        content = str(args["content"])
        slug = re.sub(r"[^a-zA-Z0-9_-]+", "-", raw_title).strip("-").lower()
        if not slug:
            raise ValueError("Note title must contain letters or numbers.")

        base.mkdir(parents=True, exist_ok=True)
        target = (base / f"{slug}.md").resolve()
        if target.parent != base:
            raise ValueError("Invalid note path.")

        target.write_text(f"# {raw_title}\n\n{content.strip()}\n", encoding="utf-8")
        return json.dumps({"saved": str(target.name), "bytes": len(content.encode("utf-8"))})

    return Tool(
        name="save_note",
        description="Save a short markdown note into the local implementation/notes/ directory.",
        input_schema={
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Short title for the note."},
                "content": {"type": "string", "description": "Markdown body to save."},
            },
            "required": ["title", "content"],
        },
        handler=run,
    )


def build_default_registry(repo_root: Path | None = None, notes_dir: Path | None = None) -> ToolRegistry:
    """Create the starter ToolRegistry with safe, focused tools."""
    impl_dir = Path(__file__).resolve().parent.parent
    resolved_repo = repo_root or impl_dir.parent
    resolved_notes = notes_dir or (impl_dir / "notes")

    registry = ToolRegistry()
    registry.register(_make_calculator_tool())
    registry.register(_make_weather_tool())
    registry.register(_make_search_docs_tool(resolved_repo))
    registry.register(_make_save_note_tool(resolved_notes))
    return registry
