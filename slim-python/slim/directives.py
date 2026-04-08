"""SLIM directives: @context, @budget, @schema, @priority."""

from __future__ import annotations

from typing import Any, TypedDict

from ._utils import JsonValue


class BudgetDirective(TypedDict, total=False):
    tokens: int


class SlimDirectives(TypedDict, total=False):
    context: dict[str, str]
    budget: BudgetDirective
    schema: dict[str, str]
    priority: dict[str, str]


# --- Emission ---

_DIRECTIVE_ORDER = ("context", "budget", "schema", "priority")


def emit_directives(directives: SlimDirectives) -> list[str]:
    """Emit directive lines from a SlimDirectives dict."""
    lines: list[str] = []

    ctx = directives.get("context")
    if ctx:
        pairs = " ".join(f"{k}={v}" for k, v in ctx.items())
        lines.append(f"@context {pairs}")

    budget = directives.get("budget")
    if budget and "tokens" in budget:
        lines.append(f"@budget tokens={budget['tokens']}")

    schema = directives.get("schema")
    if schema:
        pairs = " ".join(f"{k}={v}" for k, v in schema.items())
        lines.append(f"@schema {pairs}")

    priority = directives.get("priority")
    if priority:
        pairs = " ".join(f"{k}={v}" for k, v in priority.items())
        lines.append(f"@priority {pairs}")

    return lines


# --- Parsing ---


def parse_directive_line(line: str) -> tuple[str, dict[str, str]] | None:
    """Parse a single directive line. Returns (name, params) or None."""
    if not line.startswith("@"):
        return None
    space_idx = line.find(" ")
    if space_idx == -1:
        return None
    name = line[1:space_idx]
    rest = line[space_idx + 1 :]
    params: dict[str, str] = {}
    for pair in rest.split(" "):
        eq_idx = pair.find("=")
        if eq_idx == -1:
            continue
        params[pair[:eq_idx]] = pair[eq_idx + 1 :]
    return name, params


def parse_all_directives(lines: list[str]) -> SlimDirectives:
    """Parse all directive lines into a SlimDirectives dict."""
    result: SlimDirectives = {}
    for line in lines:
        parsed = parse_directive_line(line)
        if parsed is None:
            continue
        name, params = parsed
        if name == "context":
            result["context"] = params
        elif name == "budget":
            tokens_str = params.get("tokens", "0")
            result["budget"] = {"tokens": int(tokens_str)}
        elif name == "schema":
            result["schema"] = params
        elif name == "priority":
            result["priority"] = params
    return result
