"""SLIM encoder: encode(data, options?) → str.

Converts Python dicts/lists/primitives into token-efficient SLIM format.
"""

from __future__ import annotations

from typing import Any, Callable, Literal

from ._utils import (
    JsonValue,
    encode_key,
    encode_primitive,
    is_valid_unquoted_key,
    normalize_value,
)
from .directives import SlimDirectives, emit_directives


class EncodeOptions:
    """Options for SLIM encoding."""

    def __init__(
        self,
        *,
        indent: int = 2,
        delimiter: Literal[",", "\t", "|"] = ",",
        key_folding: Literal["off", "safe"] = "off",
        flatten_depth: int | float = float("inf"),
        directives: SlimDirectives | None = None,
        replacer: Callable[[str, Any], Any] | None = None,
    ):
        self.indent = indent
        self.delimiter = delimiter
        self.key_folding = key_folding
        self.flatten_depth = flatten_depth
        self.directives = directives
        self.replacer = replacer


def encode(data: Any, options: EncodeOptions | None = None, **kwargs: Any) -> str:
    """Encode a Python value to SLIM format string.

    Can be called as:
        encode(data)
        encode(data, EncodeOptions(...))
        encode(data, directives={...}, indent=4)
    """
    if options is None:
        options = EncodeOptions(**kwargs)

    normalized = normalize_value(data)
    if options.replacer:
        normalized = _apply_replacer(normalized, "", options.replacer)

    lines: list[str] = []

    # Emit directives
    if options.directives:
        directive_lines = emit_directives(options.directives)
        if directive_lines:
            lines.extend(directive_lines)
            lines.append("")

    # Encode value
    _encode_value(normalized, lines, 0, options)

    return "\n".join(lines)


def _apply_replacer(
    value: JsonValue, key: str, replacer: Callable[[str, Any], Any]
) -> JsonValue:
    """Apply a replacer function recursively."""
    result = replacer(key, value)
    if result is None and value is not None:
        return None
    if isinstance(result, dict):
        return {k: _apply_replacer(v, k, replacer) for k, v in result.items()}
    if isinstance(result, list):
        return [_apply_replacer(v, str(i), replacer) for i, v in enumerate(result)]
    return result


def _encode_value(value: JsonValue, lines: list[str], depth: int, opts: EncodeOptions) -> None:
    """Encode a value at a given depth, appending lines."""
    prefix = " " * (opts.indent * depth)

    if isinstance(value, dict):
        entries = list(value.items())
        if opts.key_folding == "safe":
            entries = list(_fold_keys(entries, opts.flatten_depth))
        for k, v in entries:
            _encode_key_value(k, v, lines, depth, opts)
    elif isinstance(value, list):
        # Top-level array — encode without a key
        _encode_array_value(None, value, lines, depth, opts)
    else:
        # Top-level primitive
        lines.append(f"{prefix}{encode_primitive(value, opts.delimiter)}")


def _encode_key_value(
    key: str, value: JsonValue, lines: list[str], depth: int, opts: EncodeOptions
) -> None:
    """Encode a single key-value pair at a given depth."""
    prefix = " " * (opts.indent * depth)
    encoded_key = encode_key(key)

    if isinstance(value, dict):
        lines.append(f"{prefix}{encoded_key}:")
        sub_entries = list(value.items())
        if opts.key_folding == "safe":
            sub_entries = list(_fold_keys(sub_entries, opts.flatten_depth))
        for k, v in sub_entries:
            _encode_key_value(k, v, lines, depth + 1, opts)

    elif isinstance(value, list):
        _encode_array_value(encoded_key, value, lines, depth, opts)

    else:
        prim = encode_primitive(value, opts.delimiter)
        lines.append(f"{prefix}{encoded_key}: {prim}")


def _encode_array_value(
    key: str | None, arr: list[Any], lines: list[str], depth: int, opts: EncodeOptions
) -> None:
    """Encode an array value, detecting tabular/simple/mixed."""
    prefix = " " * (opts.indent * depth)
    child_prefix = " " * (opts.indent * (depth + 1))
    n = len(arr)
    key_part = f"{key}" if key else ""

    if n == 0:
        lines.append(f"{prefix}{key_part}[0]:")
        return

    # Check if all primitives (simple array)
    if all(_is_primitive(item) for item in arr):
        sep = ", " if opts.delimiter == "," else opts.delimiter
        values_str = sep.join(encode_primitive(v, opts.delimiter) for v in arr)
        lines.append(f"{prefix}{key_part}[{n}]: {values_str}")
        return

    # Check if uniform objects (tabular)
    fields = _get_uniform_fields(arr)
    if fields is not None:
        fields_str = ",".join(fields)
        lines.append(f"{prefix}{key_part}[{n}]{{{fields_str}}}:")
        sep = ", " if opts.delimiter == "," else opts.delimiter
        for item in arr:
            values_str = sep.join(
                encode_primitive(item[f], opts.delimiter) for f in fields
            )
            lines.append(f"{child_prefix}- {values_str}")
        return

    # Mixed array
    lines.append(f"{prefix}{key_part}[{n}]:")
    for item in arr:
        if isinstance(item, dict):
            lines.append(f"{child_prefix}-")
            for k, v in item.items():
                _encode_key_value(k, v, lines, depth + 2, opts)
        elif isinstance(item, list):
            lines.append(f"{child_prefix}-")
            _encode_value(item, lines, depth + 2, opts)
        else:
            prim = encode_primitive(item, opts.delimiter)
            lines.append(f"{child_prefix}- {prim}")


def _is_primitive(value: Any) -> bool:
    """Check if a value is a JSON primitive."""
    return value is None or isinstance(value, (str, int, float, bool))


def _get_uniform_fields(arr: list[Any]) -> list[str] | None:
    """Return the common field list if all items are uniform objects, else None."""
    if not arr:
        return None

    # All items must be dicts
    if not all(isinstance(item, dict) for item in arr):
        return None

    # Get fields from first item
    first_keys = list(arr[0].keys())
    if not first_keys:
        return None

    # All items must have identical keys in identical order, all values primitive
    for item in arr:
        if list(item.keys()) != first_keys:
            return None
        if not all(_is_primitive(v) for v in item.values()):
            return None

    return first_keys


def _fold_keys(
    entries: list[tuple[str, JsonValue]], max_depth: int | float
) -> list[tuple[str, JsonValue]]:
    """Fold single-key nested objects into dotted paths."""
    for key, value in entries:
        segments = [key]
        current = value
        while (
            len(segments) - 1 < max_depth
            and isinstance(current, dict)
            and not isinstance(current, list)
            and current is not None
        ):
            inner_keys = list(current.keys())
            if len(inner_keys) != 1:
                break
            segments.append(inner_keys[0])
            current = current[inner_keys[0]]
        yield ".".join(segments), current
