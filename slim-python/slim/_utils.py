"""Shared utilities: normalization, quoting, escaping, value parsing."""

from __future__ import annotations

import math
import re
from datetime import date, datetime
from typing import Any

JsonPrimitive = str | int | float | bool | None
JsonValue = JsonPrimitive | dict[str, Any] | list[Any]

# Characters that force quoting in values
_UNSAFE_VALUE_CHARS = frozenset(':"\\"\n\r')

# Regex for numeric literals
_NUMBER_RE = re.compile(r"^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$")

# Literals that must be quoted when they appear as string values
_LITERAL_STRINGS = frozenset({"null", "true", "false"})


def normalize_value(value: Any) -> JsonValue:
    """Normalize a Python value to a JSON-compatible value."""
    if value is None:
        return None
    if isinstance(value, bool):
        return value
    if isinstance(value, (int, float)):
        if isinstance(value, float):
            if math.isnan(value) or math.isinf(value):
                return None
            if value == 0.0 and math.copysign(1.0, value) < 0:
                return 0
        return value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, dict):
        return {str(k): normalize_value(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [normalize_value(v) for v in value]
    return str(value)


def is_safe_unquoted(value: str, delimiter: str = ",") -> bool:
    """Check if a string value can be written without quotes."""
    if not value:
        return False
    if value[0] == " " or value[-1] == " ":
        return False
    if value in _LITERAL_STRINGS:
        return False
    if _NUMBER_RE.match(value):
        return False
    for ch in value:
        if ch in _UNSAFE_VALUE_CHARS or ch == delimiter:
            return False
    return True


def escape_string(value: str) -> str:
    """Escape a string for quoted output."""
    result: list[str] = []
    for ch in value:
        if ch == "\\":
            result.append("\\\\")
        elif ch == '"':
            result.append('\\"')
        elif ch == "\n":
            result.append("\\n")
        elif ch == "\r":
            result.append("\\r")
        elif ch == "\t":
            result.append("\\t")
        else:
            result.append(ch)
    return "".join(result)


def unescape_string(value: str) -> str:
    """Unescape a quoted string."""
    result: list[str] = []
    i = 0
    while i < len(value):
        ch = value[i]
        if ch == "\\" and i + 1 < len(value):
            nxt = value[i + 1]
            if nxt == "\\":
                result.append("\\")
            elif nxt == '"':
                result.append('"')
            elif nxt == "n":
                result.append("\n")
            elif nxt == "r":
                result.append("\r")
            elif nxt == "t":
                result.append("\t")
            else:
                result.append(ch)
                result.append(nxt)
            i += 2
        else:
            result.append(ch)
            i += 1
    return "".join(result)


def encode_primitive(value: JsonPrimitive, delimiter: str = ",") -> str:
    """Encode a single primitive value to its SLIM string representation."""
    if value is None:
        return "null"
    if isinstance(value, bool):
        return "true" if value else "false"
    if isinstance(value, int):
        return str(value)
    if isinstance(value, float):
        if value == int(value) and not math.isinf(value):
            return str(int(value))
        return str(value)
    # str
    if is_safe_unquoted(value, delimiter):
        return value
    return f'"{escape_string(value)}"'


def parse_value_string(raw: str) -> JsonPrimitive:
    """Parse a raw string from SLIM text into a typed Python value."""
    trimmed = raw.strip()
    if not trimmed:
        return ""

    # Quoted string
    if len(trimmed) >= 2 and trimmed[0] == '"' and trimmed[-1] == '"':
        return unescape_string(trimmed[1:-1])

    # Literals
    if trimmed == "null":
        return None
    if trimmed == "true":
        return True
    if trimmed == "false":
        return False

    # Number
    if _NUMBER_RE.match(trimmed):
        if "." in trimmed or "e" in trimmed or "E" in trimmed:
            return float(trimmed)
        return int(trimmed)

    # Plain string
    return trimmed


def is_valid_unquoted_key(key: str) -> bool:
    """Check if a key can be written without quotes."""
    if not key:
        return False
    for ch in key:
        if ch in ' :"\\[]{}\n\r\t':
            return False
    return True


def encode_key(key: str) -> str:
    """Encode an object key, quoting if necessary."""
    if is_valid_unquoted_key(key):
        return key
    return f'"{escape_string(key)}"'


def parse_delimited_values(text: str, delimiter: str = ",") -> list[str]:
    """Parse a delimited string respecting quoted values."""
    values: list[str] = []
    current: list[str] = []
    in_quote = False
    i = 0
    while i < len(text):
        ch = text[i]
        if in_quote:
            if ch == "\\" and i + 1 < len(text):
                current.append(ch)
                current.append(text[i + 1])
                i += 2
                continue
            if ch == '"':
                in_quote = False
                current.append(ch)
            else:
                current.append(ch)
        else:
            if ch == '"':
                in_quote = True
                current.append(ch)
            elif ch == delimiter:
                values.append("".join(current).strip())
                current = []
                # Skip space after comma
                if delimiter == "," and i + 1 < len(text) and text[i + 1] == " ":
                    i += 1
            else:
                current.append(ch)
        i += 1
    values.append("".join(current).strip())
    return values
