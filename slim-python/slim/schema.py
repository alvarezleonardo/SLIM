"""SLIM schema validation for LLM output parsing."""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Any, Literal

from ._utils import JsonPrimitive, JsonValue


@dataclass
class ValidationError:
    """A single validation error."""

    path: str
    message: str
    expected: str | None = None
    actual: str | None = None


@dataclass
class ValidationResult:
    """Result of schema validation."""

    ok: bool
    data: Any
    errors: list[ValidationError] = field(default_factory=list)
    partial: bool = False


class SlimSchema:
    """Schema definition and validator for SLIM parsed data."""

    def __init__(self, definition: dict[str, Any]):
        self.definition = definition

    @classmethod
    def define(cls, definition: dict[str, Any]) -> SlimSchema:
        """Create a schema from a definition dict.

        Example:
            schema = SlimSchema.define({
                "plato_top": {"type": "string", "required": True},
                "monto": {"type": "number", "required": True},
                "tags": {"type": "array", "items": {"type": "string"}, "maxItems": 5},
            })
        """
        return cls(definition)

    def validate(
        self, data: Any, mode: Literal["strict", "coerce", "partial"] = "strict"
    ) -> ValidationResult:
        """Validate data against this schema."""
        if mode == "coerce":
            data = _coerce_object(data, self.definition)

        errors: list[ValidationError] = []

        if mode == "partial":
            _validate_partial(data, self.definition, "$", errors)
            has_missing = any(
                f.get("required")
                for f in self.definition.values()
                if isinstance(data, dict) and f.get("required") and list(self.definition.keys())[list(self.definition.values()).index(f)] not in data
            )
            return ValidationResult(
                ok=len(errors) == 0, data=data, errors=errors, partial=has_missing
            )

        _validate_object(data, self.definition, "$", errors)
        return ValidationResult(ok=len(errors) == 0, data=data, errors=errors)


# --- Type Checking ---

_TYPE_CHECKERS: dict[str, Any] = {
    "string": lambda v: isinstance(v, str),
    "number": lambda v: isinstance(v, (int, float)) and not isinstance(v, bool),
    "integer": lambda v: isinstance(v, int) and not isinstance(v, bool),
    "boolean": lambda v: isinstance(v, bool),
    "array": lambda v: isinstance(v, list),
    "object": lambda v: isinstance(v, dict),
}


def _validate_object(
    data: Any, definition: dict[str, Any], path: str, errors: list[ValidationError]
) -> None:
    """Validate an object against a schema definition."""
    if not isinstance(data, dict):
        errors.append(
            ValidationError(path=path, message="Expected object", expected="object", actual=type(data).__name__)
        )
        return

    for key, field_def in definition.items():
        field_path = f"{path}.{key}"
        value = data.get(key)

        if value is None and key not in data:
            if field_def.get("required"):
                errors.append(
                    ValidationError(path=field_path, message=f"Required field '{key}' is missing")
                )
            continue

        _validate_field(value, field_def, field_path, errors)


def _validate_partial(
    data: Any, definition: dict[str, Any], path: str, errors: list[ValidationError]
) -> None:
    """Validate in partial mode — skip missing required fields."""
    if not isinstance(data, dict):
        errors.append(
            ValidationError(path=path, message="Expected object", expected="object", actual=type(data).__name__)
        )
        return

    for key, field_def in definition.items():
        field_path = f"{path}.{key}"
        value = data.get(key)

        if value is None and key not in data:
            continue  # Skip missing in partial mode

        _validate_field(value, field_def, field_path, errors)


def _validate_field(
    value: Any, field_def: dict[str, Any], path: str, errors: list[ValidationError]
) -> None:
    """Validate a single field against its definition."""
    expected_type = field_def.get("type")
    if expected_type and expected_type in _TYPE_CHECKERS:
        if not _TYPE_CHECKERS[expected_type](value):
            errors.append(
                ValidationError(
                    path=path,
                    message=f"Expected {expected_type}",
                    expected=expected_type,
                    actual=type(value).__name__,
                )
            )
            return

    # Enum check
    enum_values = field_def.get("enum")
    if enum_values is not None and value not in enum_values:
        errors.append(
            ValidationError(path=path, message=f"Value must be one of {enum_values}", actual=str(value))
        )

    # Array items
    if expected_type == "array" and isinstance(value, list):
        items_def = field_def.get("items")
        max_items = field_def.get("maxItems")
        min_items = field_def.get("minItems")

        if max_items is not None and len(value) > max_items:
            errors.append(
                ValidationError(path=path, message=f"Array exceeds maxItems ({max_items})")
            )
        if min_items is not None and len(value) < min_items:
            errors.append(
                ValidationError(path=path, message=f"Array below minItems ({min_items})")
            )

        if items_def:
            for i, item in enumerate(value):
                _validate_field(item, items_def, f"{path}[{i}]", errors)

    # Nested object
    if expected_type == "object" and isinstance(value, dict):
        props = field_def.get("properties")
        if props:
            _validate_object(value, props, path, errors)


# --- Coercion ---


def _coerce_object(data: Any, definition: dict[str, Any]) -> Any:
    """Coerce values to match expected types where possible."""
    if not isinstance(data, dict):
        return data

    result = dict(data)
    for key, field_def in definition.items():
        if key not in result:
            continue
        result[key] = _coerce_value(result[key], field_def)
    return result


def _coerce_value(value: Any, field_def: dict[str, Any]) -> Any:
    """Coerce a single value to its expected type."""
    if value is None:
        return value

    expected_type = field_def.get("type")
    if expected_type is None:
        return value

    if expected_type in ("number", "integer"):
        if isinstance(value, (int, float)) and not isinstance(value, bool):
            if expected_type == "integer":
                return round(value)
            return value
        if isinstance(value, str):
            try:
                num = float(value)
                return round(num) if expected_type == "integer" else num
            except ValueError:
                pass
        return value

    if expected_type == "string":
        if isinstance(value, str):
            return value
        return str(value)

    if expected_type == "boolean":
        if isinstance(value, bool):
            return value
        if value in ("true", 1):
            return True
        if value in ("false", 0):
            return False
        return value

    if expected_type == "array" and isinstance(value, list):
        items_def = field_def.get("items")
        if items_def:
            return [_coerce_value(item, items_def) for item in value]

    if expected_type == "object" and isinstance(value, dict):
        props = field_def.get("properties")
        if props:
            return _coerce_object(value, props)

    return value
