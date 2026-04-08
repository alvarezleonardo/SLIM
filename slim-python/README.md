# slim-format (Python)

Python SDK for SLIM -- Knowledge-Optimized Data Architecture.

Token-efficient data encoding for LLM communication and MCP servers.

## Install

```bash
pip install slim-format
```

## Quick Start

```python
from slim import encode, decode

data = {
    "stock": [
        {"sku": "WDG-001", "product": "Widget A", "quantity": 45, "minimum": 20},
        {"sku": "WDG-002", "product": "Widget B", "quantity": 12, "minimum": 15},
    ]
}

# Python dict -> SLIM (50%+ fewer tokens than JSON)
slim_text = encode(data)
# stock[2]{sku,product,quantity,minimum}:
#   - WDG-001, Widget A, 45, 20
#   - WDG-002, Widget B, 12, 15

# SLIM -> Python dict
restored = decode(slim_text)
assert restored == data
```
