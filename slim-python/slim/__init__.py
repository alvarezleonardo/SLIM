"""SLIM — Knowledge-Optimized Data Architecture.

Token-efficient data format for LLM communication.
"""

from .decode import DecodeOptions, DecodeResult, decode, decode_full
from .encode import EncodeOptions, encode
from .schema import SlimSchema, ValidationError, ValidationResult

__all__ = [
    "encode",
    "decode",
    "decode_full",
    "EncodeOptions",
    "DecodeOptions",
    "DecodeResult",
    "SlimSchema",
    "ValidationError",
    "ValidationResult",
]
