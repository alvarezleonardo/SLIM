"""Round-trip tests: encode -> decode should return the original data."""

from slim import encode, decode


class TestRoundTrip:
    def _roundtrip(self, data):
        encoded = encode(data)
        decoded = decode(encoded)
        assert decoded == data, f"Round-trip failed:\n  input:   {data}\n  encoded: {encoded}\n  decoded: {decoded}"

    def test_flat_object(self):
        self._roundtrip({"name": "Leo", "age": 30})

    def test_nested_object(self):
        self._roundtrip({"sales": {"total": 1250000, "tickets": 87}})

    def test_tabular_array(self):
        self._roundtrip({
            "items": [
                {"id": 1, "name": "Pizza", "price": 1200},
                {"id": 2, "name": "Pasta", "price": 900},
            ]
        })

    def test_primitive_array(self):
        self._roundtrip({"ids": [1, 2, 3]})

    def test_empty_array(self):
        self._roundtrip({"items": []})

    def test_booleans_and_null(self):
        self._roundtrip({"active": True, "deleted": False, "meta": None})

    def test_complex_store(self):
        self._roundtrip({
            "store": "Store Alpha",
            "items": [
                {"id": 1, "name": "Pizza", "price": 1200},
                {"id": 2, "name": "Pasta", "price": 900},
            ],
        })

    def test_stock_data(self):
        self._roundtrip({
            "stock": [
                {"sku": "WDG-001", "product": "Widget A", "quantity": 45, "minimum": 20},
                {"sku": "WDG-002", "product": "Widget B", "quantity": 12, "minimum": 15},
                {"sku": "WDG-003", "product": "Widget C", "quantity": 8, "minimum": 25},
            ]
        })

    def test_directives_roundtrip(self):
        from slim import encode, decode_full
        from slim.encode import EncodeOptions

        data = {"x": 1}
        directives = {"context": {"tenant": "store_alpha"}, "budget": {"tokens": 2000}}

        encoded = encode(data, directives=directives)
        result = decode_full(encoded)
        assert result.value == data
        assert result.directives["context"] == {"tenant": "store_alpha"}
        assert result.directives["budget"] == {"tokens": 2000}

    def test_multiple_sections(self):
        self._roundtrip({
            "menu": [
                {"id": 1, "name": "Burger", "price": 8500},
                {"id": 2, "name": "Salad", "price": 6200},
            ],
            "sales": {"total": 1250000, "tickets": 87},
        })
