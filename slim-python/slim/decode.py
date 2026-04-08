"""SLIM decoder: decode(text, options?) → dict.

Parses SLIM format text back into Python dicts/lists/primitives.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from typing import Any, Literal

from ._utils import JsonValue, parse_delimited_values, parse_value_string
from .directives import SlimDirectives, parse_all_directives

# Regex to parse array brackets: [N] or [N]{field1,field2}
_ARRAY_HEADER_RE = re.compile(r"^\[(\d+)\](?:\{([^}]*)\})?$")


class DecodeOptions:
    """Options for SLIM decoding."""

    def __init__(
        self,
        *,
        indent: int = 2,
        strict: bool = True,
        expand_paths: Literal["off", "safe"] = "off",
        parse_directives: bool = True,
    ):
        self.indent = indent
        self.strict = strict
        self.expand_paths = expand_paths
        self.parse_directives = parse_directives


@dataclass
class DecodeResult:
    """Result of decoding SLIM text."""

    value: JsonValue
    directives: SlimDirectives = field(default_factory=dict)


def decode(text: str, options: DecodeOptions | None = None, **kwargs: Any) -> Any:
    """Decode SLIM format text into a Python value.

    Returns the decoded value directly. Use decode_full() to also get directives.
    """
    result = decode_full(text, options, **kwargs)
    return result.value


def decode_full(
    text: str, options: DecodeOptions | None = None, **kwargs: Any
) -> DecodeResult:
    """Decode SLIM format text, returning value and directives."""
    if options is None:
        options = DecodeOptions(**kwargs)

    all_lines = text.split("\n")

    # Separate directives from data
    directive_lines: list[str] = []
    data_start = 0

    if options.parse_directives:
        for i, line in enumerate(all_lines):
            stripped = line.strip()
            if stripped.startswith("@"):
                directive_lines.append(stripped)
                data_start = i + 1
            elif stripped == "" and directive_lines:
                data_start = i + 1
            else:
                break

    directives = parse_all_directives(directive_lines) if directive_lines else {}
    data_lines = all_lines[data_start:]

    # Remove trailing empty lines
    while data_lines and not data_lines[-1].strip():
        data_lines.pop()

    if not data_lines:
        return DecodeResult(value={}, directives=directives)

    # Single line case
    if len(data_lines) == 1:
        line = data_lines[0].strip()
        if not line:
            return DecodeResult(value={}, directives=directives)

        # Check for key: value
        scan = _scan_line(data_lines[0], options.indent)
        if scan["type"] == "key_value":
            value = {scan["key"]: parse_value_string(scan["value"])}
        elif scan["type"] == "array_inline":
            arr = _parse_inline_array(scan)
            if options.strict and scan.get("count") is not None and scan["count"] != len(arr):
                raise ValueError(
                    f'Array "{scan["key"]}" declared {scan["count"]} items but found {len(arr)}'
                )
            value = {scan["key"]: arr} if scan["key"] else arr
        elif scan["type"] == "array_header":
            # Empty array or header with no rows on single line
            value = {scan["key"]: []}
            if options.strict and scan["count"] != 0:
                raise ValueError(
                    f'Array "{scan["key"]}" declared {scan["count"]} items but found 0'
                )
        elif scan["type"] == "key_only":
            value = {scan["key"]: {}}
        else:
            value = parse_value_string(line)

        if isinstance(value, dict) and options.expand_paths == "safe":
            value = _expand_paths(value)
        return DecodeResult(value=value, directives=directives)

    # Multi-line: parse as object
    cursor = {"pos": 0}
    value = _parse_object(data_lines, cursor, 0, options)

    if options.expand_paths == "safe" and isinstance(value, dict):
        value = _expand_paths(value)

    return DecodeResult(value=value, directives=directives)


# --- Line Scanner ---

def _scan_line(line: str, indent: int) -> dict[str, Any]:
    """Classify a single line into its type with extracted data."""
    if not line.strip():
        return {"type": "empty", "depth": 0}

    # Calculate depth
    stripped = line.lstrip(" ")
    leading_spaces = len(line) - len(stripped)
    depth = leading_spaces // indent if indent > 0 else 0

    # Directive
    if stripped.startswith("@"):
        return {"type": "directive", "depth": depth, "line": stripped}

    # List item
    if stripped.startswith("- "):
        return {"type": "list_item", "depth": depth, "value": stripped[2:]}
    if stripped == "-":
        return {"type": "list_marker", "depth": depth}

    # Parse key
    key, rest = _extract_key(stripped)

    if rest is None:
        # No colon found — treat as plain value
        return {"type": "plain", "depth": depth, "value": stripped}

    # Check for array header/inline: key[N]{fields}: or key[N]:
    array_match = _ARRAY_HEADER_RE.match(rest) if rest else None
    if rest.startswith("["):
        # Find the ] to get the array part
        bracket_end = rest.find("]")
        if bracket_end != -1:
            # Extract the full array descriptor (e.g., [3]{sku,name})
            brace_end = rest.find("}", bracket_end)
            if brace_end != -1:
                array_part = rest[: brace_end + 1]
            else:
                array_part = rest[: bracket_end + 1]

            match = _ARRAY_HEADER_RE.match(array_part)
            if match:
                count = int(match.group(1))
                fields_str = match.group(2)
                fields = fields_str.split(",") if fields_str else []

                # Check what comes after the array descriptor
                after = rest[len(array_part) :]
                if after.startswith(": ") and after[2:].strip():
                    # Inline array with values
                    return {
                        "type": "array_inline",
                        "depth": depth,
                        "key": key,
                        "count": count,
                        "fields": fields,
                        "value": after[2:],
                    }
                elif after == ":" or after == "":
                    # Array header (rows follow)
                    return {
                        "type": "array_header",
                        "depth": depth,
                        "key": key,
                        "count": count,
                        "fields": fields,
                    }

    # key: value or key:
    if rest == "":
        return {"type": "key_only", "depth": depth, "key": key}
    if rest.startswith(" "):
        return {"type": "key_value", "depth": depth, "key": key, "value": rest[1:]}

    return {"type": "key_only", "depth": depth, "key": key}


def _extract_key(text: str) -> tuple[str, str | None]:
    """Extract key and the rest after 'key:' or 'key['. Returns (key, rest_after_colon)."""
    if text.startswith('"'):
        # Quoted key
        end = text.find('"', 1)
        if end == -1:
            return text, None
        key = text[1:end]
        remaining = text[end + 1 :]
        if remaining.startswith(":"):
            return key, remaining[1:]
        if remaining.startswith("["):
            return key, remaining
        return key, None

    # Unquoted key — find first : or [
    for i, ch in enumerate(text):
        if ch == ":":
            return text[:i], text[i + 1 :]
        if ch == "[":
            return text[:i], text[i:]

    return text, None


def _parse_inline_array(scan: dict[str, Any]) -> list[Any]:
    """Parse an inline array from a scan result."""
    fields = scan.get("fields", [])
    raw_values = parse_delimited_values(scan["value"], ",")

    if fields:
        # Tabular single row
        row = {}
        for i, f in enumerate(fields):
            row[f] = parse_value_string(raw_values[i]) if i < len(raw_values) else ""
        return [row]

    return [parse_value_string(v) for v in raw_values]


# --- Recursive Parser ---


def _parse_object(
    lines: list[str], cursor: dict[str, int], depth: int, opts: DecodeOptions
) -> dict[str, Any]:
    """Parse lines into a dict at a given depth."""
    result: dict[str, Any] = {}

    while cursor["pos"] < len(lines):
        line = lines[cursor["pos"]]
        scan = _scan_line(line, opts.indent)

        if scan["type"] == "empty":
            cursor["pos"] += 1
            continue

        if scan["depth"] < depth:
            break

        if scan["depth"] > depth:
            cursor["pos"] += 1
            continue

        if scan["type"] == "key_value":
            result[scan["key"]] = parse_value_string(scan["value"])
            cursor["pos"] += 1

        elif scan["type"] == "key_only":
            cursor["pos"] += 1
            result[scan["key"]] = _parse_object(lines, cursor, depth + 1, opts)

        elif scan["type"] == "array_inline":
            result[scan["key"]] = _parse_inline_array(scan)
            cursor["pos"] += 1

        elif scan["type"] == "array_header":
            cursor["pos"] += 1
            result[scan["key"]] = _parse_array_rows(
                lines,
                cursor,
                depth + 1,
                scan["fields"],
                scan["count"],
                scan["key"],
                opts,
            )

        else:
            cursor["pos"] += 1

    return result


def _parse_array_rows(
    lines: list[str],
    cursor: dict[str, int],
    depth: int,
    fields: list[str],
    count: int,
    key: str,
    opts: DecodeOptions,
) -> list[Any]:
    """Parse array rows (list items) at a given depth."""
    items: list[Any] = []

    while cursor["pos"] < len(lines):
        line = lines[cursor["pos"]]
        scan = _scan_line(line, opts.indent)

        if scan["type"] == "empty":
            cursor["pos"] += 1
            continue

        if scan["depth"] < depth:
            break

        if scan["type"] == "list_item" and scan["depth"] == depth:
            if fields:
                raw_values = parse_delimited_values(scan["value"], ",")
                row: dict[str, Any] = {}
                for i, f in enumerate(fields):
                    row[f] = (
                        parse_value_string(raw_values[i])
                        if i < len(raw_values)
                        else ""
                    )
                items.append(row)
            else:
                items.append(parse_value_string(scan["value"]))
            cursor["pos"] += 1

        elif scan["type"] == "list_marker" and scan["depth"] == depth:
            cursor["pos"] += 1
            items.append(_parse_object(lines, cursor, depth + 1, opts))

        else:
            break

    if opts.strict and count != len(items):
        raise ValueError(
            f'Array "{key}" declared {count} items but found {len(items)}'
        )

    return items


# --- Path Expansion ---


def _expand_paths(obj: dict[str, Any]) -> dict[str, Any]:
    """Expand dotted keys into nested dicts."""
    result: dict[str, Any] = {}

    for key, value in obj.items():
        if "." in key:
            segments = key.split(".")
            current = result
            for seg in segments[:-1]:
                if seg not in current or not isinstance(current[seg], dict):
                    current[seg] = {}
                current = current[seg]
            current[segments[-1]] = value
        else:
            if isinstance(value, dict):
                result[key] = _expand_paths(value)
            else:
                result[key] = value

    return result
