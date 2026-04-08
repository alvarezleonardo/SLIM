"""Tests for SLIM decoder."""

from slim import decode, decode_full
from slim.decode import DecodeOptions


class TestPrimitives:
    def test_decode_key_value_string(self):
        assert decode("name: Leo") == {"name": "Leo"}

    def test_decode_key_value_int(self):
        assert decode("age: 30") == {"age": 30}

    def test_decode_key_value_float(self):
        assert decode("pi: 3.14") == {"pi": 3.14}

    def test_decode_key_value_null(self):
        assert decode("x: null") == {"x": None}

    def test_decode_key_value_bool(self):
        assert decode("flag: true") == {"flag": True}
        assert decode("flag: false") == {"flag": False}

    def test_decode_quoted_string(self):
        result = decode('url: "http://example.com"')
        assert result == {"url": "http://example.com"}

    def test_decode_empty_string(self):
        result = decode('val: ""')
        assert result == {"val": ""}


class TestObjects:
    def test_decode_flat_object(self):
        text = "name: Leo\nage: 30"
        assert decode(text) == {"name": "Leo", "age": 30}

    def test_decode_nested_object(self):
        text = "sales:\n  total: 1250000\n  tickets: 87"
        assert decode(text) == {"sales": {"total": 1250000, "tickets": 87}}

    def test_decode_deep_nesting(self):
        text = "a:\n  b:\n    c: 1"
        assert decode(text) == {"a": {"b": {"c": 1}}}


class TestSimpleArrays:
    def test_decode_empty_array(self):
        assert decode("items[0]:") == {"items": []}

    def test_decode_primitive_array(self):
        assert decode("ids[3]: 1, 2, 3") == {"ids": [1, 2, 3]}

    def test_decode_string_array(self):
        assert decode("tags[3]: a, b, c") == {"tags": ["a", "b", "c"]}


class TestTabularArrays:
    def test_decode_tabular(self):
        text = (
            "items[2]{id,name,price}:\n"
            "  - 1, Pizza, 1200\n"
            "  - 2, Pasta, 900"
        )
        expected = {
            "items": [
                {"id": 1, "name": "Pizza", "price": 1200},
                {"id": 2, "name": "Pasta", "price": 900},
            ]
        }
        assert decode(text) == expected

    def test_decode_tabular_with_quoted_values(self):
        text = (
            'items[1]{name,desc}:\n'
            '  - Pizza, "Extra cheese, tomato"'
        )
        result = decode(text)
        assert result["items"][0]["desc"] == "Extra cheese, tomato"


class TestMixedArrays:
    def test_decode_mixed_with_objects(self):
        text = (
            "items[2]:\n"
            "  -\n"
            "    id: 1\n"
            "    name: Pizza\n"
            "  -\n"
            "    id: 2\n"
            "    name: Pasta"
        )
        result = decode(text)
        assert result["items"] == [
            {"id": 1, "name": "Pizza"},
            {"id": 2, "name": "Pasta"},
        ]

    def test_decode_mixed_primitives(self):
        text = "items[3]:\n  - hello\n  - 42\n  - true"
        result = decode(text)
        assert result["items"] == ["hello", 42, True]


class TestDirectives:
    def test_decode_with_context(self):
        text = "@context tenant=store_alpha env=prod\n\nname: Leo"
        result = decode_full(text)
        assert result.directives["context"] == {"tenant": "store_alpha", "env": "prod"}
        assert result.value == {"name": "Leo"}

    def test_decode_with_budget(self):
        text = "@budget tokens=2000\n\nx: 1"
        result = decode_full(text)
        assert result.directives["budget"] == {"tokens": 2000}

    def test_decode_multiple_directives(self):
        text = "@context tenant=p\n@budget tokens=100\n@priority high=sales\n\nx: 1"
        result = decode_full(text)
        assert "context" in result.directives
        assert "budget" in result.directives
        assert "priority" in result.directives


class TestPathExpansion:
    def test_expand_dotted_key(self):
        text = "sales.today.total: 1250000"
        result = decode(text, expand_paths="safe")
        assert result == {"sales": {"today": {"total": 1250000}}}

    def test_no_expansion_by_default(self):
        text = "sales.today.total: 1250000"
        result = decode(text)
        assert result == {"sales.today.total": 1250000}


class TestStrictMode:
    def test_strict_count_mismatch_raises(self):
        text = "items[3]: 1, 2"
        try:
            decode(text)
            assert False, "Should have raised"
        except ValueError as e:
            assert "declared 3" in str(e)
            assert "found 2" in str(e)

    def test_non_strict_allows_mismatch(self):
        text = "items[3]: 1, 2"
        result = decode(text, strict=False)
        assert result == {"items": [1, 2]}


class TestComplexData:
    def test_store_example(self):
        text = (
            "store: Store Alpha\n"
            "items[2]{id,name,price}:\n"
            "  - 1, Pizza, 1200\n"
            "  - 2, Pasta, 900"
        )
        result = decode(text)
        assert result["store"] == "Store Alpha"
        assert len(result["items"]) == 2
        assert result["items"][0] == {"id": 1, "name": "Pizza", "price": 1200}
