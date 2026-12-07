# slim-format (Python)

Python SDK for SLIM.

Token-efficient data encoding for LLM communication and MCP servers.

## Install

El paquete todavia no esta publicado en PyPI; se instala desde el codigo fuente:

```bash
git clone https://github.com/alvarezleonardo/SLIM.git
pip install -e SLIM/slim-python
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
