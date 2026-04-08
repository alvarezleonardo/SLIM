"""
SLIM Schema Validation Example (Python)
Author: Leonardo Alvarez

Demonstrates SlimSchema with strict and coerce modes.

Run: python examples/schema-validate.py
Requires: pip install slim-format
"""

from slim import encode, decode, SlimSchema

# Define a schema for an order
order_schema = SlimSchema.define({
    "order_id": {"type": "string", "required": True},
    "total": {"type": "number", "required": True},
    "status": {"type": "string", "enum": ["pending", "shipped", "delivered"]},
    "items_count": {"type": "integer"},
})

# --- Valid data ---
valid_order = {
    "order_id": "ORD-2026-001",
    "total": 149.97,
    "status": "shipped",
    "items_count": 3,
}

slim_text = encode(valid_order)
print("=== Encoded order ===")
print(slim_text)

result = order_schema.validate(decode(slim_text), mode="strict")
print(f"\nStrict validation: {'OK' if result.ok else 'FAILED'}")

# --- Coerce mode: strings that look like numbers get converted ---
raw_from_llm = {
    "order_id": "ORD-2026-002",
    "total": "89.99",        # string — will be coerced to float
    "status": "pending",
    "items_count": "2",      # string — will be coerced to int
}

result_coerce = order_schema.validate(raw_from_llm, mode="coerce")
print(f"\nCoerce validation: {'OK' if result_coerce.ok else 'FAILED'}")
if result_coerce.ok:
    print(f"  total type  : {type(result_coerce.data['total']).__name__} = {result_coerce.data['total']}")
    print(f"  items type  : {type(result_coerce.data['items_count']).__name__} = {result_coerce.data['items_count']}")

# --- Invalid data ---
bad_order = {
    "order_id": "ORD-2026-003",
    "total": -50,             # negative — no constraint here, just showing errors
    "status": "lost",         # not in enum
}

result_bad = order_schema.validate(bad_order, mode="strict")
print(f"\nInvalid data: {'OK' if result_bad.ok else 'FAILED'}")
for err in result_bad.errors:
    print(f"  Error: {err}")
