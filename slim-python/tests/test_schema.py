"""Tests for SLIM schema validation."""

from slim import SlimSchema


class TestStrictValidation:
    def test_valid_data(self):
        schema = SlimSchema.define({
            "nombre": {"type": "string", "required": True},
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"nombre": "Pizza", "precio": 1200})
        assert result.ok
        assert result.errors == []

    def test_missing_required_field(self):
        schema = SlimSchema.define({
            "nombre": {"type": "string", "required": True},
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"nombre": "Pizza"})
        assert not result.ok
        assert any("precio" in e.message for e in result.errors)

    def test_wrong_type(self):
        schema = SlimSchema.define({
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"precio": "not a number"})
        assert not result.ok

    def test_optional_field_missing_ok(self):
        schema = SlimSchema.define({
            "nombre": {"type": "string", "required": True},
            "descripcion": {"type": "string"},
        })
        result = schema.validate({"nombre": "Pizza"})
        assert result.ok


class TestArrayValidation:
    def test_array_type(self):
        schema = SlimSchema.define({
            "tags": {"type": "array", "items": {"type": "string"}},
        })
        result = schema.validate({"tags": ["a", "b", "c"]})
        assert result.ok

    def test_array_items_wrong_type(self):
        schema = SlimSchema.define({
            "tags": {"type": "array", "items": {"type": "string"}},
        })
        result = schema.validate({"tags": ["a", 42, "c"]})
        assert not result.ok

    def test_max_items(self):
        schema = SlimSchema.define({
            "tags": {"type": "array", "items": {"type": "string"}, "maxItems": 2},
        })
        result = schema.validate({"tags": ["a", "b", "c"]})
        assert not result.ok
        assert any("maxItems" in e.message for e in result.errors)

    def test_min_items(self):
        schema = SlimSchema.define({
            "tags": {"type": "array", "items": {"type": "string"}, "minItems": 3},
        })
        result = schema.validate({"tags": ["a"]})
        assert not result.ok


class TestEnumValidation:
    def test_valid_enum(self):
        schema = SlimSchema.define({
            "status": {"type": "string", "enum": ["active", "inactive"]},
        })
        result = schema.validate({"status": "active"})
        assert result.ok

    def test_invalid_enum(self):
        schema = SlimSchema.define({
            "status": {"type": "string", "enum": ["active", "inactive"]},
        })
        result = schema.validate({"status": "deleted"})
        assert not result.ok


class TestCoerceMode:
    def test_coerce_string_to_number(self):
        schema = SlimSchema.define({
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"precio": "1200"}, mode="coerce")
        assert result.ok
        assert result.data["precio"] == 1200.0

    def test_coerce_string_to_integer(self):
        schema = SlimSchema.define({
            "cantidad": {"type": "integer", "required": True},
        })
        result = schema.validate({"cantidad": "42"}, mode="coerce")
        assert result.ok
        assert result.data["cantidad"] == 42

    def test_coerce_to_boolean(self):
        schema = SlimSchema.define({
            "active": {"type": "boolean"},
        })
        result = schema.validate({"active": "true"}, mode="coerce")
        assert result.ok
        assert result.data["active"] is True


class TestPartialMode:
    def test_partial_accepts_missing_required(self):
        schema = SlimSchema.define({
            "nombre": {"type": "string", "required": True},
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"nombre": "Pizza"}, mode="partial")
        assert result.ok  # Missing precio is OK in partial

    def test_partial_still_validates_types(self):
        schema = SlimSchema.define({
            "precio": {"type": "number", "required": True},
        })
        result = schema.validate({"precio": "not a number"}, mode="partial")
        assert not result.ok


class TestNestedObjects:
    def test_nested_object_validation(self):
        schema = SlimSchema.define({
            "meta": {
                "type": "object",
                "properties": {
                    "created_by": {"type": "string", "required": True},
                    "version": {"type": "integer"},
                },
            },
        })
        result = schema.validate({"meta": {"created_by": "Leo", "version": 1}})
        assert result.ok

    def test_nested_missing_required(self):
        schema = SlimSchema.define({
            "meta": {
                "type": "object",
                "properties": {
                    "created_by": {"type": "string", "required": True},
                },
            },
        })
        result = schema.validate({"meta": {}})
        assert not result.ok
