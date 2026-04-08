"""Tests for SLIM encoder."""

from slim import encode, EncodeOptions


class TestPrimitives:
    def test_encode_none(self):
        assert encode({"x": None}) == "x: null"

    def test_encode_bool_true(self):
        assert encode({"flag": True}) == "flag: true"

    def test_encode_bool_false(self):
        assert encode({"flag": False}) == "flag: false"

    def test_encode_int(self):
        assert encode({"age": 30}) == "age: 30"

    def test_encode_float(self):
        assert encode({"pi": 3.14}) == "pi: 3.14"

    def test_encode_string_simple(self):
        assert encode({"name": "Leo"}) == "name: Leo"

    def test_encode_string_with_colon(self):
        result = encode({"url": "http://example.com"})
        assert result == 'url: "http://example.com"'

    def test_encode_string_empty(self):
        result = encode({"val": ""})
        assert result == 'val: ""'

    def test_encode_string_looks_like_null(self):
        result = encode({"val": "null"})
        assert result == 'val: "null"'

    def test_encode_string_looks_like_number(self):
        result = encode({"code": "42"})
        assert result == 'code: "42"'


class TestObjects:
    def test_encode_flat_object(self):
        result = encode({"name": "Leo", "age": 30})
        assert result == "name: Leo\nage: 30"

    def test_encode_nested_object(self):
        result = encode({"sales": {"total": 1250000, "tickets": 87}})
        expected = "sales:\n  total: 1250000\n  tickets: 87"
        assert result == expected

    def test_encode_deep_nesting(self):
        result = encode({"a": {"b": {"c": 1}}})
        expected = "a:\n  b:\n    c: 1"
        assert result == expected


class TestSimpleArrays:
    def test_encode_empty_array(self):
        result = encode({"items": []})
        assert result == "items[0]:"

    def test_encode_primitive_array(self):
        result = encode({"ids": [1, 2, 3]})
        assert result == "ids[3]: 1, 2, 3"

    def test_encode_string_array(self):
        result = encode({"tags": ["a", "b", "c"]})
        assert result == "tags[3]: a, b, c"


class TestTabularArrays:
    def test_encode_uniform_objects(self):
        data = {
            "items": [
                {"id": 1, "name": "Pizza", "price": 1200},
                {"id": 2, "name": "Pasta", "price": 900},
            ]
        }
        result = encode(data)
        expected = (
            "items[2]{id,name,price}:\n"
            "  - 1, Pizza, 1200\n"
            "  - 2, Pasta, 900"
        )
        assert result == expected

    def test_non_uniform_keys_falls_back(self):
        data = {
            "items": [
                {"id": 1, "name": "Pizza"},
                {"id": 2, "label": "Pasta"},
            ]
        }
        result = encode(data)
        # Should be mixed format, not tabular
        assert "{id,name}" not in result
        assert "items[2]:" in result

    def test_nested_values_falls_back_to_mixed(self):
        data = {
            "items": [
                {"id": 1, "meta": {"x": 1}},
                {"id": 2, "meta": {"x": 2}},
            ]
        }
        result = encode(data)
        assert "{id,meta}" not in result


class TestKeyFolding:
    def test_folding_single_key_chain(self):
        data = {"sales": {"today": {"total": 1250000}}}
        result = encode(data, key_folding="safe")
        assert result == "sales.today.total: 1250000"

    def test_folding_stops_at_multi_key(self):
        data = {"sales": {"total": 100, "tickets": 5}}
        result = encode(data, key_folding="safe")
        assert result == "sales:\n  total: 100\n  tickets: 5"

    def test_folding_off_by_default(self):
        data = {"sales": {"today": {"total": 1250000}}}
        result = encode(data)
        assert "sales.today.total" not in result
        assert "sales:" in result


class TestDirectives:
    def test_encode_with_context(self):
        result = encode(
            {"x": 1},
            directives={"context": {"tenant": "store_alpha", "env": "prod"}},
        )
        assert result.startswith("@context tenant=store_alpha env=prod")
        assert "\n\nx: 1" in result

    def test_encode_with_budget(self):
        result = encode({"x": 1}, directives={"budget": {"tokens": 2000}})
        assert "@budget tokens=2000" in result

    def test_encode_directive_order(self):
        result = encode(
            {"x": 1},
            directives={
                "priority": {"high": "sales"},
                "context": {"tenant": "p"},
                "budget": {"tokens": 100},
            },
        )
        lines = result.split("\n")
        ctx_idx = next(i for i, l in enumerate(lines) if l.startswith("@context"))
        budget_idx = next(i for i, l in enumerate(lines) if l.startswith("@budget"))
        prio_idx = next(i for i, l in enumerate(lines) if l.startswith("@priority"))
        assert ctx_idx < budget_idx < prio_idx


class TestDelimiters:
    def test_pipe_delimiter(self):
        data = {"ids": [1, 2, 3]}
        result = encode(data, delimiter="|")
        assert "ids[3]: 1|2|3" in result

    def test_tab_delimiter(self):
        data = {"ids": [1, 2, 3]}
        result = encode(data, delimiter="\t")
        assert "ids[3]: 1\t2\t3" in result


class TestIndent:
    def test_custom_indent(self):
        data = {"a": {"b": 1}}
        result = encode(data, indent=4)
        assert result == "a:\n    b: 1"


class TestComplexData:
    def test_store_example(self):
        data = {
            "store": "Store Alpha",
            "items": [
                {"id": 1, "name": "Pizza", "price": 1200},
                {"id": 2, "name": "Pasta", "price": 900},
            ],
        }
        result = encode(data)
        assert "store: Store Alpha" in result
        assert "items[2]{id,name,price}:" in result
        assert "- 1, Pizza, 1200" in result

    def test_stock_for_mcp(self):
        data = {
            "stock": [
                {"sku": "WDG-001", "product": "Widget A", "quantity": 45, "minimum": 20},
                {"sku": "WDG-002", "product": "Widget B", "quantity": 12, "minimum": 15},
            ]
        }
        result = encode(data)
        assert "stock[2]{sku,product,quantity,minimum}:" in result
        assert "- WDG-001, Widget A, 45, 20" in result
